-- Rollback de 20261223130500_indice_cron_job_run_details_via_dblink.sql
--
-- ATENCAO: sem o indice a query do alerta slow_query_hotspot volta a varrer
-- 37 mil linhas de cron.job_run_details e a media volta a ~639ms.
-- O DROP exige ser dono da tabela, entao usa o mesmo caminho dblink da
-- migration (conexao local como supabase_admin).

do $$
begin
  if not exists (select 1 from pg_indexes where schemaname='cron'
                  and tablename='job_run_details'
                  and indexname='idx_cron_job_run_details_jobid_start') then
    raise notice 'indice ja ausente';
    return;
  end if;

  perform extensions.dblink_connect('cron_idx_rb', 'user=supabase_admin dbname=postgres');
  begin
    perform extensions.dblink_exec('cron_idx_rb',
      'drop index if exists cron.idx_cron_job_run_details_jobid_start');
    perform extensions.dblink_disconnect('cron_idx_rb');
  exception when others then
    begin
      perform extensions.dblink_disconnect('cron_idx_rb');
    exception when others then null;
    end;
    raise;
  end;

  raise notice 'indice removido';
end $$;