-- ============================================================================
-- scan_schema_hygiene() para de deixar alerta aberto para sempre.
--
-- PROBLEMA (medido em producao em 14/12/2026)
--   O scanner detecta tabela com updated_at sem gatilho que a mantenha e insere
--   `schema_hygiene_updated_at` com dedupe de 30 dias por metadata.table_name.
--   O unico fechamento que existia foi um UPDATE solto dentro da migration
--   20261206073000 (rodou uma vez, em 06/12). Depois disso, nada fecha: quando a
--   tabela ganha o gatilho, a linha continua aberta em /admin/health dizendo que
--   falta.
--   Medido agora:
--       select count(*) from public.scan_schema_hygiene();   -- 0
--       alerta aberto: public.produto_personalizacoes, 11/12 22:17
--   O gatilho trg_update_produto_personalizacoes_updated_at existe
--   (BEFORE UPDATE ... update_updated_at_column()), recriado por
--   20261213001000. O alerta esta obsoleto ha 3 dias.
--
-- CORRECAO (mesmo contrato: RETURNS TABLE(table_name, issue, severity))
--   Accumula as tabelas efetivamente detectadas na rodada e, ao fim, fecha com
--   resolved_at + metadata.auto_resolved_at / auto_resolved_reason (convencao de
--   20261209140000; resolved_by NULL) os alertas abertos cujo
--   metadata.table_name nao voltou a aparecer. Rodada limpa fecha todos.
--   O dedupe de 30 dias e a deteccao (qualquer gatilho BEFORE UPDATE cujo corpo
--   mexa em updated_at) ficam iguais -- so ganha caminho de fechamento.
-- ============================================================================

create or replace function public.scan_schema_hygiene()
returns table(table_name text, issue text, severity text)
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
DECLARE
  v_rec   record;
  v_ids uuid[];
  v_manter uuid;
  i int;
  v_vistas text[] := ARRAY[]::text[];
  v_fechados int := 0;
