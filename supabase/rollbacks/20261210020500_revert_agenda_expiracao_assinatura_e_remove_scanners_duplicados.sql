-- Rollback de 20261210020500_agenda_expiracao_assinatura_e_remove_scanners_duplicados.sql
--
-- Desagenda o cron novo, tira scan_table_growth da rodada horaria (volta
-- para os 22 scanners de 20261210013700) e recria as 15 funcoes dropadas,
-- exatamente como estavam em producao em 10/12/2026.

BEGIN;

DO $cron$
BEGIN
  PERFORM cron.unschedule('expirar-solicitacoes-assinatura-daily');
EXCEPTION WHEN OTHERS THEN
  NULL;
END
$cron$;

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

CREATE OR REPLACE FUNCTION public.cleanup_health_scan_runs()
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  DELETE FROM public.health_scan_runs WHERE started_at < now() - interval '30 days';
$function$;

CREATE OR REPLACE FUNCTION public.cleanup_old_rate_limit_logs()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_deleted INTEGER;
BEGIN
  WITH d AS (
    DELETE FROM public.rate_limit_logs
     WHERE created_at < now() - INTERVAL '30 days'
    RETURNING 1
  ) SELECT COUNT(*) INTO v_deleted FROM d;
  RETURN v_deleted;
END; $function$;

CREATE OR REPLACE FUNCTION public.get_cron_job_staleness()
 RETURNS TABLE(jobid bigint, jobname text, schedule text, active boolean, last_run_at timestamp with time zone, last_status text, hours_since_last_run numeric, health text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'cron'
AS $function$
  SELECT
    j.jobid,
    j.jobname,
    j.schedule,
    j.active,
    latest.last_run_at,
    latest.status,
    EXTRACT(EPOCH FROM (now() - latest.last_run_at)) / 3600.0,
    CASE
      WHEN latest.last_run_at IS NULL                       THEN 'never_ran'
      WHEN now() - latest.last_run_at > interval '48 hours' THEN 'critical'
      WHEN now() - latest.last_run_at > interval '24 hours' THEN 'warning'
      ELSE 'healthy'
    END
  FROM cron.job j
  LEFT JOIN LATERAL (
    SELECT start_time AS last_run_at, status
    FROM cron.job_run_details d
    WHERE d.jobid = j.jobid
    ORDER BY start_time DESC
    LIMIT 1
  ) latest ON true
  WHERE public.has_role(auth.uid(), 'admin');
$function$;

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
        AND resolved_at IS NULL
        AND created_at > now() - interval '15 minutes'
    ) THEN
      INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata)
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
        )
      );
    END IF;

    blocker_pid := rec.blocker_pid;
    blocked_count := rec.blocked_cnt;
    wait_seconds := rec.max_wait;
    severity := v_sev;
    RETURN NEXT;
  END LOOP;
END;
$function$;

