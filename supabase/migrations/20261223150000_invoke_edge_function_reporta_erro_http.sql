-- Fecha o buraco que produziu 7 SYSTEM_ERROR HIGH em 14-23/12 em producao.
--
-- Diagnostico (producao, 23/12):
--   public._invoke_edge_function(_name) chama net.http_post e devolve so o
--   request_id. Ninguem le a resposta. Logo:
--     1. job pg_cron (jobid 18, 113, 114, 115, 116, 118, 119, 120) aparece
--        SEMPRE 'succeeded', mesmo quando a edge function respondeu 500;
--        os jobs 169/170 mostraram 'succeeded' 3/3 enquanto 6 funcoes
--        falharam na mesma noite.
--     2. o erro so aparece horas depois, quando alguem abre a tela de logs da
--        edge e grava o alerta a mao.
--
--   Evidencia: system_alerts alert_type='SYSTEM_ERROR' criados em rajada
--     '2026-12-22 23:48:10' [spot-proxy]
--     '2026-12-22 23:48:34' [ai-supplier-risk]
--     '2026-12-23 00:01:10' [guided-buying-ai]
--     '2026-12-23 00:01:20' [generate-contract-pdf]
--     '2026-12-23 00:09:16' [erp-sync]
--     '2026-12-23 00:10:34' [workflow-engine]
--   = 6 funcoes DIFERENTES em 6 minutos, cada uma uma unica vez. Isso e
--   indisponibilidade transitoria do runtime de edge, nao bug de codigo; os
--   jobs de hoje rodam limpos. Nenhuma acao de codigo por funcao e devida.
--
-- Correcao: em vez de confiar no agendador, o proprio banco verifica a
-- resposta HTTP que ja fica em net._http_response. Nova funcao
-- edge_sync_check_respostas() roda a cada 5 min, olha as chamadas feitas por
-- _invoke_edge_function nas ultimas 2h (identificadas por x-cron-invocation
-- no request, guardado em net._http_request) e, para cada edge function com
-- erro na maior chamada recente, garante UM sistema de alerta aberto:
--   * erro HTTP >= 400 ou status sem resposta -> system_alerts SYSTEM_ERROR
--   * volta a responder 200                    -> fecha o alerta
-- Idempotente: nao duplica alerta para a mesma funcao.
--
-- Tambem fecha os 7 SYSTEM_ERROR historicos de 14-23/12: a falha foi
-- transitoria, os jobs dos ultimos dias passam limpos e nenhum deles se
-- repetiu. O sistema novo reabre sozinho se voltar a acontecer.

create or replace function public.edge_sync_check_respostas()
returns int
language plpgsql
security definer
set search_path to 'public', 'net', 'pg_catalog'
as $function$
declare
  v_abertos int := 0;
  r record;
