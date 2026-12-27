-- Prova SQL de 20261215100000 + 20261219120000 + 20261221090000 (recebimento de
-- `triagem.ok`, evento 22 / RN-21).
-- Roda num Postgres DESCARTAVEL (harness triagem_ok.sh): nunca contra o banco de verdade.
-- Tudo dentro de uma transacao fechada com ROLLBACK, para nao deixar lixo.
--
-- Contrato provado aqui (CORRIGIR de 15/12 sobre a PR #1216; 20261221090000 corrige
-- achado da revisao da PR #1219 nunca endereçado quando o conteudo foi resgatado na #1231):
--   - `liberacao` e `quantidade_recebida` sao obrigatorios: ausencia recusa (22023);
--   - item divergente recusa (`triagem_de_outro_item`, 22023);
--   - a triagem NAO muda status nem `data_entrega` da OC;
--   - a parcela `triagem_aprovada` so e liberada com liberacao total em OC ja aprovada,
--     SEM ocorrencia aberta E com quantidade/reprovada consistentes (v_total_consistente);
--   - OC com mais de um item NUNCA libera sozinha (so com conferencia manual);
--   - quantidade_reprovada > 0 ou quantidade abaixo do total da OC bloqueia a
--     liberacao e abre `triagem_total_inconsistente` em vez de liberar as cegas;
--   - o que fica retido/ambiguo abre `system_alerts` e a triagem total consistente
--     posterior fecha (inclusive `triagem_total_inconsistente`).

BEGIN;

DO $$
DECLARE
  v_forn   uuid := gen_random_uuid();
  v_ten    uuid := gen_random_uuid();
  v_item   text := gen_random_uuid()::text;
  v_item_b text := gen_random_uuid()::text;
  v_sol    uuid := gen_random_uuid();
  v_sol_b  uuid := gen_random_uuid();
  v_p1     uuid := gen_random_uuid();  -- OC pendente
  v_p2     uuid := gen_random_uuid();  -- OC em_transito (parcial)
  v_p3     uuid := gen_random_uuid();  -- OC cancelada
  v_p4     uuid := gen_random_uuid();  -- OC aprovada (caminho feliz)
  v_p5     uuid := gen_random_uuid();  -- OC aprovada com 2 itens
  v_p6     uuid := gen_random_uuid();  -- OC com item divergente
  v_p7     uuid := gen_random_uuid();  -- OC aprovada, 1 item, com reprovada > 0
  v_p8     uuid := gen_random_uuid();  -- OC aprovada, 1 item, quantidade abaixo do total
  v_ev     uuid;
  v_r      jsonb;
  v_txt    text;
  v_data_txt text;
  v_int    integer;
  v_bool   boolean;
  v_data   date;
  v_n      integer;
BEGIN
  INSERT INTO public.fornecedores (id) VALUES (v_forn);

  INSERT INTO public.solicitacoes (id, champions_pedido_id, champions_item_id, tenant_id)
    VALUES (v_sol, gen_random_uuid(), v_item::uuid, v_ten);
  INSERT INTO public.solicitacoes (id, champions_pedido_id, champions_item_id, tenant_id)
    VALUES (v_sol_b, gen_random_uuid(), v_item_b::uuid, v_ten);

  INSERT INTO public.pedidos (id, numero, fornecedor_id, status, solicitacao_id, tenant_id, valor_total)
    VALUES (v_p1, 'OC-1', v_forn, 'pendente', v_sol, v_ten, 1000);
  INSERT INTO public.pedido_itens (pedido_id, quantidade, tenant_id) VALUES (v_p1, 100, v_ten);
  INSERT INTO public.pagamentos (numero, pedido_id, fornecedor_id, valor, status, tenant_id, gatilho, parcela, percentual)
    VALUES ('PAG-1', v_p1, v_forn, 500, 'pendente', v_ten, 'triagem_aprovada', 2, 50);

  INSERT INTO public.pedidos (id, numero, fornecedor_id, status, solicitacao_id, tenant_id, valor_total)
    VALUES (v_p2, 'OC-2', v_forn, 'em_transito', v_sol, v_ten, 1000);
  INSERT INTO public.pedido_itens (pedido_id, quantidade, tenant_id) VALUES (v_p2, 100, v_ten);
  INSERT INTO public.pagamentos (numero, pedido_id, fornecedor_id, valor, status, tenant_id, gatilho, parcela, percentual)
    VALUES ('PAG-2', v_p2, v_forn, 500, 'pendente', v_ten, 'triagem_aprovada', 2, 50);

  INSERT INTO public.pedidos (id, numero, fornecedor_id, status, tenant_id, valor_total)
    VALUES (v_p3, 'OC-3', v_forn, 'cancelado', v_ten, 1000);
  INSERT INTO public.pagamentos (numero, pedido_id, fornecedor_id, valor, status, tenant_id, gatilho, parcela, percentual)
    VALUES ('PAG-3', v_p3, v_forn, 500, 'pendente', v_ten, 'triagem_aprovada', 2, 50);

  INSERT INTO public.pedidos (id, numero, fornecedor_id, status, solicitacao_id, tenant_id, valor_total)
    VALUES (v_p4, 'OC-4', v_forn, 'aprovado', v_sol, v_ten, 1000);
  INSERT INTO public.pedido_itens (pedido_id, quantidade, tenant_id) VALUES (v_p4, 100, v_ten);
  INSERT INTO public.pagamentos (numero, pedido_id, fornecedor_id, valor, status, tenant_id, gatilho, parcela, percentual)
    VALUES ('PAG-4', v_p4, v_forn, 500, 'pendente', v_ten, 'triagem_aprovada', 2, 50);

  INSERT INTO public.pedidos (id, numero, fornecedor_id, status, solicitacao_id, tenant_id, valor_total)
    VALUES (v_p5, 'OC-5', v_forn, 'aprovado', v_sol, v_ten, 1000);
  INSERT INTO public.pedido_itens (pedido_id, quantidade, tenant_id) VALUES (v_p5, 60, v_ten), (v_p5, 40, v_ten);
  INSERT INTO public.pagamentos (numero, pedido_id, fornecedor_id, valor, status, tenant_id, gatilho, parcela, percentual)
    VALUES ('PAG-5', v_p5, v_forn, 500, 'pendente', v_ten, 'triagem_aprovada', 2, 50);

  INSERT INTO public.pedidos (id, numero, fornecedor_id, status, solicitacao_id, tenant_id, valor_total)
    VALUES (v_p6, 'OC-6', v_forn, 'aprovado', v_sol_b, v_ten, 1000);
  INSERT INTO public.pedido_itens (pedido_id, quantidade, tenant_id) VALUES (v_p6, 100, v_ten);
  INSERT INTO public.pagamentos (numero, pedido_id, fornecedor_id, valor, status, tenant_id, gatilho, parcela, percentual)
    VALUES ('PAG-6', v_p6, v_forn, 500, 'pendente', v_ten, 'triagem_aprovada', 2, 50);

  INSERT INTO public.pedidos (id, numero, fornecedor_id, status, solicitacao_id, tenant_id, valor_total)
    VALUES (v_p7, 'OC-7', v_forn, 'aprovado', v_sol, v_ten, 1000);
  INSERT INTO public.pedido_itens (pedido_id, quantidade, tenant_id) VALUES (v_p7, 100, v_ten);
  INSERT INTO public.pagamentos (numero, pedido_id, fornecedor_id, valor, status, tenant_id, gatilho, parcela, percentual)
    VALUES ('PAG-7', v_p7, v_forn, 500, 'pendente', v_ten, 'triagem_aprovada', 2, 50);

  INSERT INTO public.pedidos (id, numero, fornecedor_id, status, solicitacao_id, tenant_id, valor_total)
    VALUES (v_p8, 'OC-8', v_forn, 'aprovado', v_sol, v_ten, 1000);
  INSERT INTO public.pedido_itens (pedido_id, quantidade, tenant_id) VALUES (v_p8, 100, v_ten);
  INSERT INTO public.pagamentos (numero, pedido_id, fornecedor_id, valor, status, tenant_id, gatilho, parcela, percentual)
    VALUES ('PAG-8', v_p8, v_forn, 500, 'pendente', v_ten, 'triagem_aprovada', 2, 50);

  -- 1) CAMPOS OBRIGATORIOS: sem `liberacao` recusa e nao grava nada.
  v_ev := gen_random_uuid();
  BEGIN
    PERFORM public.registrar_triagem_ok(
      v_ev, 'estoki', now(),
      jsonb_build_object('supply_pedido_compra_id', v_p4::text, 'champions_item_id', v_item),
      jsonb_build_object('resultado', 'aprovado', 'quantidade_aprovada', 100, 'quantidade_recebida', 100));
    RAISE EXCEPTION 'sem liberacao: deveria recusar';
  EXCEPTION WHEN SQLSTATE '22023' THEN
    NULL;
  END;

  -- 2) CAMPOS OBRIGATORIOS: sem `quantidade_recebida` recusa (nao herda a aprovada).
  v_ev := gen_random_uuid();
  BEGIN
    PERFORM public.registrar_triagem_ok(
      v_ev, 'estoki', now(),
      jsonb_build_object('supply_pedido_compra_id', v_p4::text, 'champions_item_id', v_item),
      jsonb_build_object('resultado', 'aprovado', 'liberacao', 'total', 'quantidade_aprovada', 100));
    RAISE EXCEPTION 'sem quantidade recebida: deveria recusar';
  EXCEPTION WHEN SQLSTATE '22023' THEN
    NULL;
  END;

  -- 3) `liberacao` invalida recusa.
  v_ev := gen_random_uuid();
  BEGIN
    PERFORM public.registrar_triagem_ok(
      v_ev, 'estoki', now(),
      jsonb_build_object('supply_pedido_compra_id', v_p4::text),
      jsonb_build_object('resultado', 'aprovado', 'liberacao', 'quase',
                         'quantidade_aprovada', 100, 'quantidade_recebida', 100));
    RAISE EXCEPTION 'liberacao invalida: deveria recusar';
  EXCEPTION WHEN SQLSTATE '22023' THEN
    NULL;
  END;

  SELECT count(*) INTO v_n FROM public.evento_inbox WHERE tipo = 'triagem.ok';
  IF v_n <> 0 THEN
    RAISE EXCEPTION 'recusa gravou linha em evento_inbox (% linhas)', v_n;
  END IF;
  SELECT status INTO v_txt FROM public.pagamentos WHERE pedido_id = v_p4 AND gatilho = 'triagem_aprovada';
  IF v_txt <> 'pendente' THEN
    RAISE EXCEPTION 'recusa liberou o saldo da OC-4 (ficou %)', v_txt;
  END IF;
  SELECT triagem_ok_em IS NULL INTO v_bool FROM public.pedidos WHERE id = v_p4;
  IF NOT v_bool THEN
    RAISE EXCEPTION 'recusa gravou triagem_ok_em na OC-4';
  END IF;

  -- 4) ITEM DIVERGENTE: recusa `triagem_de_outro_item` e nao grava/libera nada.
  v_ev := gen_random_uuid();
  BEGIN
    PERFORM public.registrar_triagem_ok(
      v_ev, 'estoki', now(),
      jsonb_build_object('supply_pedido_compra_id', v_p6::text, 'champions_item_id', v_item),
      jsonb_build_object('resultado', 'aprovado', 'liberacao', 'total',
                         'quantidade_aprovada', 100, 'quantidade_recebida', 100));
    RAISE EXCEPTION 'item divergente: deveria recusar';
  EXCEPTION WHEN SQLSTATE '22023' THEN
    GET STACKED DIAGNOSTICS v_txt = MESSAGE_TEXT;
    IF v_txt NOT LIKE 'triagem_de_outro_item%' THEN
      RAISE EXCEPTION 'item divergente recusou com a mensagem errada: %', v_txt;
    END IF;
  END;
  SELECT status INTO v_txt FROM public.pagamentos WHERE pedido_id = v_p6 AND gatilho = 'triagem_aprovada';
  IF v_txt <> 'pendente' THEN
    RAISE EXCEPTION 'item divergente liberou o saldo da OC-6 (ficou %)', v_txt;
  END IF;

  -- 5) OC PENDENTE: registra a prova, nao muda status, nao libera e abre alerta.
  v_ev := gen_random_uuid();
  v_r := public.registrar_triagem_ok(
    v_ev, 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_p1::text, 'champions_item_id', v_item),
    jsonb_build_object('resultado', 'aprovado', 'liberacao', 'total',
                       'quantidade_aprovada', 100, 'quantidade_recebida', 100));
  IF v_r->>'pedido_id' <> v_p1::text THEN
    RAISE EXCEPTION 'pendente: pedido errado (%)', v_r;
  END IF;
  IF v_r->>'status' <> 'pendente' THEN
    RAISE EXCEPTION 'pendente: a triagem mexeu no status (veio %)', v_r->>'status';
  END IF;
  IF (v_r->>'parcelas_liberadas')::int <> 0 THEN
    RAISE EXCEPTION 'pendente: liberou parcela (%)', v_r->>'parcelas_liberadas';
  END IF;
  IF v_r->>'alerta' <> 'triagem_retenida' THEN
    RAISE EXCEPTION 'pendente: alerta esperado triagem_retenida, veio %', v_r->>'alerta';
  END IF;
  IF (v_r->>'repetido')::boolean IS NOT FALSE THEN
    RAISE EXCEPTION 'pendente: primeira passagem marcada como repetida';
  END IF;

  SELECT status, coalesce(data_entrega::text, '') INTO v_txt, v_data_txt FROM public.pedidos WHERE id = v_p1;
  IF v_txt <> 'pendente' THEN
    RAISE EXCEPTION 'pendente: status no banco ficou %', v_txt;
  END IF;
  IF v_data_txt <> '' THEN
    RAISE EXCEPTION 'pendente: data_entrega foi preenchida pela triagem (%)', v_data_txt;
  END IF;
  SELECT status INTO v_txt FROM public.pagamentos WHERE pedido_id = v_p1 AND gatilho = 'triagem_aprovada';
  IF v_txt <> 'pendente' THEN
    RAISE EXCEPTION 'pendente: saldo ficou % em vez de pendente', v_txt;
  END IF;
  SELECT quantidade_recebida INTO v_int FROM public.pedido_itens WHERE pedido_id = v_p1;
  IF v_int <> 100 THEN
    RAISE EXCEPTION 'pendente: quantidade_recebida do item ficou %', v_int;
  END IF;
  SELECT triagem_ok_em IS NOT NULL, (triagem_resumo->>'quantidade_aprovada')::int
    INTO v_bool, v_int FROM public.pedidos WHERE id = v_p1;
  IF NOT v_bool OR v_int <> 100 THEN
    RAISE EXCEPTION 'pendente: marco/resumo nao gravados (tem=%, aprovada=%)', v_bool, v_int;
  END IF;
  SELECT count(*) INTO v_n FROM public.system_alerts
   WHERE resolved_at IS NULL AND alert_type = 'triagem_retenida'
     AND metadata->>'pedido_id' = v_p1::text;
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'pendente: alerta de retencao deveria existir 1 vez, existe %', v_n;
  END IF;

  -- 6) REPETICAO do mesmo evento_id: nao reprocessa nem abre segundo alerta.
  v_r := public.registrar_triagem_ok(
    v_ev, 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_p1::text, 'champions_item_id', v_item),
    jsonb_build_object('resultado', 'aprovado', 'liberacao', 'total',
                       'quantidade_aprovada', 100, 'quantidade_recebida', 100));
  IF (v_r->>'repetido')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'repeticao: esperava repetido=true, veio %', v_r;
  END IF;
  IF (v_r->>'parcelas_liberadas')::int <> 0 THEN
    RAISE EXCEPTION 'repeticao: liberou parcela';
  END IF;
  SELECT count(*) INTO v_n FROM public.evento_inbox WHERE evento_id = v_ev;
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'repeticao: evento_inbox ficou com % linhas', v_n;
  END IF;
  SELECT count(*) INTO v_n FROM public.system_alerts
   WHERE alert_type = 'triagem_retenida' AND metadata->>'pedido_id' = v_p1::text;
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'repeticao: abriu alerta duplicado (% linhas)', v_n;
  END IF;

  -- 7) OC CANCELADA: registra a triagem, nunca libera o saldo.
  v_ev := gen_random_uuid();
  v_r := public.registrar_triagem_ok(
    v_ev, 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_p3::text),
    jsonb_build_object('resultado', 'aprovado', 'liberacao', 'total',
                       'quantidade_aprovada', 10, 'quantidade_recebida', 10));
  IF v_r->>'status' <> 'cancelado' THEN
    RAISE EXCEPTION 'cancelado: status mexeu para %', v_r->>'status';
  END IF;
  IF (v_r->>'parcelas_liberadas')::int <> 0 THEN
    RAISE EXCEPTION 'cancelado: liberou parcela (%)', v_r->>'parcelas_liberadas';
  END IF;
  IF v_r->>'alerta' IS DISTINCT FROM 'triagem_retenida' THEN
    RAISE EXCEPTION 'cancelado: alerta esperado triagem_retenida, veio %', v_r->>'alerta';
  END IF;

  -- 8) CAMINHO FELIZ: OC aprovada + liberacao total libera so a parcela do saldo.
  v_ev := gen_random_uuid();
  v_r := public.registrar_triagem_ok(
    v_ev, 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_p4::text, 'champions_item_id', v_item),
    jsonb_build_object('resultado', 'aprovado', 'liberacao', 'total',
                       'quantidade_aprovada', 100, 'quantidade_recebida', 100));
  IF (v_r->>'parcelas_liberadas')::int <> 1 THEN
    RAISE EXCEPTION 'feliz: esperava 1 parcela liberada, veio %', v_r->>'parcelas_liberadas';
  END IF;
  IF v_r->>'alerta' IS NOT NULL THEN
    RAISE EXCEPTION 'feliz: abriu alerta (%)', v_r->>'alerta';
  END IF;
  SELECT status INTO v_txt FROM public.pagamentos WHERE pedido_id = v_p4 AND gatilho = 'triagem_aprovada';
  IF v_txt <> 'aprovado' THEN
    RAISE EXCEPTION 'feliz: saldo ficou % em vez de aprovado', v_txt;
  END IF;
  SELECT count(*) INTO v_n FROM public.pagamentos WHERE pedido_id = v_p4;
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'feliz: a triagem criou parcela extra (% parcelas)', v_n;
  END IF;
  SELECT status, coalesce(data_entrega::text, '') INTO v_txt, v_data_txt FROM public.pedidos WHERE id = v_p4;
  IF v_txt <> 'aprovado' THEN
    RAISE EXCEPTION 'feliz: a triagem mexeu no status (% em vez de aprovado)', v_txt;
  END IF;
  IF v_data_txt <> '' THEN
    RAISE EXCEPTION 'feliz: a triagem preencheu data_entrega (%)', v_data_txt;
  END IF;
  SELECT processado_em IS NOT NULL INTO v_bool FROM public.evento_inbox WHERE evento_id = v_ev;
  IF NOT v_bool THEN
    RAISE EXCEPTION 'feliz: evento nao marcado como processado';
  END IF;

  -- 9) TRIAGEM PARCIAL abre pendencia de repescagem e NAO libera o saldo (RN-34).
  v_ev := gen_random_uuid();
  v_r := public.registrar_triagem_ok(
    v_ev, 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_p2::text, 'champions_item_id', v_item),
    jsonb_build_object('resultado', 'aprovado_parcial', 'liberacao', 'parcial',
                       'quantidade_aprovada', 40, 'quantidade_recebida', 40));
  IF (v_r->>'parcelas_liberadas')::int <> 0 THEN
    RAISE EXCEPTION 'parcial: liberou parcela (%)', v_r->>'parcelas_liberadas';
  END IF;
  IF v_r->>'status' <> 'em_transito' THEN
    RAISE EXCEPTION 'parcial: status mexeu para %', v_r->>'status';
  END IF;
  IF v_r->>'alerta' IS DISTINCT FROM 'triagem_parcial' THEN
    RAISE EXCEPTION 'parcial: alerta esperado triagem_parcial, veio %', v_r->>'alerta';
  END IF;
  SELECT status INTO v_txt FROM public.pagamentos WHERE pedido_id = v_p2 AND gatilho = 'triagem_aprovada';
  IF v_txt <> 'pendente' THEN
    RAISE EXCEPTION 'parcial: saldo ficou % em vez de pendente', v_txt;
  END IF;
  SELECT count(*) INTO v_n FROM public.system_alerts
   WHERE resolved_at IS NULL AND alert_type = 'triagem_parcial' AND metadata->>'pedido_id' = v_p2::text;
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'parcial: alerta de repescagem deveria existir 1 vez, existe %', v_n;
  END IF;

  -- 10) TRIAGEM TOTAL posterior na mesma OC fecha o alerta aberto e libera o saldo.
  v_r := public.registrar_triagem_ok(
    gen_random_uuid(), 'estoki', now() + interval '1 hour',
    jsonb_build_object('supply_pedido_compra_id', v_p2::text, 'champions_item_id', v_item),
    jsonb_build_object('resultado', 'aprovado', 'liberacao', 'total',
                       'quantidade_aprovada', 100, 'quantidade_recebida', 100));
  IF (v_r->>'parcelas_liberadas')::int <> 1 THEN
    RAISE EXCEPTION 'parcial->total: esperava 1 parcela liberada, veio %', v_r->>'parcelas_liberadas';
  END IF;
  SELECT count(*) INTO v_n FROM public.system_alerts
   WHERE resolved_at IS NULL AND metadata->>'pedido_id' = v_p2::text;
  IF v_n <> 0 THEN
    RAISE EXCEPTION 'parcial->total: deixou % alerta(s) aberto(s)', v_n;
  END IF;

  -- 11) OC APROVADA com MAIS DE UM ITEM: quantidade fica com o conferente e aparece alerta.
  v_ev := gen_random_uuid();
  v_r := public.registrar_triagem_ok(
    v_ev, 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_p5::text, 'champions_item_id', v_item),
    jsonb_build_object('resultado', 'aprovado', 'liberacao', 'total',
                       'quantidade_aprovada', 100, 'quantidade_recebida', 100));
  IF v_r->>'alerta' IS DISTINCT FROM 'triagem_conferir_quantidade' THEN
    RAISE EXCEPTION 'multi-item: alerta esperado triagem_conferir_quantidade, veio %', v_r->>'alerta';
  END IF;
  SELECT count(*) INTO v_n FROM public.pedido_itens WHERE pedido_id = v_p5 AND quantidade_recebida IS NOT NULL;
  IF v_n <> 0 THEN
    RAISE EXCEPTION 'multi-item: a triagem escreveu quantidade_recebida em % item(ns)', v_n;
  END IF;
  -- 20261221090000: multi-item NUNCA libera saldo sozinho, mesmo com liberacao total
  -- em OC ja aprovada (antes desta migration o saldo saia liberado aqui).
  IF (v_r->>'parcelas_liberadas')::int <> 0 THEN
    RAISE EXCEPTION 'multi-item: liberou parcela sem conferencia por item (%)', v_r->>'parcelas_liberadas';
  END IF;
  SELECT status INTO v_txt FROM public.pagamentos WHERE pedido_id = v_p5 AND gatilho = 'triagem_aprovada';
  IF v_txt <> 'pendente' THEN
    RAISE EXCEPTION 'multi-item: saldo ficou % em vez de pendente', v_txt;
  END IF;

  -- 11b) REPROVADA > 0: liberacao total em OC de 1 item nao libera e abre
  -- triagem_total_inconsistente (20261221090000, achado 2 da revisao do #1219).
  v_ev := gen_random_uuid();
  v_r := public.registrar_triagem_ok(
    v_ev, 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_p7::text, 'champions_item_id', v_item),
    jsonb_build_object('resultado', 'aprovado_parcial', 'liberacao', 'total',
                       'quantidade_aprovada', 90, 'quantidade_recebida', 100, 'quantidade_reprovada', 10));
  IF (v_r->>'parcelas_liberadas')::int <> 0 THEN
    RAISE EXCEPTION 'reprovada: liberou parcela com item reprovado (%)', v_r->>'parcelas_liberadas';
  END IF;
  IF v_r->>'alerta' IS DISTINCT FROM 'triagem_total_inconsistente' THEN
    RAISE EXCEPTION 'reprovada: alerta esperado triagem_total_inconsistente, veio %', v_r->>'alerta';
  END IF;
  SELECT status INTO v_txt FROM public.pagamentos WHERE pedido_id = v_p7 AND gatilho = 'triagem_aprovada';
  IF v_txt <> 'pendente' THEN
    RAISE EXCEPTION 'reprovada: saldo ficou % em vez de pendente', v_txt;
  END IF;

  -- resolucao: uma triagem total consistente depois (sem reprovada, cobrindo o
  -- total) libera o saldo e fecha o alerta triagem_total_inconsistente.
  v_r := public.registrar_triagem_ok(
    gen_random_uuid(), 'estoki', now() + interval '1 hour',
    jsonb_build_object('supply_pedido_compra_id', v_p7::text, 'champions_item_id', v_item),
    jsonb_build_object('resultado', 'aprovado', 'liberacao', 'total',
                       'quantidade_aprovada', 100, 'quantidade_recebida', 100, 'quantidade_reprovada', 0));
  IF (v_r->>'parcelas_liberadas')::int <> 1 THEN
    RAISE EXCEPTION 'reprovada->consistente: esperava 1 parcela liberada, veio %', v_r->>'parcelas_liberadas';
  END IF;
  SELECT count(*) INTO v_n FROM public.system_alerts
   WHERE resolved_at IS NULL AND metadata->>'pedido_id' = v_p7::text;
  IF v_n <> 0 THEN
    RAISE EXCEPTION 'reprovada->consistente: deixou % alerta(s) aberto(s)', v_n;
  END IF;

  -- 11c) QUANTIDADE ABAIXO DO TOTAL: liberacao total com quantidade_recebida/
  -- aprovada menor que o total da OC (100) tambem nao libera (achado 1 da #1219).
  v_ev := gen_random_uuid();
  v_r := public.registrar_triagem_ok(
    v_ev, 'estoki', now(),
    jsonb_build_object('supply_pedido_compra_id', v_p8::text, 'champions_item_id', v_item),
    jsonb_build_object('resultado', 'aprovado', 'liberacao', 'total',
                       'quantidade_aprovada', 60, 'quantidade_recebida', 60));
  IF (v_r->>'parcelas_liberadas')::int <> 0 THEN
    RAISE EXCEPTION 'quantidade abaixo do total: liberou parcela (%)', v_r->>'parcelas_liberadas';
  END IF;
  IF v_r->>'alerta' IS DISTINCT FROM 'triagem_total_inconsistente' THEN
    RAISE EXCEPTION 'quantidade abaixo do total: alerta esperado triagem_total_inconsistente, veio %', v_r->>'alerta';
  END IF;

  -- 12) ORIGEM diferente de estoki recusa.
  BEGIN
    PERFORM public.registrar_triagem_ok(
      gen_random_uuid(), 'finance', now(),
      jsonb_build_object('supply_pedido_compra_id', v_p4::text),
      jsonb_build_object('liberacao', 'total', 'quantidade_aprovada', 10, 'quantidade_recebida', 10));
    RAISE EXCEPTION 'origem invalida: deveria recusar';
  EXCEPTION WHEN SQLSTATE '22023' THEN
    NULL;
  END;

  -- 13) OC desconhecida recusa com P0002.
  BEGIN
    PERFORM public.registrar_triagem_ok(
      gen_random_uuid(), 'estoki', now(),
      jsonb_build_object('supply_pedido_compra_id', gen_random_uuid()::text),
      jsonb_build_object('liberacao', 'total', 'quantidade_aprovada', 10, 'quantidade_recebida', 10));
    RAISE EXCEPTION 'pedido desconhecido: deveria recusar';
  EXCEPTION WHEN SQLSTATE 'P0002' THEN
    NULL;
  END;

  -- 14) A RPC nao e executavel por cliente (so service_role).
  IF has_function_privilege('anon', 'public.registrar_triagem_ok(uuid,text,timestamptz,jsonb,jsonb)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.registrar_triagem_ok(uuid,text,timestamptz,jsonb,jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'RPC de triagem executavel por anon/authenticated';
  END IF;

  RAISE NOTICE 'triagem_ok: todas as assercoes passaram';
END;
$$;

ROLLBACK;