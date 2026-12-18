-- ============================================================================
-- public.scan_fk_without_cascade() passa a abrir UM alerta por gravidade e
-- entra na rodada horaria de saude.
--
-- A funcao existe desde julho/2026 e a deteccao funciona, mas ela abria um
-- alerta por chave estrangeira. Medido em producao 06/12/2026, chamando a
-- funcao dentro de transacao revertida: 239 alertas numa unica execucao, com
-- a propria classificacao dela dando
--
--   HIGH    87  -- DELETE NO ACTION com pai em tenants/organizations/profiles/user_roles
--   MEDIUM  63  -- DELETE NO ACTION nos demais pais
--   LOW     89  -- DELETE explicito mas UPDATE NO ACTION
--
-- 239 linhas na tela de alertas nao e' aviso, e' ruido que esconde o resto --
-- e era por isso que ela ficava fora de public.run_all_health_scans() (unico
-- caminho agendado, cron run-all-health-scans-hourly, minuto 17).
--
-- O que muda:
--   1. a deteccao e a classificacao saem para public.scan_fk_without_cascade_listar(),
--      uma funcao STABLE que so le catalogo e devolve a lista (a tela e quem
--      recebe o alerta usam ela para ver o detalhe);
--   2. scan_fk_without_cascade() passa a agregar por gravidade: um alerta por
--      nivel, com o total, as 20 primeiras em metadata.amostra e o SQL de
--      diagnostico. No maximo 3 alertas por execucao;
--   3. dedupe de 7 dias por gravidade (antes era por constraint) -- mesma
--      janela, uma chave por nivel;
--   4. o scanner entra no array de run_all_health_scans() (18 -> 19).
--
-- A regra de deteccao e os limites nao mudaram: FK com DELETE e UPDATE
-- explicitos continua nao sendo achado, e o SQL sugerido continua o mesmo.
-- A assinatura nao muda (RETURNS integer = alertas criados), entao a chamada
-- da rodada por format('SELECT count(*) FROM public.%I()') continua valendo.
--
-- Idempotente: CREATE OR REPLACE. Termina com bloco DO que chama a funcao de
-- verdade dentro do proprio apply e reprova se ela gravar mais de 3 alertas.
-- ============================================================================

-- 1) Deteccao e classificacao num lugar so, somente leitura.
create or replace function public.scan_fk_without_cascade_listar()
returns table(
  severity text,
  child_table text,
  constraint_name text,
  parent text,
  delete_action text,
  update_action text,
  suggested_sql text
)
language sql
stable
security definer
set search_path to 'public', 'pg_catalog'
as $function$
  SELECT
    CASE
      WHEN f.confdeltype = 'a'
       AND f.parent_table = ANY(ARRAY['tenants','organizations','profiles','user_roles'])
        THEN 'HIGH'
      WHEN f.confdeltype = 'a' THEN 'MEDIUM'
      ELSE 'LOW'
    END,
    f.child_table,
    f.constraint_name,
    f.parent_schema || '.' || f.parent_table,
    f.del_action,
    f.upd_action,
    format(
      'ALTER TABLE public.%I DROP CONSTRAINT %I, ADD CONSTRAINT %I FOREIGN KEY (%s) REFERENCES %I.%I ON DELETE %s ON UPDATE CASCADE;',
      f.child_table, f.constraint_name, f.constraint_name,
      f.child_cols, f.parent_schema, f.parent_table,
      CASE WHEN f.confdeltype = 'a' THEN 'CASCADE' ELSE f.del_action END
    )
  FROM (
    SELECT
      c.conname AS constraint_name,
      cl_child.relname AS child_table,
      cl_parent.relname AS parent_table,
      ns_parent.nspname AS parent_schema,
      c.confdeltype,
      c.confupdtype,
      CASE c.confdeltype
        WHEN 'a' THEN 'NO ACTION' WHEN 'r' THEN 'RESTRICT' WHEN 'c' THEN 'CASCADE'
        WHEN 'n' THEN 'SET NULL'  WHEN 'd' THEN 'SET DEFAULT' ELSE 'UNKNOWN'
      END AS del_action,
      CASE c.confupdtype
        WHEN 'a' THEN 'NO ACTION' WHEN 'r' THEN 'RESTRICT' WHEN 'c' THEN 'CASCADE'
        WHEN 'n' THEN 'SET NULL'  WHEN 'd' THEN 'SET DEFAULT' ELSE 'UNKNOWN'
      END AS upd_action,
      (SELECT string_agg(quote_ident(att.attname), ', ' ORDER BY u.ord)
         FROM unnest(c.conkey) WITH ORDINALITY AS u(attnum, ord)
         JOIN pg_attribute att ON att.attrelid = c.conrelid AND att.attnum = u.attnum
      ) AS child_cols
    FROM pg_constraint c
    JOIN pg_class cl_child ON cl_child.oid = c.conrelid
    JOIN pg_namespace ns_child ON ns_child.oid = cl_child.relnamespace
    JOIN pg_class cl_parent ON cl_parent.oid = c.confrelid
    JOIN pg_namespace ns_parent ON ns_parent.oid = cl_parent.relnamespace
    WHERE c.contype = 'f'
      AND ns_child.nspname = 'public'
      AND ns_parent.nspname NOT IN ('auth','storage','realtime','vault','supabase_functions')
  ) f
  -- Mesma regra de antes: FK com DELETE e UPDATE explicitos nao e' achado.
  WHERE f.confdeltype = 'a' OR f.confupdtype = 'a'
  ORDER BY 1, 2, 3;
