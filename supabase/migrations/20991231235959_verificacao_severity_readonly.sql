-- Verificacao SOMENTE LEITURA do achado JOB-10 (etapa 209/210). Nao altera nada.
SELECT severity, count(*) AS n, count(*) FILTER (WHERE resolved_at IS NULL) AS em_aberto
  FROM public.system_alerts GROUP BY 1 ORDER BY 2 DESC;
SELECT count(*) AS criticos_segundo_o_badge
  FROM public.system_alerts WHERE resolved_at IS NULL AND severity IN ('CRITICAL','EMERGENCY');
SELECT count(*) AS criticos_se_ignorar_a_caixa
  FROM public.system_alerts WHERE resolved_at IS NULL AND upper(severity) IN ('CRITICAL','EMERGENCY');
SELECT count(*) AS pendentes_dispatcher_hoje
  FROM public.system_alerts
 WHERE resolved_at IS NULL AND upper(severity) IN ('HIGH','CRITICAL','EMERGENCY');
SELECT count(*) AS pendentes_tenant_null
  FROM public.system_alerts WHERE resolved_at IS NULL AND tenant_id IS NULL;
SELECT conname, pg_get_constraintdef(oid) AS definicao
  FROM pg_constraint WHERE conrelid = 'public.system_alerts'::regclass ORDER BY conname;
SELECT indexname, indexdef FROM pg_indexes WHERE schemaname='public' AND tablename='system_alerts' ORDER BY indexname;