CREATE OR REPLACE FUNCTION public.scan_checkpoint_health(warn_requested_pct numeric DEFAULT 25, crit_requested_pct numeric DEFAULT 50, warn_ckpt_per_min numeric DEFAULT 0.4, crit_ckpt_per_min numeric DEFAULT 1.0, warn_maxwritten_rate numeric DEFAULT 1.0)
 RETURNS TABLE(severity text, requested_pct numeric, ckpt_per_min numeric, maxwritten_per_min numeric, avg_write_ms numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_c            record;
  v_b            record;
  v_prev         record;
  v_delta_secs   numeric;
  v_dt_timed     bigint;
  v_dt_req       bigint;
  v_dt_total     bigint;
  v_req_pct      numeric := 0;
  v_ckpt_pm      numeric := 0;
  v_dt_mw        bigint;
  v_mw_pm        numeric := 0;
  v_dt_wtime     double precision;
  v_avg_write    numeric := 0;
  v_severity     text := 'OK';
  v_reasons      text[] := ARRAY[]::text[];
  v_suggestions  text[] := ARRAY[]::text[];
BEGIN
  SELECT * INTO v_c FROM pg_stat_checkpointer;
  SELECT * INTO v_b FROM pg_stat_bgwriter;

  INSERT INTO public.checkpoint_snapshots(
    num_timed, num_requested, write_time_ms, sync_time_ms, buffers_written,
    bgw_buffers_clean, bgw_maxwritten, bgw_buffers_alloc,
    ckpt_stats_reset, bgw_stats_reset
  ) VALUES (
    v_c.num_timed, v_c.num_requested, v_c.write_time, v_c.sync_time, v_c.buffers_written,
    v_b.buffers_clean, v_b.maxwritten_clean, v_b.buffers_alloc,
    v_c.stats_reset, v_b.stats_reset
  );

  SELECT * INTO v_prev
  FROM public.checkpoint_snapshots
  WHERE captured_at < now() - interval '30 seconds'
  ORDER BY captured_at DESC
  LIMIT 1;

  IF v_prev IS NULL THEN
    RETURN QUERY SELECT 'OK'::text, 0::numeric, 0::numeric, 0::numeric, 0::numeric;
    RETURN;
  END IF;

  IF v_prev.ckpt_stats_reset IS DISTINCT FROM v_c.stats_reset
     OR v_prev.bgw_stats_reset IS DISTINCT FROM v_b.stats_reset THEN
    RETURN QUERY SELECT 'OK'::text, 0::numeric, 0::numeric, 0::numeric, 0::numeric;
    RETURN;
  END IF;

  v_delta_secs := GREATEST(EXTRACT(EPOCH FROM (now() - v_prev.captured_at))::numeric, 1);
  v_dt_timed := v_c.num_timed     - v_prev.num_timed;
  v_dt_req   := v_c.num_requested - v_prev.num_requested;
  v_dt_total := v_dt_timed + v_dt_req;
  v_dt_mw    := v_b.maxwritten_clean - v_prev.bgw_maxwritten;
  v_dt_wtime := v_c.write_time - v_prev.write_time_ms;

  IF v_dt_total > 0 THEN
    v_req_pct   := round((v_dt_req::numeric / v_dt_total) * 100, 2);
    v_ckpt_pm   := round(v_dt_total / (v_delta_secs / 60.0), 3);
    v_avg_write := round((v_dt_wtime / v_dt_total)::numeric, 2);
  END IF;

  v_mw_pm := round(v_dt_mw / (v_delta_secs / 60.0), 3);

  IF v_req_pct >= crit_requested_pct AND v_dt_total >= 2 THEN
    v_severity := 'CRITICAL';
    v_reasons := v_reasons || format('%s%% dos checkpoints foram "requested" (>= %s%%).', v_req_pct, crit_requested_pct);
    v_suggestions := v_suggestions || 'Aumentar max_wal_size (ex.: 2GB → 8GB) para reduzir checkpoints forçados por WAL.';
  ELSIF v_req_pct >= warn_requested_pct AND v_dt_total >= 2 THEN
    v_severity := GREATEST(v_severity, 'HIGH');
    v_reasons := v_reasons || format('%s%% dos checkpoints foram "requested" (>= %s%%).', v_req_pct, warn_requested_pct);
    v_suggestions := v_suggestions || 'Considerar aumentar max_wal_size.';
  END IF;

  IF v_ckpt_pm >= crit_ckpt_per_min THEN
    v_severity := 'CRITICAL';
    v_reasons := v_reasons || format('%s checkpoints/min (>= %s).', v_ckpt_pm, crit_ckpt_per_min);
    v_suggestions := v_suggestions || 'Elevar checkpoint_timeout (ex.: 5min → 15min) e/ou max_wal_size.';
  ELSIF v_ckpt_pm >= warn_ckpt_per_min THEN
    IF v_severity = 'OK' THEN v_severity := 'HIGH'; END IF;
    v_reasons := v_reasons || format('%s checkpoints/min (>= %s).', v_ckpt_pm, warn_ckpt_per_min);
    v_suggestions := v_suggestions || 'Considerar elevar checkpoint_timeout.';
  END IF;

  IF v_mw_pm >= warn_maxwritten_rate THEN
    IF v_severity = 'OK' THEN v_severity := 'HIGH'; END IF;
    v_reasons := v_reasons || format('bgwriter atingiu maxwritten_clean %s vezes/min.', v_mw_pm);
    v_suggestions := v_suggestions || 'Aumentar bgwriter_lru_maxpages e/ou reduzir bgwriter_delay.';
  END IF;

  IF v_severity <> 'OK' THEN
    INSERT INTO public.system_alerts(
      alert_type, severity, title, message, metadata, created_at
    ) VALUES (
      'db_checkpoint_health',
      v_severity,
      format('Checkpoint tuning: %s (req%%=%s, ckpt/min=%s)', v_severity, v_req_pct, v_ckpt_pm),
      array_to_string(v_reasons, ' | ') || ' Sugestões: ' || array_to_string(v_suggestions, ' | '),
      jsonb_build_object(
        'requested_pct', v_req_pct,
        'checkpoints_per_min', v_ckpt_pm,
        'maxwritten_per_min', v_mw_pm,
        'avg_write_time_ms', v_avg_write,
        'delta_seconds', v_delta_secs,
        'delta_num_timed', v_dt_timed,
        'delta_num_requested', v_dt_req,
        'delta_buffers_written', v_c.buffers_written - v_prev.buffers_written,
        'delta_buffers_clean', v_b.buffers_clean - v_prev.bgw_buffers_clean,
        'delta_buffers_alloc', v_b.buffers_alloc - v_prev.bgw_buffers_alloc,
        'suggestions', v_suggestions,
        'reasons', v_reasons,
        'wave', 12
      ),
      now()
    );
  END IF;

  DELETE FROM public.checkpoint_snapshots WHERE captured_at < now() - interval '24 hours';

  RETURN QUERY SELECT v_severity, v_req_pct, v_ckpt_pm, v_mw_pm, v_avg_write;
END;
$function$;

CREATE OR REPLACE FUNCTION public.scan_dangerous_statements()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  r RECORD;
  v_hash text;
  v_alert_type text;
  v_exists boolean;
  v_count integer := 0;
  v_norm text;
BEGIN
  FOR r IN
    SELECT queryid, query, calls, rows
      FROM extensions.pg_stat_statements
     WHERE calls > 0
       AND (
         query ~* '^\s*update\s+(public\.)?[a-z_][a-z0-9_]*\s+set\s'
         OR query ~* '^\s*delete\s+from\s+(public\.)?[a-z_][a-z0-9_]*\s*(;|returning|$)'
       )
  LOOP
    v_norm := regexp_replace(lower(r.query), '\s+', ' ', 'g');
    IF v_norm ~ ' where ' THEN
      CONTINUE;
    END IF;

    v_hash := md5(r.query);
    v_alert_type := 'dangerous_sql.' || v_hash;

    SELECT EXISTS(
      SELECT 1 FROM public.system_alerts
       WHERE alert_type = v_alert_type
         AND created_at > now() - interval '24 hours'
    ) INTO v_exists;

    IF NOT v_exists THEN
      INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
      VALUES (
        v_alert_type,
        'HIGH',
        format('UPDATE/DELETE sem WHERE detectado em pg_stat_statements (queryid=%s, calls=%s, rows=%s)',
               r.queryid, r.calls, r.rows),
        jsonb_build_object(
          'queryid', r.queryid,
          'query', left(r.query, 500),
          'calls', r.calls,
          'rows', r.rows
        )
      );
      v_count := v_count + 1;
    END IF;
  END LOOP;

  RETURN v_count;
END;
$function$;

CREATE OR REPLACE FUNCTION public.scan_duplicate_indexes()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_lock_key BIGINT := hashtext('scan_duplicate_indexes')::bigint;
  v_rec RECORD;
  v_severity TEXT;
  v_alerts INT := 0;
  v_pairs INT := 0;
BEGIN
  IF NOT pg_try_advisory_xact_lock(v_lock_key) THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'already_running');
  END IF;

  FOR v_rec IN
    WITH idx AS (
      SELECT
        n.nspname AS schema_name,
        t.relname AS table_name,
        i.indexrelid,
        c.relname AS index_name,
        i.indisunique,
        i.indisprimary,
        i.indkey::text AS key_sig,
        COALESCE(pg_get_expr(i.indpred, i.indrelid), '') AS pred_sig,
        i.indclass::text AS opclass_sig,
        pg_relation_size(i.indexrelid) AS index_bytes,
        s.idx_scan
      FROM pg_index i
      JOIN pg_class c ON c.oid = i.indexrelid
      JOIN pg_class t ON t.oid = i.indrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      LEFT JOIN pg_stat_user_indexes s ON s.indexrelid = i.indexrelid
      WHERE n.nspname = 'public'
        AND i.indisvalid
        AND i.indisready
    ),
    grouped AS (
      SELECT
        schema_name, table_name, key_sig, pred_sig, opclass_sig,
        array_agg(index_name ORDER BY indisprimary DESC, indisunique DESC, indexrelid ASC) AS names,
        array_agg(indexrelid ORDER BY indisprimary DESC, indisunique DESC, indexrelid ASC) AS oids,
        array_agg(index_bytes ORDER BY indisprimary DESC, indisunique DESC, indexrelid ASC) AS sizes,
        array_agg(idx_scan ORDER BY indisprimary DESC, indisunique DESC, indexrelid ASC) AS scans,
        array_agg(indisunique ORDER BY indisprimary DESC, indisunique DESC, indexrelid ASC) AS uniques,
        count(*) AS n
      FROM idx
      GROUP BY schema_name, table_name, key_sig, pred_sig, opclass_sig
    )
    SELECT * FROM grouped WHERE n > 1
  LOOP
    v_pairs := v_pairs + 1;
    FOR i IN 2 .. array_length(v_rec.names, 1) LOOP
      DECLARE
        v_loser TEXT := v_rec.names[i];
        v_winner TEXT := v_rec.names[1];
        v_size BIGINT := v_rec.sizes[i];
        v_loser_unique BOOLEAN := v_rec.uniques[i];
        v_winner_unique BOOLEAN := v_rec.uniques[1];
      BEGIN
        IF v_loser_unique AND NOT v_winner_unique THEN
          CONTINUE;
        END IF;

        IF v_size >= 1024^3 THEN v_severity := 'critical';
        ELSIF v_size >= 100 * 1024^2 THEN v_severity := 'high';
        ELSIF v_size >= 10 * 1024^2 THEN v_severity := 'medium';
        ELSE v_severity := 'low';
        END IF;

        IF EXISTS (
          SELECT 1 FROM public.system_alerts
          WHERE alert_type = 'duplicate_index'
            AND metadata->>'duplicate' = v_rec.schema_name || '.' || v_loser
            AND created_at > now() - interval '14 days'
            AND (resolved_at IS NULL OR resolved_at > now() - interval '14 days')
        ) THEN
          CONTINUE;
        END IF;

        INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata)
        VALUES (
          'duplicate_index',
          v_severity,
          format('Índice duplicado em %I.%I: %I (%s)',
            v_rec.schema_name, v_rec.table_name, v_loser, pg_size_pretty(v_size)),
          format('Índice %I é redundante com %I (mesmas colunas, mesmo predicate, mesma opclass). Ocupa %s desnecessário e onera writes.',
            v_loser, v_winner, pg_size_pretty(v_size)),
          jsonb_build_object(
            'duplicate', v_rec.schema_name || '.' || v_loser,
            'kept', v_rec.schema_name || '.' || v_winner,
            'table', v_rec.schema_name || '.' || v_rec.table_name,
            'size_bytes', v_size,
            'size_pretty', pg_size_pretty(v_size),
            'idx_scan_duplicate', v_rec.scans[i],
            'idx_scan_kept', v_rec.scans[1],
            'fix_sql', format('DROP INDEX CONCURRENTLY IF EXISTS %I.%I;', v_rec.schema_name, v_loser),
            'verify_sql', format('SELECT indexname, indexdef FROM pg_indexes WHERE tablename = %L;', v_rec.table_name),
            'warning', 'Confirmar que aplicação não faz hint explícito ao índice antes de dropar.'
          )
        );
        v_alerts := v_alerts + 1;
      END;
    END LOOP;
  END LOOP;

  RETURN jsonb_build_object('duplicate_groups', v_pairs, 'alerts_created', v_alerts, 'ran_at', now());
