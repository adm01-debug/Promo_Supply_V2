-- E354: divergencia segura o saldo e vira UMA tarefa. Roda sobre a ESTRUTURA REAL (banco de
-- ensaio descartavel, com o quadro Compras semeado), nao sobre esqueleto. So dado ficticio;
-- desfaz tudo no fim.
--   psql "$URL" -v ON_ERROR_STOP=1 -f supabase/tests/sql/saldo_retido_tarefa.real.sql
BEGIN;
CREATE FUNCTION pg_temp.papel(p text) RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('request.jwt.claims', json_build_object('role', p, 'sub', current_setting('prova.uid'))::text, true);
     SELECT set_config('request.jwt.claim.sub', current_setting('prova.uid'), true) $$;
CREATE FUNCTION pg_temp.ordem() RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v uuid := gen_random_uuid(); f uuid := gen_random_uuid(); t uuid := current_setting('prova.tenant')::uuid;
BEGIN
  INSERT INTO public.fornecedores (id, codigo, razao_social, tenant_id) VALUES (f, 'F-' || left(f::text, 8), 'Fornecedor ficticio', t);
  INSERT INTO public.pedidos (id, numero, fornecedor_id, status, tenant_id, valor_total) VALUES (v, 'OC-' || left(v::text, 8), f, 'entregue', t, 1000);
  INSERT INTO public.pedido_itens (pedido_id, descricao, quantidade, valor_unitario, valor_total, tenant_id) VALUES (v, 'item ficticio', 100, 10, 1000, t);
  INSERT INTO public.pagamentos (numero, pedido_id, fornecedor_id, valor, data_vencimento, status, tenant_id, gatilho, parcela, percentual, idempotency_key)
    VALUES ('PG-' || left(v::text, 8), v, f, 500, current_date + 30, 'pendente', t, 'triagem_aprovada', 2, 50, v::text);
  RETURN v;
END $$;
CREATE FUNCTION pg_temp.triar(p_ped uuid, p_tri text, p_apr int, p_rec int, p_rep int, p_evento uuid DEFAULT NULL,
                              p_origem text DEFAULT NULL, p_lote text DEFAULT 'L1') RETURNS jsonb LANGUAGE sql AS $$
  SELECT public.registrar_triagem_ok(coalesce(p_evento, gen_random_uuid()), 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', p_ped),
    jsonb_strip_nulls(jsonb_build_object('estoki_triagem_id', p_tri, 'estoki_lote_id', p_lote, 'triagem_origem_id', p_origem, 'resultado', 'x',
      'liberacao', CASE WHEN p_rep = 0 THEN 'total' ELSE 'parcial' END,
      'quantidade_aprovada', p_apr, 'quantidade_recebida', p_rec, 'quantidade_reprovada', p_rep))) $$;
-- Confere parcela E tarefas: solto, quantas tarefas abertas do saldo e quantas ao todo.
CREATE FUNCTION pg_temp.confere(p_caso text, p_ped uuid, p_solto boolean, p_abertas int, p_todas int) RETURNS void LANGUAGE plpgsql AS $$
DECLARE v record; a int; n int; s text;
BEGIN
  SELECT status, parcela_retida_em IS NOT NULL selo INTO v FROM public.pagamentos WHERE pedido_id = p_ped;
  SELECT count(*) FILTER (WHERE t.status NOT IN ('done', 'cancelled')), count(*), string_agg(t.status, ',') INTO a, n, s
    FROM public.tarefas t JOIN public.regras_tarefa r ON r.id = t.regra_id
   WHERE t.pedido_id = p_ped AND r.nome LIKE 'E354%';
  IF (v.status = 'aprovado') <> p_solto OR a <> p_abertas OR n <> p_todas THEN
    RAISE EXCEPTION '%: parcela % retida=% tarefas abertas=% todas=% (esperava solto=% abertas=% todas=%)', p_caso, v.status, v.selo, a, n, p_solto, p_abertas, p_todas;
  END IF;
  RAISE NOTICE 'OK %: parcela=% retida=% motivo=% tarefas=% [%]', p_caso, v.status, v.selo, coalesce(public.saldo_retido_por(p_ped), '-'), n, coalesce(s, '');
END $$;

DO $$
DECLARE v_uid uuid := gen_random_uuid(); v_ten uuid := gen_random_uuid(); v_sem uuid := gen_random_uuid();
BEGIN
  INSERT INTO auth.users (id, email) VALUES (v_uid, 'admin@exemplo.invalid'), (v_sem, 'semPapel@exemplo.invalid');
  INSERT INTO public.currencies (code, name, symbol) VALUES ('BRL', 'Real', 'R$') ON CONFLICT DO NOTHING;
  INSERT INTO public.tenants (id, name, slug) VALUES (v_ten, 'Empresa ficticia', 'ficticia-' || left(v_ten::text, 8));
  INSERT INTO public.user_roles (user_id, role) VALUES (v_uid, 'admin') ON CONFLICT DO NOTHING;
  PERFORM set_config('prova.uid', v_uid::text, true);
  PERFORM set_config('prova.tenant', v_ten::text, true);
  PERFORM set_config('prova.sem', v_sem::text, true);
END $$;

