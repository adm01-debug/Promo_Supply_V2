CREATE OR REPLACE FUNCTION public.xbz_api_result(_req_id bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_status integer;
  v_content text;
  v_error text;
BEGIN
  IF _req_id IS NULL OR _req_id <= 0 THEN
    RAISE EXCEPTION 'xbz_api_result: pedido invalido: %', coalesce(_req_id::text, '(nulo)');
  END IF;

  SELECT status_code, content, error_msg
    INTO v_status, v_content, v_error
    FROM net._http_response
   WHERE id = _req_id;

  IF v_status IS NULL AND v_error IS NULL THEN
    RETURN jsonb_build_object('status', NULL, 'body', NULL, 'error', NULL, 'pending', true);
  END IF;

  RETURN jsonb_build_object(
    'status', v_status,
    'body', v_content,
    'error', v_error,
    'pending', false
  );
END;
$function$
