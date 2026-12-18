-- ============================================================================
-- public.scan_tables_without_pk() volta a poder gravar alerta e entra na
-- rodada horaria de saude.
--
-- A deteccao esta certa (tabela sem chave primaria e replica identity
-- quebrada), mas a funcao nunca conseguiria avisar ninguem. Tres defeitos
-- medidos na definicao viva em producao em 06/12/2026:
--
--   1. e' declarada STABLE e faz INSERT INTO public.system_alerts. Em
--      plpgsql o INSERT so e' validado na primeira EXECUCAO daquele comando,
--      entao a funcao "passa" enquanto nao tem nada para alertar e estoura
--      com "INSERT is not allowed in a non-volatile function" exatamente no
--      dia em que aparece uma tabela sem PK;
--   2. grava em public.system_alerts (alert_type, severity, message,
--      metadata, entity_id) -- a tabela NAO tem coluna entity_id (as colunas
--      sao id, created_at, tenant_id, alert_type, severity, message,
--      metadata, resolved_at, resolved_by, dispatched_at, dispatch_status,
--      dispatch_error, title, description, source, dispatch_lease_until), e o
--      dedupe de 24h tambem le sa.entity_id;
--   3. o INSERT le "FROM public.scan_tables_without_pk(min_rows_critical,
--      allowlist)", ou seja, a funcao se chama dentro do proprio INSERT.
--
-- Medido hoje: 0 achados (toda tabela permanente de public tem PK e replica
-- identity valida), e e' por isso que o defeito nunca apareceu. Com o repo
-- criando tabela a cada migration, a vigilancia precisa estar de pe antes de
-- a primeira tabela sem PK entrar.
--
-- O que muda:
--   1. VOLATILE em vez de STABLE;
--   2. o INSERT nao cita mais entity_id; o dedupe de 24h passa para
--      metadata->>'dedup_key' = 'missing_pk:<tabela>:<achado>' (por tabela E
--      achado: a chave antiga, so por tabela, escondia o segundo achado da
--      mesma tabela);
--   3. uma passada so: FOR ... LOOP grava e devolve a linha, sem a chamada
--      recursiva;
--   4. title preenchido (a tela de alertas usa title);
--   5. entra no array de run_all_health_scans() (19 -> 20).
--
-- A deteccao, a classificacao de gravidade, a assinatura, o tipo de retorno e
-- o fix_sql nao mudaram.
--
-- Idempotente: CREATE OR REPLACE. Termina com bloco DO que cria uma tabela
-- sem PK, roda a funcao, confere que o alerta foi gravado e desfaz tudo --
-- a unica forma de provar que o INSERT funciona num banco com 0 achados.
-- ============================================================================

create or replace function public.scan_tables_without_pk(
  min_rows_critical bigint DEFAULT 1000000,
  allowlist text[] DEFAULT ARRAY['schema_migrations'::text, 'ar_internal_metadata'::text]
)
returns table(
  table_name text,
  finding text,
  severity text,
  estimated_rows bigint,
  replica_identity text,
  in_publication boolean
)
language plpgsql
volatile
security definer
set search_path to 'public', 'pg_catalog'
as $function$
DECLARE
  v_dedup_window interval := interval '24 hours';
  rec RECORD;
  v_dedup_key text;
  v_fix_sql text;
