-- Prova SQL de 20261215100000_triagem_ok_libera_parcela_do_fabricado.sql (evento 22 / RN-21).
-- Roda num Postgres DESCARTAVEL (harness triagem_ok.sh): nunca contra o banco de verdade.
-- Tudo dentro de uma transacao fechada com ROLLBACK, para nao deixar lixo.

BEGIN;

DO $$
DECLARE
  v_forn   uuid := gen_random_uuid();
  v_ten    uuid := gen_random_uuid();
  v_item   text := gen_random_uuid()::text;
  v_sol    uuid := gen_random_uuid();
  v_ped    uuid := gen_random_uuid();
  v_ped2   uuid := gen_random_uuid();
  v_ped3   uuid := gen_random_uuid();
  v_evento uuid := gen_random_uuid();
  v_r      jsonb;
  v_txt    text;
  v_int    integer;
  v_tem    boolean;
  v_item_r integer;
BEGIN
  INSERT INTO public.fornecedores (id) VALUES (v_forn);

  INSERT INTO public.solicitacoes (id, champions_pedido_id, champions_item_id, tenant_id)
    VALUES (v_sol, gen_random_uuid(), v_item::uuid, v_ten);

  -- P1: OC do fabricado em transito, 100 unidades, saldo (gatilho triagem_aprovada) pendente.
  INSERT INTO public.pedidos (id, numero, fornecedor_id, status, solicitacao_id, tenant_id, valor_total)
    VALUES (v_ped, 'OC-1', v_forn, 'em_transito', v_sol, v_ten, 1000);
  INSERT INTO public.pedido_itens (pedido_id, quantidade, tenant_id) VALUES (v_ped, 100, v_ten);
  INSERT INTO public.pagamentos (numero, pedido_id, fornecedor_id, valor, status, tenant_id, gatilho, parcela, percentual)
    VALUES ('PAG-1', v_ped, v_forn, 500, 'pendente', v_ten, 'triagem_aprovada', 2, 50);

  -- P2: segunda OC do mesmo item, para provar que a idempotencia independe da OC.
  INSERT INTO public.pedidos (id, numero, fornecedor_id, status, solicitacao_id, tenant_id, valor_total)
    VALUES (v_ped2, 'OC-2', v_forn, 'em_transito', v_sol, v_ten, 1000);
  INSERT INTO public.pedido_itens (pedido_id, quantidade, tenant_id) VALUES (v_ped2, 100, v_ten);
  INSERT INTO public.pagamentos (numero, pedido_id, fornecedor_id, valor, status, tenant_id, gatilho, parcela, percentual)
    VALUES ('PAG-2', v_ped2, v_forn, 500, 'pendente', v_ten, 'triagem_aprovada', 2, 50);

  -- P3: OC cancelada — nunca libera o saldo.
  INSERT INTO public.pedidos (id, numero, fornecedor_id, status, tenant_id, valor_total)
    VALUES (v_ped3, 'OC-3', v_forn, 'cancelado', v_ten, 1000);
  INSERT INTO public.pagamentos (numero, pedido_id, fornecedor_id, valor, status, tenant_id, gatilho, parcela, percentual)
    VALUES ('PAG-3', v_ped3, v_forn, 500, 'pendente', v_ten, 'triagem_aprovada', 2, 50);

  -- 1) TRIAGEM TOTAL: libera o saldo e leva a OC de em_transito para entregue.
  v_r := public.registrar_triagem_ok(
    v_evento, 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_ped::text, 'champions_item_id', v_item),
    jsonb_build_object('resultado', 'aprovado', 'liberacao', 'total',
                       'quantidade_aprovada', 100, 'quantidade_recebida', 100));

  IF v_r->>'pedido_id' <> v_ped::text THEN
    RAISE EXCEPTION 'triagem total: pedido errado (%)', v_r;
  END IF;
  IF v_r->>'status' <> 'entregue' THEN
    RAISE EXCEPTION 'triagem total: status deveria ser entregue, veio %', v_r->>'status';
  END IF;
  IF (v_r->>'parcelas_liberadas')::int <> 1 THEN
    RAISE EXCEPTION 'triagem total: esperava 1 parcela liberada, veio %', v_r->>'parcelas_liberadas';
  END IF;
  IF (v_r->>'repetido')::boolean IS NOT FALSE THEN
    RAISE EXCEPTION 'triagem total: primeira passagem marcada como repetida';
  END IF;

  SELECT status INTO v_txt FROM public.pagamentos WHERE pedido_id = v_ped AND gatilho = 'triagem_aprovada';
  IF v_txt <> 'aprovado' THEN
    RAISE EXCEPTION 'triagem total: saldo ficou % em vez de aprovado', v_txt;
  END IF;

  SELECT triagem_ok_em IS NOT NULL, (triagem_resumo->>'quantidade_aprovada')::int
    INTO v_tem, v_int FROM public.pedidos WHERE id = v_ped;
  IF NOT v_tem OR v_int <> 100 THEN
    RAISE EXCEPTION 'triagem total: marco/resumo nao gravados (tem=%, aprovada=%)', v_tem, v_int;
  END IF;

  SELECT quantidade_recebida INTO v_int FROM public.pedido_itens WHERE pedido_id = v_ped;
  IF v_int <> 100 THEN
    RAISE EXCEPTION 'triagem total: quantidade_recebida do item ficou %', v_int;
  END IF;

  SELECT processado_em IS NOT NULL INTO v_tem FROM public.evento_inbox WHERE evento_id = v_evento;
  IF NOT v_tem THEN
    RAISE EXCEPTION 'triagem total: evento nao marcado como processado';
  END IF;

  -- 2) REPETICAO do mesmo evento_id: nao libera de novo nem sobrescreve o que ja foi pago.
  UPDATE public.pagamentos SET status = 'pago' WHERE pedido_id = v_ped AND gatilho = 'triagem_aprovada';
  v_r := public.registrar_triagem_ok(
    v_evento, 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_ped::text, 'champions_item_id', v_item),
    jsonb_build_object('resultado', 'aprovado', 'liberacao', 'total', 'quantidade_aprovada', 100));
  IF (v_r->>'repetido')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'repeticao: esperava repetido=true, veio %', v_r;
  END IF;
  SELECT status INTO v_txt FROM public.pagamentos WHERE pedido_id = v_ped AND gatilho = 'triagem_aprovada';
  IF v_txt <> 'pago' THEN
    RAISE EXCEPTION 'repeticao: saldo ja pago foi sobrescrito para %', v_txt;
  END IF;
  SELECT count(*) INTO v_int FROM public.evento_inbox WHERE evento_id = v_evento;
  IF v_int <> 1 THEN
    RAISE EXCEPTION 'repeticao: evento_inbox ficou com % linhas', v_int;
  END IF;

  -- 3) TRIAGEM PARCIAL (repescagem): registra a prova mas NAO libera o saldo (RN-34).
  v_r := public.registrar_triagem_ok(
    gen_random_uuid(), 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_ped2::text, 'champions_item_id', v_item),
    jsonb_build_object('resultado', 'aprovado_parcial', 'liberacao', 'parcial',
                       'quantidade_aprovada', 40, 'quantidade_recebida', 40));
  IF v_r->>'pedido_id' <> v_ped2::text THEN
    RAISE EXCEPTION 'triagem parcial: pedido errado (%)', v_r;
  END IF;
  IF (v_r->>'parcelas_liberadas')::int <> 0 THEN
    RAISE EXCEPTION 'triagem parcial liberou parcela (%)', v_r->>'parcelas_liberadas';
  END IF;
  IF v_r->>'status' <> 'parcial' THEN
    RAISE EXCEPTION 'triagem parcial: chegou 40 de 100, status deveria ser parcial, veio %', v_r->>'status';
  END IF;
  SELECT status INTO v_txt FROM public.pagamentos WHERE pedido_id = v_ped2 AND gatilho = 'triagem_aprovada';
  IF v_txt <> 'pendente' THEN
    RAISE EXCEPTION 'triagem parcial: saldo ficou % em vez de pendente', v_txt;
  END IF;

  -- 4) OC CANCELADA: registra a triagem mas nunca libera o saldo.
  v_r := public.registrar_triagem_ok(
    gen_random_uuid(), 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_ped3::text),
    jsonb_build_object('resultado', 'aprovado', 'liberacao', 'total', 'quantidade_aprovada', 10));
  IF v_r->>'status' <> 'cancelado' THEN
    RAISE EXCEPTION 'cancelado: status mexeu para %', v_r->>'status';
  END IF;
  IF (v_r->>'parcelas_liberadas')::int <> 0 THEN
    RAISE EXCEPTION 'cancelado: liberou parcela (%)', v_r->>'parcelas_liberadas';
  END IF;

  -- 5) SEM APROVACAO (reprovado) recusa.
  BEGIN
    PERFORM public.registrar_triagem_ok(
      gen_random_uuid(), 'estoki', now(),
      jsonb_build_object('supply_pedido_compra_id', v_ped2::text),
      jsonb_build_object('resultado', 'reprovado', 'liberacao', 'parcial', 'quantidade_aprovada', 0));
    RAISE EXCEPTION 'sem aprovacao: deveria recusar';
  EXCEPTION WHEN SQLSTATE '22023' THEN
    NULL;
  END;

  -- 6) ORIGEM diferente de estoki recusa.
  BEGIN
    PERFORM public.registrar_triagem_ok(
      gen_random_uuid(), 'finance', now(),
      jsonb_build_object('supply_pedido_compra_id', v_ped::text),
      jsonb_build_object('quantidade_aprovada', 10));
    RAISE EXCEPTION 'origem invalida: deveria recusar';
  EXCEPTION WHEN SQLSTATE '22023' THEN
    NULL;
  END;

  -- 7) OC desconhecida recusa com P0002.
  BEGIN
    PERFORM public.registrar_triagem_ok(
      gen_random_uuid(), 'estoki', now(),
      jsonb_build_object('supply_pedido_compra_id', gen_random_uuid()::text),
      jsonb_build_object('quantidade_aprovada', 10));
    RAISE EXCEPTION 'pedido desconhecido: deveria recusar';
  EXCEPTION WHEN SQLSTATE 'P0002' THEN
    NULL;
  END;

  -- 8) OC de um item cujo `champions_item_id` do evento e outro item: avisa, nao grava
  --    quantidade e nao bloqueia a OC (formatos divergentes entre Estoki e Supply).
  BEGIN
    PERFORM public.registrar_triagem_ok(
      gen_random_uuid(), 'estoki', now(),
      jsonb_build_object('supply_pedido_compra_id', v_ped::text, 'champions_item_id', gen_random_uuid()::text),
      jsonb_build_object('resultado', 'aprovado', 'liberacao', 'total', 'quantidade_aprovada', 999));
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'item divergente nao pode bloquear a OC: %', SQLERRM;
  END;
  SELECT quantidade_recebida INTO v_item_r FROM public.pedido_itens WHERE pedido_id = v_ped;
  IF v_item_r <> 100 THEN
    RAISE EXCEPTION 'item divergente sobrescreveu quantidade_recebida (%)', v_item_r;
  END IF;

  RAISE NOTICE 'triagem_ok: todas as assercoes passaram';
END;
$$;

ROLLBACK;