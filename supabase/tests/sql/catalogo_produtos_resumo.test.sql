-- Provas estruturais e numericas de public.catalogo_produtos_resumo(uuid).

-- 1) Os quatro numeros, sobre as 1500 linhas -- nao sobre as 1000 que o
--    PostgREST entregaria. E a razao de a funcao existir.
DO $$
DECLARE r record;
BEGIN
  SELECT * INTO r FROM public.catalogo_produtos_resumo('11111111-1111-1111-1111-111111111111');
  IF r.total <> 1500 THEN
    RAISE EXCEPTION 'prova 1 falhou: total = % (esperado 1500 -- se vier 1000, a funcao esta vendo so uma pagina)', r.total;
  END IF;
  IF r.ativos <> 1200 THEN
    RAISE EXCEPTION 'prova 1 falhou: ativos = % (esperado 1200)', r.ativos;
  END IF;
  IF r.com_referencia <> 1125 THEN
    RAISE EXCEPTION 'prova 1 falhou: com_referencia = % (esperado 1125)', r.com_referencia;
  END IF;
  IF round(r.preco_medio, 4) <> 155.0000 THEN
    RAISE EXCEPTION 'prova 1 falhou: preco_medio = % (esperado 155)', r.preco_medio;
  END IF;
END $$;

-- 2) Nao mistura organizacoes.
DO $$
DECLARE r record;
BEGIN
  SELECT * INTO r FROM public.catalogo_produtos_resumo('22222222-2222-2222-2222-222222222222');
  IF r.total <> 40 THEN
    RAISE EXCEPTION 'prova 2 falhou: total da segunda organizacao = % (esperado 40)', r.total;
  END IF;
END $$;

-- 3) Organizacao sem produto nenhum devolve zeros e preco_medio NULL -- a tela
--    precisa distinguir "nenhum produto" de "preco medio zero".
DO $$
DECLARE r record;
BEGIN
  SELECT * INTO r FROM public.catalogo_produtos_resumo('33333333-3333-3333-3333-333333333333');
  IF r.total <> 0 OR r.ativos <> 0 OR r.com_referencia <> 0 THEN
    RAISE EXCEPTION 'prova 3 falhou: organizacao vazia nao devolveu zeros (total=%, ativos=%, ref=%)', r.total, r.ativos, r.com_referencia;
  END IF;
  IF r.preco_medio IS NOT NULL THEN
    RAISE EXCEPTION 'prova 3 falhou: preco_medio deveria ser NULL em organizacao vazia, veio %', r.preco_medio;
  END IF;
END $$;

-- 4) preco_medio ignora zero e NULL (media so do que tem preco de verdade).
DO $$
DECLARE r record;
BEGIN
  INSERT INTO public.produtos (organization_id, codigo, nome, ativo, preco_medio)
  VALUES ('44444444-4444-4444-4444-444444444444', 'Z1', 'Zero', true, 0),
         ('44444444-4444-4444-4444-444444444444', 'Z2', 'Nulo', true, NULL),
         ('44444444-4444-4444-4444-444444444444', 'Z3', 'Cem',  true, 100);
  SELECT * INTO r FROM public.catalogo_produtos_resumo('44444444-4444-4444-4444-444444444444');
  IF round(r.preco_medio, 4) <> 100.0000 THEN
    RAISE EXCEPTION 'prova 4 falhou: preco_medio = % (esperado 100: zero e NULL nao entram na media)', r.preco_medio;
  END IF;
  IF r.total <> 3 THEN
    RAISE EXCEPTION 'prova 4 falhou: total = % (esperado 3 -- total conta todos, inclusive sem preco)', r.total;
  END IF;
  DELETE FROM public.produtos WHERE organization_id = '44444444-4444-4444-4444-444444444444';
END $$;

-- 5) Continua SECURITY INVOKER, com EXECUTE para authenticated e sem anon.
DO $$
DECLARE v_oid oid;
BEGIN
  SELECT p.oid INTO v_oid FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'catalogo_produtos_resumo';
  IF v_oid IS NULL THEN RAISE EXCEPTION 'prova 5 falhou: funcao nao existe'; END IF;
  IF (SELECT prosecdef FROM pg_proc WHERE oid = v_oid) THEN
    RAISE EXCEPTION 'prova 5 falhou: a funcao e SECURITY DEFINER -- a RLS de produtos deixaria de valer';
  END IF;
  IF NOT has_function_privilege('authenticated', v_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'prova 5 falhou: authenticated sem EXECUTE';
  END IF;
  IF has_function_privilege('anon', v_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'prova 5 falhou: anon com EXECUTE (lint rpc_anon_executable)';
  END IF;
END $$;

-- 6) O indice que serve a paginacao existe.
DO $$
BEGIN
  IF to_regclass('public.idx_produtos_org_nome') IS NULL THEN
    RAISE EXCEPTION 'prova 6 falhou: idx_produtos_org_nome nao existe';
  END IF;
END $$;

SELECT 'provas do resumo do catalogo OK' AS resultado;
