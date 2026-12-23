CREATE OR REPLACE FUNCTION public._invoke_edge_function(_name text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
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
$function$
