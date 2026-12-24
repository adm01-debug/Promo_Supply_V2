CREATE OR REPLACE FUNCTION public.alerts_severity_timeseries(days integer DEFAULT 7)
 RETURNS TABLE(day date, severity text, cnt bigint)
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
  with d as (
    select generate_series(
      (current_date - (days - 1))::date,
      current_date,
      interval '1 day'
    )::date as dt
  ),
  s as (
    select unnest(array['EMERGENCY','CRITICAL','HIGH','MEDIUM','LOW','INFO']) as sev
  )
  select d.dt,
         s.sev,
         coalesce(count(a.id), 0)::bigint
    from d
   cross join s
    left join public.system_alerts a
           on a.created_at::date = d.dt
          and upper(a.severity) = s.sev
   group by d.dt, s.sev
   order by d.dt, s.sev;
end;
$function$
