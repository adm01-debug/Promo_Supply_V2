-- ============================================================================
-- Revive a vigilancia de "spill em disco" do banco.
--
-- public.scan_temp_files_spill() e public.temp_file_snapshots existem desde
-- julho/2026, mas NINGUEM chamava a funcao: ela nao esta no array de
-- public.run_all_health_scans() (unico caminho agendado, cron
-- `run-all-health-scans-hourly`, minuto 17 de cada hora) e nao tem cron
-- proprio. Ultimo snapshot gravado: 25/07/2026 12:20.
--
-- Enquanto isso o banco acumulou 25.416 arquivos temporarios e 56 GB de
-- escrita em disco desde o reset de 15/07/2026 (pg_stat_database). Spill em
-- disco e' sort/hash que nao cabe na memoria: a consulta vai para o disco e
-- fica lenta para todo mundo. Sem o scan, ninguem ve isso acontecendo.
--
-- O que esta migration faz:
--   1. limita o snapshot de comparacao a 3 horas, para um buraco no cron nao
--      virar alerta CRITICAL falso (a funcao pegava o snapshot anterior mais
--      recente, de qualquer idade, e os limites sao em bytes absolutos);
--   2. poe 'scan_temp_files_spill' no array de run_all_health_scans();
--   3. agenda a limpeza que ja existia (cleanup_old_temp_file_snapshots) para
--      a tabela nao crescer sem limite;
--   4. descarta os 145 snapshots de julho, ja vencidos pela retencao de 30
--      dias da propria funcao de limpeza.
--
-- Idempotente: CREATE OR REPLACE, unschedule antes do schedule, DELETE por
-- data. Termina com um bloco DO que reprova o apply se algo nao ficou no lugar.
-- ============================================================================

-- 1) Snapshot de comparacao com idade maxima de 3 horas.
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
  --    Sem esse teto, uma pausa no cron comparava contra um snapshot de dias
  --    atras e os limites em bytes absolutos viravam CRITICAL sem motivo.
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
      WHEN rec.d_bytes >= 10*1024*1024*1024 THEN 'CRITICAL'
      WHEN rec.d_bytes >= 1024*1024*1024    THEN 'HIGH'
      WHEN rec.d_bytes >= 100*1024*1024     THEN 'MEDIUM'
      ELSE NULL
    END;

    CONTINUE WHEN v_sev IS NULL;

    v_dedupe_key := 'temp_spill:' || rec.datname;

    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts
      WHERE (metadata->>'dedupe_key') = v_dedupe_key
        AND status = 'open'
        AND created_at > now() - interval '1 hour'
    ) THEN
      INSERT INTO public.system_alerts(alert_type, severity, title, message, metadata, status)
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
        ),
        'open'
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

-- 2) O scan entra na rodada horaria de saude.
create or replace function public.run_all_health_scans()
returns uuid
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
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
    'scan_temp_files_spill'
  ];
BEGIN
  INSERT INTO public.health_scan_runs (id, started_at, total_scanners)
    VALUES (v_run_id, v_started, array_length(v_scanners, 1));

  FOREACH v_scanner IN ARRAY v_scanners LOOP
    v_scan_start := clock_timestamp();
    BEGIN
      -- Executa; ignoramos o resultset (o efeito colateral é gravar alertas)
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

-- 3) Limpeza diaria da tabela de snapshots (funcao ja existia, sem agenda).
do $cron$
begin
  perform cron.unschedule('cleanup-temp-file-snapshots-daily');
exception when others then
  null;
end $cron$;

select cron.schedule(
  'cleanup-temp-file-snapshots-daily',
  '35 3 * * *',
  'SELECT public.cleanup_old_temp_file_snapshots()'
);

-- 4) Snapshots de julho: ja vencidos pela retencao de 30 dias.
delete from public.temp_file_snapshots where captured_at < now() - interval '30 days';

-- ============================================================================
-- PROVA: reprova o apply se o scan nao entrou na rodada, se o teto de 3 horas
-- nao esta na funcao ou se a limpeza nao ficou agendada e ativa.
-- ============================================================================
do $prova$
declare
  v_no_array boolean;
  v_teto     boolean;
  v_cron     boolean;
  v_velhos   bigint;
begin
  select pg_get_functiondef(p.oid) like '%''scan_temp_files_spill''%'
    into v_no_array
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'run_all_health_scans';

  select pg_get_functiondef(p.oid) like '%interval ''3 hours''%'
    into v_teto
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'scan_temp_files_spill';

  select exists (
    select 1 from cron.job
     where jobname = 'cleanup-temp-file-snapshots-daily' and active
  ) into v_cron;

  select count(*) into v_velhos
    from public.temp_file_snapshots
   where captured_at < now() - interval '30 days';

  if not coalesce(v_no_array, false) then
    raise exception 'PROVA FALHOU | scan_temp_files_spill nao entrou em run_all_health_scans';
  end if;
  if not coalesce(v_teto, false) then
    raise exception 'PROVA FALHOU | o teto de 3 horas nao esta em scan_temp_files_spill';
  end if;
  if not v_cron then
    raise exception 'PROVA FALHOU | cron cleanup-temp-file-snapshots-daily ausente ou inativo';
  end if;
  if v_velhos > 0 then
    raise exception 'PROVA FALHOU | sobraram % snapshots vencidos', v_velhos;
  end if;

  raise notice 'PROVA OK | scan na rodada horaria, teto de 3h aplicado, limpeza diaria agendada, 0 snapshots vencidos';
end $prova$;
