CREATE OR REPLACE FUNCTION public.sla_minutos_do_job(p_jobname text)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT greatest(ceil(i.intervalo * 1.5)::integer, i.intervalo + 10)
  FROM (
    SELECT public.cron_intervalo_minutos(j.schedule) AS intervalo
    FROM cron.job j
    WHERE j.jobname = p_jobname AND j.active
    ORDER BY j.jobid
    LIMIT 1
  ) i
  WHERE i.intervalo IS NOT NULL;
$function$
