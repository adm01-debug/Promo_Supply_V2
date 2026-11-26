-- Medicao 214 (leitura apenas). A chamada direta a get_dashboard_kpis() derruba o
-- psql por privilegio (fallback para a Management API, que nao devolve stdout),
-- entao a RPC e' inspecionada pelo catalogo, sem executa-la.
select 'mv_linhas' as metrica, count(*)::text as valor from mv_dashboard_kpis
union all
select 'mv_min_dia', coalesce(min(dia)::text, '-') from mv_dashboard_kpis
union all
select 'mv_max_dia', coalesce(max(dia)::text, '-') from mv_dashboard_kpis
union all
select 'mv_relkind', coalesce((select relkind::text from pg_class where relname = 'mv_dashboard_kpis'), '-')
union all
select 'mv_owner', coalesce((select pg_get_userbyid(relowner) from pg_class where relname = 'mv_dashboard_kpis'), '-')
union all
select 'mv_acl', coalesce((select array_to_string(relacl, ',') from pg_class where relname = 'mv_dashboard_kpis'), 'null')
union all
select 'rpc_acl', coalesce((select array_to_string(proacl, ',') from pg_proc where proname = 'get_dashboard_kpis'), 'null')
union all
select 'rpc_secdef', coalesce((select prosecdef::text from pg_proc where proname = 'get_dashboard_kpis'), '-')
union all
select 'idx_mv', coalesce((select string_agg(indexdef, ' | ') from pg_indexes where tablename = 'mv_dashboard_kpis'), 'nenhum')
union all
select 'pedidos_total', count(*)::text from pedidos
union all
select 'pedidos_dias_distintos', count(distinct data_emissao)::text from pedidos
order by 1;
