-- Afirmacoes da 20261220190000 (o numerador da nota so conta requisito valido).
DO $$
DECLARE
  v_distribuidora CONSTANT uuid := '11111111-1111-4111-8111-111111111111';
  v_fabricante    CONSTANT uuid := '22222222-2222-4222-8222-222222222222';
  v_nota numeric;
  v_doc numeric;
  v_status text;
  v_corpo text;
BEGIN
  -- 1. A distribuidora nao tem NENHUM documento aprovado nos requisitos que
  --    valem para ela (so o pendente), entao a nota de documentos e 0.
  v_nota := public.calculate_supplier_qualification_score(v_distribuidora);
  SELECT document_score, qualification_status INTO v_doc, v_status
    FROM public.supplier_qualification_scores WHERE fornecedor_id = v_distribuidora;
  IF v_doc IS DISTINCT FROM 0 THEN
    RAISE EXCEPTION '1. document_score da distribuidora = % esperado 0', v_doc;
  END IF;

  -- 2. E a nota geral e so conformidade + validade: 0*0.5 + 66,67*0.3 + 100*0.2.
  IF round(v_nota, 2) IS DISTINCT FROM 40.00 THEN
    RAISE EXCEPTION '2. nota da distribuidora = % esperado 40.00', round(v_nota, 2);
  END IF;

  -- 3. Com o documento obrigatorio ainda pendente, ela fica 'pending' -- nao
  --    'qualified', como ficava antes.
  IF v_status IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION '3. status da distribuidora = % esperado pending', v_status;
  END IF;

  -- 4. Nota de documentos nunca passa de 100 por construcao.
  IF v_doc > 100 THEN
    RAISE EXCEPTION '4. document_score passou de 100: %', v_doc;
  END IF;

  -- 5. Aprovar o documento do requisito que VALE para ela leva a nota a 100.
  UPDATE public.supplier_documents SET status = 'approved'
   WHERE fornecedor_id = v_distribuidora
     AND requirement_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  v_nota := public.calculate_supplier_qualification_score(v_distribuidora);
  SELECT document_score, qualification_status INTO v_doc, v_status
    FROM public.supplier_qualification_scores WHERE fornecedor_id = v_distribuidora;
  IF v_doc IS DISTINCT FROM 100 THEN
    RAISE EXCEPTION '5. document_score depois de aprovar = % esperado 100', v_doc;
  END IF;
  IF v_status IS DISTINCT FROM 'qualified' THEN
    RAISE EXCEPTION '5b. status depois de aprovar = % esperado qualified', v_status;
  END IF;
  -- volta ao estado do stub para a reaplicacao da migration medir o mesmo
  UPDATE public.supplier_documents SET status = 'pending'
   WHERE fornecedor_id = v_distribuidora
     AND requirement_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  PERFORM public.calculate_supplier_qualification_score(v_distribuidora);

  -- 6. O caso legitimo nao muda: o fabricante tem aprovado o unico requisito que
  --    vale para ele, entao continua qualificado com 100.
  v_nota := public.calculate_supplier_qualification_score(v_fabricante);
  SELECT document_score, qualification_status INTO v_doc, v_status
    FROM public.supplier_qualification_scores WHERE fornecedor_id = v_fabricante;
  IF v_doc IS DISTINCT FROM 100 OR v_status IS DISTINCT FROM 'qualified' THEN
    RAISE EXCEPTION '6. fabricante: document_score=% status=% esperado 100/qualified', v_doc, v_status;
  END IF;
  IF round(v_nota, 2) IS DISTINCT FROM 100.00 THEN
    RAISE EXCEPTION '6b. nota do fabricante = % esperado 100.00', round(v_nota, 2);
  END IF;

  -- 7. A funcao segue SECURITY DEFINER com search_path fixo e fora do alcance de anon.
  SELECT pg_get_functiondef(p.oid) INTO v_corpo
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'calculate_supplier_qualification_score';
  IF v_corpo NOT LIKE '%SECURITY DEFINER%' OR v_corpo NOT LIKE '%search_path%' THEN
    RAISE EXCEPTION '7. a funcao perdeu SECURITY DEFINER ou o search_path';
  END IF;
  IF has_function_privilege('anon', 'public.calculate_supplier_qualification_score(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION '7b. anon executa a funcao de nota';
  END IF;

  RAISE NOTICE 'nota de qualificacao: numerador so conta requisito ativo, obrigatorio e do tipo certo.';
END
$$;
