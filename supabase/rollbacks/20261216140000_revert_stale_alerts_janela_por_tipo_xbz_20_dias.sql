-- Rollback de 20261216140000_stale_alerts_janela_por_tipo_xbz_20_dias.sql
-- Restaura scan_stale_alerts() com a janela fixa de 24h (corpo vigente em producao
-- em 16/12/2026, extraido de pg_get_functiondef) e descarta a tabela de tolerancia.

CREATE OR REPLACE FUNCTION public.scan_stale_alerts()
 RETURNS TABLE(alert_type text, severity text, stale_count bigint, oldest_hours numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_rec record;
begin
  -- 1) Fecha o meta-alerta cuja origem ja nao esta mais aberta. Roda antes do
  --    loop para que um alerta resolvido agora nao gere mensagem nova.
  --    `stale_alerts` e' excluido do UPDATE por tipo: um stale_alerts nunca e'
  --    origem de outro.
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

  -- 2) Um unico meta-alerta aberto por origem: atualiza o que existe, senao cria.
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

    update public.system_alerts sa
       set title = format('[HIGH] %s alerta(s) %s/%s aberto(s) ha >24h',
                          v_rec.cnt, v_rec.a_type, v_rec.a_sev),
           description = format('Ha %s alertas do tipo %s (%s) sem resolucao, o mais antigo com %s horas.',
                                v_rec.cnt, v_rec.a_type, v_rec.a_sev, v_rec.oldest_h),
           metadata = jsonb_build_object(
                        'source_alert_type', v_rec.a_type,
                        'source_severity',   v_rec.a_sev,
                        'stale_count',       v_rec.cnt,
                        'oldest_hours',      v_rec.oldest_h,
                        'meta_updated_at',   now()
                      )
     where sa.id = (
       select s2.id
         from public.system_alerts s2
        where s2.alert_type = 'stale_alerts'
          and s2.resolved_at is null
          and s2.metadata->>'source_alert_type' = v_rec.a_type
          and s2.metadata->>'source_severity'   = v_rec.a_sev
        order by s2.created_at desc, s2.id
        limit 1
     );

    if not found then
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
          'oldest_hours',      v_rec.oldest_h,
          'meta_updated_at',   now()
        )
      );
    end if;
  end loop;

  return;
end
$function$;


DROP TABLE IF EXISTS public.stale_alert_tolerancia;
