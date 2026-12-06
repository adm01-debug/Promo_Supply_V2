-- ============================================================================
-- public.scan_slow_query_hotspots() volta a funcionar e entra na rodada.
--
-- Mesma causa raiz da 20261206200000 (#846): a funcao cita a coluna "status"
-- de public.system_alerts, que nao existe (aberto e' resolved_at IS NULL), na
-- guarda NOT EXISTS e na lista de colunas do INSERT. Medido em producao
-- 06/12/2026 chamando a funcao: "column \"status\" does not exist". Ela nunca
-- estava na rodada de public.run_all_health_scans() nem tinha cron, entao o
-- defeito nunca apareceu.
--
-- Depois da correcao, pre-flight em transacao revertida: 1 linha, 1 alerta
-- MEDIUM gravado. A unica query que passa pelos filtros hoje e'
--
--   queryid -7726440967385220442 | 130 chamadas | media 775 ms | total 101 s
--   SELECT name FROM pg_timezone_names
--
-- que e' funcao de catalogo lenta por natureza, chamada pelo painel do
-- Supabase, e nao uma consulta do produto: abriria um MEDIUM a cada 6 horas
-- sem nada para o negocio fazer. Por isso a unica mudanca de criterio e'
-- excluir pg_timezone_names por nome; os limites (>= 50 chamadas, >= 500 ms de
-- media, 20 por rodada, dedupe de 6 horas) ficam como estavam.
--
-- Idempotente: CREATE OR REPLACE. Termina com bloco DO que chama a funcao de
-- verdade e reprova o apply se algo nao ficou no lugar.
-- ============================================================================

-- 1) A funcao: "aberto" por resolved_at e sem o ruido do catalogo.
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
BEGIN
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

    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE (metadata->>'dedupe_key') = v_dedupe_key
        AND resolved_at IS NULL
        AND created_at > now() - interval '6 hours'
    ) THEN
      INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata)
      VALUES (
        'slow_query_hotspot',
        v_sev,
        format('Query queryid=%s média %sms em %s execuções',
               rec.queryid, round(rec.mean_ms), rec.calls),
        format('Snippet: %s | stddev=%sms total=%ss rows_avg=%s',
               rec.query_snippet, round(rec.stddev_ms), round(rec.total_ms/1000), rec.rows_avg),
        jsonb_build_object(
          'dedupe_key', v_dedupe_key,
          'queryid', rec.queryid,
          'mean_ms', rec.mean_ms,
          'stddev_ms', rec.stddev_ms,
          'calls', rec.calls,
          'total_ms', rec.total_ms,
          'diagnostic_sql',
            'SELECT query FROM extensions.pg_stat_statements WHERE queryid = ' || rec.queryid || ';',
          'fix_hint_sql',
            'EXPLAIN (ANALYZE, BUFFERS) <cole a query do diagnostic_sql aqui>;',
          'hint', 'Analise plano com EXPLAIN. Provavel Seq Scan em coluna sem indice, JOIN sem indice ou sort estourando work_mem.'
        )
      );
    END IF;

    queryid := rec.queryid;
    mean_ms := rec.mean_ms;
    calls := rec.calls;
    severity := v_sev;
    RETURN NEXT;
  END LOOP;
END;
$function$;

-- 2) Entra na rodada horaria (15 -> 16).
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
    'scan_slow_query_hotspots'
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
-- PROVA: a funcao nao pode mais citar "status", tem de excluir pg_timezone_names,
-- tem de estar na rodada e tem de executar sem erro.
-- ============================================================================
do $prova$
declare
  v_fn   text;
  v_run  text;
  v_n    int;
begin
  select pg_get_functiondef(p.oid) into v_fn
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'scan_slow_query_hotspots';

  select pg_get_functiondef(p.oid) into v_run
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'run_all_health_scans';

  if v_fn like '%status%' then
    raise exception 'PROVA FALHOU | scan_slow_query_hotspots ainda cita status';
  end if;
  if v_fn not like '%pg_timezone_names%' then
    raise exception 'PROVA FALHOU | o filtro de pg_timezone_names nao ficou na funcao';
  end if;
  if v_run not like '%''scan_slow_query_hotspots''%' then
    raise exception 'PROVA FALHOU | scan_slow_query_hotspots nao entrou em run_all_health_scans';
  end if;

  select count(*) into v_n from public.scan_slow_query_hotspots();

  raise notice 'PROVA OK | funcao executou e devolveu % linha(s); 16 scanners na rodada', v_n;
end $prova$;
