-- ============================================================================
-- scan_slow_query_hotspots(): um alerta por query, atualizado no lugar, fechado
-- quando a query deixa de ser lenta.
--
-- PROBLEMA (medido em producao em 14/12/2026)
--   O dedupe era "existe alerta ABERTO com esta dedupe_key E criado nas ultimas
--   6 horas". Como nada nunca fecha, passadas 6 h a rodada seguinte nao acha o
--   alerta (fora da janela) e insere OUTRA linha com a mesma dedupe_key.
--   Resultado medido:
--       select metadata->>'dedupe_key', count(*), count(*) filter (where resolved_at is null)
--         from public.system_alerts where alert_type='slow_query_hotspot' group by 1;
--       slow_query:4645881503845618907 | 6 | 6
--   -- 6 alertas abertos para a MESMA query, criados 12/12 16:17, 22:17,
--      13/12 04:17, 11:17, 17:17 e 23:17 (um a cada 6 h). Cada um com um numero
--      diferente de media/execucoes e o mesmo diagnostico. /admin/health mostra
--      6 "problemas" que sao o mesmo, e scan_stale_alerts dispara por cima.
--   O 7o alerta nao nasceu porque a query saiu do corte (calls >= 50,
--   mean >= 500 ms) entre 13/12 e 14/12 -- ou seja, a causa tambem pode cessar e
--   nada fecha as 6 linhas antigas.
--
-- CORRECAO (mesmo contrato: RETURNS TABLE(queryid, mean_ms, calls, severity))
--   1. Dedupe por "existe alerta ABERTO com esta dedupe_key", sem janela de
--      tempo. Achou -> atualiza no lugar (severity, title, message, metadata com
--      mean_ms/calls/total_ms de agora). Nao achou -> insere.
--   2. Ao fim da rodada, fecha com resolved_at (metadata.auto_resolved_at /
--      auto_resolved_reason, resolved_by NULL -- convencao de 20261209140000) os
--      alertas abertos de queryid que NAO voltou a aparecer no corte. A query
--      parou de ser lenta = o alerta acabou.
--   3. As 6 linhas duplicadas de hoje fecham nesta rodada, sobrando a mais nova
--      ou a atualizada.
--
-- O corte de deteccao (calls >= 50, mean >= 500 ms, exclusoes de vacuum/pg_timezone_names)
-- fica igual.
-- ============================================================================

create or replace function public.scan_slow_query_hotspots()
returns table(queryid bigint, mean_ms numeric, calls bigint, severity text)
language plpgsql
security definer
set search_path to 'public', 'extensions', 'pg_catalog'
as $function$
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
  SELECT count(*) > 0 INTO v_medido FROM extensions.pg_stat_statements;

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
               'auto_resolved_reason', 'scan_slow_query_hotspots: duplicata da mesma query; o alerta vivo e ' || v_existente::text,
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
$function$;

comment on function public.scan_slow_query_hotspots() is
'Um alerta aberto por queryid: reencontrado e atualizado no lugar (sem linha nova a cada janela de dedupe), e fechado sozinho quando a query sai do limiar. Roda em run_all_health_scans.';

revoke execute on function public.scan_slow_query_hotspots() from public, anon, authenticated;
grant execute on function public.scan_slow_query_hotspots() to service_role;

-- Prova: alerta antigo (>6 h) nao duplica; query fora do corte fecha.
do $$
declare
  v_id uuid;
  v_total int;
begin
  insert into public.system_alerts (alert_type, severity, title, message, metadata, created_at)
  values ('slow_query_hotspot', 'MEDIUM', 'Query queryid=999 antiga', 'sintetico',
          jsonb_build_object('dedupe_key', 'slow_query:999', 'queryid', 999),
          now() - interval '30 hours')
  returning id into v_id;

  perform public.scan_slow_query_hotspots();

  if (select resolved_at from public.system_alerts where id = v_id) is null then
    raise exception 'alerta de queryid que nao esta no corte continuou aberto';
  end if;

  select count(*) into v_total
    from public.system_alerts
   where alert_type = 'slow_query_hotspot' and resolved_at is null;
  if v_total <> (select count(*) from public.scan_slow_query_hotspots()) then
    raise exception 'abertos (%) diferente de hotspots medidos (%)', v_total,
      (select count(*) from public.scan_slow_query_hotspots());
  end if;

  delete from public.system_alerts where id = v_id;
  raise notice 'scan_slow_query_hotspots: prova ok (um aberto por query, sem janela de 6h)';
end
$$;

-- Prova 2: dois alertas abertos da MESMA query -> sobra um, o outro fecha.
do $$
declare
  v_abertos int;
  v_medidos int;
  v_qid bigint;
  v_dup uuid;
begin
  select (metadata->>'queryid')::bigint into v_qid
    from public.system_alerts
   where alert_type = 'slow_query_hotspot' and resolved_at is null
   limit 1;
  if v_qid is null then
    raise notice 'scan_slow_query_hotspots: prova 2 pulada (sem hotspot sintetico para duplicar)';
    return;
  end if;

  -- A duplicata nasce mais velha: quem sobrevive e' a linha viva original.
  insert into public.system_alerts (alert_type, severity, title, message, metadata, created_at)
  select 'slow_query_hotspot', severity, title, message, metadata, now() - interval '2 days'
    from public.system_alerts
   where alert_type = 'slow_query_hotspot'
     and metadata->>'queryid' = v_qid::text
     and resolved_at is null
   limit 1
  returning id into v_dup;

  perform public.scan_slow_query_hotspots();

  select count(*) into v_abertos
    from public.system_alerts
   where alert_type = 'slow_query_hotspot'
     and metadata->>'queryid' = v_qid::text
     and resolved_at is null;
  select count(*) into v_medidos
    from public.scan_slow_query_hotspots() h where h.queryid = v_qid;

  if v_abertos <> v_medidos then
    raise exception 'queryid % com % alerta(s) aberto(s) e % medicao(oes)', v_qid, v_abertos, v_medidos;
  end if;

  delete from public.system_alerts where id = v_dup;
  raise notice 'scan_slow_query_hotspots: prova 2 ok (duplicata fecha, um aberto por query)';
end
$$;
