CREATE OR REPLACE FUNCTION public._invoke_sincronizar_produtos_gifts()
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_req_id bigint;
  v_org uuid;
  v_key text;
  v_auth text;
  v_headers jsonb;
  v_body jsonb;
BEGIN
  SELECT organization_id INTO v_org
    FROM public.tenants
   WHERE organization_id IS NOT NULL
   ORDER BY created_at
   LIMIT 1;

  IF v_org IS NULL THEN
    RAISE WARNING 'nenhum tenant com organizacao: sincronizacao do Gifts nao disparada';
    RETURN NULL;
  END IF;

  SELECT decrypted_secret INTO v_key
    FROM vault.decrypted_secrets WHERE name = 'sync_cron_key' LIMIT 1;

  SELECT decrypted_secret INTO v_auth
    FROM vault.decrypted_secrets WHERE name = 'edge_invoke_service_key' LIMIT 1;

  IF v_auth IS NULL OR v_auth = '' THEN
    RAISE WARNING 'edge_invoke_service_key ausente no Vault; sincronizacao do Gifts nao chamada';
    RETURN NULL;
  END IF;

  v_headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'Authorization', 'Bearer ' || v_auth,
    'x-request-id', gen_random_uuid()::text
  );
  IF v_key IS NOT NULL AND v_key <> '' THEN
    v_headers := v_headers || jsonb_build_object('x-sync-cron-key', v_key);
  END IF;

  v_body := jsonb_build_object('organization_id', v_org);

  SELECT net.http_post(
    url := 'https://lmypcdfsrgfftzhxawao.supabase.co/functions/v1/sincronizar-produtos-gifts',
    headers := v_headers,
    body := v_body,
    timeout_milliseconds := 180000
  ) INTO v_req_id;

  RETURN v_req_id;
END;
$function$
