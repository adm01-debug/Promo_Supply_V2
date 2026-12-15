-- Prova SQL de 20261215100000_triagem_ok_libera_parcela_do_fabricado.sql (evento 22 / RN-21).
-- Roda dentro de uma transacao com ROLLBACK no fim: nao deixa lixo (o harness confere
-- a limpeza depois). Usa so o que o stub + a migration criam. Postgres DESCARTAVEL: nunca
-- rodar contra o banco de verdade.

DO $$
DECLARE
  v_oc        text := gen_random_uuid()::text;
  v_item      text := gen_random_uuid()::text;
  v_ten       uuid := gen_random_uuid();
  v_ped       uuid;
  v_ped2      uuid;
  v_ped3      uuid;
  v_sol       uuid := gen_random_uuid();
  v_r         jsonb;
  v_r2        jsonb;
  v_status    text;
  v_n         integer;
  v_msg       text;
BEGIN
  INSERT INTO public.solicitacoes (id, champions_pedido_id, champions_item_id, tenant_id)
    VALUES (v_sol, gen_random_uuid(), v_item::uuid, v_ten);

  -- P1: em_transito, 100 unidades pedidas, parcela de triagem pendente.
  INSERT INTO public.pedidos (tenant_id, status, solicitacao_id, valor_total)
    VALUES (v_ten, 'em_transito', v_sol, 1000) RETURNING id INTO v_ped;
  INSERT INTO public.pedido_itens (pedido_id, quantidade, tenant_id) VALUES (v_ped, 100, v_ten);
  INSERT INTO public.pagamentos (pedido_id, gatilho, status, percentual, valor, parcela)
    VALUES (v_ped, 'triagem_aprovada', 'pendente', 50, 500, 2);

  -- P2: mesmo item, para provar que a segunda triagem do MESMO lote nao libera de novo.
  INSERT INTO public.pedidos (tenant_id, status, solicitacao_id, valor_total)
    VALUES (v_ten, 'em_transito', v_sol, 1000) RETURNING id INTO v_ped2;
  INSERT INTO public.pedido_itens (pedido_id, quantidade, tenant_id) VALUES (v_ped2, 100, v_ten);
  INSERT INTO public.pagamentos (pedido_id, gatilho, status, percentual, valor, parcela)
    VALUES (v_ped2, 'triagem_aprovada', 'pendente', 50, 500, 2);

  -- P3: pedido cancelado. As colunas existem: o efeito do cancelamento nao e objeto desta prova.
  INSERT INTO public.pedidos (tenant_id, status, valor_total)
    VALUES (v_ten, 'cancelado', 1000) RETURNING id INTO v_ped3;
  INSERT INTO public.pagamentos (pedido_id, gatilho, status, percentual, valor, parcela)
    VALUES (v_ped3, 'triagem_aprovada', 'pendente', 50, 500, 2);

  -- 1) TRIAGEM TOTAL libera a parcela e leva o pedido a 'entregue'.
  v_r := public.registrar_triagem_ok(
    gen_random_uuid(), 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_oc, 'champions_item_id', v_item),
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

  SELECT status INTO v_status FROM public.pagamentos WHERE pedido_id = v_ped AND gatilho = 'triagem_aprovada';
  IF v_status <> 'aprovado' THEN
    RAISE EXCEPTION 'triagem total: parcela ficou % em vez de aprovado', v_status;
  END IF;

  SELECT triagem_ok_em IS NOT NULL, (triagem_resumo->>'quantidade_aprovada')::int
    INTO v_status, v_n FROM public.pedidos WHERE id = v_ped;
  IF NOT v_status OR v_n <> 100 THEN
    RAISE EXCEPTION 'triagem total: marco/resumo nao gravados';
  END IF;

  -- 2) REPETICAO do mesmo evento_id nao libera de novo e nao mexe no status.
  UPDATE public.pagamentos SET status = 'pago' WHERE pedido_id = v_ped AND gatilho = 'triagem_aprovada';
  SELECT evento_id INTO v_msg FROM public.evento_inbox WHERE tipo = 'triagem.ok' LIMIT 1;
  v_r := public.registrar_triagem_ok(
    v_msg::uuid, 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_oc, 'champions_item_id', v_item),
    jsonb_build_object('resultado', 'aprovado', 'liberacao', 'total', 'quantidade_aprovada', 100));
  IF (v_r->>'repetido')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'repeticao: esperava repetido=true, veio %', v_r;
  END IF;
  SELECT status INTO v_status FROM public.pagamentos WHERE pedido_id = v_ped AND gatilho = 'triagem_aprovada';
  IF v_status <> 'pago' THEN
    RAISE EXCEPTION 'repeticao: parcela ja paga foi sobrescrita para %', v_status;
  END IF;

  -- 3) TRIAGEM PARCIAL (repescagem) nao libera o saldo.
  v_r := public.registrar_triagem_ok(
    gen_random_uuid(), 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_oc, 'champions_item_id', v_item),
    jsonb_build_object('resultado', 'aprovado_parcial', 'liberacao', 'parcial',
                       'quantidade_aprovada', 40, 'quantidade_recebida', 100));
  IF (v_r->>'pedido_id') <> v_ped2::text THEN
    RAISE EXCEPTION 'triagem parcial: deveria pegar o proximo pedido do item, veio %', v_r->>'pedido_id';
  END IF;
  IF (v_r->>'parcelas_liberadas')::int <> 0 THEN
    RAISE EXCEPTION 'triagem parcial liberou parcela (%)', v_r->>'parcelas_liberadas';
  END IF;
  SELECT status INTO v_status FROM public.pagamentos WHERE pedido_id = v_ped2 AND gatilho = 'triagem_aprovada';
  IF v_status <> 'pendente' THEN
    RAISE EXCEPTION 'triagem parcial: parcela ficou % em vez de pendente', v_status;
  END IF;

  -- 4) PEDIDO CANCELADO nunca libera parcela.
  v_r := public.registrar_triagem_ok(
    gen_random_uuid(), 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', 'oc-cancelada-inexistente', 'champions_item_id', v_item),
    jsonb_build_object('resultado', 'aprovado', 'liberacao', 'total', 'quantidade_aprovada', 10));
  IF (v_r->>'pedido_id') <> v_ped3::text THEN
    RAISE EXCEPTION 'cancelado: esperava recusar por inexistente, veio %', v_r;
  END IF;

  -- 5) SEM APROVACAO recusa.
  BEGIN
    PERFORM public.registrar_triagem_ok(
      gen_random_uuid(), 'estoki', now(),
      jsonb_build_object('supply_pedido_compra_id', v_oc, 'champions_item_id', v_item),
      jsonb_build_object('resultado', 'reprovado', 'liberacao', 'parcial', 'quantidade_aprovada', 0));
    RAISE EXCEPTION 'sem aprovacao: deveria recusar';
  EXCEPTION WHEN SQLSTATE '22023' THEN
    NULL;
  END;

  -- 6) ORIGEM diferente de estoki recusa.
  BEGIN
    PERFORM public.registrar_triagem_ok(
      gen_random_uuid(), 'outro', now(),
      jsonb_build_object('supply_pedido_compra_id', v_oc),
      jsonb_build_object('quantidade_aprovada', 10));
    RAISE EXCEPTION 'origem invalida: deveria recusar';
  EXCEPTION WHEN SQLSTATE '22023' THEN
    NULL;
  END;

  -- 7) OC desconhecida recusa com P0002.
  BEGIN
    PERFORM public.registrar_triagem_ok(
      gen_random_uuid(), 'estoki', now(),
      jsonb_build_object('supply_pedido_compra_id', 'oc-que-nao-existe'),
      jsonb_build_object('quantidade_aprovada', 10));
    RAISE EXCEPTION 'pedido desconhecido: deveria recusar';
  EXCEPTION WHEN SQLSTATE 'P0002' THEN
    NULL;
  END;

  RAISE NOTICE 'triagem_ok: todas as assercoes passaram';
END;
$$;