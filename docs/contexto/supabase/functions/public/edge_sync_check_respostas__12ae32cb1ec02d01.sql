CREATE OR REPLACE FUNCTION public.edge_sync_check_respostas()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  v_pendente record;
  v_status integer;
  v_erro text;
  v_abertos integer := 0;
  v_fechados integer := 0;
  v_expirados integer := 0;
begin
  -- 1) Resolve as chamadas das ultimas 2h. O pg_net guarda a resposta por
  --    resposta; expirado = a requisicao sumiu sem resposta (rede/gateway).
  for v_pendente in
    select c.request_id, c.function_name, c.fired_at,
           r.status_code, r.error_msg, r.timed_out
    from public.edge_function_calls c
    left join net._http_response r on r.id = c.request_id
    where c.checked_at is null
      and c.fired_at > now() - interval '2 hours'
  loop
    if v_pendente.status_code is not null then
      v_status := v_pendente.status_code;
    elsif v_pendente.fired_at < now() - interval '10 minutes' then
      v_status := null;   -- sem resposta apos 10 min: conta como falha de transporte
    else
      continue;           -- ainda em voo
    end if;

    update public.edge_function_calls
       set checked_at = now(), status_code = v_status,
           outcome = case
             when v_status is null then 'sem_resposta'
             when v_status between 200 and 299 then 'ok'
             else 'erro'
           end
     where request_id = v_pendente.request_id;
  end loop;

  -- 2) Um alerta por funcao. Abre quando a ultima tentativa falhou.
  insert into public.system_alerts (severity, alert_type, title, message, metadata)
  select 'HIGH', 'SYSTEM_ERROR',
         'Edge function ' || f.function_name || ' respondendo erro',
         format('A chamada agendada da edge function %s falhou (%s) em %s.',
                f.function_name,
                coalesce('HTTP ' || f.status_code, 'sem resposta'),
                to_char(f.fired_at at time zone 'UTC', 'DD/MM HH24:MI')),
         jsonb_build_object(
           'function_name', f.function_name,
           'status_code', f.status_code,
           'outcome', f.outcome,
           'fired_at', f.fired_at,
           'request_id', f.request_id,
           'origem', 'edge_sync_check_respostas'
         )
  from (
    select distinct on (function_name)
           function_name, status_code, outcome, fired_at, request_id
    from public.edge_function_calls
    where checked_at is not null
      and outcome in ('erro', 'sem_resposta')
      and fired_at > now() - interval '24 hours'
    order by function_name, fired_at desc
  ) f
  where not exists (
    select 1 from public.system_alerts a
    where a.alert_type = 'SYSTEM_ERROR'
      and a.resolved_at is null
      and a.metadata->>'origem' = 'edge_sync_check_respostas'
      and a.metadata->>'function_name' = f.function_name
  );

  get diagnostics v_abertos = row_count;

  -- 3) Fecha sozinho quando a funcao volta a 2xx.
  update public.system_alerts a
     set resolved_at = now(),
         metadata = coalesce(a.metadata, '{}'::jsonb)
                    || jsonb_build_object('resolution_note', 'Edge function voltou a responder 2xx')
   where a.alert_type = 'SYSTEM_ERROR'
     and a.resolved_at is null
     and a.metadata->>'origem' = 'edge_sync_check_respostas'
     and exists (
       select 1 from public.edge_function_calls c
       where c.function_name = a.metadata->>'function_name'
         and c.checked_at is not null
         and c.outcome = 'ok'
         and c.fired_at > now() - interval '30 minutes'
     );

  get diagnostics v_fechados = row_count;

  -- 4) Limpeza: guarda 7 dias.
  delete from public.edge_function_calls where fired_at < now() - interval '7 days';
  get diagnostics v_expirados = row_count;

  return jsonb_build_object(
    'abertos', v_abertos, 'fechados', v_fechados, 'expirados', v_expirados
  );
end;
$function$
