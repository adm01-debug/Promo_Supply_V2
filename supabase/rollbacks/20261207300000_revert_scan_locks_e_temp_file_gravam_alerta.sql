-- ============================================================================
-- Rollback de 20261207300000_scan_locks_e_temp_file_gravam_alerta.sql
--
-- Devolve scan_blocking_locks() e scan_temp_file_usage(...) ao corpo do snapshot
-- de 07/12/2026 (migrations 20260713105330 e 20260712192153). ATENCAO: esse
-- corpo cita as colunas inexistentes system_alerts.status e system_alerts.entity_id,
-- entao as duas voltam a falhar com 'column "..." does not exist' no primeiro
-- alerta de verdade (scan_temp_file_usage ainda tem format('%.2f'), invalido).
-- Hoje nenhuma e' chamada (fora de run_all_health_scans e do
-- cron), por isso o rollback nao muda nada em producao. Assinatura, SECURITY
-- DEFINER, search_path e grants sao os mesmos; CREATE OR REPLACE preserva o ACL.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.scan_blocking_locks()
 RETURNS TABLE(blocker_pid integer, blocked_count integer, wait_seconds numeric, severity text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  rec RECORD;
  v_sev text;
  v_dedupe_key text;
BEGIN
  FOR rec IN
    WITH blocked AS (
      SELECT
        a.pid AS blocked_pid,
        unnest(pg_blocking_pids(a.pid)) AS blocker_pid,
        EXTRACT(EPOCH FROM (now() - a.xact_start)) AS wait_s,
        a.query AS blocked_query
      FROM pg_stat_activity a
      WHERE a.wait_event_type = 'Lock'
        AND a.pid <> pg_backend_pid()
        AND a.state = 'active'
    )
    SELECT
      b.blocker_pid,
      COUNT(*)::int AS blocked_cnt,
      MAX(b.wait_s)::numeric AS max_wait,
      COALESCE(bl.query, '<idle>') AS blocker_query,
      COALESCE(bl.usename, 'unknown') AS blocker_user,
      COALESCE(bl.application_name, '') AS blocker_app,
      COALESCE(EXTRACT(EPOCH FROM (now() - bl.xact_start))::numeric, 0) AS blocker_xact_age
    FROM blocked b
    LEFT JOIN pg_stat_activity bl ON bl.pid = b.blocker_pid
    WHERE bl.backend_type IS DISTINCT FROM 'autovacuum worker'
    GROUP BY b.blocker_pid, bl.query, bl.usename, bl.application_name, bl.xact_start
    HAVING MAX(b.wait_s) >= 30
  LOOP
    v_sev := CASE
      WHEN rec.max_wait >= 300 THEN 'CRITICAL'
      WHEN rec.max_wait >= 120 THEN 'HIGH'
      ELSE 'MEDIUM'
    END;

    v_dedupe_key := 'blocking_lock:' || rec.blocker_pid::text;

    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE (metadata->>'dedupe_key') = v_dedupe_key
        AND status = 'open'
        AND created_at > now() - interval '15 minutes'
    ) THEN
      INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata, status)
      VALUES (
        'blocking_lock',
        v_sev,
        format('Sessão %s bloqueia %s conexão(ões) há %ss', rec.blocker_pid, rec.blocked_cnt, round(rec.max_wait)),
        format('Blocker: user=%s app=%s xact_age=%ss query=%s',
               rec.blocker_user, rec.blocker_app, round(rec.blocker_xact_age),
               left(rec.blocker_query, 500)),
        jsonb_build_object(
          'dedupe_key', v_dedupe_key,
          'blocker_pid', rec.blocker_pid,
          'blocked_count', rec.blocked_cnt,
          'wait_seconds', rec.max_wait,
          'diagnostic_sql',
            'SELECT pid, state, wait_event_type, wait_event, xact_start, query FROM pg_stat_activity WHERE pid = ' || rec.blocker_pid || ';',
          'fix_sql_cancel', 'SELECT pg_cancel_backend(' || rec.blocker_pid || ');',
          'fix_sql_terminate', 'SELECT pg_terminate_backend(' || rec.blocker_pid || ');',
          'hint', 'Cancele antes de terminar. Investigue transações longas/idle-in-transaction do app.'
        ),
        'open'
      );
    END IF;

    blocker_pid := rec.blocker_pid;
    blocked_count := rec.blocked_cnt;
    wait_seconds := rec.max_wait;
    severity := v_sev;
    RETURN NEXT;
  END LOOP;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.scan_temp_file_usage(warn_mb_per_min numeric DEFAULT 10, crit_mb_per_min numeric DEFAULT 100, warn_files_per_min numeric DEFAULT 5, crit_files_per_min numeric DEFAULT 30)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_now timestamptz := now();
  v_datname text := current_database();
  v_curr record;
  v_prev record;
  v_delta_seconds numeric;
  v_mb_per_min numeric;
  v_files_per_min numeric;
  v_severity text;
  v_dedupe interval := interval '24 hours';
