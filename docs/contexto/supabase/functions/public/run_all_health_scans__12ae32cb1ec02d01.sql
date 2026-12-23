CREATE OR REPLACE FUNCTION public.run_all_health_scans()
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_run_id       uuid := gen_random_uuid();
  v_started      timestamptz := clock_timestamp();
  v_scanner      text;
  v_scan_start   timestamptz;
  v_scan_ms      int;
  v_results      jsonb := '[]'::jsonb;
  v_ok           int := 0;
  v_failed       int := 0;
  v_err          text;
  v_fechados     int := 0;
  v_scanners     text[] := array[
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
    'scan_tables_without_pk',
    'scan_pagamento_xbz_pendente',
    'scan_stale_statistics',
    'scan_table_growth'
  ];
begin
  insert into public.health_scan_runs (id, started_at, total_scanners)
    values (v_run_id, v_started, array_length(v_scanners, 1));

  foreach v_scanner in array v_scanners loop
    v_scan_start := clock_timestamp();
    begin
      execute format('select count(*) from public.%I()', v_scanner);
      v_scan_ms := (extract(epoch from (clock_timestamp() - v_scan_start)) * 1000)::int;
      v_ok := v_ok + 1;
      v_results := v_results || jsonb_build_object(
        'scanner', v_scanner, 'ok', true, 'ms', v_scan_ms
      );
    exception when others then
      v_scan_ms := (extract(epoch from (clock_timestamp() - v_scan_start)) * 1000)::int;
      v_failed := v_failed + 1;
      v_err := sqlerrm;
      v_results := v_results || jsonb_build_object(
        'scanner', v_scanner, 'ok', false, 'ms', v_scan_ms, 'error', v_err
      );
    end;
  end loop;

  update public.health_scan_runs
     set finished_at  = clock_timestamp(),
         ok_count     = v_ok,
         failed_count = v_failed,
         results      = v_results
   where id = v_run_id;

  if v_failed > 0 then
    insert into public.system_alerts (alert_type, severity, title, description, message, metadata)
    values (
      'health_scan_failure',
      'CRITICAL',
      format('[CRITICAL] %s scanner(s) falharam no run %s', v_failed, v_run_id),
      format('%s de %s scanners falharam. Ver health_scan_runs.', v_failed, array_length(v_scanners, 1)),
      format('%s/%s scanners falharam', v_failed, array_length(v_scanners, 1)),
      jsonb_build_object('run_id', v_run_id, 'results', v_results)
    );
  else
    -- Run limpo: fecha tudo que ficou aberto de runs anteriores.
    update public.system_alerts
       set resolved_at = clock_timestamp(),
           metadata    = coalesce(metadata, '{}'::jsonb)
                         || jsonb_build_object(
                              'resolution_note',
                              'fechado automaticamente: run ' || v_run_id || ' passou '
                              || v_ok || '/' || array_length(v_scanners, 1),
                              'resolved_by_run_id', v_run_id
                            )
     where alert_type = 'health_scan_failure'
       and resolved_at is null;
    get diagnostics v_fechados = row_count;
  end if;

  return v_run_id;
end;
$function$
