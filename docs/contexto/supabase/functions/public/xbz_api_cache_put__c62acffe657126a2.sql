CREATE OR REPLACE FUNCTION public.xbz_api_cache_put(_req_id bigint)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_exists boolean;
BEGIN
  IF _req_id IS NULL OR _req_id <= 0 THEN
    RAISE EXCEPTION 'xbz_api_cache_put: pedido invalido: %', coalesce(_req_id::text, '(nulo)');
  END IF;

  INSERT INTO public.xbz_api_cache (req_id, status, error, body)
  SELECT r.id, r.status_code, r.error_msg, r.content
    FROM net._http_response r
   WHERE r.id = _req_id
     AND (r.status_code IS NOT NULL OR r.error_msg IS NOT NULL)
  ON CONFLICT (req_id) DO NOTHING;

  SELECT EXISTS (SELECT 1 FROM public.xbz_api_cache c WHERE c.req_id = _req_id)
    INTO v_exists;

  -- Poda: a resposta so' interessa a este pedido.
  DELETE FROM public.xbz_api_cache WHERE created_at < now() - interval '1 hour';

  RETURN v_exists;
END;
$function$