BEGIN
  -- Retenção 24h
  DELETE FROM public.temp_file_snapshots WHERE captured_at < v_now - interval '24 hours';

  -- Snapshot atual
  SELECT temp_files, temp_bytes, stats_reset
    INTO v_curr
    FROM pg_stat_database
   WHERE datname = v_datname;

  IF v_curr IS NULL THEN RETURN; END IF;

  INSERT INTO public.temp_file_snapshots (captured_at, datname, temp_files, temp_bytes, stats_reset)
  VALUES (v_now, v_datname, v_curr.temp_files, v_curr.temp_bytes, v_curr.stats_reset);

  -- Baseline: snapshot anterior mais recente
  SELECT captured_at, temp_files, temp_bytes, stats_reset
    INTO v_prev
    FROM public.temp_file_snapshots
   WHERE datname = v_datname AND captured_at < v_now
   ORDER BY captured_at DESC
   LIMIT 1;

  IF v_prev IS NULL THEN RETURN; END IF;
  IF v_prev.stats_reset IS DISTINCT FROM v_curr.stats_reset THEN RETURN; END IF;

  v_delta_seconds := GREATEST(EXTRACT(EPOCH FROM (v_now - v_prev.captured_at)), 1);
  v_mb_per_min := ((v_curr.temp_bytes - v_prev.temp_bytes)::numeric / 1024 / 1024) / (v_delta_seconds / 60.0);
  v_files_per_min := ((v_curr.temp_files - v_prev.temp_files)::numeric) / (v_delta_seconds / 60.0);

  IF v_mb_per_min < 0 OR v_files_per_min < 0 THEN RETURN; END IF;

  v_severity := CASE
    WHEN v_mb_per_min >= crit_mb_per_min OR v_files_per_min >= crit_files_per_min THEN 'CRITICAL'
    WHEN v_mb_per_min >= warn_mb_per_min OR v_files_per_min >= warn_files_per_min THEN 'HIGH'
    ELSE NULL
  END;

  IF v_severity IS NULL THEN RETURN; END IF;

  -- Dedupe 24h
  IF EXISTS (
    SELECT 1 FROM public.system_alerts
    WHERE alert_type = 'db_temp_file_spill'
      AND entity_id = v_datname
      AND created_at > v_now - v_dedupe
  ) THEN RETURN; END IF;

  INSERT INTO public.system_alerts (alert_type, severity, message, metadata, entity_id)
  VALUES (
    'db_temp_file_spill',
    v_severity,
    format('Temp file spill em %s: %.2f MB/min, %.2f arquivos/min (work_mem possivelmente insuficiente)',
           v_datname, v_mb_per_min, v_files_per_min),
    jsonb_build_object(
      'datname', v_datname,
      'mb_per_min', round(v_mb_per_min, 2),
      'files_per_min', round(v_files_per_min, 2),
      'delta_seconds', v_delta_seconds,
      'temp_bytes_delta', v_curr.temp_bytes - v_prev.temp_bytes,
      'temp_files_delta', v_curr.temp_files - v_prev.temp_files,
      'diagnostic_sql',
        'SELECT query, calls, temp_blks_read, temp_blks_written FROM pg_stat_statements ORDER BY temp_blks_written DESC LIMIT 20;',
      'suggested_action',
        'Investigar top consumers em pg_stat_statements. Considerar aumentar work_mem (sessão/role) para queries pesadas ou adicionar índice para eliminar sort.',
      'wave', 14
    ),
    v_datname
  );
END;
$function$
;
