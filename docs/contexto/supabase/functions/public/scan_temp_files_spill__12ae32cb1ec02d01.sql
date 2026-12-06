CREATE OR REPLACE FUNCTION public.scan_temp_files_spill()
 RETURNS TABLE(datname text, delta_files bigint, delta_bytes bigint, severity text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  rec RECORD;
  v_sev text;
  v_dedupe_key text;
BEGIN
  -- 1) Captura snapshot atual
  INSERT INTO public.temp_file_snapshots(datname, temp_files, temp_bytes, stats_reset)
  SELECT d.datname, d.temp_files, d.temp_bytes, d.stats_reset
  FROM pg_stat_database d
  WHERE d.datname = current_database();

  -- 2) Compara com o snapshot anterior, desde que tenha no maximo 3 horas.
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
$function$
