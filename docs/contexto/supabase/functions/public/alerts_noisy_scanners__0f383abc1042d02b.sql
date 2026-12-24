CREATE OR REPLACE FUNCTION public.alerts_noisy_scanners(days integer DEFAULT 1)
 RETURNS TABLE(alert_type text, total bigint, unresolved bigint, distinct_severities bigint, first_seen timestamp with time zone, last_seen timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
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
         count(*)::bigint as total,
         count(*) filter (where a.resolved_at is null)::bigint as unresolved,
         count(distinct upper(a.severity))::bigint as distinct_severities,
         min(a.created_at) as first_seen,
         max(a.created_at) as last_seen
    from public.system_alerts a
   where a.created_at >= now() - make_interval(days => days)
   group by a.alert_type
   order by 2 desc
   limit 15;
end;
$function$
