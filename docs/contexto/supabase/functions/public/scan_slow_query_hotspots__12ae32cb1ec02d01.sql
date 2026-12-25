CREATE OR REPLACE FUNCTION public.scan_slow_query_hotspots()
 RETURNS TABLE(queryid bigint, mean_ms numeric, calls bigint, severity text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_catalog'
AS $function$
DECLARE
  rec RECORD;
  v_sev text;
  v_dedupe_key text;
  v_existente uuid;
  v_atualizados int := 0;
  v_achados int := 0;
  v_medido boolean := false;
  v_vistas text[] := ARRAY[]::text[];
BEGIN
  -- Reset de pg_stat_statements (ou coleta ainda vazia) deixa a tabela sem linha:
  -- a rodada nao mediu nada e fechar alerta por ausencia seria falso positivo.
  --
  -- Le pg_stat_statements(false): mesma contagem, sem montar o texto de cada
  -- query. Ler a view publica (que e' pg_stat_statements(true)) aqui custava
  -- ~2,6 MB de temp por rodada so para responder "tem linha?".
  SELECT count(*) > 0 INTO v_medido FROM pg_stat_statements(false);

  FOR rec IN
    SELECT
      s.queryid,
      s.calls,
      s.mean_exec_time AS mean_ms,
      s.stddev_exec_time AS stddev_ms,
      s.total_exec_time AS total_ms,
      s.rows AS rows_avg,
      left(regexp_replace(s.query, '\s+', ' ', 'g'), 300) AS query_snippet
    FROM extensions.pg_stat_statements s
    JOIN pg_roles r ON r.oid = s.userid
    WHERE s.calls >= 50
      AND s.mean_exec_time >= 500
      AND s.query !~* '^(vacuum|analyze|reindex|cluster|copy|set )'
      AND s.query !~* 'scan_slow_query_hotspots'
      -- Funcao de catalogo do painel do Supabase: lenta por natureza (775 ms de
      -- media em 130 chamadas, medido em 06/12/2026) e fora do alcance de quem
      -- recebe o alerta.
      AND s.query !~* 'pg_timezone_names'
      AND r.rolname NOT IN ('supabase_admin','postgres')
    ORDER BY s.mean_exec_time DESC
    LIMIT 20
  LOOP
    v_sev := CASE
      WHEN rec.mean_ms >= 10000 THEN 'CRITICAL'
      WHEN rec.mean_ms >= 2000  THEN 'HIGH'
      ELSE 'MEDIUM'
    END;

    v_dedupe_key := 'slow_query:' || rec.queryid::text;
    v_vistas := v_vistas || v_dedupe_key;
    v_achados := v_achados + 1;

    SELECT a.id INTO v_existente
      FROM public.system_alerts a
     WHERE a.alert_type = 'slow_query_hotspot'
       AND a.metadata->>'dedupe_key' = v_dedupe_key
       AND a.resolved_at IS NULL
     ORDER BY a.created_at DESC
     LIMIT 1;

    IF v_existente IS NOT NULL THEN
      UPDATE public.system_alerts a
         SET severity = v_sev,
             title = format('Query queryid=%s média %sms em %s execuções',
                            rec.queryid, round(rec.mean_ms), rec.calls),
             message = format('Snippet: %s | stddev=%sms total=%ss rows_avg=%s',
                              rec.query_snippet, round(rec.stddev_ms), round(rec.total_ms/1000), rec.rows_avg),
             metadata = a.metadata || jsonb_build_object(
                          'dedupe_key', v_dedupe_key,
                          'queryid', rec.queryid,
                          'mean_ms', rec.mean_ms,
                          'stddev_ms', rec.stddev_ms,
                          'calls', rec.calls,
                          'total_ms', rec.total_ms,
                          'last_seen_at', now()
                        )
       WHERE a.id = v_existente;
      v_atualizados := v_atualizados + 1;

      -- Rodadas antigas deixaram uma linha aberta por rodada (o dedupe tinha
      -- janela de 6 h). Sobra a que acabou de ser atualizada; as outras fecham
      -- como duplicata da mesma causa.
      UPDATE public.system_alerts a
         SET resolved_at = now(),
             metadata = a.metadata || jsonb_build_object(
               'auto_resolved_at', now(),
               'auto_resolved_reason', 'scan_slow_query_hotspots: duplicata da mesma query; o alerta vivo e ' ||
                 v_existente::text,
               'resolved_in_round', true
             )
       WHERE a.alert_type = 'slow_query_hotspot'
         AND a.resolved_at IS NULL
         AND a.metadata->>'dedupe_key' = v_dedupe_key
         AND a.id <> v_existente;
    ELSE
      INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata)
      VALUES (
        'slow_query_hotspot',
        v_sev,
        format('Query queryid=%s média %sms em %s execuções',
               rec.queryid, round(rec.mean_ms), rec.calls),
        format('Snippet: %s | stddev=%sms total=%ss rows_avg=%s',
               rec.query_snippet, round(rec.stddev_ms), round(rec.total_ms/1000), rec.rows_avg),
        jsonb_build_object(
          'dedupe_key', v_dedupe_key,
          'queryid', rec.queryid,
          'mean_ms', rec.mean_ms,
          'stddev_ms', rec.stddev_ms,
          'calls', rec.calls,
          'total_ms', rec.total_ms,
          'diagnostic_sql',
            format('SELECT query FROM extensions.pg_stat_statements WHERE queryid = %s;', rec.queryid),
          'fix_hint_sql',
            'EXPLAIN (ANALYZE, BUFFERS) <cole a query do diagnostic_sql aqui>;',
          'hint', 'Analise plano com EXPLAIN. Provavel Seq Scan em coluna sem indice, JOIN sem indice ou sort estourando work_mem.',
          'last_seen_at', now()
        )
      );
    END IF;

    queryid := rec.queryid;
    mean_ms := rec.mean_ms;
    calls := rec.calls;
    severity := v_sev;
    RETURN NEXT;
  END LOOP;

  -- Query que nao voltou ao corte: deixou de ser lenta. So fecha se a rodada
  -- mediu de verdade (v_medido) e se nao bateu no LIMIT 20 -- senao as queries
  -- fora das 20 primeiras seriam fechadas a cada rodada.
  IF v_medido AND v_achados < 20 THEN
  UPDATE public.system_alerts a
     SET resolved_at = now(),
         metadata = a.metadata || jsonb_build_object(
           'auto_resolved_at', now(),
           'auto_resolved_reason', 'scan_slow_query_hotspots: queryid ' || (a.metadata->>'queryid')
                                   || ' saiu do corte (calls >= 50 e mean >= 500 ms)',
           'resolved_in_round', true
         )
   WHERE a.alert_type = 'slow_query_hotspot'
     AND a.resolved_at IS NULL
     AND NOT ((a.metadata->>'dedupe_key') = ANY (v_vistas));
  END IF;

  RETURN;
END;
$function$
