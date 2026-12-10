-- Rollback de 20261210013700_agenda_cleanups_orfaos_e_remove_funcoes_mortas.sql
--
-- Desfaz os agendamentos cron, a entrada de scan_stale_statistics na rodada
-- horaria e recria as 7 funcoes dropadas, exatamente como estavam em
-- producao em 10/12/2026. NAO desfaz os 2 fixes de bug (webhook_events.
-- received_at->created_at, level<>'ERROR'->'error'): reintroduzir um bug
-- conhecido nao e um rollback seguro. Se precisar do comportamento antigo
-- (quebrado) por algum motivo, edite as funcoes na mao.

BEGIN;

-- 1) Desagenda os 11 cron jobs.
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

-- 2) Remove scan_stale_statistics da rodada horaria (volta para os 21 scanners
--    de 20261206190000).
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
    'scan_pagamento_xbz_pendente'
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

-- 3) Recria as 7 funcoes dropadas, exatamente como estavam.
CREATE OR REPLACE FUNCTION public.archive_audit_logs_older_than(_months integer DEFAULT 12)
 RETURNS TABLE(archived_partition text, moved_rows bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'archive', 'pg_temp'
AS $function$
DECLARE
  cutoff       timestamptz := date_trunc('month', now()) - make_interval(months => _months);
  r            record;
  part_ident   text;
  arch_ident   text;
  rowcount     bigint;
  total_parts  int := 0;
  started_at   timestamptz := clock_timestamp();
BEGIN
  FOR r IN
    SELECT
      c.relname                                        AS part_name,
      pg_get_expr(c.relpartbound, c.oid)               AS bound_expr
    FROM pg_inherits i
    JOIN pg_class parent ON parent.oid = i.inhparent
    JOIN pg_class c      ON c.oid      = i.inhrelid
    JOIN pg_namespace n  ON n.oid      = parent.relnamespace
    WHERE n.nspname = 'public' AND parent.relname = 'audit_logs'
  LOOP
    DECLARE
      upper_bound_ts timestamptz;
      upper_txt      text;
    BEGIN
      upper_txt := substring(r.bound_expr FROM 'TO \(''([^'']+)''\)');
      IF upper_txt IS NULL THEN CONTINUE; END IF;
      upper_bound_ts := upper_txt::timestamptz;
      IF upper_bound_ts > cutoff THEN CONTINUE; END IF;
    END;

    part_ident := format('public.%I', r.part_name);
    arch_ident := format('archive.%I', r.part_name);

    EXECUTE format('ALTER TABLE public.audit_logs DETACH PARTITION %s', part_ident);
    EXECUTE format('ALTER TABLE %s SET SCHEMA archive', part_ident);
    EXECUTE format('SELECT count(*) FROM %s', arch_ident) INTO rowcount;

    EXECUTE format('REVOKE ALL ON TABLE %s FROM PUBLIC, anon, authenticated', arch_ident);
    EXECUTE format('GRANT ALL ON TABLE %s TO service_role', arch_ident);

    total_parts    := total_parts + 1;
    archived_partition := r.part_name;
    moved_rows         := rowcount;
    RETURN NEXT;
  END LOOP;

  INSERT INTO public.health_scan_runs (scan_name, status, duration_ms, findings)
  VALUES (
    'archive_audit_logs',
    'ok',
    EXTRACT(EPOCH FROM clock_timestamp() - started_at) * 1000,
    jsonb_build_object('partitions_archived', total_parts, 'cutoff', cutoff)
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.archive_telemetry_logs_older_than(_months integer DEFAULT 3)
 RETURNS TABLE(archived_partition text, moved_rows bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'archive', 'pg_temp'
AS $function$
DECLARE
  cutoff       timestamptz := date_trunc('month', now()) - make_interval(months => _months);
  r            record;
  part_ident   text;
  arch_ident   text;
  rowcount     bigint;
  total_parts  int := 0;
  started_at   timestamptz := clock_timestamp();
BEGIN
  FOR r IN
    SELECT
      c.relname                            AS part_name,
      pg_get_expr(c.relpartbound, c.oid)   AS bound_expr
    FROM pg_inherits i
    JOIN pg_class parent ON parent.oid = i.inhparent
    JOIN pg_class c      ON c.oid      = i.inhrelid
    JOIN pg_namespace n  ON n.oid      = parent.relnamespace
    WHERE n.nspname = 'public' AND parent.relname = 'telemetry_logs'
  LOOP
    DECLARE
      upper_bound_ts timestamptz;
      upper_txt      text;
    BEGIN
      upper_txt := substring(r.bound_expr FROM 'TO \(''([^'']+)''\)');
      IF upper_txt IS NULL THEN CONTINUE; END IF;
      upper_bound_ts := upper_txt::timestamptz;
      IF upper_bound_ts > cutoff THEN CONTINUE; END IF;
    END;

    part_ident := format('public.%I', r.part_name);
    arch_ident := format('archive.%I', r.part_name);

    EXECUTE format('ALTER TABLE public.telemetry_logs DETACH PARTITION %s', part_ident);
    EXECUTE format('ALTER TABLE %s SET SCHEMA archive', part_ident);
    EXECUTE format('SELECT count(*) FROM %s', arch_ident) INTO rowcount;

    EXECUTE format('REVOKE ALL ON TABLE %s FROM PUBLIC, anon, authenticated', arch_ident);
    EXECUTE format('GRANT ALL ON TABLE %s TO service_role', arch_ident);

    total_parts        := total_parts + 1;
    archived_partition := r.part_name;
    moved_rows         := rowcount;
    RETURN NEXT;
  END LOOP;

  INSERT INTO public.health_scan_runs (scan_name, status, duration_ms, findings)
  VALUES (
    'archive_telemetry_logs',
    'ok',
    EXTRACT(EPOCH FROM clock_timestamp() - started_at) * 1000,
    jsonb_build_object('partitions_archived', total_parts, 'cutoff', cutoff)
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.ensure_audit_logs_partition(_month date)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  start_ts  timestamptz := date_trunc('month', _month);
  end_ts    timestamptz := (date_trunc('month', _month) + interval '1 month');
  part_name text        := 'audit_logs_' || to_char(start_ts, 'YYYYMM');
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = part_name
  ) THEN
    EXECUTE format(
      'CREATE TABLE public.%I PARTITION OF public.audit_logs FOR VALUES FROM (%L) TO (%L)',
      part_name, start_ts, end_ts
    );
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', part_name);
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.ensure_telemetry_logs_partition(_month date)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  start_date date := date_trunc('month', _month)::date;
  end_date   date := (date_trunc('month', _month) + interval '1 month')::date;
  part_name  text := format('telemetry_logs_%s', to_char(start_date, 'YYYYMM'));
BEGIN
  EXECUTE format(
    'CREATE TABLE IF NOT EXISTS public.%I PARTITION OF public.telemetry_logs FOR VALUES FROM (%L) TO (%L);',
    part_name, start_date, end_date
  );
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', part_name);
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_failed_login_count(_email text, _minutes integer DEFAULT 15)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    SELECT COUNT(*)::INTEGER
    FROM public.login_attempts
    WHERE email = _email
    AND success = false
    AND created_at > now() - (_minutes || ' minutes')::INTERVAL
$function$;

CREATE OR REPLACE FUNCTION public.xbz_cron_key_get()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'vault'
AS $function$
DECLARE
  v_key text;
BEGIN
  SELECT decrypted_secret INTO v_key
  FROM vault.decrypted_secrets
  WHERE name = 'xbz_cron_key'
  LIMIT 1;
  RETURN v_key;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tenants_in_my_group()
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT id FROM public.tenants WHERE organization_id = public.get_user_grupo_id();
$function$;

COMMIT;
