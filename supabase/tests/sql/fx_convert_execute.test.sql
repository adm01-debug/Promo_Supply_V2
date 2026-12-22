-- Afirmacoes da 20261220180000 (EXECUTE de fx_convert volta para authenticated).
DO $$
DECLARE
  v_ok boolean;
  v_valor numeric;
BEGIN
  -- 1. authenticated executa (era o que faltava para a tela /admin/cambio).
  SELECT has_function_privilege('authenticated', 'public.fx_convert(numeric,character,character,date)', 'EXECUTE') INTO v_ok;
  IF NOT v_ok THEN RAISE EXCEPTION '1. authenticated sem EXECUTE em fx_convert'; END IF;

  -- 2. anon continua de fora.
  SELECT has_function_privilege('anon', 'public.fx_convert(numeric,character,character,date)', 'EXECUTE') INTO v_ok;
  IF v_ok THEN RAISE EXCEPTION '2. anon ganhou EXECUTE em fx_convert'; END IF;

  -- 3. PUBLIC continua de fora (senao anon herda).
  SELECT has_function_privilege('public', 'public.fx_convert(numeric,character,character,date)', 'EXECUTE') INTO v_ok;
  IF v_ok THEN RAISE EXCEPTION '3. PUBLIC ganhou EXECUTE em fx_convert'; END IF;

  -- 4. service_role segue executando (edge/cron).
  SELECT has_function_privilege('service_role', 'public.fx_convert(numeric,character,character,date)', 'EXECUTE') INTO v_ok;
  IF NOT v_ok THEN RAISE EXCEPTION '4. service_role perdeu EXECUTE em fx_convert'; END IF;

  -- 5. a funcao continua respondendo o valor certo (ultima taxa ate a data).
  SELECT public.fx_convert(100, 'USD', 'BRL', DATE '2026-12-10') INTO v_valor;
  IF v_valor IS DISTINCT FROM 580.00000000 THEN
    RAISE EXCEPTION '5. fx_convert(100,USD,BRL,10/12) = % esperado 580', v_valor;
  END IF;
  SELECT public.fx_convert(100, 'USD', 'BRL', DATE '2026-12-20') INTO v_valor;
  IF v_valor IS DISTINCT FROM 600.00000000 THEN
    RAISE EXCEPTION '5b. fx_convert(100,USD,BRL,20/12) = % esperado 600', v_valor;
  END IF;

  -- 6. mesma moeda nao procura taxa.
  SELECT public.fx_convert(42, 'BRL', 'BRL', DATE '1999-01-01') INTO v_valor;
  IF v_valor IS DISTINCT FROM 42 THEN RAISE EXCEPTION '6. BRL->BRL devolveu %', v_valor; END IF;

  -- 7. o COMMENT explica por que authenticated executa (quem ler a funcao depois
  --    nao pode achar que e sobra e revogar de novo).
  SELECT obj_description('public.fx_convert(numeric,character,character,date)'::regprocedure, 'pg_proc') ILIKE '%authenticated%'
    INTO v_ok;
  IF NOT v_ok THEN RAISE EXCEPTION '7. fx_convert ficou sem COMMENT explicando o grant'; END IF;

  RAISE NOTICE 'fx_convert: authenticated executa, anon nao, conversao confere.';
END
$$;
