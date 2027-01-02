-- E354 no CI (roda pelo e076_tarefas_compras.sh): motor de tarefas REAL e a 20270118090000;
-- so o motivo da retencao vem de uma tabela de prova. A cadeia inteira (triagem -> parcela ->
-- tarefa), na estrutura real, esta em saldo_retido_tarefa.real.sql. Desfaz tudo.
BEGIN;
DO $$
DECLARE f uuid := gen_random_uuid(); p uuid := gen_random_uuid(); t uuid := gen_random_uuid(); m text;
  c_todas constant text := 'select count(*) from public.tarefas t join public.regras_tarefa r on r.id = t.regra_id where r.nome like ''E354%'' and t.pedido_id = $1 and t.status = any($2)';
  v_abertas constant text[] := '{todo,doing,review,blocked}';
  n int;
BEGIN
  INSERT INTO public.fornecedores (id, razao_social) VALUES (f, 'Fornecedor ficticio');
  INSERT INTO public.pedidos (id, numero, fornecedor_id, status, tenant_id) VALUES (p, 'OC-E354', f, 'entregue', t);

  FOREACH m IN ARRAY ARRAY['sem_triagem', 'ordem_nao_aprovada'] LOOP
    INSERT INTO prova.retido VALUES (p, m) ON CONFLICT (pedido_id) DO UPDATE SET motivo = excluded.motivo;
    PERFORM public.saldo_retido_tarefa(p);
  END LOOP;
  IF EXISTS (SELECT 1 FROM public.tarefas WHERE pedido_id = p) THEN RAISE EXCEPTION 'sem divergencia nasceu tarefa'; END IF;

  UPDATE prova.retido SET motivo = 'peca_reprovada' WHERE pedido_id = p;
  PERFORM public.saldo_retido_tarefa(p);
  PERFORM public.saldo_retido_tarefa(p);
  EXECUTE c_todas INTO n USING p, v_abertas;
  IF n <> 1 THEN RAISE EXCEPTION 'divergencia repetida: % tarefas abertas (esperava 1)', n; END IF;

  UPDATE prova.retido SET motivo = NULL WHERE pedido_id = p;
  PERFORM public.saldo_retido_tarefa(p);
  EXECUTE c_todas INTO n USING p, '{done}'::text[];
  IF n <> 1 THEN RAISE EXCEPTION 'saldo solto e a tarefa nao fechou (% concluidas)', n; END IF;

  -- Nova divergencia depois de resolvida: tarefa nova.
  UPDATE prova.retido SET motivo = 'quantidade_menor' WHERE pedido_id = p;
  PERFORM public.saldo_retido_tarefa(p);
  EXECUTE c_todas INTO n USING p, v_abertas;
  IF n <> 1 THEN RAISE EXCEPTION 'segunda divergencia ficou sem tarefa (%)', n; END IF;

  IF has_function_privilege('authenticated', 'public.saldo_retido_tarefa(uuid)', 'execute')
     OR has_function_privilege('anon', 'public.saldo_retido_tarefa(uuid)', 'execute') THEN
    RAISE EXCEPTION 'funcao da tarefa aberta para usuario';
  END IF;
  RAISE NOTICE 'saldo_retido_tarefa: todas as assercoes passaram';
END
$$;
ROLLBACK;
