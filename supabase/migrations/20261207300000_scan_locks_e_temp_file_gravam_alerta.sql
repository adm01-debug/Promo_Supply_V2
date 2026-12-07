-- ============================================================================
-- scan_blocking_locks() e scan_temp_file_usage(...) nunca conseguiriam gravar
-- alerta: citam colunas que public.system_alerts NAO tem (achado GD-08).
--
-- Colunas de public.system_alerts (snapshot de contexto, 07/12/2026): id,
-- created_at, tenant_id, alert_type, severity, message, metadata, resolved_at,
-- resolved_by, dispatched_at, dispatch_status, dispatch_error, title,
-- description, source, dispatch_lease_until. Nao existem "status" nem
-- "entity_id". Mesmo defeito corrigido em 20261206200000 para outros scanners:
-- plpgsql so valida as colunas quando a instrucao executa, entao as duas
-- funcoes passam enquanto nao ha nada para alertar e falham com
-- 'column "..." does not exist' no primeiro alerta de verdade.
--
--   * scan_blocking_locks: a guarda NOT EXISTS lia "status = 'open'" e o INSERT
--     gravava a coluna "status". "Aberto" aqui e' resolved_at IS NULL (e' assim
--     que scan_idle_in_transaction e a tela de alertas leem).
--   * scan_temp_file_usage: a guarda lia "entity_id = v_datname" e o INSERT
--     gravava "entity_id". O banco ja vai em metadata->>'datname' (no
--     jsonb_build_object do proprio INSERT), que passa a ser a chave da dedupe.
--     Segundo defeito no mesmo INSERT, achado ao executar a funcao no fixture:
--     format('%.2f', ...) e' invalido no Postgres (format() nao aceita precisao:
--     'unrecognized format() type specifier "."'). Passa a format('%s', round(x, 2)).
--
-- Nenhum chamador hoje (nao esta em run_all_health_scans nem no cron); a
-- correcao tira a armadilha de quem for ligar. Assinatura, SECURITY DEFINER,
-- search_path e grants (so service_role) ficam como estao: CREATE OR REPLACE
-- preserva o ACL.
--
-- Idempotente: CREATE OR REPLACE. Termina com bloco DO que prova o resultado;
-- as linhas de teste do bloco sao revertidas por sub-transacao.
-- ============================================================================

-- 1) scan_blocking_locks: "aberto" por resolved_at IS NULL, sem coluna status.
create or replace function public.scan_blocking_locks()
 returns table(blocker_pid integer, blocked_count integer, wait_seconds numeric, severity text)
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

-- 2) scan_temp_file_usage: dedupe por metadata->>'datname', sem coluna entity_id.
create or replace function public.scan_temp_file_usage(
  warn_mb_per_min numeric default 10,
  crit_mb_per_min numeric default 100,
  warn_files_per_min numeric default 5,
  crit_files_per_min numeric default 30)
 returns void
 language plpgsql
 security definer
 set search_path to 'public', 'pg_catalog'
as $function$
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

-- ============================================================================
-- PROVA: nenhuma das duas cita mais status/entity_id; assinatura, SECURITY
-- DEFINER, search_path e grants seguem iguais; scan_temp_file_usage grava
-- alerta de verdade (com snapshot anterior semeado e limiares zerados) e o
-- INSERT/guarda de scan_blocking_locks sao aceitos pela tabela. Tudo que o
-- bloco grava e' revertido por sub-transacao.
-- ============================================================================
do $prova$
declare
  v_blk   text;
  v_tmp   text;
  v_n     int;
  v_curr  record;
begin
  select pg_get_functiondef('public.scan_blocking_locks()'::regprocedure) into v_blk;
  select pg_get_functiondef('public.scan_temp_file_usage(numeric,numeric,numeric,numeric)'::regprocedure) into v_tmp;

  if v_blk ~* '\mstatus\M' then
    raise exception 'PROVA FALHOU | scan_blocking_locks ainda cita status';
  end if;
  if v_blk not like '%resolved_at IS NULL%' then
    raise exception 'PROVA FALHOU | scan_blocking_locks nao usa resolved_at IS NULL';
  end if;
  if v_tmp ~* 'entity_id' then
    raise exception 'PROVA FALHOU | scan_temp_file_usage ainda cita entity_id';
  end if;

  select count(*) into v_n
    from pg_proc p
   where p.oid in ('public.scan_blocking_locks()'::regprocedure,
                   'public.scan_temp_file_usage(numeric,numeric,numeric,numeric)'::regprocedure)
     and p.prosecdef
     and p.proconfig = array['search_path=public, pg_catalog'];
  if v_n <> 2 then
    raise exception 'PROVA FALHOU | SECURITY DEFINER/search_path divergem (% de 2 corretas)', v_n;
  end if;

  if has_function_privilege('anon', 'public.scan_blocking_locks()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.scan_blocking_locks()', 'EXECUTE')
     or has_function_privilege('anon', 'public.scan_temp_file_usage(numeric,numeric,numeric,numeric)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.scan_temp_file_usage(numeric,numeric,numeric,numeric)', 'EXECUTE') then
    raise exception 'PROVA FALHOU | anon/authenticated passaram a executar um dos scanners';
  end if;

  -- scan_blocking_locks sem bloqueio real nao devolve linha: so prova que roda.
  perform count(*) from public.scan_blocking_locks();

  -- Mesmas guarda e lista de colunas do INSERT de scan_blocking_locks.
  begin
    perform 1 from public.system_alerts
     where (metadata->>'dedupe_key') = 'blocking_lock:0'
       and resolved_at is null
       and created_at > now() - interval '15 minutes';
    insert into public.system_alerts(alert_type, severity, title, message, metadata)
    values ('blocking_lock', 'MEDIUM', 'prova', 'prova', '{"dedupe_key":"blocking_lock:0"}'::jsonb);
    raise exception 'prova_rollback';
  exception when others then
    if sqlerrm <> 'prova_rollback' then raise; end if;
  end;

  -- scan_temp_file_usage: semeia snapshot anterior igual ao atual, zera os
  -- limiares e exige que o alerta seja gravado com o datname no metadata.
  begin
    select temp_files, temp_bytes, stats_reset into v_curr
      from pg_stat_database where datname = current_database();
    delete from public.system_alerts
     where alert_type = 'db_temp_file_spill' and (metadata->>'datname') = current_database();
    insert into public.temp_file_snapshots(captured_at, datname, temp_files, temp_bytes, stats_reset)
    values (now() - interval '1 second', current_database(), v_curr.temp_files, v_curr.temp_bytes, v_curr.stats_reset);
    perform public.scan_temp_file_usage(0, 0, 0, 0);
    select count(*) into v_n from public.system_alerts
     where alert_type = 'db_temp_file_spill' and (metadata->>'datname') = current_database();
    if v_n <> 1 then
      raise exception 'PROVA FALHOU | scan_temp_file_usage nao gravou o alerta (% linhas)', v_n;
    end if;
    raise exception 'prova_rollback';
  exception when others then
    if sqlerrm <> 'prova_rollback' then raise; end if;
  end;

  raise notice 'PROVA OK | scan_blocking_locks e scan_temp_file_usage gravam em system_alerts sem status/entity_id';
end $prova$;