END;
$function$;

CREATE OR REPLACE FUNCTION public.scan_long_running_queries()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  r record; v_sev text; v_dur_min numeric;
  v_count int := 0;
BEGIN
  FOR r IN
    SELECT pid, usename, state, query_start,
           EXTRACT(EPOCH FROM (now() - query_start))/60 AS minutes,
           LEFT(query, 500) AS query
    FROM pg_stat_activity
    WHERE datname = current_database()
      AND state = 'active'
      AND query_start < now() - interval '5 minutes'
      AND query NOT ILIKE '%autovacuum%'
      AND query NOT ILIKE '%scan_long_running_queries%'
  LOOP
    v_dur_min := ROUND(r.minutes::numeric, 1);
    v_sev := CASE WHEN v_dur_min >= 30 THEN 'CRITICAL'
                  WHEN v_dur_min >= 15 THEN 'HIGH'
                  ELSE 'MEDIUM' END;

    IF EXISTS (SELECT 1 FROM public.system_alerts
                WHERE alert_type = 'db_long_running_query'
                  AND resolved_at IS NULL
                  AND (metadata->>'pid')::int = r.pid
                  AND created_at > now() - interval '30 minutes') THEN
      CONTINUE;
    END IF;

    INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
    VALUES ('db_long_running_query', v_sev,
      format('Query rodando há %s min (pid %s)', v_dur_min, r.pid),
      jsonb_build_object('pid', r.pid, 'usename', r.usename,
        'minutes', v_dur_min, 'query_start', r.query_start,
        'query', r.query,
        'fix_sql', format('SELECT pg_cancel_backend(%s); -- ou pg_terminate_backend(%s)', r.pid, r.pid),
        'hint','Investigar antes de cancelar: pode ser migration ou reindex legítimo.'));
    v_count := v_count + 1;
  END LOOP;
  RETURN jsonb_build_object('status','ok','alerts_created', v_count);
