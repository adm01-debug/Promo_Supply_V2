-- Assercoes da migration 20270111090000. Cada falha levanta excecao.
TRUNCATE public.stub_http_chamadas, public.stub_curlopts;

-- 1) As 8 operacoes permitidas, chamadas como a edge chama (service_role), e o
--    que cada uma entrega ao pgsql-http.
DO $t$
DECLARE
  v_base constant text := 'https://api.minhaxbz.com.br:5001/api/';
  v_query constant text := '?_usuario=u&_senha=segredo';
  c record;
  r jsonb;
  g public.stub_http_chamadas;
BEGIN
  FOR c IN
    SELECT * FROM (VALUES
      -- metodo, caminho, corpo enviado, content esperado, content_type esperado
      ('POST',   'carrinho/CarrinhoItemLancar',            '{"ProdutoId":1}', '{"ProdutoId":1}', 'application/json'),
      ('PUT',    'carrinho/CarrinhoItemAlterar',           '{"id":1}',        '{"id":1}',        'application/json'),
      ('PUT',    'carrinho/CarrinhoItemAlterarQuantidade', '{"id":1}',        '{"id":1}',        'application/json'),
      ('DELETE', 'carrinho/CarrinhoItemRemover',           '{"id":1}',        '{"id":1}',        'application/json'),
      ('PUT',    'carrinho/GerarPedidos',                  NULL,              '',                'application/json'),
      ('PUT',    'carrinho/CancelarPedido',                NULL,              '',                'application/json'),
      ('POST',   'expedicaoautorizacao/Autorizar',         '{"a":1}',         '{"a":1}',         'application/json'),
      ('DELETE', 'expedicaoautorizacao/Revogar',           NULL,              NULL,              NULL)
    ) AS t(metodo, caminho, corpo, content, content_type)
  LOOP
    SET LOCAL ROLE service_role;
    r := public.xbz_api_write(c.metodo, v_base || c.caminho || v_query, c.corpo);
    RESET ROLE;
    IF (r ->> 'status') IS DISTINCT FROM '200' OR (r ->> 'body') IS DISTINCT FROM '"ok"' OR (r ->> 'error') IS NOT NULL THEN
      RAISE EXCEPTION '% %: retorno inesperado %', c.metodo, c.caminho, r;
    END IF;
    SELECT * INTO g FROM public.stub_http_chamadas ORDER BY id DESC LIMIT 1;
    IF g.metodo IS DISTINCT FROM c.metodo OR g.uri IS DISTINCT FROM v_base || c.caminho || v_query
       OR g.content IS DISTINCT FROM c.content OR g.content_type IS DISTINCT FROM c.content_type
       OR g.cabecalhos NOT LIKE '%Accept,application/json%' THEN
      RAISE EXCEPTION '% %: pedido entregue ao http errado: %', c.metodo, c.caminho, row_to_json(g);
    END IF;
  END LOOP;
  IF (SELECT count(*) FROM public.stub_http_chamadas) <> 8 THEN
    RAISE EXCEPTION 'esperava 8 chamadas';
  END IF;
  IF (SELECT string_agg(curlopt || '=' || valor, ';' ORDER BY curlopt) FROM public.stub_curlopts)
     IS DISTINCT FROM 'CURLOPT_CONNECTTIMEOUT=5;CURLOPT_TIMEOUT_MS=25000;CURLOPT_USERAGENT=pg_net/0.20.4' THEN
    RAISE EXCEPTION 'curlopts errados: %', (SELECT string_agg(curlopt || '=' || valor, ';') FROM public.stub_curlopts);
  END IF;
END
$t$;

-- 2) Fora da lista: recusa com 22023, sem chamar o http e sem ecoar a URL.
TRUNCATE public.stub_http_chamadas;
DO $t$
DECLARE
  c record;
  v_msg text;