BEGIN
  FOR rec IN
    WITH cand AS (
      SELECT
        c.oid,
        c.relname::text AS tbl,
        c.relreplident,
        c.reltuples::bigint AS est_rows
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relkind IN ('r','p')                    -- ordinary + partitioned root
        AND c.relpersistence = 'p'                    -- permanent only
        AND NOT COALESCE(c.relispartition, false)     -- skip child partitions
        AND c.relname <> ALL (allowlist)
    ),
    enriched AS (
      SELECT
        cand.tbl,
        cand.relreplident,
        cand.est_rows,
        EXISTS(SELECT 1 FROM pg_index i WHERE i.indrelid = cand.oid AND i.indisprimary) AS has_pk,
        EXISTS(SELECT 1 FROM pg_index i WHERE i.indrelid = cand.oid AND i.indisreplident AND i.indisvalid) AS has_valid_replident_idx,
        EXISTS(SELECT 1 FROM pg_index i WHERE i.indrelid = cand.oid AND i.indisreplident AND NOT i.indisvalid) AS has_invalid_replident_idx,
        EXISTS(SELECT 1 FROM pg_publication_tables pt WHERE pt.schemaname = 'public' AND pt.tablename = cand.tbl) AS in_pub
      FROM cand
    ),
    findings AS (
      -- 1) No primary key
      SELECT tbl, 'no_primary_key'::text AS finding, est_rows, relreplident, in_pub
      FROM enriched WHERE NOT has_pk
      UNION ALL
      -- 2) REPLICA IDENTITY NOTHING (always critical for logical replication)
      SELECT tbl, 'replica_identity_nothing'::text, est_rows, relreplident, in_pub
      FROM enriched WHERE relreplident = 'n'
      UNION ALL
      -- 3) DEFAULT identity without PK backing it
      SELECT tbl, 'replica_identity_default_no_pk'::text, est_rows, relreplident, in_pub
      FROM enriched WHERE relreplident = 'd' AND NOT has_pk
      UNION ALL
      -- 4) USING INDEX pointing to an invalid/dropped index
      SELECT tbl, 'replica_identity_using_dropped_index'::text, est_rows, relreplident, in_pub
      FROM enriched WHERE relreplident = 'i' AND has_invalid_replident_idx AND NOT has_valid_replident_idx
    )
    SELECT
      f.tbl AS r_table_name,
      f.finding AS r_finding,
      CASE
        WHEN f.finding = 'replica_identity_nothing' THEN 'CRITICAL'
        WHEN f.in_pub THEN 'CRITICAL'
        WHEN f.est_rows >= min_rows_critical THEN 'CRITICAL'
        ELSE 'HIGH'
      END AS r_severity,
      f.est_rows AS r_estimated_rows,
      CASE f.relreplident
        WHEN 'd' THEN 'DEFAULT'
        WHEN 'n' THEN 'NOTHING'
        WHEN 'f' THEN 'FULL'
        WHEN 'i' THEN 'INDEX'
        ELSE f.relreplident::text
      END AS r_replica_identity,
      f.in_pub AS r_in_publication
    FROM findings f
    ORDER BY 3, 1, 2
  LOOP
    v_dedup_key := 'missing_pk:' || rec.r_table_name || ':' || rec.r_finding;

    v_fix_sql := CASE rec.r_finding
      WHEN 'no_primary_key' THEN
        format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS id uuid DEFAULT gen_random_uuid(); ALTER TABLE public.%I ADD CONSTRAINT %I PRIMARY KEY (id);',
               rec.r_table_name, rec.r_table_name, rec.r_table_name || '_pkey')
      WHEN 'replica_identity_default_no_pk' THEN
        format('ALTER TABLE public.%I ADD CONSTRAINT %I PRIMARY KEY (id);  -- ou REPLICA IDENTITY FULL como fallback',
               rec.r_table_name, rec.r_table_name || '_pkey')
      WHEN 'replica_identity_nothing' THEN
        format('ALTER TABLE public.%I REPLICA IDENTITY USING INDEX %I;  -- fallback: REPLICA IDENTITY FULL',
               rec.r_table_name, rec.r_table_name || '_pkey')
      WHEN 'replica_identity_using_dropped_index' THEN
        format('REINDEX TABLE public.%I; -- ou ALTER TABLE public.%I REPLICA IDENTITY USING INDEX <valid_idx>',
               rec.r_table_name, rec.r_table_name)
    END;

    IF NOT EXISTS (
      SELECT 1 FROM public.system_alerts sa
       WHERE sa.alert_type = 'db_missing_pk_or_replica_identity'
         AND sa.metadata->>'dedup_key' = v_dedup_key
         AND sa.created_at > now() - v_dedup_window
    ) THEN
      INSERT INTO public.system_alerts (alert_type, severity, title, message, metadata)
      VALUES (
        'db_missing_pk_or_replica_identity',
        rec.r_severity,
        format('Tabela public.%s sem chave primaria utilizavel (%s)', rec.r_table_name, rec.r_finding),
        format('Tabela public.%s: %s (%s rows, identity=%s, in_publication=%s)',
               rec.r_table_name, rec.r_finding, rec.r_estimated_rows,
               rec.r_replica_identity, rec.r_in_publication),
        jsonb_build_object(
          'dedup_key', v_dedup_key,
          'table_name', rec.r_table_name,
          'finding', rec.r_finding,
          'estimated_rows', rec.r_estimated_rows,
          'replica_identity', rec.r_replica_identity,
          'in_publication', rec.r_in_publication,
          'fix_sql', v_fix_sql,
          'wave', 13
        )
      );
    END IF;

    table_name       := rec.r_table_name;
    finding          := rec.r_finding;
    severity         := rec.r_severity;
    estimated_rows   := rec.r_estimated_rows;
    replica_identity := rec.r_replica_identity;
    in_publication   := rec.r_in_publication;
    RETURN NEXT;
  END LOOP;
