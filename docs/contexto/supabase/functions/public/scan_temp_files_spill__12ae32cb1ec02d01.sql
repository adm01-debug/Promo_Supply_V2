CREATE OR REPLACE FUNCTION public.scan_temp_files_spill()
 RETURNS TABLE(datname text, delta_files bigint, delta_bytes bigint, severity text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  rec RECORD;
  v_sev text;
  v_sev_rank int;
  v_dedupe_key text;
  v_existente uuid;
  v_seen text[] := ARRAY[]::text[];
  v_medido boolean := false;
  v_infra_bytes bigint := 0;
  v_app_bytes bigint := 0;
  v_origem text;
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
    SELECT curr.datname,
           (curr.temp_files - prev.temp_files) AS d_files,
           (curr.temp_bytes - prev.temp_bytes) AS d_bytes,
           curr.stats_reset = prev.stats_reset AS same_reset
    FROM curr, prev
  LOOP
    v_medido := true;

    IF NOT rec.same_reset OR rec.d_bytes IS NULL OR rec.d_bytes <= 0 THEN
      CONTINUE;
    END IF;

    -- De onde veio o temp desta janela? O exporter conecta como supabase_admin
    -- e as duas consultas pesadas dele tem assinatura reconhecivel.
    SELECT COALESCE(sum(s.temp_blks_written), 0) * 8192
      INTO v_infra_bytes
      FROM extensions.pg_stat_statements s
      JOIN pg_roles r ON r.oid = s.userid
     WHERE r.rolname IN ('supabase_admin', 'postgres')
       AND s.temp_blks_written > 0
       AND (s.query ILIKE '%row_number() OVER%' OR s.query ILIKE '%rolname AS role%');

    v_infra_bytes := LEAST(COALESCE(v_infra_bytes, 0), rec.d_bytes);
    v_app_bytes := GREATEST(rec.d_bytes - v_infra_bytes, 0);

    IF v_infra_bytes >= (rec.d_bytes * 8 / 10) THEN
      v_origem := 'infra';
    ELSIF v_infra_bytes > 0 THEN
      v_origem := 'mista';
    ELSE
      v_origem := 'aplicacao';
    END IF;

    v_sev := CASE
      WHEN v_origem = 'infra' THEN 'INFO'
      WHEN rec.d_bytes >= 10::bigint*1024*1024*1024 THEN 'CRITICAL'
      WHEN rec.d_bytes >= 1024*1024*1024 THEN 'HIGH'
      WHEN rec.d_bytes >= 100*1024*1024 THEN 'MEDIUM'
      ELSE NULL
    END;

    CONTINUE WHEN v_sev IS NULL;

    v_dedupe_key := 'temp_spill:' || rec.datname;
    v_seen := v_seen || v_dedupe_key;
    v_sev_rank := CASE v_sev WHEN 'CRITICAL' THEN 3 WHEN 'HIGH' THEN 2
                             WHEN 'MEDIUM' THEN 1 ELSE 0 END;

    SELECT a.id INTO v_existente
      FROM public.system_alerts a
     WHERE a.alert_type = 'temp_file_spill'
       AND a.resolved_at IS NULL
       AND (a.metadata->>'dedupe_key') = v_dedupe_key
     ORDER BY a.created_at DESC LIMIT 1;

    IF v_existente IS NULL THEN
      INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata)
      VALUES (
        'temp_file_spill',
        v_sev,
        CASE v_origem
          WHEN 'infra' THEN format('Spill de infraestrutura: %s em %s arquivos', pg_size_pretty(rec.d_bytes), rec.d_files)
          ELSE format('Spill em disco: %s em %s arquivos', pg_size_pretty(rec.d_bytes), rec.d_files)
        END,
        CASE v_origem
          WHEN 'infra' THEN format(
            'Banco %s derramou %s. %s vem do agent de infraestrutura (supabase_admin/postgres_exporter), que ordena pg_stat_statements e cron.job_run_details acima de work_mem (2184 kB). Nao e codigo da aplicacao e nao da para corrigir pela nossa configuracao: a sessao e de terceiro.',
            rec.datname, pg_size_pretty(rec.d_bytes), pg_size_pretty(v_infra_bytes))
          ELSE format(
            'Banco %s derramou %s (%s arquivos). %s atribuido a sessoes da aplicacao. Provavel falta de work_mem em sorts/hash joins.',
            rec.datname, pg_size_pretty(rec.d_bytes), rec.d_files, pg_size_pretty(v_app_bytes))
        END,
        jsonb_build_object(
          'dedupe_key', v_dedupe_key,
          'delta_files', rec.d_files,
          'delta_bytes', rec.d_bytes,
          'origem', v_origem,
          'bytes_infra', v_infra_bytes,
          'bytes_aplicacao', v_app_bytes,
          'last_seen_at', now(),
          'diagnostic_sql',
            'SELECT r.rolname, s.calls, s.query, s.temp_blks_written*8192 AS bytes_temp FROM extensions.pg_stat_statements s JOIN pg_roles r ON r.oid=s.userid WHERE s.temp_blks_written > 0 ORDER BY s.temp_blks_written DESC LIMIT 20;',
          'hint',
            CASE v_origem
              WHEN 'infra' THEN 'Infraestrutura do Supabase (postgres_exporter). Nao acionavel pela aplicacao; acompanhe o trend e, se crescer muito, avalie reduzir as metricas de pg_stat_statements/cron no projeto.'
              ELSE 'Identifique a sessao com o diagnostic_sql: se o papel for authenticated/anon/service_role, elimine o sort (indice) ou aumente work_mem no ponto da chamada (SET LOCAL work_mem).'
            END
        )
      );
    ELSE
      UPDATE public.system_alerts a
         SET severity = CASE
               WHEN v_sev_rank > (CASE a.severity WHEN 'CRITICAL' THEN 3 WHEN 'HIGH' THEN 2
                                                  WHEN 'MEDIUM' THEN 1 ELSE 0 END)
                 THEN v_sev
               ELSE a.severity
             END,
             title = CASE v_origem
               WHEN 'infra' THEN format('Spill de infraestrutura: %s em %s arquivos', pg_size_pretty(rec.d_bytes), rec.d_files)
               ELSE format('Spill em disco: %s em %s arquivos', pg_size_pretty(rec.d_bytes), rec.d_files)
             END,
             metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
               'delta_files', rec.d_files,
               'delta_bytes', rec.d_bytes,
               'origem', v_origem,
               'bytes_infra', v_infra_bytes,
               'bytes_aplicacao', v_app_bytes,
               'last_seen_at', now()
             )
       WHERE a.id = v_existente;
    END IF;

    datname := rec.datname;
    delta_files := rec.d_files;
    delta_bytes := rec.d_bytes;
    severity := v_sev;
    RETURN NEXT;
  END LOOP;

  IF v_medido THEN
    UPDATE public.system_alerts a
       SET resolved_at = now(),
           metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
             'auto_resolved_at', now(),
             'auto_resolved_reason',
               'spill cessou: o scanner voltou a medir e o banco nao derramou mais arquivo temporario'
           )
     WHERE a.alert_type = 'temp_file_spill'
       AND a.resolved_at IS NULL
       AND NOT (COALESCE(a.metadata->>'dedupe_key', '') = ANY (v_seen));
  END IF;
END;
$function$
