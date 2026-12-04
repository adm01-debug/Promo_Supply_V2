-- XBZ via pg_net: o fetch das edge functions chega a XBZ sem autenticar.
--
-- Diagnostico medido em 04/12/2026, mesma rede e mesmas credenciais:
--   pg_net (banco)  -> getToken -> Id 17617 (BRASIL MARCAS)
--   fetch (edge)    -> getToken -> Id 0     <- indistinguivel de senha errada
-- O sync de pedidos nunca trouxe dado por isso (xbz_credentials = 0 linhas).
-- Como o banco alcanca a XBZ, a chamada HTTP e feita por aqui e a edge so
-- consome o resultado.

CREATE OR REPLACE FUNCTION public.xbz_api_get(_url text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_req_id bigint;
  v_status integer;
  v_content text;
  v_error text;
  v_deadline timestamptz := now() + interval '20 seconds';
BEGIN
  -- Somente a API da XBZ: esta funcao faz requisicao de saida e nao pode
  -- virar SSRF para qualquer usuario autenticado.
  IF _url IS NULL OR _url !~ '^https://api\.minhaxbz\.com\.br(:5001)?/api/' THEN
    RAISE EXCEPTION 'xbz_api_get: URL fora da API da XBZ: %', coalesce(_url, '(nula)');
  END IF;

  v_req_id := net.http_get(
    url := _url,
    headers := jsonb_build_object(
      'Accept', 'application/json',
      'User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
    ),
    timeout_milliseconds := 15000
  );

  LOOP
    SELECT status_code, content, error_msg
      INTO v_status, v_content, v_error
      FROM net._http_response
     WHERE id = v_req_id;

    EXIT WHEN v_status IS NOT NULL OR v_error IS NOT NULL OR now() > v_deadline;
    PERFORM pg_sleep(0.15);
  END LOOP;

  IF v_status IS NULL THEN
    RAISE EXCEPTION 'xbz_api_get: sem resposta da XBZ em 20s (req %)', v_req_id;
  END IF;

  RETURN jsonb_build_object(
    'status', v_status,
    'body', v_content,
    'error', v_error
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.xbz_api_get(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.xbz_api_get(text) TO service_role;

-- Prova: a funcao existe e e executavel apenas pelo service_role.
DO $do$
DECLARE
  v_ok boolean;
BEGIN
  SELECT has_function_privilege('service_role', 'public.xbz_api_get(text)', 'EXECUTE')
    INTO v_ok;
  IF NOT v_ok THEN
    RAISE EXCEPTION 'xbz_api_get: service_role sem EXECUTE';
  END IF;
  IF has_function_privilege('anon', 'public.xbz_api_get(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'xbz_api_get: anon com EXECUTE (vazamento)';
  END IF;
END;
$do$;
