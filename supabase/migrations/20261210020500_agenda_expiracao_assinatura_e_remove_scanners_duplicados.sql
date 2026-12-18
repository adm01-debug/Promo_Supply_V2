-- ============================================================================
-- Fecha o restante do inventario de funcoes public sem leitor, cruzando
-- agora TODAS as 7 camadas (trigger, event trigger, cron, policy, view,
-- outra funcao via regex, dispatch dinamico de run_all_health_scans) contra
-- as ~400 funcoes de public -- nao so os candidatos ja investigados antes.
--
-- 86 funcoes nao bateram em nenhuma das 6 camadas estaticas. Dessas, 22 sao
-- scan_* ja na v_scanners[] de run_all_health_scans() (chamadas via EXECUTE
-- format dinamico, invisivel a regex de texto -- mesmo blind spot ja
-- documentado nesta sessao); 42 sao chamadas por .rpc() do app, confirmado
-- por grep em src/+supabase/functions/. Sobraram 22 genuinamente sem
-- chamador, 2 ja reportados para o dono (has_permission, RBAC duplo;
-- hook_password_verification_attempt, Auth Hook) e `log_audit_event`
-- (ja reportado, bypassado por insert direto).
--
-- 1) scan_table_growth -> achado novo: scanner completo (snapshot de
--    tamanho de tabela + alerta de crescimento anomalo), 0 linha em
--    table_size_snapshots (nunca rodou), nao e duplicata de nada na
--    rodada horaria (nenhum outro scanner mede delta de tamanho ao longo
--    do tempo). Entra na rodada (22 -> 23 scanners).
--
-- 2) expirar_solicitacoes_assinatura -> achado novo: fecha signature_requests
--    pendentes vencidas (status='expired'), nunca teve cron. 0 linha hoje
--    (feature de assinatura ainda sem uso real), mas protege contra
--    acumulo quando o fluxo (assinar_documento, usado pelo app) comecar a
--    gerar linhas. Ganha cron diario.
--
-- 3) Drop das 15 confirmadas mortas/duplicadas (0 trigger, 0 event trigger,
--    0 cron, 0 policy, 0 view, 0 outra funcao -- a unica citacao textual de
--    'cleanup_health_scan_runs' e um literal de string dentro do catalogo
--    de teste de simulate_scan_sla_loop, nao uma chamada):
--      cleanup_health_scan_runs / cleanup_old_rate_limit_logs -> superadas
--        por cron inline ja ativo (cleanup-health-scan-runs,
--        cleanup-rate-limit-logs), documentado em 20261206190000.
--      get_cron_job_staleness -> duplicaria, com limiar diferente (24h/48h
--        fixo), o mecanismo real de saude de cron: CronHeartbeatsPanel.tsx
--        le cron_heartbeats + system_alerts escritos por cron_watchdog(),
--        que usa o schedule real do job. Ligar esta funcao na UI criaria
--        dois numeros de "atraso" divergentes para o mesmo job.
--      scan_blocking_locks / scan_txid_wraparound / scan_duplicate_indexes /
--      scan_long_running_queries / scan_unindexed_fks -> duplicam scanner
--        que ja roda na rodada horaria (scan_lock_waits, scan_xid_wraparound,
--        scan_invalid_and_duplicate_indexes, scan_long_running_transactions,
--        scan_unindexed_foreign_keys), confirmado lendo os dois pares
--        (scan_txid_wraparound vs scan_xid_wraparound: mesmo proposito,
--        a segunda e mais completa -- cobre tabela E banco, varias
--        severidades -- e e a que esta no array).
--      scan_dangerous_statements / scan_table_bloat -> alert_type montado em
--        tempo de execucao (hash da query / nome da tabela), nunca bate com
--        runbook fixo na tela -- documentado em 20261206190000.
--      scan_checkpoint_health / scan_replication_lag / scan_wal_generation_rate
--        -> sem guarda de repeticao (dedupe por severidade/4h ou nenhum),
--        abririam alerta novo a cada chamada -- documentado em 20261206190000.
--      scan_rollback_rate -> le o contador ACUMULADO de pg_stat_database sem
--        delta -- documentado em 20261206190000.
--      scan_temp_file_usage -> mesmo proposito de scan_temp_files_spill (ja
--        na rodada), tabela de snapshot propria (temp_file_snapshots)
--        tambem nunca populada.
--
-- Nao dropamos has_permission/get_user_role (RBAC duplo, decisao do dono),
-- hook_password_verification_attempt (Auth Hook, decisao do dono) nem
-- log_audit_event (wrapper real, so sem chamador direto hoje -- apagar
-- perderia o mascaramento de dado sensivel que ele oferece).
--
-- Idempotente: CREATE OR REPLACE, unschedule antes de schedule, DROP
-- FUNCTION IF EXISTS. Termina com bloco DO que reprova o apply.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) scan_table_growth entra na rodada horaria (22 -> 23).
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
    'scan_stale_statistics',
    'scan_table_growth'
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
-- 2) Cron diario para expirar_solicitacoes_assinatura.
-- ---------------------------------------------------------------------------
DO $cron$
BEGIN
  PERFORM cron.unschedule('expirar-solicitacoes-assinatura-daily');
