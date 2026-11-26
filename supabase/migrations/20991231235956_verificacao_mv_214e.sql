-- Medicao 214 (leitura apenas): o refresh agendado (cron */15) esta funcionando?
select 'health_rows_refresh' as metrica,
       (select count(*)::text from health_scan_runs where scan_name = 'refresh_mv_dashboard_kpis') as valor
union all
select 'health_rls', (select relrowsecurity::text from pg_class where relname = 'health_scan_runs')
union all
select 'refresh_runs', coalesce((
    select string_agg(x, '  ||  ')
    from (
      select (status || ' @ ' || start_time::text || ' :: ' || coalesce(return_message, '-')) as x
      from cron.job_run_details
      where jobid = (select jobid from cron.job where jobname = 'refresh-mv-dashboard-kpis')
      order by start_time desc
      limit 3
    ) sub
  ), 'nenhuma execucao')
order by 1;
