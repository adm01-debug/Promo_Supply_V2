-- ============================================================================
-- Apaga a versao quebrada de dois scanners e liga as versoes boas.
--
-- public.scan_connection_saturation e public.scan_cache_hit_ratio existem em
-- DUAS assinaturas cada uma, e por isso a chamada sem argumento -- que e' como
-- public.run_all_health_scans() chama, via format('SELECT count(*) FROM
-- public.%I()') -- falha com "function public.scan_connection_saturation() is
-- not unique". Era por isso que nenhuma das duas estava na rodada.
--
-- Medido em producao 06/12/2026:
--
--   scan_connection_saturation()                        32 linhas, retorna jsonb,
--     cita a coluna "status" de system_alerts (que nao existe) -> quebrada
--   scan_connection_saturation(warn_pct=70, crit_pct=90) 96 linhas, retorna TABLE,
--     nao cita status -> funciona: 1 linha, 0 alertas (15 de 60 conexoes, 25%)
--
--   scan_cache_hit_ratio()                               35 linhas, retorna jsonb,
--     cita "status" -> quebrada
--   scan_cache_hit_ratio(min_ratio=0.95, min_reads=10000) 73 linhas, retorna TABLE,
--     nao cita status -> funciona: 0 linhas, 0 alertas
--
-- Nada chama as versoes sem argumento: 0 funcoes de public, 0 jobs de cron e
-- 0 views referenciam qualquer uma das duas, e em src/ elas aparecem apenas no
-- types.ts gerado (que o types-sync.yml regera). Por isso o caminho e' apagar
-- a versao quebrada, nao renomear: com uma assinatura so, a chamada sem
-- argumento da rodada passa a resolver na versao boa.
--
-- Volume de alerta: o de cache tem janela de 24 horas por tabela. O de conexao
-- nao tem guarda e so dispara a partir de 70% de uso -- nesse caso repete um
-- alerta por hora enquanto durar, o que para um sinal de incidente e'
-- aceitavel de proposito.
--
-- Idempotente: DROP ... IF EXISTS com a assinatura exata e CREATE OR REPLACE.
-- Termina com bloco DO que chama as duas pelo mesmo caminho da rodada.
-- ============================================================================

-- 1) Fora as versoes quebradas (sem argumento, retornando jsonb, citando status).
drop function if exists public.scan_connection_saturation();
drop function if exists public.scan_cache_hit_ratio();

-- 2) As duas entram na rodada horaria (16 -> 18).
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
    'scan_temp_files_spill',
    'scan_idle_in_transaction',
    'scan_slow_query_hotspots',
    'scan_connection_saturation',
    'scan_cache_hit_ratio'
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

-- ============================================================================
-- PROVA: cada nome tem de ter sobrado com UMA assinatura, as duas tem de estar
-- na rodada e a chamada sem argumento (o caminho que a rodada usa) tem de
-- funcionar nas duas.
-- ============================================================================
do $prova$
declare
  v_run   text;
  v_qtd   int;
  v_nome  text;
begin
  select pg_get_functiondef(p.oid) into v_run
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'run_all_health_scans';

  foreach v_nome in array array['scan_connection_saturation','scan_cache_hit_ratio'] loop
    select count(*) into v_qtd
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = v_nome;

    if v_qtd <> 1 then
      raise exception 'PROVA FALHOU | % ficou com % assinaturas, esperado 1', v_nome, v_qtd;
    end if;

    if v_run not like '%''' || v_nome || '''%' then
      raise exception 'PROVA FALHOU | % nao entrou em run_all_health_scans', v_nome;
    end if;

    -- mesmo caminho da rodada: chamada sem argumento
    execute format('SELECT count(*) FROM public.%I()', v_nome);
  end loop;

  raise notice 'PROVA OK | uma assinatura por nome, 18 scanners na rodada, chamada sem argumento funciona nas duas';
end $prova$;
