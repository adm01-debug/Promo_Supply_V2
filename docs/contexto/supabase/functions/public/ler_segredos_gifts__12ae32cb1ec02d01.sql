CREATE OR REPLACE FUNCTION public.ler_segredos_gifts()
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
    FROM vault.decrypted_secrets WHERE name = 'gifts_url' LIMIT 1;

  SELECT decrypted_secret INTO v_key
    FROM vault.decrypted_secrets WHERE name = 'gifts_service_key' LIMIT 1;

  RETURN jsonb_build_object(
    'gifts_url', nullif(v_url, ''),
    'gifts_service_key', nullif(v_key, '')
  );
END;
$function$