END;
$function$;

-- Entra na rodada horaria (19 -> 20 scanners).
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
    'scan_cache_hit_ratio',
    'scan_fk_without_cascade',
    'scan_tables_without_pk'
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
-- PROVA: com 0 achados no banco, a unica forma de provar que o INSERT grava e'
-- criar uma tabela sem PK, rodar a funcao, conferir o alerta e desfazer. Tudo
-- dentro de um SAVEPOINT: a tabela e o alerta de teste nao sobrevivem ao bloco.
-- ============================================================================
do $prova$
declare
  v_vol      "char";
  v_linhas   int;
  v_alerta   int;
  v_msg      text;
begin
  select p.provolatile into v_vol
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'scan_tables_without_pk';
  if v_vol <> 'v' then
    raise exception 'PROVA FALHOU | scan_tables_without_pk continua % (precisa ser VOLATILE para gravar alerta)', v_vol;
  end if;

  if pg_get_functiondef(
       (select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public' and p.proname = 'scan_tables_without_pk')
     ) like '%entity_id%' then
    raise exception 'PROVA FALHOU | a funcao ainda cita entity_id, coluna que system_alerts nao tem';
  end if;

  if not pg_get_functiondef(
       (select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public' and p.proname = 'run_all_health_scans')
     ) like '%''scan_tables_without_pk''%' then
    raise exception 'PROVA FALHOU | scan_tables_without_pk nao entrou em run_all_health_scans';
  end if;

  begin
    create table public.zz_prova_sem_pk_20261206 (a int);

    select count(*) into v_linhas
      from public.scan_tables_without_pk()
     where table_name = 'zz_prova_sem_pk_20261206';

    select count(*) into v_alerta
      from public.system_alerts
     where alert_type = 'db_missing_pk_or_replica_identity'
       and metadata->>'table_name' = 'zz_prova_sem_pk_20261206';

    if v_linhas = 0 then
      raise exception 'PROVA FALHOU | a funcao nao detectou a tabela de teste sem PK';
    end if;
    if v_alerta = 0 then
      raise exception 'PROVA FALHOU | a funcao detectou mas nao gravou alerta para a tabela de teste';
    end if;

    v_msg := format('%s achado(s) e %s alerta(s) na tabela de teste', v_linhas, v_alerta);
    raise exception 'PROVA_OK_INTERNO';
  exception
    when others then
      if sqlerrm <> 'PROVA_OK_INTERNO' then
        raise;
      end if;
  end;

  if v_msg is null then
    raise exception 'PROVA FALHOU | o teste nao chegou a medir nada';
  end if;

  if exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
              where n.nspname = 'public' and c.relname = 'zz_prova_sem_pk_20261206') then
    raise exception 'PROVA FALHOU | a tabela de teste sobreviveu ao bloco';
  end if;
  if exists (select 1 from public.system_alerts
              where metadata->>'table_name' = 'zz_prova_sem_pk_20261206') then
    raise exception 'PROVA FALHOU | o alerta de teste sobreviveu ao bloco';
  end if;

  raise notice 'PROVA OK | VOLATILE, sem entity_id, na rodada; INSERT gravou (%); teste desfeito', v_msg;
end $prova$;