END; $function$;

CREATE OR REPLACE FUNCTION public.scan_replication_lag(warn_seconds integer DEFAULT 30, crit_seconds integer DEFAULT 120)
 RETURNS TABLE(target text, severity text, lag_seconds numeric, detail jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  r record;
  v_sev text;
  v_lag_secs numeric;
  v_has_repl boolean;
BEGIN
  SELECT EXISTS(SELECT 1 FROM pg_stat_replication)
      OR EXISTS(SELECT 1 FROM pg_replication_slots)
    INTO v_has_repl;
  IF NOT v_has_repl THEN
    RETURN;
  END IF;

  FOR r IN
    SELECT
      coalesce(application_name, client_addr::text, 'replica-'||pid::text) AS app,
      pid,
      client_addr,
      state,
      sync_state,
      EXTRACT(EPOCH FROM greatest(coalesce(write_lag,'0'::interval),
                                  coalesce(flush_lag,'0'::interval),
                                  coalesce(replay_lag,'0'::interval)))::numeric AS max_lag_secs,
      write_lag, flush_lag, replay_lag
    FROM pg_stat_replication
  LOOP
    v_lag_secs := coalesce(r.max_lag_secs, 0);
    v_sev := CASE
      WHEN v_lag_secs >= crit_seconds THEN 'CRITICAL'
      WHEN v_lag_secs >= warn_seconds THEN 'HIGH'
      ELSE 'OK'
    END;

    IF v_sev <> 'OK' THEN
      INSERT INTO public.system_alerts (
        alert_type, severity, title, message, metadata, created_at
      ) VALUES (
        'db_replication_lag',
        v_sev,
        format('Replica %s com lag de %ss', r.app, round(v_lag_secs, 1)),
        format('Replica %s (%s) apresentando atraso. Verificar rede, load na replica e checkpoints do primário.', r.app, r.state),
        jsonb_build_object(
          'replica', r.app,
          'pid', r.pid,
          'state', r.state,
          'sync_state', r.sync_state,
          'write_lag', r.write_lag::text,
          'flush_lag', r.flush_lag::text,
          'replay_lag', r.replay_lag::text,
          'lag_seconds', v_lag_secs,
          'wave', 10
        ),
        now()
      );
    END IF;

    target := r.app; severity := v_sev; lag_seconds := v_lag_secs;
    detail := jsonb_build_object('state', r.state, 'sync_state', r.sync_state);
    RETURN NEXT;
  END LOOP;

  FOR r IN
    SELECT slot_name, slot_type, active, restart_lsn,
           pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn) AS retained_bytes
    FROM pg_replication_slots
    WHERE active = false
  LOOP
    INSERT INTO public.system_alerts (
      alert_type, severity, title, message, metadata, created_at
    ) VALUES (
      'db_replication_slot_inactive',
      'HIGH',
      format('Slot de replicação inativo: %s', r.slot_name),
      format('Slot inativo retendo %s bytes de WAL. Risco de saturar disco. Considere drop se orfão.', coalesce(r.retained_bytes::text, '?')),
      jsonb_build_object(
        'slot_name', r.slot_name,
        'slot_type', r.slot_type,
        'retained_wal_bytes', r.retained_bytes,
        'drop_sql', format('SELECT pg_drop_replication_slot(%L);', r.slot_name),
        'wave', 10
      ),
      now()
    );

    target := 'slot:'||r.slot_name; severity := 'HIGH';
    lag_seconds := NULL;
    detail := jsonb_build_object('retained_wal_bytes', r.retained_bytes, 'slot_type', r.slot_type);
    RETURN NEXT;
  END LOOP;
