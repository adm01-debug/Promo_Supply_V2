-- Medicao 214 (leitura apenas): a MV esta atualizada? Existe refresh agendado?
select 'pedidos_min_created' as metrica, coalesce(min(created_at)::text, '-') as valor from pedidos
union all
select 'pedidos_max_created', coalesce(max(created_at)::text, '-') from pedidos
union all
select 'refresh_ultimo', coalesce((select max(finished_at)::text from health_scan_runs where scan_name = 'refresh_mv_dashboard_kpis'), 'nenhum registro')
union all
select 'cron_jobs_kpi', coalesce((select string_agg(jobname || ' | ' || schedule, ' || ') from cron.job where command ilike '%dashboard_kpi%'), 'nenhum')
union all
select 'cron_jobs_total', (select count(*)::text from cron.job)
union all
select 'refresh_acl', coalesce((select array_to_string(proacl, ',') from pg_proc where proname = 'refresh_mv_dashboard_kpis'), 'null')
union all
select 'refresh_secdef', coalesce((select prosecdef::text from pg_proc where proname = 'refresh_mv_dashboard_kpis'), '-')
order by 1;
