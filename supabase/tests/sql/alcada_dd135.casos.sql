
-- A) Papeis que nao existem em producao (coordinator, diretor, finance): destino nulo,
--    nenhum aprovador inventado. buyer (Comprador) nunca e destino de subida: a subida so
--    consulta os papeis de destino (diretor, finance) devolvidos por alcada_papel_do_destino.
DO $$
BEGIN
  IF public.alcada_destino_por_papel('coordinator') IS NOT NULL THEN RAISE EXCEPTION 'coordinator vazio deveria dar null'; END IF;
  IF public.alcada_destino_por_papel('diretor') IS NOT NULL THEN RAISE EXCEPTION 'diretor vazio deveria dar null'; END IF;
  IF public.alcada_destino_por_papel('finance') IS NOT NULL THEN RAISE EXCEPTION 'finance vazio deveria dar null'; END IF;
  IF public.alcada_papel_do_destino(2500.01, 10000) = 'buyer' OR public.alcada_papel_do_destino(10000.01, 50000) = 'buyer' THEN
    RAISE EXCEPTION 'buyer nunca e destino de subida';
  END IF;
END $$;
SELECT 'A papeis vazios: destino nulo, nenhum aprovador inventado; buyer nunca e destino' AS resultado;

-- B) Limites das faixas (quem decide e quem e o destino da subida).
DO $$
DECLARE
  v_bad text[] := ARRAY[]::text[];
BEGIN
  IF public.alcada_papel_da_faixa(0, 2500) IS NOT NULL THEN v_bad := array_append(v_bad, '0..2500 deveria ser auto'); END IF;
  IF public.alcada_papel_da_faixa(2500.01, 10000) IS DISTINCT FROM 'coordinator' THEN v_bad := array_append(v_bad, '2500.01..10000'); END IF;
  IF public.alcada_papel_da_faixa(10000.01, 50000) IS DISTINCT FROM 'coordinator' THEN v_bad := array_append(v_bad, '10000.01..50000'); END IF;
  IF public.alcada_papel_da_faixa(50000.01, 999999999) IS DISTINCT FROM 'finance' THEN v_bad := array_append(v_bad, 'acima de 50000'); END IF;
  IF public.alcada_papel_do_destino(2500.01, 10000) IS DISTINCT FROM 'diretor' THEN v_bad := array_append(v_bad, 'destino 2500..10000 deveria ser diretor'); END IF;
  IF public.alcada_papel_do_destino(10000.01, 50000) IS DISTINCT FROM 'finance' THEN v_bad := array_append(v_bad, 'destino 10000..50000 deveria ser finance'); END IF;
  IF public.alcada_papel_do_destino(50000.01, 999999999) IS NOT NULL THEN v_bad := array_append(v_bad, 'acima de 50 mil nao tem subida'); END IF;
  IF array_length(v_bad, 1) IS NOT NULL THEN RAISE EXCEPTION 'B limites: %', array_to_string(v_bad, ', '); END IF;
END $$;
SELECT 'B limites 2,5/10/50 mil: auto ate 2.500; coordinator ate 50.000; finance acima; destino diretor/finance/sem subida' AS resultado;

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
    IF public.alcada_papel_da_faixa(v_reg.valor_min, v_reg.valor_max) IS DISTINCT FROM r.papel THEN
      v_bad := array_append(v_bad, format('valor %s: papel %s', r.valor, public.alcada_papel_da_faixa(v_reg.valor_min, v_reg.valor_max)));
    END IF;
  END LOOP;
  IF array_length(v_bad,1) IS NOT NULL THEN RAISE EXCEPTION 'C faixas: %', array_to_string(v_bad, ', '); END IF;
END $$;
SELECT 'C faixas de regra: os 9 limites caem na faixa certa' AS resultado;

-- D) Destino por papel: coordenador cadastrado decide 2,5-10 mil e 10-50 mil; diretor
--    recebe a subida da faixa de 4 h; finance/socios recebem a de 12 h; buyer nunca.
INSERT INTO auth.users(id) VALUES
 ('00000000-0000-0000-0000-0000000000c1'),('00000000-0000-0000-0000-0000000000d1'),
 ('00000000-0000-0000-0000-0000000000f1'),('00000000-0000-0000-0000-0000000000f2');
INSERT INTO public.profiles(id, user_id) VALUES
 ('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000c1'),
 ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000d1'),
 ('00000000-0000-0000-0000-0000000000f1','00000000-0000-0000-0000-0000000000f1'),
 ('00000000-0000-0000-0000-0000000000f2','00000000-0000-0000-0000-0000000000f2');
INSERT INTO public.user_roles(user_id, role) VALUES
 ('00000000-0000-0000-0000-0000000000c1','coordinator'),
 ('00000000-0000-0000-0000-0000000000d1','diretor'),
 ('00000000-0000-0000-0000-0000000000f1','finance'),
 ('00000000-0000-0000-0000-0000000000f2','finance');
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