END;
$function$;

CREATE OR REPLACE FUNCTION public.scan_rollback_rate()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_commit bigint;
  v_rollback bigint;
  v_pct numeric;
  v_severity text;
  v_alert_type text := 'db_rollback_rate_high';
BEGIN
  SELECT xact_commit, xact_rollback
    INTO v_commit, v_rollback
  FROM pg_stat_database
  WHERE datname = current_database();

  v_pct := ROUND(v_rollback::numeric / NULLIF(v_commit + v_rollback, 0) * 100, 3);

  IF v_pct IS NULL OR v_pct < 1 THEN
    RETURN jsonb_build_object('status','ok','rollback_pct', v_pct);
  ELSIF v_pct < 3 THEN
    v_severity := 'MEDIUM';
  ELSIF v_pct < 10 THEN
    v_severity := 'HIGH';
  ELSE
    v_severity := 'CRITICAL';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.system_alerts
    WHERE alert_type = v_alert_type
      AND resolved_at IS NULL
      AND created_at > now() - interval '1 hour'
  ) THEN
    RETURN jsonb_build_object('status','deduped','rollback_pct', v_pct);
  END IF;

  INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
  VALUES (
    v_alert_type,
    v_severity,
    format('Taxa de rollback %s%% (%s rollbacks / %s commits)', v_pct, v_rollback, v_commit),
    jsonb_build_object(
      'rollback_pct', v_pct,
      'xact_commit', v_commit,
      'xact_rollback', v_rollback,
      'diagnostic_sql', 'SELECT datname, xact_commit, xact_rollback FROM pg_stat_database WHERE datname = current_database();',
      'hint', 'Rollbacks altos indicam violações de constraint, deadlocks, ou aborts intencionais na aplicação. Investigar edge functions e triggers.'
    )
  );

  RETURN jsonb_build_object('status','alerted','severity', v_severity, 'rollback_pct', v_pct);
END;
$function$;

CREATE OR REPLACE FUNCTION public.scan_table_bloat(_min_dead_ratio numeric DEFAULT 0.20, _min_dead_tuples bigint DEFAULT 10000)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  r RECORD;
  v_alert_type text;
  v_exists boolean;
  v_count integer := 0;
  v_ratio numeric;
  v_last_vac timestamptz;
