-- ============================================================================
-- scan_slow_query_hotspots(): le extensions.pg_stat_statements UMA vez por
-- rodada, nao duas.
--
-- PROBLEMA (medido em producao em 25/12/2026)
--   Na versao 1.11 do pg_stat_statements instalada aqui, extensions.pg_stat_statements
--   e' uma VIEW sobre pg_stat_statements(true) -- a variante showtext, que faz
--   pg_get_querydef() em todas as linhas (3.373 statements, 1.322 kB de texto) a
--   CADA leitura. Com work_mem = 2184 kB a materializacao derrama em disco.
--   Medido com pg_stat_database.temp_bytes antes/depois da mesma query:
--       select count(*) from extensions.pg_stat_statements        -> 2.626 KB
--       select 1 from extensions.pg_stat_statements limit 1       -> 2.634 KB
--       select exists (select 1 from pg_stat_statements(false) limit 1) -> 0 KB
--   Ou seja: QUALQUER leitura da view custa ~2,6 MB, inclusive a sonda
--   "a tabela esta vazia?" que so precisa de um booleano.
--
--   A funcao lia a view duas vezes por rodada:
--       1. SELECT count(*) > 0 INTO v_medido FROM extensions.pg_stat_statements;
--       2. FOR rec IN SELECT ... FROM extensions.pg_stat_statements ... LIMIT 20
--   Somadas, 5.218 KB por rodada (medido isolando o scanner). O job
--   run_all_health_scans() roda 23 scanners de hora em hora e os outros 22 gastam
--   0 KB: este sozinho respondia por ~7,6 MB/h e pelos picos de 120-170 MB por
--   hora que disparam o alerta temp_file_spill.
--
-- CORRECAO (mesmo contrato: RETURNS TABLE(queryid, mean_ms, calls, severity))
--   A sonda passa a ler pg_stat_statements(false), que devolve exatamente as
--   mesmas linhas (mesma quantidade, mesmos queryid) sem carregar o texto da
--   query -- e custa 0 KB. A leitura completa continua sendo uma so, no FOR.
--   Resultado medido: 5.218 KB -> ~2.609 KB por rodada.
--
--   O que NAO muda: corte de deteccao (calls >= 50, mean >= 500 ms, exclusoes de
--   vacuum/scan_slow_query_hotspots/pg_timezone_names, rolname NOT IN
--   ('supabase_admin','postgres')), LIMIT 20, um alerta aberto por queryid,
--   atualizacao no lugar, fechamento de duplicatas e fechamento do que saiu do
--   corte com metadata.auto_resolved_at (convencao de 20261209140000).
--
-- NAO mexer em scan_fk_without_cascade: os 2.609 KB que ele aparece gastando
-- dentro de health_scan_runs sao atribuicao do statement pai (track=top), nao
-- leitura da view. Chamado isolado, ele e scan_fk_without_cascade_listar()
-- gastam 0 KB (medido em 25/12/2026).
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
$function$;

comment on function public.scan_slow_query_hotspots() is
  'Detecta queries lentas em extensions.pg_stat_statements (calls >= 50, media >= 500 ms), mantem um alerta aberto por queryid e fecha o que saiu do corte. Le a view uma unica vez por rodada (a sonda de vazio usa pg_stat_statements(false) por custar 0 KB de temp).';

revoke execute on function public.scan_slow_query_hotspots() from public, anon, authenticated;
grant execute on function public.scan_slow_query_hotspots() to service_role;

-- Prova: a sonda de vazio devolve o mesmo booleano que a leitura da view publica,
-- ou seja, a troca por pg_stat_statements(false) nao muda o comportamento.
do $$
declare
  v_publica boolean;
  v_false   boolean;
  v_linhas  bigint;
  v_linhas_false bigint;
begin
  select count(*) > 0 into v_publica from extensions.pg_stat_statements;
  select count(*) > 0 into v_false   from pg_stat_statements(false);
  select count(*) into v_linhas       from extensions.pg_stat_statements;
  select count(*) into v_linhas_false from pg_stat_statements(false);

  if v_publica is distinct from v_false then
    raise exception 'sonda mudou de resultado: view publica=%, pg_stat_statements(false)=%',
      v_publica, v_false;
  end if;
  if v_linhas <> v_linhas_false then
    raise exception 'contagem divergente: view publica=%, pg_stat_statements(false)=%',
      v_linhas, v_linhas_false;
  end if;

  raise notice 'scan_slow_query_hotspots: prova ok (sonda com pg_stat_statements(false) equivale a view publica; % linhas)',
    v_linhas;
end
$$;