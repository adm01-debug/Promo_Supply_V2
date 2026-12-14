-- ============================================================================
-- O scanner fecha o alerta cujo defeito deixou de existir
-- ============================================================================
-- Hoje o scanner so cria alerta. Duas consequencias medidas em 14/12/2026:
--
--   1. Alerta cujo defeito foi corrigido fica aberto para sempre, porque nada
--      volta a olhar para ele. Orfaos encontrados em system_alerts:
--        * fk_missing_cascade MEDIUM (comprovantes_fornecedor): as 3 FKs foram
--          corrigidas; o catalogo hoje so acusa LOW em produto_personalizacoes.
--        * schema_hygiene_updated_at (public.produto_personalizacoes): o
--          scanner nao retorna mais nenhuma linha.
--
--   2. Alerta reencontrado depois da janela de dedupe vira linha NOVA. O
--      slow_query_hotspot do queryid 4645881503845618907 (o SELECT do PostgREST
--      em volta de aplicar_espelho_singu_fornecedores) tinha 6 linhas abertas,
--      uma a cada 6 horas.
--
-- Padrao aplicado nos tres scanners (molde: 20261209140000):
--   * uma chave logica por alerta (dedupe_key/table_name/queryid);
--   * reencontrado -> o alerta aberto e' ATUALIZADO no lugar, com last_seen_at;
--   * duplicatas da mesma chave -> mantem a mais antiga e fecha as demais;
--   * chave que nao voltou numa rodada que MEDIU -> fechado com
--     auto_resolved_reason explicando o motivo.
--
-- Nenhum alerta e' fechado quando a rodada nao conseguiu medir: excecao no meio
-- do loop aborta a transacao, e o scanner de query lenta confere se
-- pg_stat_statements tem linha antes de concluir que a query sumiu.
-- ============================================================================

-- 1) Higiene de updated_at: um alerta aberto por tabela.
create or replace function public.scan_schema_hygiene()
 returns table(table_name text, issue text, severity text)
 language plpgsql
 security definer
 set search_path to 'public', 'pg_catalog'
as $function$
DECLARE
  v_rec       record;
  v_seen      text[] := ARRAY[]::text[];
  v_ids       uuid[];
  v_manter    uuid;
  v_fix_sql   text;
  v_diag_sql  text;
  i           int;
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
    RETURN NEXT;

    v_seen := v_seen || v_rec.tbl;

    v_fix_sql := format(
      'CREATE TRIGGER trg_%s_set_updated_at BEFORE UPDATE ON %s FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();',
      v_rec.tbl_short, v_rec.tbl);
    v_diag_sql := format(
      'SELECT tgname, tgenabled FROM pg_trigger WHERE tgrelid = ''%s''::regclass AND NOT tgisinternal;',
      v_rec.tbl);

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
          'fix_sql', v_fix_sql,
          'diagnostic_sql', v_diag_sql,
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
                             'fix_sql', v_fix_sql,
                             'diagnostic_sql', v_diag_sql,
                             'last_seen_at', now())
       WHERE a.id = v_manter;

      IF array_length(v_ids, 1) > 1 THEN
        FOR i IN 2..array_length(v_ids, 1) LOOP
          UPDATE public.system_alerts a
             SET resolved_at = now(),
                 metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
                              'auto_resolved_at', now(),
                              'auto_resolved_reason', format('duplicata: mesmo defeito ja esta no alerta %s', v_manter))
           WHERE a.id = v_ids[i];
        END LOOP;
      END IF;
    END IF;
  END LOOP;

  -- 2) A tabela passou a manter updated_at: fecha o alerta dela.
  UPDATE public.system_alerts a
     SET resolved_at = now(),
         metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
                      'auto_resolved_at', now(),
                      'auto_resolved_reason', 'o scanner rodou e a tabela nao aparece mais sem trigger de updated_at')
   WHERE a.alert_type = 'schema_hygiene_updated_at'
     AND a.resolved_at IS NULL
     AND NOT (COALESCE(a.metadata->>'table_name', '') = ANY (v_seen));

  RETURN;
END;
$function$;

comment on function public.scan_schema_hygiene() is
'Um alerta aberto por tabela: reencontrado e atualizado no lugar, e fechado sozinho quando a tabela passa a manter updated_at. Roda em run_all_health_scans.';

