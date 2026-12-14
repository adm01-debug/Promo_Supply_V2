CREATE OR REPLACE FUNCTION public.xbz_api_enqueue(_url text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_req_id bigint;
BEGIN
  IF _url IS NULL OR _url !~ '^https://api\.minhaxbz\.com\.br(:5001)?/api/' THEN
    RAISE EXCEPTION 'xbz_api_enqueue: URL fora da API da XBZ: %', coalesce(_url, '(nula)');
  END IF;

  v_req_id := net.http_get(
    url := _url,
    headers := jsonb_build_object('Accept', 'application/json'),
    timeout_milliseconds := 20000
  );

  RETURN v_req_id;
END;
$function$
