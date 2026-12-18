-- ============================================================================
-- Fecha o meta-alerta `stale_alerts` quando a causa deixa de existir.
--
-- PROBLEMA
--   public.scan_stale_alerts() (chamada a cada hora por run_all_health_scans)
--   cria um alerta `stale_alerts` para cada tipo/severidade que ficou aberto
--   mais de 24h -- mas nunca fecha nenhum. Medido em producao em 06/12/2026:
--   `select proname from pg_proc where pg_get_functiondef(oid) like
--    '%stale_alerts%' and ... like '%resolved_at = now()%'` devolve ZERO
--   funcoes. Ou seja, o aviso "ha N alertas sem resolucao" continua aberto
--   mesmo depois de os N alertas de origem serem resolvidos.
--
--   Caso concreto observado na mesma data: as 22:52 a sync da XBZ voltou a
--   rodar e o `xbz_sync_stalled` foi resolvido automaticamente. O
--   `stale_alerts` que apontava para ele (metadata.source_alert_type =
--   'xbz_sync_stalled', criado as 07:17) ficou aberto para sempre. Um quadro
--   de alertas que nunca esvazia esconde o proximo incidente real.
--
-- CORRECAO
--   Recriar scan_stale_alerts com o mesmo contrato (retorna TABLE com as
--   linhas que estao stale agora) e, antes de criar os novos, resolver os
--   `stale_alerts` cuja origem (tipo + severidade do metadata) nao existe
--   mais aberta. O dedup de 24h continua igual: so fecha o que nao tem mais
--   origem.
--
--   Alerta sem metadata.source_alert_type (formato antigo/manual) nao e'
--   tocado -- nao ha como provar que a causa saiu.
--
-- Idempotente: CREATE OR REPLACE. Termina com bloco DO que roda a funcao e
-- prova que nenhum stale_alerts ficou apontando para origem inexistente.
-- ============================================================================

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

  -- 2) Mesmo loop de antes: reporta e cria o que continua stale.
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

do $$
declare
  v_orfaos int;
begin
  perform public.scan_stale_alerts();

  select count(*) into v_orfaos
    from public.system_alerts sa
   where sa.alert_type = 'stale_alerts'
     and sa.resolved_at is null
     and sa.metadata ? 'source_alert_type'
     and not exists (
       select 1 from public.system_alerts src
        where src.alert_type = sa.metadata->>'source_alert_type'
          and src.severity   = sa.metadata->>'source_severity'
          and src.resolved_at is null
     );

  if v_orfaos > 0 then
    raise exception 'ainda ha % stale_alerts sem origem aberta', v_orfaos;
  end if;
  raise notice 'ok: nenhum stale_alerts aponta para origem ja resolvida';
end $$;