-- 2) FK sem politica: um alerta aberto por gravidade.
create or replace function public.scan_fk_without_cascade()
returns integer
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
DECLARE
  v_alerts_created integer := 0;
  rec RECORD;
  v_dedup_key text;
  v_seen      text[] := ARRAY[]::text[];
  v_ids       uuid[];
  v_manter    uuid;
  i           int;
BEGIN
  FOR rec IN
    SELECT
      t.severity,
      count(*)::int AS total,
      jsonb_agg(
        jsonb_build_object(
          'child_table',        t.child_table,
          'constraint_name',    t.constraint_name,
          'parent',             t.parent,
          'coluna',             t.coluna,
          'coluna_obrigatoria', t.coluna_obrigatoria,
          'delete_action',      t.delete_action,
          'update_action',      t.update_action,
          'suggested_sql',      t.suggested_sql
        ) ORDER BY t.child_table, t.constraint_name
      ) FILTER (WHERE t.rn <= 20) AS amostra
    FROM (
      SELECT l.*,
             row_number() OVER (PARTITION BY l.severity
                                    ORDER BY l.child_table, l.constraint_name) AS rn
        FROM public.scan_fk_without_cascade_listar() l
    ) t
    GROUP BY t.severity
    ORDER BY CASE t.severity WHEN 'HIGH' THEN 1 WHEN 'MEDIUM' THEN 2 ELSE 3 END
  LOOP
    v_dedup_key := 'fk_no_cascade:' || rec.severity;
    v_seen := v_seen || v_dedup_key;

    SELECT array_agg(a.id ORDER BY a.created_at)
      INTO v_ids
      FROM public.system_alerts a
     WHERE a.alert_type = 'fk_missing_cascade'
       AND a.resolved_at IS NULL
       AND a.metadata->>'dedup_key' = v_dedup_key;

    IF v_ids IS NULL THEN
      INSERT INTO public.system_alerts (alert_type, severity, title, message, metadata)
      VALUES (
        'fk_missing_cascade',
        rec.severity,
        format('%s chaves estrangeiras sem politica de DELETE/UPDATE (%s)', rec.total, rec.severity),
        format('%s FK em public sem ON DELETE/ON UPDATE explicito, nivel %s. Risco de orfao e de exclusao travada. metadata.amostra traz as 20 primeiras com o ALTER TABLE sugerido caso a caso; o SQL de diagnostico lista todas.',
               rec.total, rec.severity),
        jsonb_build_object(
          'dedup_key', v_dedup_key,
          'total', rec.total,
          'nivel', rec.severity,
          'amostra', coalesce(rec.amostra, '[]'::jsonb),
          'diagnostic_sql',
            format('SELECT * FROM public.scan_fk_without_cascade_listar() WHERE severity = %L;', rec.severity),
          'hint', 'O suggested_sql de cada linha ja vem com a politica certa para aquele caso e o motivo no comentario: RESTRICT quando o pai e tenant/empresa/usuario (exclusao deve falhar alto, nao varrer o tenant), SET NULL quando a coluna aceita nulo, CASCADE so quando a coluna e obrigatoria. Rode um por vez, em migration. Nunca CASCADE em documento fiscal congelado.',
          'last_seen_at', now()
        )
      );
      v_alerts_created := v_alerts_created + 1;
    ELSE
      v_manter := v_ids[1];

      UPDATE public.system_alerts a
         SET severity = rec.severity,
             title    = format('%s chaves estrangeiras sem politica de DELETE/UPDATE (%s)', rec.total, rec.severity),
             message  = format('%s FK em public sem ON DELETE/ON UPDATE explicito, nivel %s. Risco de orfao e de exclusao travada. metadata.amostra traz as 20 primeiras com o ALTER TABLE sugerido caso a caso; o SQL de diagnostico lista todas.',
                               rec.total, rec.severity),
             metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
                          'dedup_key', v_dedup_key,
                          'total', rec.total,
                          'nivel', rec.severity,
                          'amostra', coalesce(rec.amostra, '[]'::jsonb),
                          'diagnostic_sql',
                            format('SELECT * FROM public.scan_fk_without_cascade_listar() WHERE severity = %L;', rec.severity),
                          'last_seen_at', now())
       WHERE a.id = v_manter;

      IF array_length(v_ids, 1) > 1 THEN
        FOR i IN 2..array_length(v_ids, 1) LOOP
          UPDATE public.system_alerts a
             SET resolved_at = now(),
                 metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
                              'auto_resolved_at', now(),
                              'auto_resolved_reason', format('duplicata: mesma gravidade ja esta no alerta %s', v_manter))
           WHERE a.id = v_ids[i];
        END LOOP;
      END IF;
    END IF;
  END LOOP;

  -- A gravidade nao voltou: nao existe mais FK sem politica naquele nivel.
  UPDATE public.system_alerts a
     SET resolved_at = now(),
         metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
                      'auto_resolved_at', now(),
                      'auto_resolved_reason', 'o scanner rodou e o catalogo nao tem mais FK sem politica nesta gravidade')
   WHERE a.alert_type = 'fk_missing_cascade'
     AND a.resolved_at IS NULL
     AND NOT (COALESCE(a.metadata->>'dedup_key', '') = ANY (v_seen));

  RETURN v_alerts_created;
