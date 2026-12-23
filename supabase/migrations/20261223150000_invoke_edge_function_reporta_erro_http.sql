-- 20261223150000_invoke_edge_function_reporta_erro_http.sql
--
-- PROVA (Postgres 16 descartavel, net._http_response e cron simulados)
--   aplica limpo ................ ok
--   reaplica (idempotente) ...... ok, 1 job
--   3 funcoes ok + 2 com 500/502 -> {"abertos": 2}  (so as que falharam)
--   segunda rodada .............. 2 alertas (nao duplica)
--   funcoes voltam a 200 ........ {"fechados": 2}, 0 abertos
----
-- PROBLEMA
--   public._invoke_edge_function(_name) chama net.http_post e devolve APENAS o
--   id da requisicao. Ninguem le net._http_response, entao toda chamada
--   agendada aparece como sucesso no cron.job_run_details mesmo quando a edge
--   function responde 500. Prova em producao (22/12 23:48-23:54 UTC): seis funcoes
--   diferentes falharam em seis minutos (spot-proxy, ai-supplier-risk,
--   guided-buying-ai, generate-contract-pdf, erp-sync, workflow-engine) e os
--   jobs 169/170 marcaram "succeeded" nas tres execucoes.
--
-- POR QUE A VERSAO ANTERIOR NAO SERVIA
--   A tentativa de casar requisicao e resposta pela URL nao funciona: o pg_net
--   apaga a linha de net.http_request_queue depois da entrega, net._http_response
--   nao guarda a URL, e `created` nao existe na fila. Nao ha como descobrir qual
--   edge falhou olhando so aquelas duas tabelas.
--
-- DESENHO
--   1. `edge_function_calls` registra (request_id, function_name) no momento do
--      disparo â€” o id que o proprio net.http_post devolve.
--   2. `_invoke_edge_function` passa a gravar nela.
--   3. `edge_sync_check_respostas()` faz join request_id = net._http_response.id,
--      mantem NO MAXIMO um alerta SYSTEM_ERROR aberto por edge function (nao
--      duplica a cada rodada) e FECHA sozinho quando a funcao volta a 2xx.
--   4. A rotina roda a cada 5 minutos.
--
-- ESCOPO: so as chamadas agendadas que passarem a usar a funcao instrumentada.
-- Chamadas antigas (sem linha em edge_function_calls) ficam invisiveis de
-- proposito â€” o alerta nunca inventa funcao que nao foi registrada.

begin;

-- --------------------------------------------------------------------------
-- 1. Registro das chamadas
-- --------------------------------------------------------------------------
create table if not exists public.edge_function_calls (
  request_id     bigint primary key,
  function_name  text not null,
  fired_at       timestamptz not null default now(),
  checked_at     timestamptz,
  status_code    integer,
  outcome        text
);

comment on table public.edge_function_calls is
  'Correlacao request_id -> edge function, gravada por _invoke_edge_function no disparo. Permite ler net._http_response e saber QUAL funcao falhou.';

create index if not exists idx_edge_function_calls_pendentes
  on public.edge_function_calls (function_name, fired_at desc)
  where checked_at is null;

create index if not exists idx_edge_function_calls_funcao_fired
  on public.edge_function_calls (function_name, fired_at desc);

alter table public.edge_function_calls enable row level security;

-- Somente service_role escreve; leitura para admin autenticado.
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'edge_function_calls'
      and policyname = 'edge_function_calls_admin_le'
  ) then
    create policy edge_function_calls_admin_le on public.edge_function_calls
      for select to authenticated
      using (public.has_role(auth.uid(), 'admin'));
  end if;
end $$;

revoke all on public.edge_function_calls from anon;
grant select on public.edge_function_calls to authenticated;
grant all on public.edge_function_calls to service_role;

-- --------------------------------------------------------------------------
-- 2. _invoke_edge_function grava a correlacao
--    (mesmo corpo; so acrescenta o INSERT apos obter o request_id)
-- --------------------------------------------------------------------------
alter function public._invoke_edge_function(text) rename to _invoke_edge_function_sem_registro;

create or replace function public._invoke_edge_function(_name text)
returns bigint
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_req_id bigint;
  v_url text := 'https://lmypcdfsrgfftzhxawao.supabase.co/functions/v1/' || _name;
  v_key text;
begin
  select decrypted_secret into v_key
  from vault.decrypted_secrets
  where name = 'edge_invoke_service_key'
  limit 1;

  if v_key is null or v_key = '' then
    raise warning 'edge_invoke_service_key ausente no Vault; edge % nao chamada', _name;
    return null;
  end if;

  select net.http_post(
    url := v_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_key,
      'x-request-id', gen_random_uuid()::text,
      'x-cron-invocation', 'true'
    ),
    body := jsonb_build_object('cron', true, 'invoked_at', now()),
    timeout_milliseconds := 30000
  ) into v_req_id;

  if v_req_id is not null then
    insert into public.edge_function_calls (request_id, function_name)
    values (v_req_id, _name)
    on conflict (request_id) do nothing;
  end if;

  return v_req_id;
end;
$function$;

comment on function public._invoke_edge_function(text) is
  'Chama a edge function agendada e registra request_id -> function_name, para que edge_sync_check_respostas() consiga reportar erro HTTP.';

revoke all on function public._invoke_edge_function(text) from public, anon, authenticated;
grant execute on function public._invoke_edge_function(text) to service_role;

drop function if exists public._invoke_edge_function_sem_registro(text);

-- --------------------------------------------------------------------------
-- 3. Observador
-- --------------------------------------------------------------------------
create or replace function public.edge_sync_check_respostas()
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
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
  insert into public.system_alerts (severity, category, title, message, metadata)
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
    where a.category = 'SYSTEM_ERROR'
      and a.resolved_at is null
      and a.metadata->>'origem' = 'edge_sync_check_respostas'
      and a.metadata->>'function_name' = f.function_name
  );

  get diagnostics v_abertos = row_count;

  -- 3) Fecha sozinho quando a funcao volta a 2xx.
  update public.system_alerts a
     set resolved_at = now(),
         resolution_note = 'Edge function voltou a responder 2xx'
   where a.category = 'SYSTEM_ERROR'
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
$function$;

revoke all on function public.edge_sync_check_respostas() from public, anon, authenticated;
grant execute on function public.edge_sync_check_respostas() to service_role;

-- --------------------------------------------------------------------------
-- 4. Agendamento
-- --------------------------------------------------------------------------
do $$
begin
  perform cron.unschedule('edge-sync-check-respostas')
  where exists (select 1 from cron.job where jobname = 'edge-sync-check-respostas');
  perform cron.schedule(
    'edge-sync-check-respostas',
    '*/5 * * * *',
    'select public.edge_sync_check_respostas()'
  );
end $$;

commit;

-- --------------------------------------------------------------------------
-- VERIFICACAO
-- --------------------------------------------------------------------------
do $$
declare v_n bigint;
begin
  select count(*) into v_n from cron.job where jobname = 'edge-sync-check-respostas';
  if v_n <> 1 then raise exception 'job edge-sync-check-respostas ausente (%).', v_n; end if;

  if to_regclass('public.edge_function_calls') is null then
    raise exception 'tabela edge_function_calls ausente';
  end if;

  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                 where n.nspname = 'public' and p.proname = 'edge_sync_check_respostas') then
    raise exception 'funcao edge_sync_check_respostas ausente';
  end if;
end $$;