EXCEPTION WHEN OTHERS THEN
  NULL;
END
$cron$;

SELECT cron.schedule('expirar-solicitacoes-assinatura-daily', '38 3 * * *', 'SELECT public.expirar_solicitacoes_assinatura();');

-- ---------------------------------------------------------------------------
-- 3) Drop das 15 funcoes mortas/duplicadas.
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.cleanup_health_scan_runs();
DROP FUNCTION IF EXISTS public.cleanup_old_rate_limit_logs();
DROP FUNCTION IF EXISTS public.get_cron_job_staleness();
DROP FUNCTION IF EXISTS public.scan_blocking_locks();
DROP FUNCTION IF EXISTS public.scan_checkpoint_health(numeric, numeric, numeric, numeric, numeric);
DROP FUNCTION IF EXISTS public.scan_dangerous_statements();
DROP FUNCTION IF EXISTS public.scan_duplicate_indexes();
DROP FUNCTION IF EXISTS public.scan_long_running_queries();
DROP FUNCTION IF EXISTS public.scan_replication_lag(integer, integer);
DROP FUNCTION IF EXISTS public.scan_rollback_rate();
DROP FUNCTION IF EXISTS public.scan_table_bloat(numeric, bigint);
DROP FUNCTION IF EXISTS public.scan_temp_file_usage(numeric, numeric, numeric, numeric);
DROP FUNCTION IF EXISTS public.scan_txid_wraparound();
DROP FUNCTION IF EXISTS public.scan_unindexed_fks();
DROP FUNCTION IF EXISTS public.scan_wal_generation_rate(numeric, numeric, numeric);

-- ============================================================================
-- PROVA
-- ============================================================================
DO $prova$
DECLARE
  v_def        text;
  v_cron_ativo boolean;
  v_mortas     int;
BEGIN
  SELECT pg_get_functiondef(oid) INTO v_def
    FROM pg_proc WHERE proname = 'run_all_health_scans' AND pronamespace = 'public'::regnamespace;
  IF v_def NOT ILIKE '%''scan_table_growth''%' THEN
    RAISE EXCEPTION 'PROVA FALHOU | scan_table_growth nao entrou em run_all_health_scans';
  END IF;

  SELECT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'expirar-solicitacoes-assinatura-daily' AND active)
    INTO v_cron_ativo;
  IF NOT v_cron_ativo THEN
    RAISE EXCEPTION 'PROVA FALHOU | cron expirar-solicitacoes-assinatura-daily ausente ou inativo';
  END IF;

  SELECT count(*) INTO v_mortas
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname IN (
       'cleanup_health_scan_runs','cleanup_old_rate_limit_logs','get_cron_job_staleness',
       'scan_blocking_locks','scan_checkpoint_health','scan_dangerous_statements','scan_duplicate_indexes',
       'scan_long_running_queries','scan_replication_lag','scan_rollback_rate','scan_table_bloat',
       'scan_temp_file_usage','scan_txid_wraparound','scan_unindexed_fks','scan_wal_generation_rate'
     );
  IF v_mortas <> 0 THEN
    RAISE EXCEPTION 'PROVA FALHOU | % das 15 funcoes mortas ainda existem', v_mortas;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'has_permission' AND pronamespace = 'public'::regnamespace) THEN
    RAISE EXCEPTION 'PROVA FALHOU | has_permission foi dropada, mas nao deveria (RBAC duplo e decisao do dono)';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'log_audit_event' AND pronamespace = 'public'::regnamespace) THEN
    RAISE EXCEPTION 'PROVA FALHOU | log_audit_event foi dropada, mas nao deveria';
  END IF;

  RAISE NOTICE 'PROVA OK | 23 scanners na rodada horaria, cron de expiracao de assinatura ativo, 15 funcoes mortas removidas, has_permission/log_audit_event intactas';
END
$prova$;
