-- Dados que os casos C.. usam. Rodado UMA vez, antes de qualquer rollback, e de novo depois
-- de reaplicar as migrations no mesmo cluster (2a rodada de idempotencia): so insere o que falta.
-- Os casos A e B rodam aqui, antes de existir qualquer coordenador/diretor/socio cadastrado.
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
-- C e D esperam que o coordenador/diretor/socio cadastrados continuem existindo nesta rodada.

INSERT INTO public.approval_rules(nome, ativo, valor_min, valor_max, aprovadores, tempo_limite_horas, escalacao_automatica, escalacao_para)
VALUES
 ('Compra de zero a 999.999.999 (legado que aprova sozinho)', false, 0, 999999999, jsonb_build_array(jsonb_build_object('user_id','00000000-0000-0000-0000-0000000000a1')), 24, false, null),
 ('Faixa 2.500,01 a 10.000: Coordenador de Compras', true, 2500.01, 10000, jsonb_build_array(jsonb_build_object('user_id','00000000-0000-0000-0000-0000000000a1')), 4, false, null),
 ('Faixa 10.000,01 a 50.000: Coordenador e Diretor', true, 10000.01, 50000, jsonb_build_array(jsonb_build_object('user_id','00000000-0000-0000-0000-0000000000a1')), 12, false, null),
 ('Faixa acima de 50.000: Diretora Financeira', true, 50000.01, 999999999, jsonb_build_array(jsonb_build_object('user_id','00000000-0000-0000-0000-0000000000a1')), 24, false, null);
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