END;
$function$;

comment on function public.scan_fk_without_cascade() is
'Um alerta aberto por gravidade: reencontrado e atualizado no lugar, e fechado sozinho quando nao ha mais FK sem politica naquele nivel. Roda em run_all_health_scans.';

-- 3) Query lenta: um alerta aberto por queryid (antes: linha nova a cada 6h).
create or replace function public.scan_slow_query_hotspots()
returns table(queryid bigint, mean_ms numeric, calls bigint, severity text)
language plpgsql
security definer
set search_path to 'public', 'extensions', 'pg_catalog'
as $function$
DECLARE
  rec RECORD;
  v_sev text;
  v_dedupe_key text;
  v_seen_text text[] := ARRAY[]::text[];
  v_medido boolean := false;
  v_achados int := 0;
  v_ids uuid[];
  v_manter uuid;
  i int;
BEGIN
  -- Sem linha em pg_stat_statements (reset recente, coleta ainda vazia) a rodada
  -- nao mediu nada: fechar alerta por ausencia seria falso positivo.
  SELECT count(*) > 0 INTO v_medido FROM extensions.pg_stat_statements;

  FOR rec IN
    SELECT
      s.queryid,
      s.calls,
      s.mean_exec_time AS mean_ms,
      s.stddev_exec_time AS stddev_ms,
      s.total_exec_time AS total_ms,
      s.rows AS rows_avg,
      left(regexp_replace(s.query, '\s+', ' ', 'g'), 300) AS query_snippet
    FROM extensions.pg_stat_statements s
    JOIN pg_roles r ON r.oid = s.userid
    WHERE s.calls >= 50
      AND s.mean_exec_time >= 500
      AND s.query !~* '^(vacuum|analyze|reindex|cluster|copy|set )'
      AND s.query !~* 'scan_slow_query_hotspots'
      -- Funcao de catalogo do painel do Supabase: lenta por natureza (775 ms de
      -- media em 130 chamadas, medido em 06/12/2026) e fora do alcance de quem
      -- recebe o alerta.
      AND s.query !~* 'pg_timezone_names'
      AND r.rolname NOT IN ('supabase_admin','postgres')
    ORDER BY s.mean_exec_time DESC
    LIMIT 20
  LOOP
    v_sev := CASE
      WHEN rec.mean_ms >= 10000 THEN 'CRITICAL'
      WHEN rec.mean_ms >= 2000  THEN 'HIGH'
      ELSE 'MEDIUM'
    END;

    v_dedupe_key := 'slow_query:' || rec.queryid::text;
    v_seen_text := v_seen_text || rec.queryid::text;
    v_achados := v_achados + 1;

    SELECT array_agg(a.id ORDER BY a.created_at)
      INTO v_ids
      FROM public.system_alerts a
     WHERE a.alert_type = 'slow_query_hotspot'
       AND a.resolved_at IS NULL
       AND (a.metadata->>'queryid') = rec.queryid::text;

    IF v_ids IS NULL THEN
      INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata)
      VALUES (
        'slow_query_hotspot',
        v_sev,
        format('Query queryid=%s média %sms em %s execuções',
               rec.queryid, round(rec.mean_ms), rec.calls),
        format('Snippet: %s | stddev=%sms total=%ss rows_avg=%s',
               rec.query_snippet, round(rec.stddev_ms), round(rec.total_ms/1000), rec.rows_avg),
        jsonb_build_object(
          'dedup_key', v_dedupe_key,
          'queryid', rec.queryid,
          'mean_ms', rec.mean_ms,
          'stddev_ms', rec.stddev_ms,
          'calls', rec.calls,
          'total_ms', rec.total_ms,
          'diagnostic_sql',
            'SELECT query FROM extensions.pg_stat_statements WHERE queryid = ' || rec.queryid || ';',
          'fix_hint_sql',
            'EXPLAIN (ANALYZE, BUFFERS) <cole a query do diagnostic_sql aqui>;',
          'hint', 'Analise plano com EXPLAIN. Provavel Seq Scan em coluna sem indice, JOIN sem indice ou sort estourando work_mem.',
          'last_seen_at', now()
        )
      );
    ELSE
      v_manter := v_ids[1];

      UPDATE public.system_alerts a
         SET severity = CASE
               WHEN (CASE v_sev WHEN 'CRITICAL' THEN 3 WHEN 'HIGH' THEN 2 ELSE 1 END)
                  > (CASE a.severity WHEN 'CRITICAL' THEN 3 WHEN 'HIGH' THEN 2 ELSE 1 END)
                 THEN v_sev
               ELSE a.severity
             END,
             title = format('Query queryid=%s média %sms em %s execuções',
                            rec.queryid, round(rec.mean_ms), rec.calls),
             message = format('Snippet: %s | stddev=%sms total=%ss rows_avg=%s',
                              rec.query_snippet, round(rec.stddev_ms), round(rec.total_ms/1000), rec.rows_avg),
             metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
                          'dedup_key', v_dedupe_key,
                          'queryid', rec.queryid,
                          'mean_ms', rec.mean_ms,
                          'stddev_ms', rec.stddev_ms,
                          'calls', rec.calls,
                          'total_ms', rec.total_ms,
                          'last_seen_at', now())
       WHERE a.id = v_manter;

      IF array_length(v_ids, 1) > 1 THEN
        FOR i IN 2..array_length(v_ids, 1) LOOP
          UPDATE public.system_alerts a
             SET resolved_at = now(),
                 metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
                              'auto_resolved_at', now(),
                              'auto_resolved_reason', format('duplicata: mesma query ja esta no alerta %s', v_manter))
           WHERE a.id = v_ids[i];
        END LOOP;
      END IF;
    END IF;

    queryid := rec.queryid;
    mean_ms := rec.mean_ms;
    calls := rec.calls;
    severity := v_sev;
    RETURN NEXT;
  END LOOP;

  -- A query saiu do limiar: fecha o alerta dela, desde que a rodada tenha medido
  -- e nao tenha batido no LIMIT 20 (senao as 20+ nao listadas seriam fechadas).
  IF v_medido AND v_achados < 20 THEN
    UPDATE public.system_alerts a
       SET resolved_at = now(),
           metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
                        'auto_resolved_at', now(),
                        'auto_resolved_reason', 'a query saiu do limiar: a rodada leu pg_stat_statements e ela nao aparece entre as queries com media >= 500 ms e 50+ chamadas')
     WHERE a.alert_type = 'slow_query_hotspot'
       AND a.resolved_at IS NULL
       AND NOT (COALESCE(a.metadata->>'queryid', '') = ANY (v_seen_text));
  END IF;
END;
$function$;

comment on function public.scan_slow_query_hotspots() is
'Um alerta aberto por queryid: reencontrado e atualizado no lugar (sem linha nova a cada janela de dedupe), e fechado sozinho quando a query sai do limiar. Roda em run_all_health_scans.';

-- 4) Consolida agora, sem esperar a rodada horaria das :17.
do $do$
DECLARE
  _fk int;
  _q  int;
BEGIN
  PERFORM public.scan_schema_hygiene();
  _fk := public.scan_fk_without_cascade();
  SELECT count(*) INTO _q FROM public.scan_slow_query_hotspots();
  RAISE NOTICE 'consolidacao: fk_alertas_novos=% slow_query_achados=%', _fk, _q;
END;
$do$;