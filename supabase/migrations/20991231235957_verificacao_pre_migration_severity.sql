-- Verificacao SOMENTE LEITURA antes da migration 209.
SELECT column_name, data_type, is_nullable, column_default
  FROM information_schema.columns
 WHERE table_schema = 'public' AND table_name = 'system_alerts'
   AND column_name IN ('severity','tenant_id','resolved_at','dispatched_at')
 ORDER BY column_name;

SELECT count(*) AS total,
       count(*) FILTER (WHERE severity IS NULL) AS nulos,
       count(*) FILTER (WHERE severity <> btrim(severity)) AS com_espaco,
       count(*) FILTER (WHERE severity <> upper(severity)) AS minusculos
  FROM public.system_alerts;

SELECT s AS valor, count(*) AS n
  FROM public.system_alerts, LATERAL (SELECT upper(severity)) AS u(s)
 GROUP BY 1 ORDER BY 2 DESC;

SELECT t.tgname, pg_get_triggerdef(t.oid) AS definicao
  FROM pg_trigger t
  JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public' AND c.relname = 'system_alerts' AND NOT t.tgisinternal;

SELECT pg_get_constraintdef(oid) AS definicao
  FROM pg_constraint
 WHERE conrelid = 'public.system_alerts'::regclass;