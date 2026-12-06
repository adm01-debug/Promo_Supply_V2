-- ============================================================================
-- Dois scanners nunca conseguiriam gravar alerta: public.system_alerts NAO tem
-- coluna "status".
--
-- Medido em producao 06/12/2026: as colunas de public.system_alerts sao id,
-- created_at, tenant_id, alert_type, severity, message, metadata, resolved_at,
-- resolved_by, dispatched_at, dispatch_status, dispatch_error, title,
-- description, source, dispatch_lease_until. "Aberto" e' resolved_at IS NULL --
-- e' assim que public.scan_scan_runs_sla() e a tela de alertas leem. Mesmo erro
-- que derruba scan_slow_query_hotspots ("column \"status\" does not exist").
--
-- scan_temp_files_spill() e scan_idle_in_transaction() referenciam status nos
-- dois pontos do caminho de disparo (a guarda NOT EXISTS e a lista de colunas
-- do INSERT). plpgsql so valida isso na primeira execucao da instrucao, por
-- isso as duas passaram verde enquanto nao tinham nada para alertar:
--
--   * scan_temp_files_spill entrou na rodada em 20261206170000 (#844) e a
--     execucao das 12:17 UTC deu 14 de 14 ok porque sem snapshot anterior o FOR
--     nao tem linha nenhuma;
--   * scan_idle_in_transaction entrou em 20261206190000 (#845) e so monta o
--     INSERT quando existe sessao parada com transacao aberta ha mais de 2 min.
--
-- O spill tem ainda um segundo defeito no mesmo caminho: o limite CRITICAL
-- 10*1024*1024*1024 = 10737418240 nao cabe em integer. Foi o que apareceu
-- primeiro, no run bc0b3072-b611-4de0-a1c1-f8c16fe3ebff das 12:55 UTC:
-- 15 scanners, 14 ok, 1 falha -> scan_temp_files_spill "integer out of range".
-- Como o bloco EXCEPTION da rodada reverte a subtransacao, o snapshot que o
-- proprio scanner tinha acabado de gravar foi descartado (temp_file_snapshots
-- ficou com 1 linha, de 12:17, em vez de 2) e a rodada abriu um
-- health_scan_failure CRITICAL. Sem esta correcao isso se repete a cada hora.
--
-- Os outros dois limites cabem em integer (100*1024*1024 = 104857600 e
-- 1024*1024*1024 = 1073741824), por isso so o CRITICAL muda.
--
-- Idempotente: CREATE OR REPLACE nas duas. Termina com um bloco DO que chama o
-- spill de verdade e testa a lista de colunas do INSERT, revertendo a linha de
-- teste: se algo ainda estiver errado, o apply reprova.
-- ============================================================================

-- 1) Spill: limite CRITICAL em bigint e "aberto" por resolved_at.
create or replace function public.scan_temp_files_spill()
returns table(datname text, delta_files bigint, delta_bytes bigint, severity text)
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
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
$function$;

-- 2) Transacao aberta: "aberto" por resolved_at.
create or replace function public.scan_idle_in_transaction()
returns table(pid integer, idle_seconds numeric, aborted boolean, severity text)
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
DECLARE
  rec RECORD;
  v_sev text;
  v_dedupe_key text;
