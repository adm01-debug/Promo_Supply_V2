CREATE OR REPLACE FUNCTION public.xbz_api_write(_metodo text, _url text, _corpo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'extensions', 'pg_temp'
 SET statement_timeout TO '30s'
AS $function$
DECLARE
  v_metodo text := upper(_metodo);
  v_path text;
  v_res extensions.http_response;
BEGIN
  v_path := substring(_url from '^https://api\.minhaxbz\.com\.br:5001(/api/[A-Za-z]+/[A-Za-z]+)(?:\?[^#[:space:]]*)?$');
  IF v_path IS NULL OR v_metodo IS NULL OR (v_metodo || ' ' || v_path) <> ALL (ARRAY[
    'POST /api/carrinho/CarrinhoItemLancar',
    'PUT /api/carrinho/CarrinhoItemAlterar',
    'PUT /api/carrinho/CarrinhoItemAlterarQuantidade',
    'DELETE /api/carrinho/CarrinhoItemRemover',
    'PUT /api/carrinho/GerarPedidos',
    'PUT /api/carrinho/CancelarPedido',
    'POST /api/expedicaoautorizacao/Autorizar',
    'DELETE /api/expedicaoautorizacao/Revogar'
  ]) THEN
    -- A URL leva a senha do portal na query: nunca entra na mensagem.
    RAISE EXCEPTION 'xbz_api_write: operacao nao permitida' USING ERRCODE = '22023';
  END IF;

  PERFORM extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT', '5');
  PERFORM extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '25000');
  -- Mesmo User-Agent do GET que a XBZ ja autentica.
  PERFORM extensions.http_set_curlopt('CURLOPT_USERAGENT', 'pg_net/0.20.4');

  BEGIN
    SELECT * INTO v_res FROM extensions.http((
      v_metodo,
      _url,
      ARRAY[extensions.http_header('Accept', 'application/json')],
      CASE WHEN v_metodo = 'DELETE' AND _corpo IS NULL THEN NULL ELSE 'application/json' END,
      -- PUT e POST com content NULL dao erro no pgsql-http.
      CASE WHEN v_metodo = 'DELETE' THEN _corpo ELSE coalesce(_corpo, '') END
    )::extensions.http_request);
  EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'status', NULL,
      'body', NULL,
      'error', regexp_replace(SQLERRM, '\?\S*', '?[oculto]', 'g')
    );
  END;

  RETURN jsonb_build_object('status', v_res.status, 'body', v_res.content, 'error', NULL);
END;
$function$
