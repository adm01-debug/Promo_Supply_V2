-- ============================================================================
-- 1) Corrige 2 bugs reais de coluna/enum que faziam 2 funcoes de limpeza
--    quebrarem toda vez que fossem chamadas (por isso nunca foram agendadas
--    com seguranca).
-- 2) Agenda via pg_cron 10 funcoes de limpeza + 1 watchdog que existem no
--    banco, sao bem escritas, mas nunca tiveram cron -- medido em 10/12/2026
--    por acumulo sem limite: login_attempts e telemetry_logs crescendo sem
--    parar, bem alem da janela que a propria funcao diz manter.
-- 3) Liga scan_stale_statistics (testada, 0 falso-positivo) na rodada horaria
--    de run_all_health_scans(), seguindo o padrao de 20261206190000.
-- 4) Remove 7 funcoes confirmadas mortas (0 trigger, 0 event trigger, 0 outra
--    funcao, 0 policy, 0 view, 0 cron, 0 uso em src/ ou supabase/functions/
--    as cita -- checado nas 6 camadas de dependencia desta sessao):
--      archive_audit_logs_older_than / archive_telemetry_logs_older_than /
--      ensure_audit_logs_partition / ensure_telemetry_logs_partition
--        -> partition scheme nunca aplicado: audit_logs e telemetry_logs sao
--           tabela comum (relkind='r', relispartition=false, 0 linha em
--           pg_partitioned_table) -- chamar ensure_*_partition erraria.
--      get_failed_login_count -> superada por record_failed_login() +
--        account_lockouts (mecanismo de bloqueio ativo hoje).
--      xbz_cron_key_get -> _invoke_xbz_sync() inlina a mesma leitura de
--        vault.decrypted_secrets diretamente, nunca chama este helper.
--      tenants_in_my_group (plural) -> 0 citacao; o singular
--        tenant_in_my_group(tenant_id) e o usado em todo RLS do app.
--    get_my_organization() NAO entra aqui: e exigido por uma policy
--    RESTRICTIVE de category_strategies (ver 20261210000000).
--
-- Testado em producao: os 11 cleanups/watchdog + os 2 fixes rodaram sem erro
-- dentro de uma transacao revertida antes desta migration ser escrita.
-- Idempotente: CREATE OR REPLACE, unschedule antes de schedule, DROP FUNCTION
-- IF EXISTS. Termina com bloco DO que reprova o apply se algo nao ficou no
-- lugar.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Fix 1: cleanup_old_webhook_events referenciava webhook_events.received_at,
-- coluna que nao existe (a real e created_at) -- erraria toda vez que fosse
-- chamada.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cleanup_old_webhook_events()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE deleted integer;
BEGIN
  DELETE FROM public.webhook_events
   WHERE created_at < now() - INTERVAL '90 days';
  GET DIAGNOSTICS deleted = ROW_COUNT;
  RETURN deleted;
END;
$function$;

-- ---------------------------------------------------------------------------
-- Fix 2: cleanup_old_telemetry_logs comparava level <> 'ERROR' (maiusculo)
-- contra o enum log_level, cujo valor real e 'error' (minusculo) -- erraria
-- "invalid input value for enum log_level" toda vez que fosse chamada.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cleanup_old_telemetry_logs()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_deleted INTEGER;
BEGIN
  WITH d AS (
    DELETE FROM public.telemetry_logs
     WHERE created_at < now() - INTERVAL '30 days'
       AND level <> 'error'
    RETURNING 1
  ) SELECT COUNT(*) INTO v_deleted FROM d;
  RETURN v_deleted;
END;
$function$;

-- ---------------------------------------------------------------------------
-- Scanner: scan_stale_statistics entra na rodada horaria (21 -> 22).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.run_all_health_scans()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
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
    'scan_tables_without_pk',
    'scan_pagamento_xbz_pendente',
    'scan_stale_statistics'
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

-- ---------------------------------------------------------------------------
-- Cron: 10 cleanups diarios (fora de hora cheia, espalhados) + 1 watchdog a
-- cada 10min. unschedule antes de schedule para o arquivo poder rodar de novo
-- sem erro.
-- ---------------------------------------------------------------------------
DO $cron$
BEGIN
  PERFORM cron.unschedule('cleanup-login-attempts-daily');
  PERFORM cron.unschedule('cleanup-query-telemetry-daily');
  PERFORM cron.unschedule('cleanup-security-logs-daily');
  PERFORM cron.unschedule('cleanup-telemetry-logs-daily');
  PERFORM cron.unschedule('cleanup-wal-rate-snapshots-daily');
  PERFORM cron.unschedule('cleanup-webhook-events-daily');
  PERFORM cron.unschedule('cleanup-geo-access-logs-daily');
  PERFORM cron.unschedule('cleanup-deadlock-snapshots-daily');
  PERFORM cron.unschedule('cleanup-expired-challenges-daily');
  PERFORM cron.unschedule('cleanup-expired-password-resets-daily');
  PERFORM cron.unschedule('pg-activity-watchdog-10min');
EXCEPTION WHEN OTHERS THEN
  NULL;
END
$cron$;

