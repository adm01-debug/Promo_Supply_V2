-- Fecha os 36 alertas health_scan_failure abertos em 20-21/12/2026 e impede
-- que a mesma coisa aconteca de novo.
--
-- Diagnostico (producao, 23/12):
--   run_all_health_scans() SO faz INSERT em system_alerts quando v_failed > 0.
--   Nao existe caminho de fechamento: quando o run seguinte volta a passar
--   23/23, o alerta anterior continua aberto para sempre.
--
--   Evidencia em health_scan_runs (ultimos 6 dias):
--     23 ok / 0 falhas  -> 108 runs (desde 17/12, continua rodando 72x/dia)
--     22 ok / 1 falha   ->  36 runs (20 e 21/12) = exatamente os 36 alertas
--     nenhum run da janela com failed_count > 1
--
--   A causa da falha (scan_stale_statistics com format('%.1f')) foi corrigida
--   pela PR #1320 em 21/12. O alerta de 21/12 nao fecha porque ninguem fecha.
--
-- Correcao:
--   1. run_all_health_scans() passa a fechar, no mesmo run que vai bem, todo
--      alerta health_scan_failure ainda aberto. E o mesmo padrao de
--      resolve_stale_system_error_alerts, que ja existe no projeto.
--   2. Fecha os 36 orfaos de 20-21/12 marcando resolved_by = NULL (foi o
--      proprio sistema, nao um humano) e resolution_note em metadata.

create or replace function public.run_all_health_scans()
returns uuid
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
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
$function$;

-- Fecha os 36 orfaos de 20-21/12 (causa ja corrigida pela PR #1320 em 21/12).
update public.system_alerts
   set resolved_at = clock_timestamp(),
       metadata    = coalesce(metadata, '{}'::jsonb)
                     || jsonb_build_object(
                          'resolution_note',
                          'fechado na migration 20261223140000: scan_stale_statistics corrigido pela PR #1320 em 21/12 e todos os runs desde entao passam 23/23',
                          'resolved_by_system', 'migration_20261223140000'
                        )
 where alert_type = 'health_scan_failure'
   and resolved_at is null;

do $$
declare
  v_restantes int;
begin
  select count(*) into v_restantes
    from public.system_alerts
   where alert_type = 'health_scan_failure'
     and resolved_at is null;
  if v_restantes <> 0 then
    raise exception 'restaram % alertas health_scan_failure abertos', v_restantes;
  end if;
  raise notice 'ok: 0 alertas health_scan_failure abertos';
end $$;
