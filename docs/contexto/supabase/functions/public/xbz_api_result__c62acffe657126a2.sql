CREATE OR REPLACE FUNCTION public.xbz_api_result(_req_id bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_status integer;
  v_error text;
  v_len integer;
  v_publicado boolean;
BEGIN
  IF _req_id IS NULL OR _req_id <= 0 THEN
    RAISE EXCEPTION 'xbz_api_result: pedido invalido: %', coalesce(_req_id::text, '(nulo)');
  END IF;

  SELECT c.status, c.error, length(c.body)
    INTO v_status, v_error, v_len
    FROM public.xbz_api_cache c
   WHERE c.req_id = _req_id;

  IF v_status IS NOT NULL OR v_error IS NOT NULL THEN
    RETURN jsonb_build_object('status', v_status, 'error', v_error,
                              'length', COALESCE(v_len, 0), 'pending', false, 'body', NULL);
  END IF;

  SELECT (r.status_code IS NOT NULL OR r.error_msg IS NOT NULL)
    INTO v_publicado
    FROM net._http_response r
   WHERE r.id = _req_id;

  IF COALESCE(v_publicado, false) THEN
    -- Publicado e ainda nao gravado: a edge chama xbz_api_cache_put.
    RETURN jsonb_build_object('status', NULL, 'error', NULL,
                              'length', 0, 'pending', false, 'body', NULL);
  END IF;

  RETURN jsonb_build_object('status', NULL, 'error', NULL,
                            'length', 0, 'pending', true, 'body', NULL);
END;
$function$
