-- ============================================================================
-- Rollback de 20261209140000_alerta_que_vira_obsoleto_fecha_sozinho.
--
-- Volta scan_temp_files_spill ao corpo de 20261206200000 (dedupe com janela de
-- 1 hora, sem fechamento), remove scan_pagamento_xbz_pendente de
-- run_all_health_scans e dropa a funcao nova.
--
-- Reabre os alertas que esta migration fechou automaticamente: eles estavam
-- abertos antes do apply e o rollback tem de devolver o estado anterior, mesmo
-- que esse estado seja o defeito. Identificados pelos dois textos exatos de
-- metadata.auto_resolved_reason gravados pela migration.
--
-- Idempotente.
-- ============================================================================

update public.system_alerts
   set resolved_at = null,
       metadata = metadata - 'auto_resolved_at' - 'auto_resolved_reason'
 where resolved_at is not null
   and metadata->>'auto_resolved_reason' in (
     'spill cessou: o scanner voltou a medir e o banco nao derramou mais arquivo temporario',
     'pedido ausente do espelho da XBZ',
     'pedido deixou de estar pago na XBZ',
     'lote de debito efetivado na XBZ (status 3): a pendencia 2 -> 3 terminou'
   );

create or replace function public.scan_temp_files_spill()
returns table(datname text, delta_files bigint, delta_bytes bigint, severity text)
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
DECLARE
  rec RECORD;
  v_sev text;
  v_dedupe_key text;
BEGIN
  INSERT INTO public.temp_file_snapshots(datname, temp_files, temp_bytes, stats_reset)
  SELECT d.datname, d.temp_files, d.temp_bytes, d.stats_reset
  FROM pg_stat_database d
  WHERE d.datname = current_database();

  FOR rec IN
    WITH curr AS (
      SELECT s.datname, s.temp_files, s.temp_bytes, s.stats_reset, s.captured_at
        FROM public.temp_file_snapshots s
       WHERE s.datname = current_database()
       ORDER BY s.captured_at DESC LIMIT 1
    ),
    prev AS (
      SELECT s.datname, s.temp_files, s.temp_bytes, s.stats_reset, s.captured_at
        FROM public.temp_file_snapshots s
       WHERE s.datname = current_database()
         AND s.captured_at <= now() - interval '10 minutes'
         AND s.captured_at >= now() - interval '3 hours'
       ORDER BY s.captured_at DESC LIMIT 1
    )
    SELECT
      curr.datname,
      (curr.temp_files - prev.temp_files) AS d_files,
      (curr.temp_bytes - prev.temp_bytes) AS d_bytes,
      curr.stats_reset = prev.stats_reset AS same_reset
    FROM curr, prev
  LOOP
    IF NOT rec.same_reset OR rec.d_bytes IS NULL OR rec.d_bytes <= 0 THEN
      CONTINUE;
    END IF;

    v_sev := CASE
      WHEN rec.d_bytes >= 10::bigint*1024*1024*1024 THEN 'CRITICAL'
      WHEN rec.d_bytes >= 1024*1024*1024    THEN 'HIGH'
      WHEN rec.d_bytes >= 100*1024*1024     THEN 'MEDIUM'
      ELSE NULL
    END;

    CONTINUE WHEN v_sev IS NULL;

    v_dedupe_key := 'temp_spill:' || rec.datname;

    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE (metadata->>'dedupe_key') = v_dedupe_key
        AND resolved_at IS NULL
        AND created_at > now() - interval '1 hour'
    ) THEN
      INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata)
      VALUES (
        'temp_file_spill',
        v_sev,
        format('Spill em disco: %s em %s arquivos', pg_size_pretty(rec.d_bytes), rec.d_files),
        format('Banco %s derramou %s (%s arquivos) na ultima hora. Provavel falta de work_mem em sorts/hash joins.',
               rec.datname, pg_size_pretty(rec.d_bytes), rec.d_files),
        jsonb_build_object(
          'dedupe_key', v_dedupe_key,
          'delta_files', rec.d_files,
          'delta_bytes', rec.d_bytes,
          'diagnostic_sql',
            'SELECT query, calls, temp_blks_read, temp_blks_written FROM pg_stat_statements ORDER BY temp_blks_written DESC LIMIT 20;',
          'hint', 'Aumente work_mem por sessao (SET LOCAL work_mem) nas queries pesadas, ou crie indices para eliminar sorts/hashes grandes.'
        )
      );
    END IF;

    datname := rec.datname;
    delta_files := rec.d_files;
    delta_bytes := rec.d_bytes;
    severity := v_sev;
    RETURN NEXT;
  END LOOP;
END;
$function$;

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
    'scan_fk_without_cascade',
    'scan_tables_without_pk'
  ];
BEGIN
  INSERT INTO public.health_scan_runs (id, started_at, total_scanners)
    VALUES (v_run_id, v_started, array_length(v_scanners, 1));

  FOREACH v_scanner IN ARRAY v_scanners LOOP
    v_scan_start := clock_timestamp();
    BEGIN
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

drop function if exists public.scan_pagamento_xbz_pendente();

do $reversao$
declare
  v_def text;
  v_ok  boolean := true;
begin
  select pg_get_functiondef(p.oid) into v_def
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'run_all_health_scans';
  if v_def like '%scan_pagamento_xbz_pendente%' then
    v_ok := false;
  end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname = 'public' and p.proname = 'scan_pagamento_xbz_pendente') then
    v_ok := false;
  end if;
  if not v_ok then
    raise exception 'REVERSAO FALHOU | scan_pagamento_xbz_pendente ainda ativa';
  end if;
  raise notice 'reversao ok: scanners restaurados, alertas reabertos';
end;
$reversao$;