BEGIN
  FOR r IN
    SELECT s.schemaname, s.relname AS tablename,
           s.n_live_tup, s.n_dead_tup,
           GREATEST(s.last_vacuum, s.last_autovacuum) AS last_vac_any,
           pg_size_pretty(pg_relation_size(s.relid)) AS size_pretty,
           pg_relation_size(s.relid) AS size_bytes
      FROM pg_stat_user_tables s
     WHERE s.schemaname = 'public'
       AND s.n_dead_tup >= _min_dead_tuples
       AND s.n_live_tup > 0
  LOOP
    v_ratio := r.n_dead_tup::numeric / GREATEST(r.n_live_tup, 1);
    v_last_vac := r.last_vac_any;

    IF v_ratio < _min_dead_ratio THEN CONTINUE; END IF;
    IF v_last_vac IS NOT NULL AND v_last_vac > now() - interval '6 hours' THEN CONTINUE; END IF;

    v_alert_type := 'table_bloat.' || r.tablename;
    SELECT EXISTS(
      SELECT 1 FROM public.system_alerts
       WHERE alert_type = v_alert_type
         AND created_at > now() - interval '24 hours'
    ) INTO v_exists;

    IF NOT v_exists THEN
      INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
      VALUES (
        v_alert_type,
        CASE WHEN v_ratio > 0.5 THEN 'HIGH' ELSE 'MEDIUM' END,
        format('Bloat detectado em %s.%s: %s dead / %s live (%.1f%%), tamanho %s, último vacuum: %s',
               r.schemaname, r.tablename, r.n_dead_tup, r.n_live_tup,
               v_ratio * 100, r.size_pretty, COALESCE(v_last_vac::text, 'nunca')),
        jsonb_build_object(
          'schema', r.schemaname, 'table', r.tablename,
          'dead_tuples', r.n_dead_tup, 'live_tuples', r.n_live_tup,
          'dead_ratio', v_ratio, 'size_bytes', r.size_bytes,
          'last_vacuum', v_last_vac,
          'suggested_action', format('VACUUM (ANALYZE, VERBOSE) %I.%I;', r.schemaname, r.tablename)
        )
      );
      v_count := v_count + 1;
    END IF;
  END LOOP;
  RETURN v_count;
END;
$function$;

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
  DELETE FROM public.temp_file_snapshots WHERE captured_at < v_now - interval '24 hours';

  SELECT temp_files, temp_bytes, stats_reset
    INTO v_curr
    FROM pg_stat_database
   WHERE datname = v_datname;

  IF v_curr IS NULL THEN RETURN; END IF;

  INSERT INTO public.temp_file_snapshots (captured_at, datname, temp_files, temp_bytes, stats_reset)
  VALUES (v_now, v_datname, v_curr.temp_files, v_curr.temp_bytes, v_curr.stats_reset);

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

  IF EXISTS (
    SELECT 1 FROM public.system_alerts
    WHERE alert_type = 'db_temp_file_spill'
      AND (metadata->>'datname') = v_datname
      AND created_at > v_now - v_dedupe
  ) THEN RETURN; END IF;

  INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
  VALUES (
    'db_temp_file_spill',
    v_severity,
    format('Temp file spill em %s: %s MB/min, %s arquivos/min (work_mem possivelmente insuficiente)',
           v_datname, round(v_mb_per_min, 2), round(v_files_per_min, 2)),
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
    )
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.scan_txid_wraparound()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_lock_key BIGINT := hashtext('scan_txid_wraparound')::bigint;
  v_db_age BIGINT;
  v_rec RECORD;
  v_severity TEXT;
  v_alerts INT := 0;
  v_max_age_setting BIGINT := 2000000000;
