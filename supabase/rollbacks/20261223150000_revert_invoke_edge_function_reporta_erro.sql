-- Rollback de 20261223150000_invoke_edge_function_reporta_erro_http.sql
--
-- Desfaz o observador: remove o agendamento, a funcao de checagem e a tabela de
-- correlacao, e devolve _invoke_edge_function a versao que apenas dispara.
--
-- Os alertas SYSTEM_ERROR ja abertos pelo observador NAO sao fechados aqui: eles
-- descrevem falhas reais que aconteceram. Fechar em massa exigiria admin e
-- mentiria sobre o estado das edge functions.

begin;

do $$
begin
  perform cron.unschedule('edge-sync-check-respostas')
  where exists (select 1 from cron.job where jobname = 'edge-sync-check-respostas');
end $$;

drop function if exists public.edge_sync_check_respostas();

drop function if exists public._invoke_edge_function(text);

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

  return v_req_id;
end;
$function$;

revoke all on function public._invoke_edge_function(text) from public, anon, authenticated;
grant execute on function public._invoke_edge_function(text) to service_role;

drop table if exists public.edge_function_calls;

commit;