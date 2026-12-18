-- Asserts da 20261220170000.
SET client_min_messages TO WARNING;

-- 1. O default nao tem mais tipo inexistente e passou a incluir 'local'.
DO $$
DECLARE v_default text;
BEGIN
  SELECT pg_get_expr(d.adbin, d.adrelid) INTO v_default
    FROM pg_attrdef d JOIN pg_attribute a ON a.attrelid = d.adrelid AND a.attnum = d.adnum
   WHERE d.adrelid = 'public.qualification_requirements'::regclass AND a.attname = 'applies_to_types';
  IF v_default LIKE '%fabricante%' OR v_default LIKE '%distribuidor%' THEN
    RAISE EXCEPTION '1. default ainda tem tipo inexistente: %', v_default;
  END IF;
  IF v_default NOT LIKE '%local%' THEN RAISE EXCEPTION '1. default sem local: %', v_default; END IF;
  RAISE NOTICE '1. OK default com os tres tipos reais';
END $$;

-- 2. As linhas existentes foram traduzidas: 'fabricante' -> 'nacional' e
--    'distribuidor' -> 'local', sem sobrar valor fantasma.
DO $$
DECLARE v_tipos text[];
BEGIN
  SELECT applies_to_types INTO v_tipos FROM public.qualification_requirements
   WHERE id = '22222222-2222-2222-2222-222222222222';
  IF NOT (v_tipos @> ARRAY['local'::text] AND v_tipos @> ARRAY['nacional'::text]) THEN
    RAISE EXCEPTION '2. a traducao nao aconteceu: %', v_tipos;
  END IF;
  IF array_length(v_tipos, 1) <> 2 THEN
    RAISE EXCEPTION '2. sobrou ou duplicou valor: %', v_tipos;
  END IF;
  RAISE NOTICE '2. OK fabricante->nacional e distribuidor->local';
END $$;

-- 3. Requisito que ja estava certo nao foi tocado.
DO $$
DECLARE v_tipos text[];
BEGIN
  SELECT applies_to_types INTO v_tipos FROM public.qualification_requirements
   WHERE id = '33333333-3333-3333-3333-333333333333';
  IF v_tipos <> ARRAY['internacional'::text] THEN
    RAISE EXCEPTION '3. requisito correto foi alterado: %', v_tipos;
  END IF;
  RAISE NOTICE '3. OK requisito que ja estava certo ficou como estava';
END $$;

-- 4. O CHECK recusa o tipo fantasma.
DO $$
BEGIN
  BEGIN
    INSERT INTO public.qualification_requirements (name, applies_to_types)
    VALUES ('Fantasma', ARRAY['distribuidor']);
    RAISE EXCEPTION '4. o CHECK aceitou tipo de fornecedor inexistente';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE '4. OK o CHECK recusou distribuidor';
  END;
END $$;

-- 5. O CHECK recusa array vazio (que nao casa com tipo nenhum: mesmo buraco).
DO $$
BEGIN
  BEGIN
    INSERT INTO public.qualification_requirements (name, applies_to_types)
    VALUES ('Vazio', ARRAY[]::text[]);
    RAISE EXCEPTION '5. o CHECK aceitou array vazio';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE '5. OK o CHECK recusou array vazio';
  END;
END $$;

-- 6. NULL continua permitido (requisito ainda sem tipo definido).
DO $$
BEGIN
  INSERT INTO public.qualification_requirements (name, applies_to_types) VALUES ('Sem tipo', NULL);
  DELETE FROM public.qualification_requirements WHERE name = 'Sem tipo';
  RAISE NOTICE '6. OK NULL segue permitido';
END $$;

-- 7. O CONSERTO QUE IMPORTA: os dois passam a ser medidos pela MESMA regua.
--
--    Antes: o 'nacional' tirava 100 e o 'local' 50 com o mesmo documento
--    aprovado. E os dois numeros estavam errados — o 'local' nao tinha
--    requisito nenhum aplicavel (peso total 0, nota de documento 0, teto 50) e
--    o 'nacional' era medido so contra a Certidao, porque o requisito ISO 9001
--    estava marcado para 'fabricante'/'distribuidor', que nao existem: ninguem
--    o enxergava.
--
--    Depois: 'fabricante' virou 'nacional' e 'distribuidor' virou 'local',
--    entao os DOIS passam a ser cobrados dos mesmos 2 requisitos (peso 20),
--    entregaram 1 (peso 10) -> documento 50, conformidade 100, validade 100 ->
--    0.5*50 + 0.3*100 + 0.2*100 = 75. Mesma nota, mesma regua, e o ISO 9001
--    finalmente entra na conta de alguem.
DO $$
DECLARE v_nacional numeric; v_local numeric; v_peso_local int;
BEGIN
  v_nacional := public.calculate_supplier_qualification_score('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
  v_local    := public.calculate_supplier_qualification_score('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');

  SELECT COALESCE(SUM(weight), 0) INTO v_peso_local
    FROM public.qualification_requirements
   WHERE is_active AND is_mandatory AND 'local' = ANY(applies_to_types);
  IF v_peso_local <> 20 THEN
    RAISE EXCEPTION '7. o distribuidor deveria ser cobrado de peso 20, e de %', v_peso_local;
  END IF;

  IF round(v_local) <> 75 THEN
    RAISE EXCEPTION '7. o distribuidor (local) deveria tirar 75, tirou %', v_local;
  END IF;
  IF round(v_nacional) <> round(v_local) THEN
    RAISE EXCEPTION '7. notas diferentes para o mesmo documento: nacional=% local=%', v_nacional, v_local;
  END IF;
  RAISE NOTICE '7. OK distribuidor e fabricante medidos pela mesma regua (75 cada)';
END $$;