BEGIN
  FOR rec IN
    SELECT
      a.pid,
      a.usename,
      a.application_name,
      a.state,
      (a.state = 'idle in transaction (aborted)') AS is_aborted,
      EXTRACT(EPOCH FROM (now() - a.state_change))::numeric AS idle_s,
      EXTRACT(EPOCH FROM (now() - a.xact_start))::numeric AS xact_age_s,
      a.query
    FROM pg_stat_activity a
    WHERE a.state IN ('idle in transaction', 'idle in transaction (aborted)')
      AND a.pid <> pg_backend_pid()
      AND a.backend_type = 'client backend'
      AND a.state_change < now() - interval '2 minutes'
  LOOP
    v_sev := CASE
      WHEN rec.is_aborted AND rec.idle_s >= 300 THEN 'CRITICAL'
      WHEN rec.idle_s >= 1800 THEN 'CRITICAL'
      WHEN rec.idle_s >= 600  THEN 'HIGH'
      ELSE 'MEDIUM'
    END;

    v_dedupe_key := 'idle_in_txn:' || rec.pid::text;

    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE (metadata->>'dedupe_key') = v_dedupe_key
        AND resolved_at IS NULL
        AND created_at > now() - interval '30 minutes'
    ) THEN
      INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata)
      VALUES (
        'idle_in_transaction',
        v_sev,
        format('Sessão %s idle-in-transaction%s há %ss',
               rec.pid,
               CASE WHEN rec.is_aborted THEN ' (aborted)' ELSE '' END,
               round(rec.idle_s)),
        format('User=%s app=%s xact_age=%ss last_query=%s',
               COALESCE(rec.usename,'?'),
               COALESCE(rec.application_name,''),
               round(rec.xact_age_s),
               left(COALESCE(rec.query,''), 500)),
        jsonb_build_object(
          'dedupe_key', v_dedupe_key,
          'pid', rec.pid,
          'idle_seconds', rec.idle_s,
          'xact_age_seconds', rec.xact_age_s,
          'aborted', rec.is_aborted,
          'diagnostic_sql',
            'SELECT pid, state, xact_start, state_change, backend_xmin, query FROM pg_stat_activity WHERE pid = ' || rec.pid || ';',
          'fix_sql_cancel', 'SELECT pg_cancel_backend(' || rec.pid || ');',
          'fix_sql_terminate', 'SELECT pg_terminate_backend(' || rec.pid || ');',
          'hint', 'Bug clássico: BEGIN sem COMMIT/ROLLBACK. Segura xmin (bloqueia vacuum) e locks. Verifique pooler e finalização de transações no client.'
        )
      );
    END IF;

    pid := rec.pid;
    idle_seconds := rec.idle_s;
    aborted := rec.is_aborted;
    severity := v_sev;
    RETURN NEXT;
  END LOOP;
END;
$function$;

-- ============================================================================
-- PROVA: nenhuma das duas pode mais citar "status"; o spill tem de rodar de
-- verdade (com o snapshot anterior no lugar, o que exercita o CASE das
-- gravidades) e gravar snapshot; e a lista de colunas do INSERT de alerta tem
-- de ser aceita pela tabela.
-- ============================================================================
do $prova$
declare
  v_spill  text;
  v_idle   text;
  v_antes  bigint;
  v_depois bigint;
  v_id     uuid;
begin
  select pg_get_functiondef(p.oid) into v_spill
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'scan_temp_files_spill';

  select pg_get_functiondef(p.oid) into v_idle
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'scan_idle_in_transaction';

  if v_spill like '%status%' then
    raise exception 'PROVA FALHOU | scan_temp_files_spill ainda cita status';
  end if;
  if v_idle like '%status%' then
    raise exception 'PROVA FALHOU | scan_idle_in_transaction ainda cita status';
  end if;
  if v_spill not like '%10::bigint*1024*1024*1024%' then
    raise exception 'PROVA FALHOU | limite CRITICAL do spill nao esta em bigint';
  end if;

  select count(*) into v_antes from public.temp_file_snapshots;
  perform count(*) from public.scan_temp_files_spill();
  select count(*) into v_depois from public.temp_file_snapshots;

  if v_depois <= v_antes then
    raise exception 'PROVA FALHOU | scan_temp_files_spill nao gravou snapshot (% -> %)', v_antes, v_depois;
  end if;

  insert into public.system_alerts(alert_type, severity, title, message, metadata)
  values ('prova_colunas_insert', 'LOW', 'prova', 'prova', '{}'::jsonb)
  returning id into v_id;
  delete from public.system_alerts where id = v_id;

  raise notice 'PROVA OK | spill rodou sem overflow (snapshots % -> %) e o INSERT de alerta e aceito', v_antes, v_depois;
end $prova$;