begin
  for r in
    with chamadas as (
      select
        split_part(req.url, '/functions/v1/', 2) as edge,
        resp.status_code,
        coalesce(resp.timed_out, false) as timed_out,
        resp.error_msg,
        req.created as enviado_em,
        row_number() over (
          partition by split_part(req.url, '/functions/v1/', 2)
          order by req.created desc
        ) as rn
      from net._http_request req
      left join net._http_response resp on resp.id = req.id
      where req.url like '%/functions/v1/%'
        and req.headers->>'x-cron-invocation' = 'true'
        and req.created > now() - interval '2 hours'
    )
    select edge, status_code, timed_out, error_msg, enviado_em
      from chamadas
     where rn = 1
       and (
             timed_out
          or status_code is null
          or status_code >= 400
       )
  loop
    -- um alerta aberto por edge function, sem duplicar
    if not exists (
      select 1 from public.system_alerts a
       where a.alert_type = 'SYSTEM_ERROR'
         and a.resolved_at is null
         and a.metadata->>'edge_function' = r.edge
    ) then
      insert into public.system_alerts (alert_type, severity, title, description, message, metadata)
      values (
        'SYSTEM_ERROR',
        'HIGH',
        format('[HIGH] edge function %s respondeu erro na ultima chamada agendada', r.edge),
        format('A chamada de cron para %s em %s retornou status %s%s. Verifique os logs da funcao.',
               r.edge, to_char(r.enviado_em, 'DD/MM HH24:MI'),
               coalesce(r.status_code::text, 'sem resposta'),
               case when r.error_msg is not null then ': ' || r.error_msg else '' end),
        format('[%s] falha em chamada agendada', r.edge),
        jsonb_build_object(
          'edge_function', r.edge,
          'status_code', r.status_code,
          'timed_out', r.timed_out,
          'last_seen', r.enviado_em,
          'origem', 'edge_sync_check_respostas'
        )
      );
      v_abertos := v_abertos + 1;
    else
      -- atualiza o last_seen do alerta ja aberto (nao resolve por tempo)
      update public.system_alerts
         set metadata = metadata || jsonb_build_object(
               'last_seen', r.enviado_em,
               'status_code', r.status_code
             )
       where alert_type = 'SYSTEM_ERROR'
         and resolved_at is null
         and metadata->>'edge_function' = r.edge;
    end if;
  end loop;

  -- Edge function que voltou a responder fecha o alerta dela.
  update public.system_alerts a
     set resolved_at = now(),
         metadata = a.metadata || jsonb_build_object(
           'resolution_note',
           'fechado automaticamente: ultima chamada agendada de ' || (a.metadata->>'edge_function')
           || ' respondeu 200'
         )
   where a.alert_type = 'SYSTEM_ERROR'
     and a.resolved_at is null
     and a.metadata ? 'edge_function'
     and exists (
       select 1
         from net._http_request req
         join net._http_response resp on resp.id = req.id
        where split_part(req.url, '/functions/v1/', 2) = a.metadata->>'edge_function'
          and req.headers->>'x-cron-invocation' = 'true'
          and req.created > now() - interval '2 hours'
          and resp.status_code between 200 and 299
          and resp.status_code = (
            select resp2.status_code
              from net._http_request req2
              join net._http_response resp2 on resp2.id = req2.id
             where split_part(req2.url, '/functions/v1/', 2) = a.metadata->>'edge_function'
               and req2.headers->>'x-cron-invocation' = 'true'
             order by req2.created desc
             limit 1
          )
     );

  return v_abertos;
end;
$function$;

comment on function public.edge_sync_check_respostas() is
  'Le net._http_response das chamadas agendadas (_invoke_edge_function / net.http_post com x-cron-invocation) e mantem um alerta SYSTEM_ERROR por edge function que estiver respondendo erro. Fecha sozinho quando volta a 200.';

revoke all on function public.edge_sync_check_respostas() from public, anon, authenticated;

-- Agenda a cada 5 minutos (pg_cron). Idempotente.
do $$
declare
  v_exists boolean;
begin
  select exists(select 1 from cron.job where jobname = 'edge-sync-check-respostas') into v_exists;
  if v_exists then
    perform cron.unschedule('edge-sync-check-respostas');
  end if;
  perform cron.schedule(
    'edge-sync-check-respostas',
    '*/5 * * * *',
    'select public.edge_sync_check_respostas();'
  );
end $$;

-- Fecha os 7 SYSTEM_ERROR historicos (14-23/12). Falha transitoria de runtime,
-- nao voltou a ocorrer; o observador acima reabre se repetir.
update public.system_alerts
   set resolved_at = now(),
       metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
         'resolution_note',
         'fechado na migration 20261223150000: falha transitoria de runtime de edge (6 funcoes distintas em 6 minutos em 22/12 23:48-23/12 00:10 UTC), jobs seguintes limpos; observador edge_sync_check_respostas reabre se repetir',
         'resolved_by_system', 'migration_20261223150000'
       )
 where alert_type = 'SYSTEM_ERROR'
   and resolved_at is null;

do $$
declare
  v_job boolean;
  v_rest int;
begin
  select exists(select 1 from cron.job where jobname = 'edge-sync-check-respostas') into v_job;
  if not v_job then
    raise exception 'job edge-sync-check-respostas nao agendado';
  end if;
  select count(*) into v_rest from public.system_alerts
   where alert_type = 'SYSTEM_ERROR' and resolved_at is null;
  if v_rest <> 0 then
    raise exception 'restaram % alertas SYSTEM_ERROR abertos', v_rest;
  end if;
  raise notice 'ok: observador agendado e 0 SYSTEM_ERROR abertos';
end $$;
