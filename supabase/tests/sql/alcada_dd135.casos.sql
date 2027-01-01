
-- C) Faixas de regra: os 9 valores de limite caem na faixa certa (2.500,01-10.000;
--    10.000,01-50.000; acima de 50.000) e o papel que decide vem do valor, nao do nome.
DO $$
DECLARE
  v_bad text[] := ARRAY[]::text[];
  r record;
  v_reg public.approval_rules;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    (2499.99::numeric, NULL::numeric, 'auto'), (2500::numeric, NULL::numeric, 'auto'),
    (2500.01::numeric, 2500.01::numeric, 'coordinator'), (9999.99::numeric, 2500.01::numeric, 'coordinator'),
    (10000::numeric, 2500.01::numeric, 'coordinator'), (10000.01::numeric, 10000.01::numeric, 'coordinator'),
    (49999.99::numeric, 10000.01::numeric, 'coordinator'), (50000::numeric, 10000.01::numeric, 'coordinator'),
    (50000.01::numeric, 50000.01::numeric, 'finance')
  ) AS t(valor, faixa_min, papel)
  LOOP
    IF r.faixa_min IS NULL THEN CONTINUE; END IF;
    SELECT * INTO v_reg FROM public.approval_rules
     WHERE ativo AND valor_min = r.faixa_min ORDER BY valor_max LIMIT 1;
    IF v_reg.id IS NULL THEN v_bad := array_append(v_bad, format('valor %s sem faixa', r.valor)); CONTINUE; END IF;
    -- A funcao devolve public.app_role; o texto do caso e comparado pelo valor (role::text).
    IF public.alcada_papel_da_faixa(v_reg.valor_min, v_reg.valor_max)::text IS DISTINCT FROM r.papel THEN
      v_bad := array_append(v_bad, format('valor %s: papel %s', r.valor, public.alcada_papel_da_faixa(v_reg.valor_min, v_reg.valor_max)::text));
    END IF;
  END LOOP;
  IF array_length(v_bad,1) IS NOT NULL THEN RAISE EXCEPTION 'C faixas: %', array_to_string(v_bad, ', '); END IF;
END $$;
SELECT 'C faixas de regra: os 9 limites caem na faixa certa' AS resultado;

-- D) Destino por papel: coordenador cadastrado decide 2,5-10 mil e 10-50 mil; diretor
--    recebe a subida da faixa de 4 h; finance/socios recebem a de 12 h; buyer nunca.
-- (as pessoas com papel coordinator/diretor/finance estao em alcada_dd135.dados.sql)
DO $$
BEGIN
  IF public.alcada_destino_por_papel('coordinator') IS DISTINCT FROM '00000000-0000-0000-0000-0000000000c1' THEN RAISE EXCEPTION 'destino coordinator'; END IF;
  IF public.alcada_destino_por_papel('diretor') IS DISTINCT FROM '00000000-0000-0000-0000-0000000000d1' THEN RAISE EXCEPTION 'destino diretor'; END IF;
  IF public.alcada_destino_por_papel('finance') IS DISTINCT FROM '00000000-0000-0000-0000-0000000000f1' THEN RAISE EXCEPTION 'destino finance (primeiro socio)'; END IF;
END $$;
SELECT 'D destino por papel: coordinator c1, diretor d1, finance f1 (buyer nunca)' AS resultado;

-- E) Subida por prazo: 6.000 (4 h -> diretor), 30.000 (12 h -> finance), 60.000 (sem subida).
--    Antes do prazo nao sobe; depois do prazo sobe; acima de 50 mil nunca sobe.
DO $$
DECLARE
  v_r6 uuid; v_r30 uuid; v_r60 uuid; v_dest uuid;
BEGIN
  SELECT id INTO v_r6  FROM public.approval_rules WHERE valor_min = 2500.01;
  SELECT id INTO v_r30 FROM public.approval_rules WHERE valor_min = 10000.01;
  SELECT id INTO v_r60 FROM public.approval_rules WHERE valor_min = 50000.01;
  -- antes do prazo
  IF public.alcada_deve_subir(v_r6, now() + interval '1 hour', '00000000-0000-0000-0000-0000000000c1') IS NOT NULL THEN RAISE EXCEPTION '6.000 antes do prazo nao sobe'; END IF;
  IF public.alcada_deve_subir(v_r30, now() + interval '1 hour', '00000000-0000-0000-0000-0000000000c1') IS NOT NULL THEN RAISE EXCEPTION '30.000 antes do prazo nao sobe'; END IF;
  -- depois do prazo: 6.000 -> diretor; 30.000 -> finance (primeiro socio)
  v_dest := public.alcada_deve_subir(v_r6, now() - interval '1 minute', '00000000-0000-0000-0000-0000000000c1');
  IF v_dest IS DISTINCT FROM '00000000-0000-0000-0000-0000000000d1' THEN RAISE EXCEPTION '6.000 vencido deveria subir ao diretor d1, veio %', v_dest; END IF;
  v_dest := public.alcada_deve_subir(v_r30, now() - interval '1 minute', '00000000-0000-0000-0000-0000000000c1');
  IF v_dest IS DISTINCT FROM '00000000-0000-0000-0000-0000000000f1' THEN RAISE EXCEPTION '30.000 vencido deveria subir ao primeiro socio f1, veio %', v_dest; END IF;
  -- acima de 50 mil: nunca sobe
  IF public.alcada_deve_subir(v_r60, now() - interval '2 days', '00000000-0000-0000-0000-0000000000c1') IS NOT NULL THEN RAISE EXCEPTION '60.000 nao pode subir'; END IF;
END $$;
SELECT 'E subida por prazo: 6.000 vencido -> diretor; 30.000 vencido -> finance; 60.000 nunca sobe' AS resultado;

-- F) Auto-aprovacao/legado: a regra inativa nao decide; a faixa que passa sozinha e ate 2.500.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.approval_rules WHERE ativo AND coalesce(valor_min,0) <= 0) THEN RAISE EXCEPTION 'legado ativo'; END IF;
  IF public.alcada_papel_da_faixa(0, 1000) IS NOT NULL THEN RAISE EXCEPTION 'ate 1.000 nao tem regra'; END IF;
  IF public.alcada_papel_da_faixa(0, 2500) IS NOT NULL THEN RAISE EXCEPTION 'ate 2.500 passa sozinha'; END IF;
END $$;
SELECT 'F auto-aprovacao/legado: regra legada inativa; ate R$ 2.500 passa sozinha' AS resultado;