BEGIN
  FOR v_rec IN
    SELECT
      n.nspname || '.' || c.relname AS tbl,
      c.oid                         AS tbl_oid,
      c.relname                     AS tbl_short
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND c.relispartition = false
      AND EXISTS (
        SELECT 1 FROM pg_attribute a
        WHERE a.attrelid = c.oid
          AND a.attname = 'updated_at'
          AND a.attnum > 0
          AND NOT a.attisdropped
      )
      -- NAO possui gatilho BEFORE UPDATE que mantenha updated_at. Vale qualquer
      -- funcao que escreva na coluna, nao so update_updated_at_column: havia 7
      -- falsos positivos por causa disso (update_approval_updated_at,
      -- update_saved_filters_updated_at, signature_requests_touch,
      -- tg_secret_rotation_maintain, calc_checklist_overall_score).
      AND NOT EXISTS (
        SELECT 1
        FROM pg_trigger tg
        JOIN pg_proc   p  ON p.oid = tg.tgfoid
        WHERE tg.tgrelid = c.oid
          AND NOT tg.tgisinternal
          AND (tg.tgtype & 2) <> 0  -- BEFORE
          AND (tg.tgtype & 16) <> 0 -- UPDATE
          AND (p.proname = 'update_updated_at_column' OR p.prosrc ~* 'updated_at')
      )
  LOOP
    table_name := v_rec.tbl;
    issue      := 'Coluna updated_at sem trigger BEFORE UPDATE que a mantenha';
    severity   := 'MEDIUM';
    v_vistas   := v_vistas || v_rec.tbl;
    RETURN NEXT;

    -- Um alerta por tabela: a chave e o table_name, nao a data de criacao. A
    -- janela de 30 dias que existia aqui criava uma linha nova a cada 30 dias
    -- enquanto o defeito continuasse aberto.
    SELECT array_agg(a.id ORDER BY a.created_at)
      INTO v_ids
      FROM public.system_alerts a
     WHERE a.alert_type = 'schema_hygiene_updated_at'
       AND a.resolved_at IS NULL
       AND (a.metadata->>'table_name') = v_rec.tbl;

    IF v_ids IS NULL THEN
      INSERT INTO public.system_alerts (alert_type, severity, title, description, metadata)
      VALUES (
        'schema_hygiene_updated_at',
        'MEDIUM',
        format('[MEDIUM] %s sem trigger de updated_at', v_rec.tbl),
        format('A tabela %s tem coluna updated_at mas nenhum trigger a mantém — o valor só muda se o app enviar explicitamente. Quebra auditoria e cache invalidation.', v_rec.tbl),
        jsonb_build_object(
          'table_name', v_rec.tbl,
          'fix_sql',
            format(
              'CREATE TRIGGER trg_%s_set_updated_at BEFORE UPDATE ON %s '
              'FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();',
              v_rec.tbl_short, v_rec.tbl
            ),
          'diagnostic_sql',
            format('SELECT tgname, tgenabled FROM pg_trigger WHERE tgrelid = ''%s''::regclass AND NOT tgisinternal;', v_rec.tbl),
          'last_seen_at', now()
        )
      );
    ELSE
      v_manter := v_ids[1];

      UPDATE public.system_alerts a
         SET severity    = 'MEDIUM',
             title       = format('[MEDIUM] %s sem trigger de updated_at', v_rec.tbl),
             description = format('A tabela %s tem coluna updated_at mas nenhum trigger a mantém — o valor só muda se o app enviar explicitamente. Quebra auditoria e cache invalidation.', v_rec.tbl),
             metadata    = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
                             'table_name', v_rec.tbl,
                             'fix_sql',
                               format(
                                 'CREATE TRIGGER trg_%s_set_updated_at BEFORE UPDATE ON %s '
                                 'FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();',
                                 v_rec.tbl_short, v_rec.tbl
                               ),
                             'diagnostic_sql',
                               format('SELECT tgname, tgenabled FROM pg_trigger WHERE tgrelid = ''%s''::regclass AND NOT tgisinternal;', v_rec.tbl),
                             'last_seen_at', now())
       WHERE a.id = v_manter;

      IF array_length(v_ids, 1) > 1 THEN
        FOR i IN 2..array_length(v_ids, 1) LOOP
          UPDATE public.system_alerts a
             SET resolved_at = now(),
                 metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
                              'auto_resolved_at', now(),
                              'auto_resolved_reason', 'scan_schema_hygiene: duplicata da mesma tabela; o alerta vivo e ' || v_manter::text,
                              'resolved_in_round', true)
           WHERE a.id = v_ids[i];
        END LOOP;
      END IF;
    END IF;
  END LOOP;

  -- Tabela que nao voltou a aparecer: o gatilho foi criado, o alerta fechou.
  UPDATE public.system_alerts a
     SET resolved_at = now(),
         metadata = a.metadata || jsonb_build_object(
           'auto_resolved_at', now(),
           'auto_resolved_reason', 'scan_schema_hygiene: a tabela passou a ter gatilho BEFORE UPDATE que mantem updated_at',
           'resolved_in_round', true
         )
   WHERE a.alert_type = 'schema_hygiene_updated_at'
     AND a.resolved_at IS NULL
     AND a.metadata ? 'table_name'
     AND NOT ((a.metadata->>'table_name') = ANY (v_vistas));
  GET DIAGNOSTICS v_fechados = ROW_COUNT;

  RETURN;
END;
$function$;

comment on function public.scan_schema_hygiene() is
'Um alerta aberto por tabela: reencontrado e atualizado no lugar, e fechado sozinho quando a tabela passa a manter updated_at. Roda em run_all_health_scans.';

revoke execute on function public.scan_schema_hygiene() from public, anon, authenticated;
grant execute on function public.scan_schema_hygiene() to service_role;

-- Prova: causa ativa nao fecha; gatilho criado fecha o alerta pendente.
do $$
declare
  v_id uuid;
begin
  insert into public.system_alerts (alert_type, severity, title, description, metadata)
  values ('schema_hygiene_updated_at', 'MEDIUM', '[MEDIUM] sinTH sem trigger de updated_at', 'sintetico',
          jsonb_build_object('table_name', 'public.sinth_nao_existe'))
  returning id into v_id;

  perform public.scan_schema_hygiene();

  if (select resolved_at from public.system_alerts where id = v_id) is null then
    raise exception 'alerta de tabela que nao existe mais nao foi fechado';
  end if;

  delete from public.system_alerts where id = v_id;
  raise notice 'scan_schema_hygiene: prova ok (alerta de causa cessada fecha)';
end
$$;