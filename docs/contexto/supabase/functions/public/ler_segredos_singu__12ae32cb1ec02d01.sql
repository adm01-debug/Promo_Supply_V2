CREATE OR REPLACE FUNCTION public.ler_segredos_singu()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_url text;
  v_key text;
BEGIN
  SELECT decrypted_secret INTO v_url
    FROM vault.decrypted_secrets WHERE name = 'singu_url' LIMIT 1;

  SELECT decrypted_secret INTO v_key
    FROM vault.decrypted_secrets WHERE name = 'singu_service_key' LIMIT 1;

  RETURN jsonb_build_object(
    'singu_url', nullif(v_url, ''),
    'singu_service_key', nullif(v_key, '')
  );
END;
$function$
