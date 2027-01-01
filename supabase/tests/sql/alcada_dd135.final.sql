
-- I) Sem permissao: quem nao tem o papel de destino nao e' escolhido. Comprador (buyer) nunca.
DO $$
BEGIN
  IF public.alcada_papel_do_destino(2500.01, 10000) IS DISTINCT FROM 'diretor'
     OR public.alcada_papel_do_destino(10000.01, 50000) IS DISTINCT FROM 'finance' THEN
    RAISE EXCEPTION 'a subida so consulta diretor e finance; buyer (Comprador) nunca e destino';
  END IF;
  IF public.alcada_papel_do_destino(60000, 999999999) IS NOT NULL THEN RAISE EXCEPTION 'acima de 50 mil nao tem subida'; END IF;
  IF public.alcada_deve_subir((SELECT id FROM public.approval_rules WHERE ativo AND valor_min > 50000 ORDER BY valor_min LIMIT 1), now() - interval '2 days', '00000000-0000-0000-0000-0000000000a1') IS NOT NULL THEN
    RAISE EXCEPTION 'acima de 50 mil nunca sobe';
  END IF;
END $$;
SELECT 'I sem permissao: buyer nao e destino; acima de 50 mil nunca sobe' AS resultado;

-- J) Dois socios (finance) e o diretor cadastrados: 10.000-50.000 sobe ao primeiro socio;
--    se o aprovador atual JA for esse socio, nao sobe (so avisa de novo).
DO $$
DECLARE v_dest uuid;
BEGIN
  v_dest := public.alcada_deve_subir((SELECT id FROM public.approval_rules WHERE ativo AND valor_max = 50000 ORDER BY valor_min DESC LIMIT 1), now() - interval '1 minute', '00000000-0000-0000-0000-0000000000a1');
  IF v_dest IS DISTINCT FROM '00000000-0000-0000-0000-0000000000f1' THEN RAISE EXCEPTION '30.000 deveria subir para o primeiro socio (f1), veio %', v_dest; END IF;
  IF public.alcada_deve_subir((SELECT id FROM public.approval_rules WHERE ativo AND valor_max = 50000 ORDER BY valor_min DESC LIMIT 1), now() - interval '1 minute', '00000000-0000-0000-0000-0000000000f1') IS NOT NULL THEN
    RAISE EXCEPTION 'se o socio ja aprova, a subida nao pode ir para ele mesmo';
  END IF;
END $$;
SELECT 'J dois socios: 30.000 sobe ao primeiro; aprovador igual ao destino nao sobe' AS resultado;

-- K) Valor nulo, negativo ou fora de qualquer faixa: nao ha papel que aprove sozinho.
DO $$
BEGIN
  IF public.alcada_papel_da_faixa(null, null) IS NOT NULL THEN RAISE EXCEPTION 'valor nulo nao tem faixa'; END IF;
  IF public.alcada_papel_da_faixa(-1, 100) IS NOT NULL THEN RAISE EXCEPTION 'valor negativo nao tem faixa'; END IF;
END $$;
SELECT 'K valor nulo/negativo: sem faixa, fica em triagem' AS resultado;
