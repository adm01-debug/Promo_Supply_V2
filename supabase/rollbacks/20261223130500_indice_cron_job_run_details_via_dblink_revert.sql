-- Rollback de 20261223130500_indice_cron_job_run_details_via_dblink.sql
--
-- ATENCAO: sem o indice a query do alerta slow_query_hotspot volta a varrer
-- 37 mil linhas de cron.job_run_details e a media volta a ~639ms.
-- Este DROP tambem exige ser dono da tabela; se o canal de aplicacao nao
-- conseguir, use o mesmo caminho dblink da migration.

do $$
begin
  if exists (select 1 from pg_indexes where schemaname='cron'
              and tablename='job_run_details'
              and indexname='idx_cron_job_run_details_jobid_start') then
    execute 'drop index cron.idx_cron_job_run_details_jobid_start';
    raise notice 'indice removido';
  else
    raise notice 'indice ja ausente';
  end if;
end $$;
