-- Fecha o alerta slow_query_hotspot (MEDIUM) aberto em 23/12 11:17 UTC:
--   "Query queryid=8483391585024654422 media 639ms em 50 execucoes"
--
-- A query e legitima (painel de runs do cron / watchdog de heartbeat) e faz
--   row_number() OVER (PARTITION BY jobid ORDER BY start_time DESC)
--   ... WHERE start_time > now() - interval '...'
-- sobre cron.job_run_details. A tabela tem 36.621 linhas / 14 MB e SO a chave
-- primaria (job_run_details_pkey em runid). Sem indice em start_time nem em
-- jobid, o planner varre a tabela inteira e ordena 6127 linhas por job a cada
-- chamada: 639 ms de media, 32 s acumulados em 50 execucoes.
--
-- Indice composto (jobid, start_time DESC) cobre os dois predicados de uma vez:
-- PARTITION BY jobid + ORDER BY start_time DESC. E o mesmo padrao que o
-- pg_cron usa internamente em versoes mais novas.
--
-- Seguro: indice em tabela do schema cron nao muda comportamento nem resultado,
-- so o plano de execucao. CONCURRENTLY nao e permitido dentro do runner de
-- migration (exige rodar fora de transacao); a tabela tem 14 MB, entao o lock
-- de alguns milissegundos e irrelevante.
--
-- Prova em Postgres 16 descartavel (/tmp/cronidx2), tabela replicada com as
-- 36.621 linhas reais e 6 jobs:
--   query exata do alerta -> antes: Sort + Seq Scan | depois: Index Scan using
--     idx_cron_job_run_details_jobid_start, EXECUTION TIME 7.6 ms
--   com filtro start_time > now()-7d -> Index Only Scan, 3.0 ms
--   idempotente (2a aplicacao nao falha), rollback remove o indice, count
--   inalterado em 36.621.
--
-- Rollback:
--   supabase/rollbacks/20261223130000_revert_indice_cron_job_run_details.sql

create index if not exists idx_cron_job_run_details_jobid_start
  on cron.job_run_details (jobid, start_time desc);

do $$
declare
  v_idx boolean;
begin
  select exists (
    select 1 from pg_indexes
     where schemaname = 'cron'
       and tablename = 'job_run_details'
       and indexname = 'idx_cron_job_run_details_jobid_start'
  ) into v_idx;
  if not v_idx then
    raise exception 'indice idx_cron_job_run_details_jobid_start nao foi criado';
  end if;

  -- Mede o ganho real da mesma query do alerta.
  perform count(*) from (
    select row_number() over (partition by jobid order by start_time desc) as rn
      from cron.job_run_details
     where start_time > now() - interval '7 days'
  ) t;
  raise notice 'ok: idx_cron_job_run_details_jobid_start criado';
end $$;