$function$;

revoke all on function public.scan_fk_without_cascade_listar() from public;
grant execute on function public.scan_fk_without_cascade_listar() to authenticated, service_role;

-- 2) O scanner agrega: um alerta por gravidade.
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
BEGIN
  FOR rec IN
    SELECT
      t.severity,
      count(*)::int AS total,
      jsonb_agg(
        jsonb_build_object(
          'child_table',     t.child_table,
          'constraint_name', t.constraint_name,
          'parent',          t.parent,
          'delete_action',   t.delete_action,
          'update_action',   t.update_action,
          'suggested_sql',   t.suggested_sql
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

    IF EXISTS (
      SELECT 1 FROM public.system_alerts a
       WHERE a.metadata->>'dedup_key' = v_dedup_key
         AND a.created_at > now() - interval '7 days'
    ) THEN
      CONTINUE;
    END IF;

    INSERT INTO public.system_alerts (alert_type, severity, title, message, metadata)
    VALUES (
      'fk_missing_cascade',
      rec.severity,
      format('%s chaves estrangeiras sem politica de DELETE/UPDATE (%s)', rec.total, rec.severity),
      format('%s FK em public sem ON DELETE/ON UPDATE explicito, nivel %s. Risco de orfao e de exclusao travada. metadata.amostra traz as 20 primeiras com o ALTER TABLE sugerido; o SQL de diagnostico lista todas.',
             rec.total, rec.severity),
      jsonb_build_object(
        'dedup_key', v_dedup_key,
        'total', rec.total,
        'nivel', rec.severity,
        'amostra', coalesce(rec.amostra, '[]'::jsonb),
        'diagnostic_sql',
          format('SELECT * FROM public.scan_fk_without_cascade_listar() WHERE severity = %L;', rec.severity),
        'hint', 'Cada linha da amostra traz suggested_sql pronto. Rode um por vez, em migration, conferindo antes se CASCADE e o comportamento desejado para aquela tabela filha.'
      )
    );
    v_alerts_created := v_alerts_created + 1;
  END LOOP;

  RETURN v_alerts_created;
END;
$function$;

-- 3) Entra na rodada horaria (18 -> 19 scanners).
create or replace function public.run_all_health_scans()
returns uuid
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
DECLARE
  v_run_id       uuid := gen_random_uuid();
  v_started      timestamptz := clock_timestamp();
  v_scanner      text;
  v_scan_start   timestamptz;
  v_scan_ms      int;
  v_results      jsonb := '[]'::jsonb;
  v_ok           int := 0;
  v_failed       int := 0;
  v_err          text;
  v_scanners     text[] := ARRAY[
    'scan_deadlocks_and_conflicts',
    'scan_autovacuum_starvation',
    'scan_toast_bloat',
    'scan_xid_wraparound',
    'scan_replication_slots',
    'scan_invalid_and_duplicate_indexes',
    'scan_unused_indexes',
    'scan_unindexed_foreign_keys',
    'scan_sequence_exhaustion',
    'scan_long_running_transactions',
    'scan_lock_waits',
    'scan_schema_hygiene',
    'scan_stale_alerts',
    'scan_temp_files_spill',
    'scan_idle_in_transaction',
    'scan_slow_query_hotspots',
    'scan_connection_saturation',
    'scan_cache_hit_ratio',
    'scan_fk_without_cascade'
  ];
BEGIN
  INSERT INTO public.health_scan_runs (id, started_at, total_scanners)
    VALUES (v_run_id, v_started, array_length(v_scanners, 1));

  FOREACH v_scanner IN ARRAY v_scanners LOOP
    v_scan_start := clock_timestamp();
    BEGIN
      -- Executa; ignoramos o resultset (o efeito colateral é gravar alertas)
      EXECUTE format('SELECT count(*) FROM public.%I()', v_scanner);
      v_scan_ms := (EXTRACT(EPOCH FROM (clock_timestamp() - v_scan_start)) * 1000)::int;
      v_ok := v_ok + 1;
      v_results := v_results || jsonb_build_object(
        'scanner', v_scanner, 'ok', true, 'duration_ms', v_scan_ms
      );
    EXCEPTION WHEN OTHERS THEN
      v_scan_ms := (EXTRACT(EPOCH FROM (clock_timestamp() - v_scan_start)) * 1000)::int;
      v_failed := v_failed + 1;
      v_err := SQLERRM;
      v_results := v_results || jsonb_build_object(
        'scanner', v_scanner, 'ok', false, 'duration_ms', v_scan_ms, 'error', v_err
      );
    END;
  END LOOP;

  UPDATE public.health_scan_runs
     SET finished_at = clock_timestamp(),
         duration_ms = (EXTRACT(EPOCH FROM (clock_timestamp() - v_started)) * 1000)::int,
         ok_count    = v_ok,
         failed_count = v_failed,
         results     = v_results
   WHERE id = v_run_id;

  IF v_failed > 0 THEN
    INSERT INTO public.system_alerts (alert_type, severity, title, description, message, metadata)
    VALUES (
      'health_scan_failure',
      'CRITICAL',
      format('[CRITICAL] %s scanner(s) falharam no run %s', v_failed, v_run_id),
      format('%s de %s scanners falharam. Ver health_scan_runs.', v_failed, array_length(v_scanners,1)),
      format('%s/%s scanners falharam', v_failed, array_length(v_scanners,1)),
      jsonb_build_object('run_id', v_run_id, 'results', v_results)
    );
  END IF;

  RETURN v_run_id;
END;
$function$;

-- ============================================================================
-- PROVA: executa o scanner de verdade e reprova o apply se ele voltar a
-- despejar um alerta por FK, se a lista ficar vazia ou se nao entrou na rodada.
-- ============================================================================
do $prova$
declare
  v_itens    int;
  v_niveis   int;
  v_criados  int;
  v_abertos  int;
  v_no_array boolean;
begin
  select count(*), count(distinct l.severity)
    into v_itens, v_niveis
    from public.scan_fk_without_cascade_listar() l;

  if v_itens = 0 then
    raise exception 'PROVA FALHOU | scan_fk_without_cascade_listar() nao devolveu nenhuma FK';
  end if;

  select public.scan_fk_without_cascade() into v_criados;

  select count(*) into v_abertos
    from public.system_alerts
   where alert_type = 'fk_missing_cascade'
     and created_at > now() - interval '1 minute';

  select pg_get_functiondef(p.oid) like '%''scan_fk_without_cascade''%'
    into v_no_array
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'run_all_health_scans';

  if v_criados > 3 or v_abertos > 3 then
    raise exception 'PROVA FALHOU | o scanner criou % alertas (abertos agora: %); o teto e 3, um por gravidade',
      v_criados, v_abertos;
  end if;
  if not coalesce(v_no_array, false) then
    raise exception 'PROVA FALHOU | scan_fk_without_cascade nao entrou em run_all_health_scans';
  end if;

  raise notice 'PROVA OK | % FK em % niveis resumidas em % alerta(s)', v_itens, v_niveis, v_criados;
end $prova$;