BEGIN
  IF NOT pg_try_advisory_xact_lock(v_lock_key) THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'already_running');
  END IF;

  SELECT age(datfrozenxid) INTO v_db_age
  FROM pg_database WHERE datname = current_database();

  IF v_db_age >= 1800000000 THEN v_severity := 'critical';
  ELSIF v_db_age >= 1500000000 THEN v_severity := 'critical';
  ELSIF v_db_age >= 1000000000 THEN v_severity := 'high';
  ELSIF v_db_age >= 500000000 THEN v_severity := 'medium';
  ELSE v_severity := NULL;
  END IF;

  IF v_severity IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE alert_type = 'txid_wraparound_database'
        AND severity = v_severity
        AND created_at > now() - interval '4 hours'
        AND (resolved_at IS NULL OR resolved_at > now() - interval '4 hours')
    ) THEN
      INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata)
      VALUES (
        'txid_wraparound_database',
        v_severity,
        format('Wraparound TXID: database em %s transações', to_char(v_db_age, 'FM999,999,999,999')),
        format('Database %I está a %s de %s do limite absoluto de wraparound. Autovacuum deve estar rodando VACUUM FREEZE. Se não progredir, forçar manualmente.',
          current_database(),
          to_char(v_max_age_setting - v_db_age, 'FM999,999,999,999'),
          to_char(v_max_age_setting, 'FM999,999,999,999')),
        jsonb_build_object(
          'database', current_database(),
          'age', v_db_age,
          'remaining', v_max_age_setting - v_db_age,
          'pct_used', round((v_db_age::numeric / v_max_age_setting) * 100, 2),
          'diagnostic_sql', 'SELECT datname, age(datfrozenxid) FROM pg_database ORDER BY 2 DESC;',
          'top_tables_sql', 'SELECT relname, age(relfrozenxid) FROM pg_class WHERE relkind IN (''r'',''t'',''m'') ORDER BY 2 DESC LIMIT 20;',
          'fix_sql', 'VACUUM (FREEZE, VERBOSE) <table_name>; -- executar nas top tabelas primeiro',
          'warning', 'Se atingir 2.1B transações, PostgreSQL entra em shutdown forçado para prevenir corrupção. Ação imediata necessária acima de 1.5B.'
        )
      );
      v_alerts := v_alerts + 1;
    END IF;
  END IF;

  FOR v_rec IN
    SELECT
      n.nspname AS schema_name,
      c.relname AS table_name,
      age(c.relfrozenxid) AS tbl_age,
      pg_total_relation_size(c.oid) AS size_bytes
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind IN ('r','t','m','p')
      AND n.nspname NOT IN ('pg_catalog','information_schema','pg_toast')
      AND age(c.relfrozenxid) > 500000000
    ORDER BY age(c.relfrozenxid) DESC
    LIMIT 20
  LOOP
    IF v_rec.tbl_age >= 1500000000 THEN v_severity := 'critical';
    ELSIF v_rec.tbl_age >= 1000000000 THEN v_severity := 'high';
    ELSIF v_rec.tbl_age >= 500000000 THEN v_severity := 'medium';
    ELSE CONTINUE;
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE alert_type = 'txid_wraparound_table'
        AND metadata->>'table' = v_rec.schema_name || '.' || v_rec.table_name
        AND created_at > now() - interval '4 hours'
        AND (resolved_at IS NULL OR resolved_at > now() - interval '4 hours')
    ) THEN
      CONTINUE;
    END IF;

    INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata)
    VALUES (
      'txid_wraparound_table',
      v_severity,
      format('Wraparound TXID em %I.%I: %s transações',
        v_rec.schema_name, v_rec.table_name, to_char(v_rec.tbl_age, 'FM999,999,999,999')),
      format('Tabela %I.%I não recebe FREEZE há %s transações. Autovacuum pode estar bloqueado (long-running queries, tabelas em uso constante).',
        v_rec.schema_name, v_rec.table_name, to_char(v_rec.tbl_age, 'FM999,999,999,999')),
      jsonb_build_object(
        'table', v_rec.schema_name || '.' || v_rec.table_name,
        'age', v_rec.tbl_age,
        'size_pretty', pg_size_pretty(v_rec.size_bytes),
        'pct_used', round((v_rec.tbl_age::numeric / v_max_age_setting) * 100, 2),
        'fix_sql', format('VACUUM (FREEZE, VERBOSE, PARALLEL 4) %I.%I;', v_rec.schema_name, v_rec.table_name),
        'diagnostic_sql', 'SELECT pid, state, wait_event, query_start, query FROM pg_stat_activity WHERE state != ''idle'' AND backend_xmin IS NOT NULL ORDER BY backend_xmin ASC;',
        'blocking_hint', 'Se houver transações antigas (backend_xmin baixo), elas impedem o FREEZE. Terminar ou aguardar.'
      )
    );
    v_alerts := v_alerts + 1;
  END LOOP;

  RETURN jsonb_build_object('db_age', v_db_age, 'alerts_created', v_alerts, 'ran_at', now());
END;
$function$;

CREATE OR REPLACE FUNCTION public.scan_unindexed_fks()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  r record; v_sev text; v_size_mb numeric; v_count int := 0;
  v_alert_type text := 'db_unindexed_fk';
BEGIN
  FOR r IN
    SELECT c.conrelid::regclass::text AS tbl,
           c.conname,
           (SELECT string_agg(attname, ',' ORDER BY array_position(c.conkey, attnum))
              FROM pg_attribute
              WHERE attrelid = c.conrelid AND attnum = ANY(c.conkey)) AS cols,
           pg_relation_size(c.conrelid) AS bytes
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE c.contype = 'f' AND n.nspname = 'public'
      AND NOT EXISTS (
        SELECT 1 FROM pg_index i
        WHERE i.indrelid = c.conrelid
          AND (i.indkey::int2[])[0:array_length(c.conkey,1)-1] = c.conkey::int2[]
      )
  LOOP
    v_size_mb := ROUND(r.bytes::numeric / (1024*1024), 2);
    v_sev := CASE WHEN v_size_mb >= 100 THEN 'HIGH'
                  WHEN v_size_mb >= 10 THEN 'MEDIUM'
                  ELSE 'INFO' END;

    IF EXISTS (SELECT 1 FROM public.system_alerts
                WHERE alert_type = v_alert_type
                  AND resolved_at IS NULL
                  AND metadata->>'table' = r.tbl
                  AND metadata->>'constraint' = r.conname
                  AND created_at > now() - interval '24 hours') THEN
      CONTINUE;
    END IF;

    INSERT INTO public.system_alerts (alert_type, severity, message, metadata)
    VALUES (v_alert_type, v_sev,
      format('FK sem índice: %s(%s)', r.tbl, r.cols),
      jsonb_build_object(
        'table', r.tbl, 'constraint', r.conname, 'columns', r.cols,
        'size_mb', v_size_mb,
        'fix_sql', format(
          'CREATE INDEX CONCURRENTLY idx_%s_%s ON %s (%s);',
          replace(r.tbl,'public.',''), replace(r.cols,',','_'), r.tbl, r.cols),
        'hint','FKs sem índice causam sequential scans em cascatas de DELETE/UPDATE e locks longos.'
      ));
    v_count := v_count + 1;
  END LOOP;
  RETURN jsonb_build_object('status','ok','alerts_created', v_count);
