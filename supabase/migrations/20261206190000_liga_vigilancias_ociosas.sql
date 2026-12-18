-- ============================================================================
-- Liga duas vigilancias que existiam no banco e nunca rodavam.
--
-- Medido em producao 06/12/2026: 24 funcoes de scan gravam em
-- public.system_alerts e NAO estao em public.run_all_health_scans() nem tem
-- cron proprio -- codigo morto. Dessas, duas estao sas e com volume limitado:
--
--   scan_idle_in_transaction  -> sessao presa em transacao aberta. Ja tem
--                                guarda (NOT EXISTS ... status='open'), um
--                                alerta por pid.
--   scan_scan_runs_sla        -> cobra o SLA dos proprios scanners a partir de
--                                admin_scan_runs_sla_status() (3 scanners
--                                catalogados hoje, todos 'ok') e RESOLVE o
--                                alerta sozinho quando o scanner volta. Grava
--                                a propria linha em health_scan_runs, por isso
--                                ganha cron proprio em vez de entrar na rodada.
--
-- As outras 22 ficam de fora de proposito (medido chamando cada uma dentro de
-- transacao revertida):
--   - scan_fk_without_cascade abre 239 alertas numa unica execucao;
--   - scan_slow_query_hotspots e scan_tables_without_pk estao quebradas
--     (column "status" does not exist / column "entity_id" ... does not exist);
--   - scan_cache_hit_ratio e scan_connection_saturation tem duas assinaturas
--     cada uma, entao a chamada sem argumento e' ambigua;
--   - scan_table_bloat e scan_dangerous_statements montam o alert_type em
--     tempo de execucao ('table_bloat.<tabela>', 'dangerous_sql.<hash>'), o que
--     nunca casa com runbook na tela;
--   - scan_checkpoint_health, scan_wal_generation_rate e scan_replication_lag
--     nao tem guarda de repeticao: abririam um alerta novo por hora;
--   - scan_rollback_rate le o contador ACUMULADO de pg_stat_database (sem
--     delta): 1,734% desde o reset de 15/07/2026, ou seja MEDIUM fixo que
--     voltaria a cada hora sem nada de novo para investigar;
--   - o resto duplica scanner que ja roda (txid/xid, unindexed_fks,
--     duplicate_indexes, long_running_queries, blocking_locks, temp_file_usage).
--
-- Idempotente: CREATE OR REPLACE, unschedule antes do schedule. Termina com um
-- bloco DO que reprova o apply se algo nao ficou no lugar.
-- ============================================================================

-- 1) O scanner seguro entra na rodada horaria (14 -> 15).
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
    'scan_idle_in_transaction'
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

-- 2) O cobrador de SLA dos scanners ganha cron proprio (grava a propria linha
--    em health_scan_runs, entao nao entra na rodada).
do $cron$
begin
  perform cron.unschedule('scan-runs-sla-hourly');
exception when others then
  null;
end $cron$;

select cron.schedule(
  'scan-runs-sla-hourly',
  '47 * * * *',
  'SELECT public.scan_scan_runs_sla()'
);

-- ============================================================================
-- PROVA: reprova o apply se o scanner nao entrou na rodada ou se o cron
-- do cobrador de SLA nao ficou agendado e ativo.
-- ============================================================================
do $prova$
declare
  v_def   text;
  v_cron  boolean;
begin
  select pg_get_functiondef(p.oid) into v_def
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'run_all_health_scans';

  select exists (
    select 1 from cron.job where jobname = 'scan-runs-sla-hourly' and active
  ) into v_cron;

  if v_def not like '%''scan_idle_in_transaction''%' then
    raise exception 'PROVA FALHOU | scan_idle_in_transaction nao entrou em run_all_health_scans';
  end if;
  if not v_cron then
    raise exception 'PROVA FALHOU | cron scan-runs-sla-hourly ausente ou inativo';
  end if;

  raise notice 'PROVA OK | 15 scanners na rodada horaria e cobrador de SLA agendado';
end $prova$;
