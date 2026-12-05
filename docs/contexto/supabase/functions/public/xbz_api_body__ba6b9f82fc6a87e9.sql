CREATE OR REPLACE FUNCTION public.xbz_api_body(_req_id bigint, _from integer, _len integer)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_text text;
BEGIN
  IF _req_id IS NULL OR _req_id <= 0 THEN
    RAISE EXCEPTION 'xbz_api_body: pedido invalido: %', coalesce(_req_id::text, '(nulo)');
  END IF;
  IF _from IS NULL OR _from < 0 OR _len IS NULL OR _len <= 0 OR _len > 262144 THEN
    RAISE EXCEPTION 'xbz_api_body: fatia invalida (from=%, len=%)', _from, _len;
  END IF;

  SELECT substr(c.body, _from + 1, _len)
    INTO v_text
    FROM public.xbz_api_cache c
   WHERE c.req_id = _req_id;

  RETURN v_text;
END;
$function$
