-- Medicao 214 (leitura apenas): definicao real da MV, da RPC e quem a atualiza.
select 'funcao_get_dashboard_kpis' as metrica, pg_get_functiondef(p.oid) as valor
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where p.proname = 'get_dashboard_kpis' and n.nspname = 'public'
union all
select 'funcao_refresh_mv_dashboard_kpis', pg_get_functiondef(p.oid)
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where p.proname = 'refresh_mv_dashboard_kpis' and n.nspname = 'public'
union all
select 'viewdef_mv_dashboard_kpis', pg_get_viewdef('public.mv_dashboard_kpis'::regclass, true)
union all
select 'cron_job_existe', (to_regclass('cron.job') is not null)::text
union all
select 'quem_cita_refresh', coalesce((select string_agg(n.nspname || '.' || p.proname, ' | ') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where p.prosrc ilike '%refresh_mv_dashboard_kpis%'), 'nenhum')
union all
select 'quem_cita_a_mv', coalesce((select string_agg(n.nspname || '.' || p.proname, ' | ') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where p.prosrc ilike '%mv_dashboard_kpis%' and p.proname <> 'refresh_mv_dashboard_kpis'), 'nenhum')
order by 1;
