-- ============================================================================
-- Rollback de 20261209160000_stale_alerts_um_aberto_por_origem.
--
-- Volta scan_stale_alerts ao corpo de 20261206290000 (dedupe de 24h, so faz
-- insert), reabre os meta-alertas que a migration consolidou e tira a marca
-- `meta_updated_at` que ela passou a gravar -- o estado volta a ser o anterior,
-- mesmo que esse estado seja o defeito (varios stale_alerts abertos por origem).
--
-- Idempotente.
-- ============================================================================

update public.system_alerts
   set resolved_at = null,
       metadata = metadata - 'auto_resolved_at' - 'auto_resolved_reason'
 where resolved_at is not null
   and metadata->>'auto_resolved_reason' =
       'meta_alerta substituido: um unico stale_alerts aberto por origem';

update public.system_alerts
   set metadata = metadata - 'meta_updated_at'
 where alert_type = 'stale_alerts'
   and metadata ? 'meta_updated_at';

create or replace function public.scan_stale_alerts()
returns table(alert_type text, severity text, stale_count bigint, oldest_hours numeric)
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
declare
  v_rec record;
  v_dedup_hours int := 24;
begin
  update public.system_alerts sa
     set resolved_at = now()
   where sa.alert_type = 'stale_alerts'
     and sa.resolved_at is null
     and sa.metadata ? 'source_alert_type'
     and not exists (
       select 1
         from public.system_alerts src
        where src.alert_type = sa.metadata->>'source_alert_type'
          and src.severity   = sa.metadata->>'source_severity'
          and src.resolved_at is null
     );

  for v_rec in
    select
      s.alert_type as a_type,
      s.severity   as a_sev,
      count(*)     as cnt,
      round(extract(epoch from (now() - min(s.created_at))) / 3600, 1) as oldest_h
    from public.system_alerts s
    where s.resolved_at is null
      and s.severity in ('HIGH','CRITICAL','EMERGENCY')
      and s.created_at < now() - interval '24 hours'
      and s.alert_type <> 'stale_alerts'
    group by s.alert_type, s.severity
  loop
    alert_type   := v_rec.a_type;
    severity     := v_rec.a_sev;
    stale_count  := v_rec.cnt;
    oldest_hours := v_rec.oldest_h;
    return next;

    if not exists (
      select 1 from public.system_alerts sa
      where sa.alert_type = 'stale_alerts'
        and (sa.metadata->>'source_alert_type') = v_rec.a_type
        and (sa.metadata->>'source_severity')   = v_rec.a_sev
        and sa.created_at > now() - (v_dedup_hours || ' hours')::interval
    ) then
      insert into public.system_alerts (alert_type, severity, title, description, metadata)
      values (
        'stale_alerts',
        'HIGH',
        format('[HIGH] %s alerta(s) %s/%s aberto(s) ha >24h', v_rec.cnt, v_rec.a_type, v_rec.a_sev),
        format('Ha %s alertas do tipo %s (%s) sem resolucao, o mais antigo com %s horas.',
               v_rec.cnt, v_rec.a_type, v_rec.a_sev, v_rec.oldest_h),
        jsonb_build_object(
          'source_alert_type', v_rec.a_type,
          'source_severity',   v_rec.a_sev,
          'stale_count',       v_rec.cnt,
          'oldest_hours',      v_rec.oldest_h
        )
      );
    end if;
  end loop;

  return;
end
$function$;

do $reversao$
declare
  v_novo int;
begin
  select count(*) into v_novo
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname = 'scan_stale_alerts'
     and p.prosrc like '%meta_updated_at%';

  if v_novo <> 0 then
    raise exception 'REVERSAO FALHOU | scan_stale_alerts ainda com o caminho de atualizacao';
  end if;
  raise notice 'reversao ok: scan_stale_alerts volta ao corpo anterior, duplicatas reabertas';
end;
$reversao$;
