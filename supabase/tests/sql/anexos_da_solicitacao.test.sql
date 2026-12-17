-- Provas da migration 20261220140000 (anexos da solicitacao visiveis para quem cota).
-- Roda depois do stub e da migration, no Postgres descartavel do .sh.
\set ON_ERROR_STOP on

DO $prova$
DECLARE
  v_qtd int;
  v_nomes text[];
BEGIN
  -- ---------------------------------------------------------------------
  -- 1. A RPC devolve os 2 anexos da SOL-1 para o comprador da empresa A
  -- ---------------------------------------------------------------------
  PERFORM set_config('teste.uid', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', true);
  SELECT count(*), array_agg(nome ORDER BY nome)
    INTO v_qtd, v_nomes
    FROM public.solicitacao_anexos('dddddddd-dddd-dddd-dddd-dddddddddddd');
  IF v_qtd <> 2 THEN
    RAISE EXCEPTION 'prova 1 falhou: comprador da empresa viu % anexo(s) da SOL-1, esperado 2', v_qtd;
  END IF;
  IF v_nomes <> ARRAY['1700000000-arte.pdf','1700000001-briefing.docx'] THEN
    RAISE EXCEPTION 'prova 1 falhou: nomes errados: %', v_nomes;
  END IF;

  -- ---------------------------------------------------------------------
  -- 2. O tamanho vem dos metadados do storage, nao nulo
  -- ---------------------------------------------------------------------
  SELECT count(*) INTO v_qtd
    FROM public.solicitacao_anexos('dddddddd-dddd-dddd-dddd-dddddddddddd')
   WHERE tamanho_bytes IS NULL;
  IF v_qtd <> 0 THEN
    RAISE EXCEPTION 'prova 2 falhou: % anexo(s) sem tamanho', v_qtd;
  END IF;

  -- ---------------------------------------------------------------------
  -- 3. Nao mistura anexo de OUTRA solicitacao da mesma empresa
  -- ---------------------------------------------------------------------
  SELECT count(*) INTO v_qtd
    FROM public.solicitacao_anexos('dddddddd-dddd-dddd-dddd-dddddddddddd')
   WHERE nome = '1700000002-outra.pdf';
  IF v_qtd <> 0 THEN
    RAISE EXCEPTION 'prova 3 falhou: anexo da SOL-2 apareceu na SOL-1';
  END IF;

  -- ---------------------------------------------------------------------
  -- 4. Caminho forjado (diz ser da SOL-1 mas esta sob a empresa B) nao entra
  -- ---------------------------------------------------------------------
  SELECT count(*) INTO v_qtd
    FROM public.solicitacao_anexos('dddddddd-dddd-dddd-dddd-dddddddddddd')
   WHERE nome = '1700000004-forjado.pdf';
  IF v_qtd <> 0 THEN
    RAISE EXCEPTION 'prova 4 falhou: caminho de outra empresa entrou pela SOL-1';
  END IF;

  -- ---------------------------------------------------------------------
  -- 5. Comprador de OUTRA empresa nao ve nada da SOL-1
  -- ---------------------------------------------------------------------
  PERFORM set_config('teste.uid', 'cccccccc-cccc-cccc-cccc-cccccccccccc', true);
  SELECT count(*) INTO v_qtd
    FROM public.solicitacao_anexos('dddddddd-dddd-dddd-dddd-dddddddddddd');
  IF v_qtd <> 0 THEN
    RAISE EXCEPTION 'prova 5 falhou: comprador de outra empresa viu % anexo(s) da SOL-1', v_qtd;
  END IF;

  -- ---------------------------------------------------------------------
  -- 6. Sem sessao (auth.uid() nulo) a RPC devolve zero linha: fail-closed
  -- ---------------------------------------------------------------------
  PERFORM set_config('teste.uid', '', true);
  SELECT count(*) INTO v_qtd
    FROM public.solicitacao_anexos('dddddddd-dddd-dddd-dddd-dddddddddddd');
  IF v_qtd <> 0 THEN
    RAISE EXCEPTION 'prova 6 falhou: sem auth.uid() a RPC devolveu % linha(s)', v_qtd;
  END IF;

  -- ---------------------------------------------------------------------
  -- 7. Solicitacao inexistente devolve zero linha, nao erro
  -- ---------------------------------------------------------------------
  PERFORM set_config('teste.uid', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', true);
  SELECT count(*) INTO v_qtd
    FROM public.solicitacao_anexos('00000000-0000-0000-0000-000000000000');
  IF v_qtd <> 0 THEN
    RAISE EXCEPTION 'prova 7 falhou: solicitacao inexistente devolveu % linha(s)', v_qtd;
  END IF;

  RAISE NOTICE 'RPC solicitacao_anexos: 7 provas OK';
END
$prova$;

-- ---------------------------------------------------------------------------
-- Policy de storage: o comprador passa a LER o objeto (para assinar a URL),
-- e so o objeto certo. Estas provas rodam como `authenticated`, com RLS valendo.
-- ---------------------------------------------------------------------------
DO $policy$
DECLARE
  v_qtd int;
BEGIN
  PERFORM set_config('teste.uid', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', true);
  SET LOCAL ROLE authenticated;

  -- 8. Le os anexos da solicitacao da propria empresa
  SELECT count(*) INTO v_qtd FROM storage.objects
   WHERE name LIKE '%/solicitacoes/dddddddd-dddd-dddd-dddd-dddddddddddd/%'
     AND name LIKE '11111111%';
  IF v_qtd <> 2 THEN
    RAISE EXCEPTION 'prova 8 falhou: comprador le % objeto(s) da SOL-1, esperado 2', v_qtd;
  END IF;

  -- 9. NAO ganha acesso a contrato (prefixo fora de solicitacoes)
  SELECT count(*) INTO v_qtd FROM storage.objects WHERE name LIKE '%/contratos/%';
  IF v_qtd <> 0 THEN
    RAISE EXCEPTION 'prova 9 falhou: a policy vazou % arquivo(s) de contrato', v_qtd;
  END IF;

  -- 10. NAO ve anexo de solicitacao de outra empresa
  SELECT count(*) INTO v_qtd FROM storage.objects WHERE name LIKE '22222222%';
  IF v_qtd <> 0 THEN
    RAISE EXCEPTION 'prova 10 falhou: a policy vazou % arquivo(s) de outra empresa', v_qtd;
  END IF;

  RESET ROLE;
  RAISE NOTICE 'policy do comprador: 3 provas OK';
END
$policy$;