BEGIN
  FOR c IN
    SELECT * FROM (VALUES
      ('PUT',  'https://example.com:5001/api/carrinho/GerarPedidos?_senha=segredo'),
      ('PUT',  'https://api.minhaxbz.com.br.example.com:5001/api/carrinho/GerarPedidos'),
      ('PUT',  'https://api.minhaxbz.com.br:5001@example.com/api/carrinho/GerarPedidos'),
      ('PUT',  'http://api.minhaxbz.com.br:5001/api/carrinho/GerarPedidos'),
      ('PUT',  'https://api.minhaxbz.com.br:5001/api/carrinho/GerarPedidos#frag'),
      ('PUT',  'https://api.minhaxbz.com.br:5001/api/carrinho/GerarPedidos/extra'),
      ('PUT',  'https://api.minhaxbz.com.br:5001/api/ruiz/getToken?_senha=segredo'),
      ('GET',  'https://api.minhaxbz.com.br:5001/api/carrinho/GerarPedidos'),
      ('POST', 'https://api.minhaxbz.com.br:5001/api/carrinho/GerarPedidos'),
      (NULL,   'https://api.minhaxbz.com.br:5001/api/carrinho/GerarPedidos'),
      ('PUT',  NULL)
    ) AS t(metodo, url)
  LOOP
    BEGIN
      PERFORM public.xbz_api_write(c.metodo, c.url);
      RAISE EXCEPTION 'aceitou % %', c.metodo, c.url;
    EXCEPTION WHEN invalid_parameter_value THEN
      GET STACKED DIAGNOSTICS v_msg = MESSAGE_TEXT;
      IF v_msg LIKE '%http%' OR v_msg LIKE '%segredo%' THEN
        RAISE EXCEPTION 'mensagem de recusa expoe a URL: %', v_msg;
      END IF;
    END;
  END LOOP;
  IF EXISTS (SELECT 1 FROM public.stub_http_chamadas) THEN
    RAISE EXCEPTION 'operacao recusada chegou ao http';
  END IF;
END
$t$;

-- 3) Falha do libcurl vira status nulo, com a query (senha) oculta.
SET stub.modo = 'erro';
DO $t$
DECLARE r jsonb;
BEGIN
  r := public.xbz_api_write('PUT', 'https://api.minhaxbz.com.br:5001/api/carrinho/GerarPedidos?_usuario=u&_senha=segredo');
  IF (r ->> 'status') IS NOT NULL OR (r ->> 'body') IS NOT NULL OR (r ->> 'error') IS NULL THEN
    RAISE EXCEPTION 'falha de rede mal devolvida: %', r;
  END IF;
  IF r::text LIKE '%segredo%' OR (r ->> 'error') NOT LIKE '%?[oculto]%' THEN
    RAISE EXCEPTION 'erro expoe a query: %', r;
  END IF;
END
$t$;

-- 4) Cancelamento por tempo NAO e' engolido: sobe como 57014 para a edge tratar
--    como resultado desconhecido.
SET stub.modo = 'lento';
SET statement_timeout = '500ms';
DO $t$
BEGIN
  PERFORM public.xbz_api_write('PUT', 'https://api.minhaxbz.com.br:5001/api/carrinho/GerarPedidos');
  RAISE EXCEPTION 'deveria ter sido cancelado';
EXCEPTION WHEN query_canceled THEN
  NULL;
END
$t$;
RESET statement_timeout;
RESET stub.modo;

-- 5) anon e authenticated nao executam (nem tentando de verdade).
DO $t$
DECLARE v_papel text;
BEGIN
  FOREACH v_papel IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    EXECUTE format('SET LOCAL ROLE %I', v_papel);
    BEGIN
      PERFORM public.xbz_api_write('PUT', 'https://api.minhaxbz.com.br:5001/api/carrinho/GerarPedidos');
      RAISE EXCEPTION '% executou xbz_api_write', v_papel;
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;
    RESET ROLE;
  END LOOP;
END
$t$;

-- 6) O cron de drift nao acusa a funcao nova, e o baseline tem uma linha so.
DO $t$
DECLARE r jsonb;
BEGIN
  r := public.scan_security_definer_drift();
  IF r <> '{"added": 0, "removed": 0}'::jsonb THEN
    RAISE EXCEPTION 'drift SECURITY DEFINER: %', r;
  END IF;
  IF (SELECT count(*) FROM public.security_definer_baseline WHERE function_name = 'xbz_api_write') <> 1 THEN
    RAISE EXCEPTION 'baseline deveria ter exatamente uma linha de xbz_api_write';
  END IF;
END
$t$;
