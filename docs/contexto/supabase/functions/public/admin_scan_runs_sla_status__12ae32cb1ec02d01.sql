CREATE OR REPLACE FUNCTION public.admin_scan_runs_sla_status()
 RETURNS TABLE(scan_name text, last_run_at timestamp with time zone, age_minutes integer, sla_minutes integer, last_status text, health text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
begin
  if auth.uid() is not null and not public.has_role(auth.uid(), 'admin'::app_role) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  with catalogo(scan_name, jobname) as (
    values
      -- Para vigiar um scanner novo, basta uma linha aqui: o SLA sai do cron.
      ('lgpd_retention',            'lgpd_retention_daily'),
      ('refresh_mv_dashboard_kpis', 'refresh-mv-dashboard-kpis')
  ),
  sla as (
    select c.scan_name, public.sla_minutos_do_job(c.jobname) as sla_minutes
    from catalogo c
  ),
  latest as (
    select distinct on (h.scan_name)
      h.scan_name,
      coalesce(h.finished_at, h.started_at) as last_run_at,
      coalesce(h.status, case when h.failed_count > 0 then 'failed' else 'ok' end) as last_status
    from public.health_scan_runs h
    where h.scan_name is not null
    order by h.scan_name, coalesce(h.finished_at, h.started_at) desc
  )
  select
    coalesce(l.scan_name, sla.scan_name)                                            as scan_name,
    l.last_run_at                                                                   as last_run_at,
    case
      when l.last_run_at is null then null
      else extract(epoch from (now() - l.last_run_at))::int / 60
    end                                                                             as age_minutes,
    sla.sla_minutes                                                                 as sla_minutes,
    l.last_status                                                                   as last_status,
    case
      when l.last_run_at is null                                                   then 'critical'
      when l.last_status in ('failed','error')                                     then 'critical'
      when extract(epoch from (now() - l.last_run_at))/60 > sla.sla_minutes * 2    then 'critical'
      when extract(epoch from (now() - l.last_run_at))/60 > sla.sla_minutes        then 'late'
      else 'ok'
    end                                                                             as health
  from sla
  full outer join latest l using (scan_name);
end;
$function$
