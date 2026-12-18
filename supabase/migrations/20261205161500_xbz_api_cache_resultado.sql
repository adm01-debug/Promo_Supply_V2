-- xbz_api_result lia a resposta em uma chamada que estourava o statement_timeout.
--
-- Medido em 05/12/2026: a consultaPedidos devolve 522.261 bytes. Montar o jsonb
-- com `content` inteiro passa dos 8s de statement_timeout do PostgREST, a RPC
-- morre e o laco do xbzGet espera 50s ate' o falso 504 "XBZ sem resposta" —
-- mesmo com a XBZ respondendo 200 no mesmo minuto.
--
-- Desenho: a resposta e' gravada uma vez em public.xbz_api_cache e o cliente
-- le o corpo em fatias por xbz_api_body. Dois cuidados aprendidos em producao:
--   1. A gravacao vai numa funcao propria (xbz_api_cache_put), chamada pela edge
--      com service_role fora do teto do PostgREST, e devolve boolean. Dentro do
--      xbz_api_result ela era pulada em silencio em alguns caminhos.
--   2. xbz_api_result NUNCA devolve o corpo: so' status/erro/tamanho.
CREATE TABLE IF NOT EXISTS public.xbz_api_cache (
  req_id bigint PRIMARY KEY,
  status integer,
  body text,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.xbz_api_cache ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.xbz_api_cache FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.xbz_api_cache TO service_role;

CREATE INDEX IF NOT EXISTS idx_xbz_api_cache_created ON public.xbz_api_cache (created_at);

-- Grava a resposta publicada pelo pg_net e devolve true so' quando a linha existe.
DROP FUNCTION IF EXISTS public.xbz_api_cache_put(bigint);
CREATE FUNCTION public.xbz_api_cache_put(_req_id bigint)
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
$function$;

-- Status/erro/tamanho do pedido. `pending` enquanto o pg_net nao publicou.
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
$function$;

-- Fatia do corpo (o cliente pagina de 256 KB em 256 KB).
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
$function$;

REVOKE ALL ON FUNCTION public.xbz_api_cache_put(bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xbz_api_result(bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xbz_api_body(bigint, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.xbz_api_cache_put(bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.xbz_api_result(bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.xbz_api_body(bigint, integer, integer) TO service_role;

DO $do$
BEGIN
  IF NOT has_function_privilege('service_role', 'public.xbz_api_cache_put(bigint)', 'EXECUTE') THEN
    RAISE EXCEPTION 'xbz_api_cache_put: service_role sem EXECUTE';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.xbz_api_body(bigint, integer, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'xbz_api_body: service_role sem EXECUTE';
  END IF;
  IF has_function_privilege('anon', 'public.xbz_api_body(bigint, integer, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'xbz_api_body: anon nao pode executar';
  END IF;
  IF has_table_privilege('anon', 'public.xbz_api_cache', 'SELECT') THEN
    RAISE EXCEPTION 'xbz_api_cache: anon nao pode ler';
  END IF;
END;
$do$;
