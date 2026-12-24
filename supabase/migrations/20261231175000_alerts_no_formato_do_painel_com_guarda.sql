-- 20261231175000_alerts_no_formato_do_painel_com_guarda.sql
--
-- Fecha o que a 20261231170000 deixou aberto nas tres funcoes de metricas de alerta.
--
-- 1. Formato. A 170000 recria alerts_mttr_by_type com 5 colunas e
--    alerts_severity_timeseries com (dia, severity, total). O painel le p95_minutes e
--    max_minutes (src/pages/admin/HealthDashboard.tsx:73-74,589) e row.day / row.cnt
--    (HealthDashboard.tsx:154,163), e os tipos gerados esperam o mesmo. Aqui as duas
--    voltam ao formato e ao calculo que estavam em producao em 24/12/2026.
--
-- 2. Guarda. A 170000 exige auth.uid() e papel admin nas tres. A edge health-dashboard
--    chama as tres com a chave de servico (supabase/functions/health-dashboard/
--    index.ts:108-110), sem usuario: com aquela guarda a edge passaria a devolver 500.
--    A intencao escrita na propria 170000 e "escrita de sistema (cron/edge com
--    service_role) passa". Aqui: service_role passa; qualquer outro chamador precisa
--    estar logado e ser admin.
--
-- 3. Privilegio. As duas funcoes removidas na 165000 renascem na 170000 com o EXECUTE
--    padrao (PUBLIC e anon). Volta a ACL que havia: so authenticated e service_role.
--
-- Idempotente: drop if exists + create, revoke/grant.

drop function if exists public.alerts_mttr_by_type(integer);
drop function if exists public.alerts_severity_timeseries(integer);

create function public.alerts_mttr_by_type(days integer default 7)
returns table (
  alert_type text,
  severity text,
  resolved_count bigint,
  avg_minutes numeric,
  p50_minutes numeric,
  p95_minutes numeric,
  max_minutes numeric
)
language plpgsql
stable
security definer
set search_path to 'public'
as $fn$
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
$fn$;

create function public.alerts_severity_timeseries(days integer default 7)
returns table (day date, severity text, cnt bigint)
language plpgsql
stable
security definer
set search_path to 'public'
as $fn$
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
$fn$;

-- alerts_noisy_scanners: o formato da 170000 ja e o de producao; muda a guarda e volta o
-- limite de 15 linhas que a funcao tinha.
create or replace function public.alerts_noisy_scanners(days integer default 1)
returns table (
  alert_type text,
  total bigint,
  unresolved bigint,
  distinct_severities bigint,
  first_seen timestamptz,
  last_seen timestamptz
)
language plpgsql
security definer
set search_path to 'public'
as $fn$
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
$fn$;

revoke all on function public.alerts_mttr_by_type(integer) from public, anon;
revoke all on function public.alerts_severity_timeseries(integer) from public, anon;
revoke all on function public.alerts_noisy_scanners(integer) from public, anon;
grant execute on function public.alerts_mttr_by_type(integer) to authenticated, service_role;
grant execute on function public.alerts_severity_timeseries(integer) to authenticated, service_role;
grant execute on function public.alerts_noisy_scanners(integer) to authenticated, service_role;
