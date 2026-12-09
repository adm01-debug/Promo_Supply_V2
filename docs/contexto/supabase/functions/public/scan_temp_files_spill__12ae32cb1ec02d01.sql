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
    v_medido := true;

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
    v_seen := v_seen || v_dedupe_key;
    v_sev_rank := CASE v_sev WHEN 'CRITICAL' THEN 3 WHEN 'HIGH' THEN 2 ELSE 1 END;

    -- Um unico alerta aberto por chave: enquanto o spill continua o alerta e'
    -- atualizado no lugar, sem prazo de 1 hora e sem linha nova.
    SELECT a.id INTO v_existente
      FROM public.system_alerts a
     WHERE a.alert_type = 'temp_file_spill'
       AND a.resolved_at IS NULL
       AND (a.metadata->>'dedupe_key') = v_dedupe_key
     ORDER BY a.created_at DESC
     LIMIT 1;

    IF v_existente IS NULL THEN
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
          'last_seen_at', now(),
          'diagnostic_sql',
            'SELECT query, calls, temp_blks_read, temp_blks_written FROM pg_stat_statements ORDER BY temp_blks_written DESC LIMIT 20;',
          'hint', 'Aumente work_mem por sessao (SET LOCAL work_mem) nas queries pesadas, ou crie indices para eliminar sorts/hashes grandes.'
        )
      );
    ELSE
      UPDATE public.system_alerts a
         SET severity = CASE
               WHEN v_sev_rank > (CASE a.severity WHEN 'CRITICAL' THEN 3 WHEN 'HIGH' THEN 2 ELSE 1 END)
                 THEN v_sev
               ELSE a.severity
             END,
             title = format('Spill em disco: %s em %s arquivos', pg_size_pretty(rec.d_bytes), rec.d_files),
             metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
               'delta_files', rec.d_files,
               'delta_bytes', rec.d_bytes,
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

  -- 3) A causa passou: fecha os alertas de spill cuja chave nao voltou a
  --    disparar nesta rodada. So fecha se a rodada mediu de verdade.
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
