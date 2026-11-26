-- Medicao 214 (leitura apenas): a MV e a RPC de KPIs do dashboard existem, mas
-- nao tem leitor no codigo. Antes de decidir a migration, verificar se estao
-- populadas e atualizadas.
select 'mv_linhas' as metrica, count(*)::text as valor from mv_dashboard_kpis
union all
select 'mv_min_dia', coalesce(min(dia)::text, '-') from mv_dashboard_kpis
union all
select 'mv_max_dia', coalesce(max(dia)::text, '-') from mv_dashboard_kpis
union all
select 'rpc_linhas_2026', count(*)::text from get_dashboard_kpis('2026-01-01', '2026-12-31')
union all
select 'pedidos_total', count(*)::text from pedidos
union all
select 'pedidos_dias_distintos', count(distinct data_emissao)::text from pedidos
union all
select 'idx_mv', coalesce(string_agg(indexdef, ' | '), 'nenhum') from pg_indexes where tablename = 'mv_dashboard_kpis'
order by metrica;
