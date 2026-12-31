-- Escrita na API da XBZ (POST, PUT, DELETE) pelo banco.
--
-- O GET ja sai pelo pg_net (20261204160000): a XBZ responde `Id: 0` ao fetch da
-- edge. O pg_net nao tem PUT, entao a escrita nunca funcionou pelo sistema. Aqui
-- ela passa a usar a extensao `http` (pgsql-http), sincrona, so' para o
-- service_role (edge `xbz-proxy`), com host e operacoes fixos.
--
-- A extensao fica em `extensions`: o supautils do projeto impoe esse schema
-- (`supautils.extensions_parameter_overrides`) e ignora qualquer `WITH SCHEMA`
-- diferente. As funcoes dela nascem do supabase_admin com EXECUTE para PUBLIC,
-- que o postgres nao consegue revogar; o PostgREST nao expoe `extensions`.
--
-- Nada aqui faz chamada de rede no apply. Idempotente.

CREATE EXTENSION IF NOT EXISTS http WITH SCHEMA extensions;

CREATE OR REPLACE FUNCTION public.xbz_api_write(_metodo text, _url text, _corpo text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, extensions, pg_temp
-- O PostgREST aplica este teto na transacao da RPC (o padrao do projeto e' 8s).
SET statement_timeout = '30s'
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
$function$;

REVOKE ALL ON FUNCTION public.xbz_api_write(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.xbz_api_write(text, text, text) TO service_role;

COMMENT ON FUNCTION public.xbz_api_write(text, text, text) IS
  'Escrita na API da XBZ (operacoes fixas), so para service_role. Usada pela edge xbz-proxy.';

-- Baseline do cron security-definer-drift-daily (scan_security_definer_drift).
INSERT INTO public.security_definer_baseline (
  schema_name, function_name, function_signature, approved_by, approved_at, justification
)
SELECT 'public', 'xbz_api_write',
       'public.xbz_api_write(_metodo text, _url text, _corpo text)',
       'owner_authorization_20261227', now(),
       'Escrita na API da XBZ pelo banco. EXECUTE so postgres e service_role; host e operacoes fixos; search_path fixo.'
 WHERE NOT EXISTS (
   SELECT 1 FROM public.security_definer_baseline b
    WHERE b.function_signature = 'public.xbz_api_write(_metodo text, _url text, _corpo text)'
 );

-- Prova, sem nenhuma chamada de rede.
DO $prova$
DECLARE
  v_fn constant text := 'public.xbz_api_write(text,text,text)';
  v_caso record;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
     WHERE e.extname = 'http' AND n.nspname = 'extensions'
  ) THEN
    RAISE EXCEPTION 'xbz_api_write: extensao http fora do schema extensions';
  END IF;

  IF NOT has_function_privilege('service_role', v_fn, 'EXECUTE') THEN
    RAISE EXCEPTION 'xbz_api_write: service_role sem EXECUTE';
  END IF;
  IF has_function_privilege('anon', v_fn, 'EXECUTE')
     OR has_function_privilege('authenticated', v_fn, 'EXECUTE') THEN
    RAISE EXCEPTION 'xbz_api_write: anon/authenticated com EXECUTE (vazamento)';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
     WHERE p.oid = v_fn::regprocedure
       AND p.prosecdef
       AND 'statement_timeout=30s' = ANY (p.proconfig)
  ) THEN
    RAISE EXCEPTION 'xbz_api_write: sem SECURITY DEFINER ou sem statement_timeout=30s';
  END IF;

  IF NOT EXISTS (
    SELECT 1
      FROM public.security_definer_baseline b
      JOIN pg_proc p ON p.oid = v_fn::regprocedure
     WHERE b.function_signature = 'public.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')'
  ) THEN
    RAISE EXCEPTION 'xbz_api_write: assinatura fora do security_definer_baseline';
  END IF;

  -- Host alheio, metodo fora da lista e caminho de leitura: tudo recusado antes da rede.
  FOR v_caso IN
    SELECT * FROM (VALUES
      ('PUT', 'https://example.com:5001/api/carrinho/GerarPedidos'),
      ('PUT', 'https://api.minhaxbz.com.br:5001@example.com/api/carrinho/GerarPedidos'),
      ('GET', 'https://api.minhaxbz.com.br:5001/api/carrinho/GerarPedidos'),
      ('PUT', 'https://api.minhaxbz.com.br:5001/api/carrinho/CarrinhoResumo'),
      (NULL,  'https://api.minhaxbz.com.br:5001/api/carrinho/GerarPedidos')
    ) AS t(metodo, url)
  LOOP
    BEGIN
      PERFORM public.xbz_api_write(v_caso.metodo, v_caso.url);
      RAISE EXCEPTION 'xbz_api_write aceitou % %', v_caso.metodo, v_caso.url;
    EXCEPTION WHEN invalid_parameter_value THEN
      NULL;
    END;
  END LOOP;
END;
$prova$;