SELECT cron.schedule('cleanup-login-attempts-daily',        '5 3 * * *',  'SELECT public.cleanup_old_login_attempts();');
SELECT cron.schedule('cleanup-query-telemetry-daily',        '10 3 * * *', 'SELECT public.cleanup_old_query_telemetry();');
SELECT cron.schedule('cleanup-security-logs-daily',          '15 3 * * *', 'SELECT public.cleanup_old_security_logs();');
SELECT cron.schedule('cleanup-telemetry-logs-daily',         '20 3 * * *', 'SELECT public.cleanup_old_telemetry_logs();');
SELECT cron.schedule('cleanup-wal-rate-snapshots-daily',     '25 3 * * *', 'SELECT public.cleanup_old_wal_rate_snapshots();');
SELECT cron.schedule('cleanup-webhook-events-daily',         '28 3 * * *', 'SELECT public.cleanup_old_webhook_events();');
SELECT cron.schedule('cleanup-geo-access-logs-daily',        '32 3 * * *', 'SELECT public.cleanup_old_geo_access_logs();');
SELECT cron.schedule('cleanup-deadlock-snapshots-daily',     '36 3 * * *', 'SELECT public.cleanup_deadlock_snapshots();');
SELECT cron.schedule('cleanup-expired-challenges-daily',     '2 3 * * *',  'SELECT public.cleanup_expired_challenges();');
SELECT cron.schedule('cleanup-expired-password-resets-daily','42 3 * * *', 'SELECT public.cleanup_expired_password_resets();');
SELECT cron.schedule('pg-activity-watchdog-10min',           '*/10 * * * *', 'SELECT public.pg_activity_watchdog();');

-- ---------------------------------------------------------------------------
-- Drop das 7 funcoes mortas (0 dependencia em qualquer camada checada).
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.archive_audit_logs_older_than(integer);
DROP FUNCTION IF EXISTS public.archive_telemetry_logs_older_than(integer);
DROP FUNCTION IF EXISTS public.ensure_audit_logs_partition(date);
DROP FUNCTION IF EXISTS public.ensure_telemetry_logs_partition(date);
DROP FUNCTION IF EXISTS public.get_failed_login_count(text, integer);
DROP FUNCTION IF EXISTS public.xbz_cron_key_get();
DROP FUNCTION IF EXISTS public.tenants_in_my_group();

-- ============================================================================
-- PROVA
-- ============================================================================
DO $prova$
DECLARE
  v_def       text;
  v_jobs_ativos int;
  v_mortas    int;
BEGIN
  SELECT pg_get_functiondef(oid) INTO v_def
    FROM pg_proc WHERE proname = 'cleanup_old_webhook_events' AND pronamespace = 'public'::regnamespace;
  IF v_def ILIKE '%received_at%' OR v_def NOT ILIKE '%created_at%' THEN
    RAISE EXCEPTION 'PROVA FALHOU | cleanup_old_webhook_events ainda referencia received_at';
  END IF;

  SELECT pg_get_functiondef(oid) INTO v_def
    FROM pg_proc WHERE proname = 'cleanup_old_telemetry_logs' AND pronamespace = 'public'::regnamespace;
  IF v_def LIKE '%''ERROR''%' THEN
    RAISE EXCEPTION 'PROVA FALHOU | cleanup_old_telemetry_logs ainda compara level <> ''ERROR'' (maiusculo)';
  END IF;

  SELECT pg_get_functiondef(oid) INTO v_def
    FROM pg_proc WHERE proname = 'run_all_health_scans' AND pronamespace = 'public'::regnamespace;
  IF v_def NOT ILIKE '%''scan_stale_statistics''%' THEN
    RAISE EXCEPTION 'PROVA FALHOU | scan_stale_statistics nao entrou em run_all_health_scans';
  END IF;

  SELECT count(*) INTO v_jobs_ativos
    FROM cron.job
   WHERE active AND jobname IN (
     'cleanup-login-attempts-daily','cleanup-query-telemetry-daily','cleanup-security-logs-daily',
     'cleanup-telemetry-logs-daily','cleanup-wal-rate-snapshots-daily','cleanup-webhook-events-daily',
     'cleanup-geo-access-logs-daily','cleanup-deadlock-snapshots-daily','cleanup-expired-challenges-daily',
     'cleanup-expired-password-resets-daily','pg-activity-watchdog-10min'
   );
  IF v_jobs_ativos <> 11 THEN
    RAISE EXCEPTION 'PROVA FALHOU | esperava 11 cron jobs ativos, achou %', v_jobs_ativos;
  END IF;

  SELECT count(*) INTO v_mortas
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname IN (
       'archive_audit_logs_older_than','archive_telemetry_logs_older_than',
       'ensure_audit_logs_partition','ensure_telemetry_logs_partition',
       'get_failed_login_count','xbz_cron_key_get','tenants_in_my_group'
     );
  IF v_mortas <> 0 THEN
    RAISE EXCEPTION 'PROVA FALHOU | % das 7 funcoes mortas ainda existem', v_mortas;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_my_organization' AND pronamespace = 'public'::regnamespace) THEN
    RAISE EXCEPTION 'PROVA FALHOU | get_my_organization foi dropada, mas nao deveria (exigida por policy RESTRICTIVE de category_strategies)';
  END IF;

  RAISE NOTICE 'PROVA OK | 2 fixes aplicados, 22 scanners na rodada horaria, 11 cron jobs ativos, 7 funcoes mortas removidas, get_my_organization intacta';
END
$prova$;
