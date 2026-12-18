-- Asserts da 20261220160000. Cada bloco falha com EXCEPTION, entao
-- ON_ERROR_STOP=1 derruba a suite.
SET client_min_messages TO WARNING;

-- 1. A funcao existe com a assinatura certa e nao virou SECURITY DEFINER.
DO $$
DECLARE v_oid oid;
BEGIN
  SELECT p.oid INTO v_oid FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'catalogo_produtos_resumo'
     AND pg_get_function_identity_arguments(p.oid) = 'p_organization_id uuid';
  IF v_oid IS NULL THEN RAISE EXCEPTION '1. funcao ausente'; END IF;
  IF (SELECT prosecdef FROM pg_proc WHERE oid = v_oid) THEN
    RAISE EXCEPTION '1. virou SECURITY DEFINER: a RLS deixaria de valer';
  END IF;
  RAISE NOTICE '1. OK funcao INVOKER com a assinatura certa';
END $$;

-- 2. Os quatro numeros antigos continuam certos para a empresa A.
--    (3 ativos de 4; 3 com preco de referencia > 0; media de 12, 22 e 30 = 21.33)
DO $$
DECLARE r record;
BEGIN
  PERFORM set_config('teste.uid','cccccccc-cccc-cccc-cccc-cccccccccccc',false);
  SELECT * INTO r FROM public.catalogo_produtos_resumo('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
  IF r.total <> 4 THEN RAISE EXCEPTION '2. total=% esperado 4', r.total; END IF;
  IF r.ativos <> 3 THEN RAISE EXCEPTION '2. ativos=% esperado 3', r.ativos; END IF;
  IF r.com_referencia <> 3 THEN RAISE EXCEPTION '2. com_referencia=% esperado 3', r.com_referencia; END IF;
  IF round(r.preco_medio, 2) <> 21.33 THEN RAISE EXCEPTION '2. preco_medio=% esperado 21.33', r.preco_medio; END IF;
  RAISE NOTICE '2. OK os quatro numeros antigos sobreviveram';
END $$;

-- 3. As colunas do espelho: 3 produtos do Gifts, a sincronizacao mais nova e a
--    mais antiga. O produto manual (gifts_sincronizado_em NULL) nao pode entrar
--    nem puxar o minimo para NULL.
DO $$
DECLARE r record;
BEGIN
  PERFORM set_config('teste.uid','cccccccc-cccc-cccc-cccc-cccccccccccc',false);
  SELECT * INTO r FROM public.catalogo_produtos_resumo('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
  IF r.do_gifts <> 3 THEN RAISE EXCEPTION '3. do_gifts=% esperado 3', r.do_gifts; END IF;
  IF r.espelho_mais_recente <> '2026-12-17T06:00:00Z'::timestamptz THEN
    RAISE EXCEPTION '3. espelho_mais_recente=% esperado 2026-12-17 06:00Z', r.espelho_mais_recente;
  END IF;
  IF r.espelho_mais_antigo <> '2026-12-10T06:00:00Z'::timestamptz THEN
    RAISE EXCEPTION '3. espelho_mais_antigo=% esperado 2026-12-10 06:00Z', r.espelho_mais_antigo;
  END IF;
  RAISE NOTICE '3. OK a idade do espelho sai da funcao';
END $$;

-- 4. A empresa B nao entra na conta da A (recorte por organization_id).
DO $$
DECLARE r record;
BEGIN
  PERFORM set_config('teste.uid','cccccccc-cccc-cccc-cccc-cccccccccccc',false);
  SELECT * INTO r FROM public.catalogo_produtos_resumo('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
  IF r.espelho_mais_antigo = '2026-01-01T06:00:00Z'::timestamptz THEN
    RAISE EXCEPTION '4. a sincronizacao da empresa B entrou no resumo da A';
  END IF;
  RAISE NOTICE '4. OK o resumo da empresa A ignora a empresa B';
END $$;

-- 5. SECURITY INVOKER de verdade: com o papel `authenticated` e a RLS ligada, o
--    usuario da empresa A pedindo o resumo da empresa B recebe zero — porque a
--    policy de empresa esconde as linhas da funcao tambem.
DO $$
DECLARE r record;
BEGIN
  PERFORM set_config('teste.uid','cccccccc-cccc-cccc-cccc-cccccccccccc',false);
  SET LOCAL ROLE authenticated;
  SELECT * INTO r FROM public.catalogo_produtos_resumo('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
  IF r.total <> 0 THEN
    RAISE EXCEPTION '5. a RLS nao valeu dentro da funcao: total=% para a empresa alheia', r.total;
  END IF;
  IF r.do_gifts <> 0 OR r.espelho_mais_recente IS NOT NULL THEN
    RAISE EXCEPTION '5. vazou espelho da empresa alheia: do_gifts=% recente=%', r.do_gifts, r.espelho_mais_recente;
  END IF;
  RESET ROLE;
  RAISE NOTICE '5. OK a RLS vale dentro da funcao (INVOKER)';
END $$;

-- 6. `anon` nao executa (lint rpc_anon_executable), apesar do ALTER DEFAULT
--    PRIVILEGES do projeto; `authenticated` e `service_role` executam.
DO $$
DECLARE v_oid oid;
BEGIN
  SELECT p.oid INTO v_oid FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'catalogo_produtos_resumo';
  IF has_function_privilege('anon', v_oid, 'EXECUTE') THEN
    RAISE EXCEPTION '6. anon pode executar catalogo_produtos_resumo';
  END IF;
  IF NOT has_function_privilege('authenticated', v_oid, 'EXECUTE') THEN
    RAISE EXCEPTION '6. authenticated nao pode executar';
  END IF;
  IF NOT has_function_privilege('service_role', v_oid, 'EXECUTE') THEN
    RAISE EXCEPTION '6. service_role nao pode executar';
  END IF;
  RAISE NOTICE '6. OK grants: authenticated e service_role sim, anon nao';
END $$;

-- 7. Catalogo sem nenhum produto do Gifts devolve NULL nas datas e 0 no total
--    do espelho — a tela precisa distinguir "nunca sincronizou" de "ha 0 hora".
DO $$
DECLARE r record;
BEGIN
  PERFORM set_config('teste.uid','cccccccc-cccc-cccc-cccc-cccccccccccc',false);
  SELECT * INTO r FROM public.catalogo_produtos_resumo('99999999-9999-9999-9999-999999999999');
  IF r.do_gifts <> 0 OR r.espelho_mais_recente IS NOT NULL OR r.espelho_mais_antigo IS NOT NULL THEN
    RAISE EXCEPTION '7. organizacao sem espelho devolveu do_gifts=% recente=%', r.do_gifts, r.espelho_mais_recente;
  END IF;
  RAISE NOTICE '7. OK organizacao sem espelho devolve 0 e NULL';
END $$;
