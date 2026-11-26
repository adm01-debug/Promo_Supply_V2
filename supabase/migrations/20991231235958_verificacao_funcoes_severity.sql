-- Verificacao SOMENTE LEITURA: funcoes que gravam em system_alerts e usam severidade minuscula.
SELECT n.nspname || '.' || p.proname AS funcao,
       p.prosecdef AS security_definer,
       (p.prosrc ~ '''critical''|''high''|''medium''|''low''') AS tem_literal_minusculo,
       (p.prosrc ~ '''CRITICAL''|''HIGH''|''MEDIUM''|''LOW''') AS tem_literal_maiusculo
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname NOT IN ('pg_catalog','information_schema')
   AND p.prosrc ILIKE '%system_alerts%'
 ORDER BY 1;

SELECT count(*) AS funcoes_que_gravam_minusculo
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname NOT IN ('pg_catalog','information_schema')
   AND p.prosrc ILIKE '%system_alerts%'
   AND p.prosrc ~ '''critical''|''high''|''medium''|''low''';

SELECT j.jobname, j.schedule, j.active
  FROM cron.job j
 WHERE j.command ILIKE '%scan_table_growth%' OR j.command ILIKE '%scan_unused_indexes%'
    OR j.command ILIKE '%scan_duplicate_indexes%' OR j.command ILIKE '%scan_txid_wraparound%'
 ORDER BY 1;

SELECT severity, count(*), count(*) FILTER (WHERE resolved_at IS NULL) AS em_aberto
  FROM public.system_alerts
 GROUP BY 1 ORDER BY 2 DESC;