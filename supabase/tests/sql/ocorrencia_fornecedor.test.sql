-- Prova SQL de 20261215103000_ocorrencia_aberta_retem_saldo_do_fornecedor.sql ([27] / RN-34).
-- Roda num Postgres DESCARTAVEL (harness triagem_ok.sh, que ja sobe as tabelas-esqueleto):
-- nunca contra o banco de verdade. Tudo numa transacao fechada com ROLLBACK.

BEGIN;

DO $$
DECLARE
  v_forn   uuid := gen_random_uuid();
  v_ten    uuid := gen_random_uuid();
  v_item   text := gen_random_uuid()::text;
  v_sol    uuid := gen_random_uuid();
  v_ped    uuid := gen_random_uuid();
  v_ped2   uuid := gen_random_uuid();
  v_usuario uuid := gen_random_uuid();
  v_r      jsonb;
  v_txt    text;
  v_int    integer;
  v_oc     uuid;
  v_oc2    uuid;
  v_ts     timestamptz;
BEGIN
  INSERT INTO public.fornecedores (id) VALUES (v_forn);
  INSERT INTO public.solicitacoes (id, champions_pedido_id, champions_item_id, tenant_id)
    VALUES (v_sol, gen_random_uuid(), v_item::uuid, v_ten);

  -- P1: OC do fabricado em transito, saldo (gatilho triagem_aprovada) pendente.
  INSERT INTO public.pedidos (id, numero, fornecedor_id, status, solicitacao_id, tenant_id, valor_total)
    VALUES (v_ped, 'OC-OC1', v_forn, 'em_transito', v_sol, v_ten, 1000);
  INSERT INTO public.pedido_itens (pedido_id, quantidade, tenant_id) VALUES (v_ped, 100, v_ten);
  INSERT INTO public.pagamentos (numero, pedido_id, fornecedor_id, valor, status, tenant_id, gatilho, parcela, percentual)
    VALUES ('PAG-OC1', v_ped, v_forn, 500, 'pendente', v_ten, 'triagem_aprovada', 2, 50);

  -- P2: segunda OC, para provar que a liberacao depende das ocorrencias DA OC.
  INSERT INTO public.pedidos (id, numero, fornecedor_id, status, solicitacao_id, tenant_id, valor_total)
    VALUES (v_ped2, 'OC-OC2', v_forn, 'em_transito', v_sol, v_ten, 1000);
  INSERT INTO public.pedido_itens (pedido_id, quantidade, tenant_id) VALUES (v_ped2, 100, v_ten);
  INSERT INTO public.pagamentos (numero, pedido_id, fornecedor_id, valor, status, tenant_id, gatilho, parcela, percentual)
    VALUES ('PAG-OC2', v_ped2, v_forn, 500, 'pendente', v_ten, 'triagem_aprovada', 2, 50);

  -- 1) Ocorrencia aberta registra na OC e nao libera nada por si so.
  v_r := public.registrar_ocorrencia_aberta(
    gen_random_uuid(), 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_ped::text, 'champions_item_id', v_item),
    jsonb_build_object('ocorrencia_id', 'OCO-1', 'motivo', 'reprovado na triagem',
                       'quantidade_divergente', 12));

  IF (v_r->>'aberta')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'ocorrencia: deveria abrir, veio %', v_r;
  END IF;
  IF (v_r->>'ocorrencias_abertas')::int <> 1 THEN
    RAISE EXCEPTION 'ocorrencia: esperava 1 aberta, veio %', v_r->>'ocorrencias_abertas';
  END IF;
  IF (v_r->>'parcela_ja_liberada')::boolean IS NOT FALSE THEN
    RAISE EXCEPTION 'ocorrencia: saldo pendente nao pode ser reportado como liberado (%)', v_r;
  END IF;
  v_oc := (v_r->>'ocorrencia_id')::uuid;

  SELECT count(*) INTO v_int FROM public.pedido_ocorrencias
   WHERE pedido_id = v_ped AND resolvida_em IS NULL AND motivo = 'reprovado na triagem';
  IF v_int <> 1 THEN
    RAISE EXCEPTION 'ocorrencia: nao gravou a linha aberta (count=%)', v_int;
  END IF;

  SELECT count(*) INTO v_int FROM public.evento_inbox WHERE tipo = 'ocorrencia.aberta' AND processado_em IS NOT NULL;
  IF v_int <> 1 THEN
    RAISE EXCEPTION 'ocorrencia: inbox nao marcou processado (count=%)', v_int;
  END IF;

  -- 2) Mesmo evento_id: nao processa de novo.
  v_r := public.registrar_ocorrencia_aberta(
    (SELECT evento_id FROM public.evento_inbox WHERE tipo = 'ocorrencia.aberta' LIMIT 1), 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_ped::text),
    jsonb_build_object('ocorrencia_id', 'OCO-1', 'motivo', 'reprovado na triagem'));
  IF (v_r->>'repetido')::boolean IS NOT TRUE OR (v_r->>'aberta')::boolean IS NOT FALSE THEN
    RAISE EXCEPTION 'idempotencia por evento: deveria ser repetido, veio %', v_r;
  END IF;

  -- 3) Mesma ocorrencia_id com evento novo: nao duplica a ocorrencia.
  v_r := public.registrar_ocorrencia_aberta(
    gen_random_uuid(), 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_ped::text),
    jsonb_build_object('ocorrencia_id', 'OCO-1', 'motivo', 'reprovado na triagem'));
  IF (v_r->>'ocorrencia_id')::uuid IS DISTINCT FROM v_oc THEN
    RAISE EXCEPTION 'idempotencia por ocorrencia: apontou outra linha (%)', v_r;
  END IF;
  SELECT count(*) INTO v_int FROM public.pedido_ocorrencias WHERE pedido_id = v_ped;
  IF v_int <> 1 THEN
    RAISE EXCEPTION 'idempotencia por ocorrencia: duplicou (count=%)', v_int;
  END IF;

  -- 4) triagem.ok TOTAL com ocorrencia aberta: saldo SEGUE retido (RN-34).
  --    A retencao e do gatilho da ocorrencia: o saldo do fabricado precisa estar liberado antes
  --    (OC aprovada + triagem total) para a ocorrencia aberta ter o que reter.
  UPDATE public.pagamentos SET status = 'aprovado', parcela_retida_em = NULL
   WHERE pedido_id = v_ped AND gatilho = 'triagem_aprovada';
  INSERT INTO public.pedido_ocorrencias (tenant_id, pedido_id, origem, ocorrencia_id, motivo, aberta_em)
  VALUES (v_ten, v_ped, 'estoki', 'OCO-4', 'reprovado', now())
  ON CONFLICT DO NOTHING;
  v_r := public.registrar_triagem_ok(
    gen_random_uuid(), 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_ped::text, 'champions_item_id', v_item),
    jsonb_build_object('resultado', 'aprovado', 'liberacao', 'total',
                       'quantidade_aprovada', 100, 'quantidade_recebida', 100));
  IF (v_r->>'parcelas_liberadas')::int <> 0 THEN
    RAISE EXCEPTION 'triagem total com ocorrencia aberta nao pode liberar o saldo (%)', v_r;
  END IF;
  SELECT count(*) INTO v_int FROM public.pagamentos
   WHERE pedido_id = v_ped AND gatilho = 'triagem_aprovada' AND status = 'aprovado';
  IF v_int <> 0 THEN
    RAISE EXCEPTION 'triagem com ocorrencia aberta: % parcela(s) aprovada(s)', v_int;
  END IF;
  SELECT status INTO v_txt FROM public.pagamentos WHERE pedido_id = v_ped AND gatilho = 'triagem_aprovada';
  IF v_txt <> 'cancelado' THEN
    RAISE EXCEPTION 'ocorrencia aberta deveria reter a parcela (cancelado), ficou %', v_txt;
  END IF;
  SELECT parcela_retida_em INTO v_ts FROM public.pagamentos WHERE pedido_id = v_ped AND gatilho = 'triagem_aprovada';
  IF v_ts IS NULL THEN
    RAISE EXCEPTION 'ocorrencia aberta nao marcou parcela_retida_em';
  END IF;

  -- 5) A outra OC, sem ocorrencia, libera normalmente (a guarda e por OC).
  v_r := public.registrar_triagem_ok(
    gen_random_uuid(), 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_ped2::text, 'champions_item_id', v_item),
    jsonb_build_object('resultado', 'aprovado', 'liberacao', 'total', 'quantidade_aprovada', 100));
  IF (v_r->>'parcelas_liberadas')::int <> 1 THEN
    RAISE EXCEPTION 'triagem da OC sem ocorrencia deveria liberar 1 parcela (%)', v_r;
  END IF;

  -- 6) Encerrar sem sessao: recusa.
  BEGIN
    PERFORM public.fechar_ocorrencia_fornecedor(v_oc, 'teste');
    RAISE EXCEPTION 'fechar sem sessao deveria falhar';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE 'sem_sessao%' THEN
      RAISE EXCEPTION 'fechar sem sessao: erro inesperado (%)', SQLERRM;
    END IF;
  END;

  -- 7) Comprador do tenant encerra: o saldo retido sai.
  INSERT INTO public.user_roles (user_id, role) VALUES (v_usuario, 'buyer');
  INSERT INTO public.user_tenants (user_id, tenant_id) VALUES (v_usuario, v_ten);
  PERFORM set_config('request.jwt.claim.sub', v_usuario::text, true);

  v_r := public.fechar_ocorrencia_fornecedor(v_oc, 'fornecedor repes Pesou as pecas');
  IF (v_r->>'parcelas_liberadas')::int <> 1 THEN
    RAISE EXCEPTION 'fechar ocorrencia deveria liberar 1 parcela (%)', v_r;
  END IF;
  IF (v_r->>'ocorrencias_abertas')::int <> 0 THEN
    RAISE EXCEPTION 'fechar ocorrencia: ainda conta abertas (%)', v_r;
  END IF;
  SELECT status INTO v_txt FROM public.pagamentos WHERE pedido_id = v_ped AND gatilho = 'triagem_aprovada';
  IF v_txt <> 'aprovado' THEN
    RAISE EXCEPTION 'fechar ocorrencia: saldo ficou % em vez de aprovado', v_txt;
  END IF;
  SELECT resolvida_por::text INTO v_txt FROM public.pedido_ocorrencias WHERE id = v_oc;
  IF v_txt IS DISTINCT FROM v_usuario::text THEN
    RAISE EXCEPTION 'fechar ocorrencia: nao gravou quem encerrou';
  END IF;

  -- 8) Fechar de novo: idempotente.
  v_r := public.fechar_ocorrencia_fornecedor(v_oc, 'de novo');
  IF (v_r->>'repetido')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'fechar ocorrencia duas vezes deveria ser repetido (%)', v_r;
  END IF;

  -- 9) Ocorrencia nova com o saldo ja liberado: registra e avisa que o dinheiro ja saiu,
  --    sem mexer no pagamento (nao se estorna pagamento por evento).
  v_r := public.registrar_ocorrencia_aberta(
    gen_random_uuid(), 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_ped::text),
    jsonb_build_object('ocorrencia_id', 'OCO-2', 'motivo', 'faltou peca'));
  IF (v_r->>'parcela_ja_liberada')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'ocorrencia pos-liberacao: deveria avisar que o saldo ja saiu (%)', v_r;
  END IF;
  SELECT status INTO v_txt FROM public.pagamentos WHERE pedido_id = v_ped AND gatilho = 'triagem_aprovada';
  IF v_txt <> 'aprovado' THEN
    RAISE EXCEPTION 'ocorrencia pos-liberacao mexeu no pagamento (%)', v_txt;
  END IF;

  -- 10) Duas ocorrencias abertas: encerrar uma NAO libera.
  v_oc := (v_r->>'ocorrencia_id')::uuid;
  v_r := public.registrar_ocorrencia_aberta(
    gen_random_uuid(), 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_ped::text),
    jsonb_build_object('ocorrencia_id', 'OCO-3', 'motivo', 'embalagem errada'));
  v_oc2 := (v_r->>'ocorrencia_id')::uuid;
  v_r := public.fechar_ocorrencia_fornecedor(v_oc, 'parcial');
  IF (v_r->>'parcelas_liberadas')::int <> 0 OR (v_r->>'ocorrencias_abertas')::int <> 1 THEN
    RAISE EXCEPTION 'encerrar 1 de 2 ocorrencias nao pode liberar (%)', v_r;
  END IF;
  v_r := public.fechar_ocorrencia_fornecedor(v_oc2, 'final');
  IF (v_r->>'parcelas_liberadas')::int <> 0 THEN
    RAISE EXCEPTION 'liberacao ja feita nao pode liberar de novo (%)', v_r;
  END IF;

  -- 11) Recusas de negocio.
  BEGIN
    PERFORM public.registrar_ocorrencia_aberta(
      gen_random_uuid(), 'champions', now(),
      jsonb_build_object('supply_pedido_compra_id', v_ped::text),
      jsonb_build_object('ocorrencia_id', 'OCO-X', 'motivo', 'x'));
    RAISE EXCEPTION 'origem errada deveria falhar';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE 'origem_invalida%' THEN
      RAISE EXCEPTION 'origem errada: erro inesperado (%)', SQLERRM;
    END IF;
  END;

  BEGIN
    PERFORM public.registrar_ocorrencia_aberta(
      gen_random_uuid(), 'estoki', now(),
      jsonb_build_object('supply_pedido_compra_id', v_ped::text),
      jsonb_build_object('ocorrencia_id', 'OCO-Y'));
    RAISE EXCEPTION 'sem motivo deveria falhar';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE 'ocorrencia_sem_motivo%' THEN
      RAISE EXCEPTION 'sem motivo: erro inesperado (%)', SQLERRM;
    END IF;
  END;

  BEGIN
    PERFORM public.registrar_ocorrencia_aberta(
      gen_random_uuid(), 'estoki', now(),
      jsonb_build_object('supply_pedido_compra_id', gen_random_uuid()::text),
      jsonb_build_object('ocorrencia_id', 'OCO-Z', 'motivo', 'x'));
    RAISE EXCEPTION 'OC inexistente deveria falhar';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE 'pedido_desconhecido%' THEN
      RAISE EXCEPTION 'OC inexistente: erro inesperado (%)', SQLERRM;
    END IF;
  END;

  -- 12) Usuario de outro tenant nao encerra ocorrencia.
  PERFORM set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
  v_r := public.registrar_ocorrencia_aberta(
    gen_random_uuid(), 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_ped::text),
    jsonb_build_object('ocorrencia_id', 'OCO-4', 'motivo', 'outro'));
  BEGIN
    PERFORM public.fechar_ocorrencia_fornecedor((v_r->>'ocorrencia_id')::uuid, 'x');
    RAISE EXCEPTION 'outro tenant deveria falhar';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE 'ocorrencia_de_outro_tenant%' THEN
      RAISE EXCEPTION 'outro tenant: erro inesperado (%)', SQLERRM;
    END IF;
  END;

  RAISE NOTICE 'ocorrencia_fornecedor: todas as assercoes passaram';
END;
$$;

ROLLBACK;