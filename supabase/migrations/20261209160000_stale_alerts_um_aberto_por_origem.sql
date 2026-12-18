-- ============================================================================
-- `stale_alerts`: um unico alerta aberto por origem, atualizado a cada varredura.
--
-- PROBLEMA
--   public.scan_stale_alerts() roda a cada hora (run_all_health_scans) e, para
--   cada tipo/severidade aberto ha mais de 24h, so cria alerta novo quando nao
--   existe um com menos de 24h -- e nunca atualiza o que ja esta aberto.
--   Resultado medido em producao em 09/12/2026:
--
--     select created_at, title from public.system_alerts
--      where alert_type = 'stale_alerts' and resolved_at is null;
--     2026-12-08 14:17 | [HIGH] 3 alerta(s) xbz_pagamento_confirmado/HIGH ...
--     2026-12-09 14:40 | [HIGH] 8 alerta(s) xbz_pagamento_confirmado/HIGH ...
--
--   Dois alertas abertos para a MESMA origem, com numeros diferentes. A cada
--   dia o painel ganha mais uma linha; os antigos ficam abertos com numeros que
--   ja nao sao verdade (3 alertas de origem viraram 8). E' a mesma doenca que
--   a 20261209140000 corrigiu em temp_file_spill: alerta que se acumula em vez
--   de acompanhar a condicao.
--
-- CORRECAO
--   Mesmo contrato (returns table com as linhas stale de agora). O passo que
--   fecha o meta-alerta cuja origem ja nao esta aberta fica igual. No passo que
--   grava, em vez de "insert se nao houver um recente":
--
--     - se existe um `stale_alerts` ABERTO para o mesmo (source_alert_type,
--       source_severity) -> atualiza title/description/metadata dele (mantem
--       created_at: o alerta e' o mesmo desde o inicio da condicao);
--     - senao -> insere, como antes.
--
--   Nao ha mais janela de dedupe de 24h: ela existia justamente para limitar a
--   duplicacao que agora deixa de existir.
--
--   O bloco DO consolida o que ja esta duplicado em producao (mantem o mais
--   recente aberto, fecha os anteriores com
--   metadata.auto_resolved_reason = 'meta_alerta substituido ...'), roda o
--   scanner e prova as tres invariantes.
--
-- Idempotente: CREATE OR REPLACE + consolidacao por UPDATE.
-- ============================================================================

create or replace function public.scan_stale_alerts()
returns table(alert_type text, severity text, stale_count bigint, oldest_hours numeric)
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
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

-- Consolida o que ja esta duplicado: mantem o aberto mais recente de cada
-- origem e fecha os anteriores. Idempotente (depois da primeira execucao nao
-- sobra duplicata). O motivo exato e' o que o rollback usa para reabrir.
with ordenado as (
  select id,
         row_number() over (
           partition by metadata->>'source_alert_type', metadata->>'source_severity'
           order by created_at desc, id
         ) as pos
    from public.system_alerts
   where alert_type = 'stale_alerts'
     and resolved_at is null
     and metadata ? 'source_alert_type'
)
update public.system_alerts sa
   set resolved_at = now(),
       resolved_by = null,
       metadata = coalesce(sa.metadata, '{}'::jsonb) || jsonb_build_object(
                    'auto_resolved_at', now(),
                    'auto_resolved_reason',
                    'meta_alerta substituido: um unico stale_alerts aberto por origem')
  from ordenado o
 where sa.id = o.id
   and o.pos > 1;

do $prova$
declare
  v_dup        int;
  v_orfao      int;
  v_desatual   int;
  v_abertos    int;
  v_campo      int;
begin
  -- Roda o scanner como o cron roda.
  perform public.scan_stale_alerts();

  -- A) no maximo um aberto por origem
  select count(*) into v_dup
    from (
      select metadata->>'source_alert_type' as t, metadata->>'source_severity' as s
        from public.system_alerts
       where alert_type = 'stale_alerts'
         and resolved_at is null
         and metadata ? 'source_alert_type'
       group by 1, 2
      having count(*) > 1
    ) d;

  -- B) nenhum meta-alerta aponta para origem que ja nao esta aberta
  select count(*) into v_orfao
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

  -- C) o numero guardado no alerta aberto e' o numero real de agora
  select count(*) into v_desatual
    from public.system_alerts sa
   where sa.alert_type = 'stale_alerts'
     and sa.resolved_at is null
     and sa.metadata ? 'source_alert_type'
     and (sa.metadata->>'stale_count')::bigint <> (
       select count(*) from public.system_alerts src
        where src.alert_type = sa.metadata->>'source_alert_type'
          and src.severity   = sa.metadata->>'source_severity'
          and src.resolved_at is null
     );

  -- D) a funcao nova esta instalada e continua chamada pelo run_all
  select count(*) into v_campo
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname = 'scan_stale_alerts'
     and p.prosrc like '%meta_updated_at%';

  select count(*) into v_abertos
    from public.system_alerts
   where alert_type = 'stale_alerts' and resolved_at is null;

  if v_dup > 0 then
    raise exception 'PROVA FALHOU | % origem(ns) com mais de um stale_alerts aberto', v_dup;
  end if;
  if v_orfao > 0 then
    raise exception 'PROVA FALHOU | % stale_alerts com origem nao mais aberta', v_orfao;
  end if;
  if v_desatual > 0 then
    raise exception 'PROVA FALHOU | % stale_alerts com contagem desatualizada', v_desatual;
  end if;
  if v_campo <> 1 then
    raise exception 'PROVA FALHOU | scan_stale_alerts sem o caminho de atualizacao';
  end if;
  if not exists (
    select 1 from pg_proc where proname = 'run_all_health_scans'
      and prosrc like '%scan_stale_alerts%'
  ) then
    raise exception 'PROVA FALHOU | run_all_health_scans nao chama scan_stale_alerts';
  end if;

  raise notice 'PROVA OK | % stale_alerts aberto(s), um por origem, contagem atual', v_abertos;
end;
$prova$;
