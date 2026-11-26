-- Verificacao da etapa 214 apos o GRANT EXECUTE: confirma no catalogo de producao
-- que `authenticated` pode chamar get_dashboard_kpis e que a MV segue sem SELECT.
SELECT 'rpc_acl' AS obj,
       pg_get_userbyid(proowner) AS owner,
       coalesce(array_to_string(proacl, ' | '), 'sem acl explicita') AS acl
FROM pg_proc
WHERE oid = 'public.get_dashboard_kpis(date,date)'::regprocedure;

SELECT 'has_exec_authenticated' AS obj,
       has_function_privilege('authenticated',
         'public.get_dashboard_kpis(date,date)', 'EXECUTE')::text AS valor
UNION ALL
SELECT 'has_exec_anon',
       has_function_privilege('anon',
         'public.get_dashboard_kpis(date,date)', 'EXECUTE')::text
UNION ALL
SELECT 'has_exec_service_role',
       has_function_privilege('service_role',
         'public.get_dashboard_kpis(date,date)', 'EXECUTE')::text
UNION ALL
SELECT 'has_exec_postgres',
       has_function_privilege('postgres',
         'public.get_dashboard_kpis(date,date)', 'EXECUTE')::text;

SELECT 'mv_relacl' AS obj,
       coalesce(array_to_string(relacl, ' | '), 'sem acl explicita') AS valor
FROM pg_class WHERE relname = 'mv_dashboard_kpis'
UNION ALL
SELECT 'mv_select_authenticated',
       has_table_privilege('authenticated', 'public.mv_dashboard_kpis', 'SELECT')::text
UNION ALL
SELECT 'mv_select_anon',
       has_table_privilege('anon', 'public.mv_dashboard_kpis', 'SELECT')::text;

SELECT 'mv_linhas' AS obj, count(*)::text AS valor FROM public.mv_dashboard_kpis
UNION ALL
SELECT 'mv_min_dia', min(dia)::text FROM public.mv_dashboard_kpis
UNION ALL
SELECT 'mv_max_dia', max(dia)::text FROM public.mv_dashboard_kpis;
