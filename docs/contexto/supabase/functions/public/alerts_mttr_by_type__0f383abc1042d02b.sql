CREATE OR REPLACE FUNCTION public.alerts_mttr_by_type(days integer DEFAULT 7)
 RETURNS TABLE(alert_type text, severity text, resolved_count bigint, avg_minutes numeric, p50_minutes numeric, p95_minutes numeric, max_minutes numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_papel text;
begin
  begin
    v_papel := auth.role();
  exception when others then
    v_papel := null;
  end;
  if v_papel is distinct from 'service_role' then
    if auth.uid() is null then
      raise exception 'auth required' using errcode = '42501';
    end if;
    if not public.has_role(auth.uid(), 'admin') then
      raise exception 'admin role required' using errcode = '42501';
    end if;
  end if;

  return query
  select a.alert_type,
         upper(a.severity) as severity,
         count(*)::bigint as resolved_count,
         round(avg(extract(epoch from (a.resolved_at - a.created_at)) / 60.0)::numeric, 2) as avg_minutes,
         round(percentile_cont(0.5) within group (order by extract(epoch from (a.resolved_at - a.created_at)) / 60.0)::numeric, 2) as p50_minutes,
         round(percentile_cont(0.95) within group (order by extract(epoch from (a.resolved_at - a.created_at)) / 60.0)::numeric, 2) as p95_minutes,
         round(max(extract(epoch from (a.resolved_at - a.created_at)) / 60.0)::numeric, 2) as max_minutes
    from public.system_alerts a
   where a.resolved_at is not null
     and a.created_at >= now() - make_interval(days => days)
   group by a.alert_type, upper(a.severity)
   order by 3 desc, 4 desc
   limit 20;
end;
$function$
