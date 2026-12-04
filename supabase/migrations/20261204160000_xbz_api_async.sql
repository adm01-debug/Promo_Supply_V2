-- XBZ via pg_net, em duas etapas: enfileirar e consultar.
--
-- A funcao anterior (20261204150000) enfileirava e esperava na MESMA chamada.
-- Nao funciona pelo PostgREST: o pg_net so publica a requisicao no COMMIT e a
-- transacao do PostgREST tem statement_timeout=8s, entao o loop era cancelado
-- antes de qualquer resposta chegar (medido 04/12/2026: 8,5s sempre, fila
-- vazia depois). Aqui a requisicao e enfileirada por uma chamada curta, que
-- commita; a espera fica com a edge, em chamadas separadas.

-- 1) Enfileira e devolve o id do pedido no pg_net.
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
$function$;

-- 2) Le o resultado de um pedido ja enfileirado.
--    Devolve {"status": null, "body": null, "pending": true} enquanto nao ha
--    resposta. Nao espera: quem espera e a edge, entre uma chamada e outra.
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
$function$;

-- Mesma restricao da funcao anterior: nao pode virar SSRF nem servir a anon.
DROP FUNCTION IF EXISTS public.xbz_api_get(text);

REVOKE ALL ON FUNCTION public.xbz_api_enqueue(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xbz_api_result(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.xbz_api_enqueue(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.xbz_api_result(bigint) TO service_role;

-- Prova: existem, o service_role executa, anon nao, e o resultado pendente
-- responde sem esperar.
DO $do$
DECLARE
  v_pending jsonb;
BEGIN
  IF NOT has_function_privilege('service_role', 'public.xbz_api_enqueue(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'xbz_api_enqueue: service_role sem EXECUTE';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.xbz_api_result(bigint)', 'EXECUTE') THEN
    RAISE EXCEPTION 'xbz_api_result: service_role sem EXECUTE';
  END IF;
  IF has_function_privilege('anon', 'public.xbz_api_enqueue(text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.xbz_api_result(bigint)', 'EXECUTE') THEN
    RAISE EXCEPTION 'xbz_api_*: anon com EXECUTE (vazamento)';
  END IF;

  v_pending := public.xbz_api_result(2147483647);
  IF (v_pending ->> 'pending')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'xbz_api_result: pedido inexistente deveria vir pendente, veio %', v_pending;
  END IF;
END;
$do$;