END; $function$;

CREATE OR REPLACE FUNCTION public.scan_wal_generation_rate(warn_mb_per_min numeric DEFAULT 50, crit_mb_per_min numeric DEFAULT 200, spike_multiplier numeric DEFAULT 3.0)
 RETURNS TABLE(severity text, mb_per_min numeric, baseline_mb_per_min numeric, delta_seconds numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_cur_bytes    numeric;
  v_cur_records  bigint;
  v_cur_fpi      bigint;
  v_cur_reset    timestamptz;
  v_prev         record;
  v_delta_bytes  numeric;
  v_delta_secs   numeric;
  v_rate_mbmin   numeric;
  v_baseline     numeric;
  v_severity     text := 'OK';
  v_reason       text := '';
BEGIN
  SELECT wal_bytes, wal_records, wal_fpi, stats_reset
    INTO v_cur_bytes, v_cur_records, v_cur_fpi, v_cur_reset
  FROM pg_stat_wal;

  INSERT INTO public.wal_rate_snapshots(wal_bytes, wal_records, wal_fpi, stats_reset)
  VALUES (v_cur_bytes, v_cur_records, v_cur_fpi, v_cur_reset);

  SELECT * INTO v_prev
  FROM public.wal_rate_snapshots
  WHERE captured_at < now() - interval '30 seconds'
  ORDER BY captured_at DESC
  LIMIT 1;

  IF v_prev IS NULL THEN
    RETURN QUERY SELECT 'OK'::text, 0::numeric, 0::numeric, 0::numeric;
    RETURN;
  END IF;

  IF v_prev.stats_reset IS DISTINCT FROM v_cur_reset THEN
    RETURN QUERY SELECT 'OK'::text, 0::numeric, 0::numeric, 0::numeric;
    RETURN;
  END IF;

  v_delta_bytes := v_cur_bytes - v_prev.wal_bytes;
  v_delta_secs  := GREATEST(EXTRACT(EPOCH FROM (now() - v_prev.captured_at))::numeric, 1);
  v_rate_mbmin  := round((v_delta_bytes / 1048576.0) / (v_delta_secs / 60.0), 3);

  SELECT round(avg(rate), 3) INTO v_baseline
  FROM (
    SELECT
      (wal_bytes - lag(wal_bytes) OVER (ORDER BY captured_at))
        / NULLIF(EXTRACT(EPOCH FROM (captured_at - lag(captured_at) OVER (ORDER BY captured_at))), 0)
        / 1048576.0 * 60.0 AS rate
    FROM public.wal_rate_snapshots
    WHERE captured_at > now() - interval '2 hours'
      AND captured_at < v_prev.captured_at
    ORDER BY captured_at DESC
    LIMIT 12
  ) t
  WHERE rate IS NOT NULL AND rate >= 0;

  IF v_rate_mbmin >= crit_mb_per_min THEN
    v_severity := 'CRITICAL';
    v_reason := format('Taxa absoluta %s MB/min >= %s (crit).', v_rate_mbmin, crit_mb_per_min);
  ELSIF v_rate_mbmin >= warn_mb_per_min THEN
    v_severity := 'HIGH';
    v_reason := format('Taxa absoluta %s MB/min >= %s (warn).', v_rate_mbmin, warn_mb_per_min);
  ELSIF v_baseline IS NOT NULL AND v_baseline > 1
        AND v_rate_mbmin >= v_baseline * spike_multiplier THEN
    v_severity := 'HIGH';
    v_reason := format('Pico anômalo: %s MB/min é %sx o baseline (%s).',
                       v_rate_mbmin, round(v_rate_mbmin / v_baseline, 2), v_baseline);
  END IF;

  IF v_severity <> 'OK' THEN
    INSERT INTO public.system_alerts(
      alert_type, severity, title, message, metadata, created_at
    ) VALUES (
      'db_wal_generation_rate',
      v_severity,
      format('Geração de WAL em %s MB/min', v_rate_mbmin),
      v_reason || ' Verificar bulk writes, VACUUM FULL, migrações em massa ou reindexações.',
      jsonb_build_object(
        'mb_per_min', v_rate_mbmin,
        'baseline_mb_per_min', v_baseline,
        'spike_multiplier', spike_multiplier,
        'delta_bytes', v_delta_bytes,
        'delta_seconds', v_delta_secs,
        'wal_records_delta', v_cur_records - v_prev.wal_records,
        'wal_fpi_delta', v_cur_fpi - v_prev.wal_fpi,
        'diagnostic_sql',
          'SELECT pid, usename, application_name, state, xact_start, left(query,200) '
          || 'FROM pg_stat_activity WHERE state=''active'' ORDER BY xact_start LIMIT 20;',
        'wave', 11
      ),
      now()
    );
  END IF;

  DELETE FROM public.wal_rate_snapshots WHERE captured_at < now() - interval '24 hours';

  RETURN QUERY SELECT v_severity, v_rate_mbmin, coalesce(v_baseline, 0), v_delta_secs;
END;
$function$;

COMMIT;