DO $$
DECLARE p uuid; e uuid; oc uuid; v_r jsonb; t record;
BEGIN
  PERFORM pg_temp.papel('service_role');

  p := pg_temp.ordem();
  PERFORM pg_temp.triar(p, 'T1', 100, 100, 0);
  PERFORM pg_temp.confere('normal', p, true, 0, 0);

  p := pg_temp.ordem();
  PERFORM pg_temp.confere('sem recebimento', p, false, 0, 0);

  p := pg_temp.ordem(); e := gen_random_uuid();
  PERFORM pg_temp.triar(p, 'T1', 90, 100, 10, e);
  PERFORM pg_temp.confere('reprovado', p, false, 1, 1);
  PERFORM pg_temp.triar(p, 'T1', 90, 100, 10, e);
  PERFORM pg_temp.triar(p, 'T1', 90, 100, 10);
  PERFORM pg_temp.confere('reprovado repetido (mesmo evento e evento novo)', p, false, 1, 1);
  SELECT x.titulo, x.prioridade, x.time_id, x.conclusao, x.prazo IS NOT NULL prazo INTO t FROM public.tarefas x WHERE x.pedido_id = p;
  RAISE NOTICE 'OK tarefa: titulo="%" time=% prioridade=% conclusao=% com_prazo=%', t.titulo, t.time_id, t.prioridade, t.conclusao, t.prazo;
  BEGIN
    UPDATE public.tarefas SET status = 'done' WHERE pedido_id = p;
    RAISE EXCEPTION 'tarefa fechada a mao com o saldo retido';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%só conclui pelo evento%' THEN RAISE; END IF;
    RAISE NOTICE 'OK fechar a mao recusado';
  END;
  PERFORM pg_temp.triar(p, 'T2', 10, 10, 0, NULL, 'T1');
  PERFORM pg_temp.confere('reposicao completa fecha a tarefa', p, true, 0, 1);

  p := pg_temp.ordem();
  PERFORM pg_temp.triar(p, 'T1', 60, 60, 0);
  PERFORM pg_temp.confere('falta 40', p, false, 1, 1);
  PERFORM pg_temp.triar(p, 'T2', 40, 40, 0, NULL, NULL, 'L2');
  PERFORM pg_temp.confere('resto chegou', p, true, 0, 1);

  -- Limite da DD-136: comportamento ATUAL nao aplica tolerancia na liberacao automatica.
  p := pg_temp.ordem();
  PERFORM pg_temp.triar(p, 'T1', 97, 97, 0);
  PERFORM pg_temp.confere('falta 3% (sem tolerancia hoje)', p, false, 1, 1);
  p := pg_temp.ordem();
  PERFORM pg_temp.triar(p, 'T1', 96, 96, 0);
  PERFORM pg_temp.confere('falta 4%', p, false, 1, 1);

  -- Ocorrencia no prazo: a tarefa e a R-22; encerrada com a divergencia de pe, nasce a do saldo.
  p := pg_temp.ordem();
  oc := (public.registrar_ocorrencia_aberta(gen_random_uuid(), 'estoki', now(), jsonb_build_object('supply_pedido_compra_id', p),
          jsonb_build_object('ocorrencia_id', 'OCF-' || left(p::text, 8), 'motivo', 'avaria')) ->> 'ocorrencia_id')::uuid;
  PERFORM pg_temp.triar(p, 'T1', 90, 100, 10);
  PERFORM pg_temp.confere('ocorrencia no prazo', p, false, 0, 0);
  IF (SELECT count(*) FROM public.tarefas x WHERE x.pedido_id = p) <> 1 THEN RAISE EXCEPTION 'ocorrencia sem a R-22'; END IF;
  PERFORM pg_temp.papel('authenticated');
  PERFORM public.fechar_ocorrencia_fornecedor(oc, 'encerrada', 'reposicao');
  PERFORM pg_temp.confere('ocorrencia encerrada, divergencia de pe', p, false, 1, 1);

  -- Ocorrencia fora do prazo de reclamacao: sem R-22, a tarefa do saldo cobre.
  PERFORM pg_temp.papel('service_role');
  p := pg_temp.ordem();
  INSERT INTO public.pedido_ocorrencias (tenant_id, pedido_id, ocorrencia_id, motivo, aberta_em, origem, situacao_prazo)
  VALUES (current_setting('prova.tenant')::uuid, p, 'OCF-V' || left(p::text, 8), 'avaria', now(), 'estoki', 'prazo_vencido');
  PERFORM pg_temp.confere('ocorrencia fora do prazo', p, false, 1, 1);

  -- Quem nao tem papel nao libera nem altera.
  p := pg_temp.ordem();
  PERFORM pg_temp.triar(p, 'T1', 90, 100, 10);
  INSERT INTO public.pedido_ocorrencias (tenant_id, pedido_id, ocorrencia_id, motivo, aberta_em, origem)
  VALUES (current_setting('prova.tenant')::uuid, p, 'OCF-S' || left(p::text, 8), 'avaria', now(), 'estoki') RETURNING id INTO oc;
  PERFORM set_config('prova.uid', current_setting('prova.sem'), true);
  PERFORM pg_temp.papel('authenticated');
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.fechar_ocorrencia_fornecedor(oc, 'x', 'reposicao');
    RAISE EXCEPTION 'sem papel encerrou a ocorrencia';
  EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'OK sem papel: encerrar recusado'; END;
  BEGIN
    PERFORM public.saldo_do_fabricado_atualizar(p, true);
    RAISE EXCEPTION 'sem papel chamou a liberacao';
  EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'OK sem papel: liberacao direta recusada'; END;
  BEGIN
    PERFORM public.saldo_retido_tarefa(p);
    RAISE EXCEPTION 'sem papel chamou a tarefa';
  EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'OK sem papel: funcao da tarefa recusada'; END;
  UPDATE public.pagamentos SET status = 'aprovado' WHERE pedido_id = p;  -- RLS: nenhuma linha alcancada
  RESET ROLE;
  PERFORM pg_temp.confere('sem papel: nada mudou', p, false, 1, 1);
END;
$$;
ROLLBACK;
