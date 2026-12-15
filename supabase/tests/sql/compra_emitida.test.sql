-- Prova da migration 20261215180000_compra_emitida_ao_abrir_oc.sql.
-- SÃƒÂ³ roda no cluster descartÃƒÂ¡vel criado por compra_emitida.sh.

-- 1. OC que nasce JA emitida (INSERT em status enviado) publica o evento ------
INSERT INTO public.produtos (id, codigo) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001', 'CAN-001');
INSERT INTO public.fornecedores (id, singu_company_id) VALUES
  ('bbbbbbbb-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001');
INSERT INTO public.solicitacoes
  (id, tenant_id, quantidade, produto_id, origem_sistema, champions_pedido_id, champions_item_id)
VALUES
  ('dddddddd-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001', 80,
   'aaaaaaaa-0000-0000-0000-000000000001', 'promo_champions',
   'ffffffff-0000-0000-0000-000000000001', 'ffffffff-0000-0000-0000-000000000002');

INSERT INTO public.pedidos
  (id, numero, status, solicitacao_id, fornecedor_id, valor_total, data_previsao, moeda, currency, tenant_id)
VALUES
  ('11111111-0000-0000-0000-000000000001', 'OC-9001', 'enviado',
   'dddddddd-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001',
   8400.00, '2026-12-30', 'BRL', 'R', 'eeeeeeee-0000-0000-0000-000000000001');

DO $$
DECLARE
  v_payload jsonb;
  v_itens   jsonb;
BEGIN
  SELECT o.payload INTO v_payload FROM public.integration_outbox o
   WHERE o.payload ->> 'idempotency_key' = 'compra.emitida:11111111-0000-0000-0000-000000000001';
  IF v_payload IS NULL THEN
    RAISE EXCEPTION 'INSERT emitido nao publicou compra.emitida';
  END IF;
  IF v_payload #>> '{ids,supply_pedido_compra_id}' <> '11111111-0000-0000-0000-000000000001' THEN
    RAISE EXCEPTION 'ids.supply_pedido_compra_id errado: %', v_payload #>> '{ids,supply_pedido_compra_id}';
  END IF;
  IF v_payload #>> '{ids,champions_pedido_id}' <> 'ffffffff-0000-0000-0000-000000000001' THEN
    RAISE EXCEPTION 'ids.champions_pedido_id errado';
  END IF;
  IF v_payload #>> '{ids,singu_fornecedor_id}' <> 'cccccccc-0000-0000-0000-000000000001' THEN
    RAISE EXCEPTION 'ids.singu_fornecedor_id errado';
  END IF;
  IF v_payload #>> '{dados,itens,0,sku}' <> 'CAN-001' THEN
    RAISE EXCEPTION 'item sem SKU do produto: %', v_payload #> '{dados,itens}';
  END IF;
  IF (v_payload #>> '{dados,itens,0,quantidade}')::int <> 80 THEN
    RAISE EXCEPTION 'quantidade do item errada';
  END IF;
  IF (SELECT target FROM public.integration_outbox
       WHERE payload ->> 'idempotency_key' = 'compra.emitida:11111111-0000-0000-0000-000000000001') <> 'estoki' THEN
    RAISE EXCEPTION 'destino diferente de estoki';
  END IF;
END $$;

-- 2. Status que nao e' de emissao nao publica nada ----------------------------
INSERT INTO public.pedidos
  (id, numero, status, solicitacao_id, fornecedor_id, valor_total, data_previsao, tenant_id)
VALUES
  ('11111111-0000-0000-0000-000000000002', 'OC-9002', 'pendente',
   'dddddddd-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001',
   100.00, '2026-12-30', 'eeeeeeee-0000-0000-0000-000000000001');

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.integration_outbox
              WHERE payload ->> 'idempotency_key' = 'compra.emitida:11111111-0000-0000-0000-000000000002') THEN
    RAISE EXCEPTION 'OC pendente publicou evento';
  END IF;
END $$;

-- 3. Transicao pendente -> enviado publica (caminho do gatilho de UPDATE) -----
UPDATE public.pedidos SET status = 'enviado'
 WHERE id = '11111111-0000-0000-0000-000000000002';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.integration_outbox
                  WHERE payload ->> 'idempotency_key' = 'compra.emitida:11111111-0000-0000-0000-000000000002') THEN
    RAISE EXCEPTION 'UPDATE pendente->enviado nao publicou';
  END IF;
END $$;

-- 4. Reemissao (volta e vai de novo) nao duplica ------------------------------
UPDATE public.pedidos SET status = 'aprovado'
 WHERE id = '11111111-0000-0000-0000-000000000002';
UPDATE public.pedidos SET status = 'enviado'
 WHERE id = '11111111-0000-0000-0000-000000000002';

DO $$
DECLARE v_n int;
BEGIN
  SELECT count(*) INTO v_n FROM public.integration_outbox
   WHERE payload ->> 'idempotency_key' = 'compra.emitida:11111111-0000-0000-0000-000000000002';
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'reemissao duplicou: % linhas', v_n;
  END IF;
END $$;

-- 5. OC emitida sem contrato completo NAO bloqueia: rastro + alerta -----------
INSERT INTO public.solicitacoes (id, tenant_id, quantidade, origem_sistema)
VALUES ('dddddddd-0000-0000-0000-000000000003', 'eeeeeeee-0000-0000-0000-000000000001', 5, NULL);

INSERT INTO public.pedidos
  (id, numero, status, solicitacao_id, fornecedor_id, valor_total, data_previsao, tenant_id)
VALUES
  ('11111111-0000-0000-0000-000000000003', 'OC-9003', 'enviado',
   'dddddddd-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000001',
   50.00, '2026-12-30', 'eeeeeeee-0000-0000-0000-000000000001');

DO $$
DECLARE v_motivo text;
BEGIN
  IF EXISTS (SELECT 1 FROM public.integration_outbox
              WHERE payload ->> 'idempotency_key' = 'compra.emitida:11111111-0000-0000-0000-000000000003') THEN
    RAISE EXCEPTION 'OC incompleta foi para a fila (o Estoki recusaria)';
  END IF;
  SELECT motivo INTO v_motivo FROM public.evento_publicacao_falha
   WHERE chave_negocio = 'compra.emitida:11111111-0000-0000-0000-000000000003';
  IF v_motivo IS NULL OR v_motivo NOT LIKE 'contrato_incompleto:%champions_pedido_id%' THEN
    RAISE EXCEPTION 'falta de rastro legivel: %', COALESCE(v_motivo, '(nulo)');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.system_alerts
                  WHERE alert_type = 'compra_emitida_nao_publicada'
                    AND metadata ->> 'pedido_id' = '11111111-0000-0000-0000-000000000003') THEN
    RAISE EXCEPTION 'falta de alerta operacional';
  END IF;
END $$;

-- 6. Item vindo de pedido_itens leva o SKU do produto do item -----------------
INSERT INTO public.pedidos
  (id, numero, status, solicitacao_id, fornecedor_id, valor_total, data_previsao, tenant_id)
VALUES
  ('11111111-0000-0000-0000-000000000004', 'OC-9004', 'pendente',
   'dddddddd-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001',
   300.00, '2026-12-30', 'eeeeeeee-0000-0000-0000-000000000001');
INSERT INTO public.pedido_itens (pedido_id, produto_id, descricao, quantidade, unidade, valor_unitario)
VALUES ('11111111-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001',
        'Caneca', 3, 'un', 100.00);
UPDATE public.pedidos SET status = 'enviado'
 WHERE id = '11111111-0000-0000-0000-000000000004';

DO $$
DECLARE v_itens jsonb;
BEGIN
  SELECT payload #> '{dados,itens}' INTO v_itens FROM public.integration_outbox
   WHERE payload ->> 'idempotency_key' = 'compra.emitida:11111111-0000-0000-0000-000000000004';
  IF v_itens IS NULL THEN
    RAISE EXCEPTION 'OC com pedido_itens nao publicou';
  END IF;
  IF v_itens -> 0 ->> 'sku' <> 'CAN-001' THEN
    RAISE EXCEPTION 'item de pedido_itens sem SKU: %', v_itens;
  END IF;
  IF (v_itens -> 0 ->> 'quantidade')::int <> 3 THEN
    RAISE EXCEPTION 'quantidade do item de pedido_itens errada: %', v_itens -> 0 ->> 'quantidade';
  END IF;
END $$;

-- 7. Solicitacao sem produto: contrato incompleto em itens.sku ----------------
INSERT INTO public.solicitacoes
  (id, tenant_id, quantidade, origem_sistema, champions_pedido_id, champions_item_id)
VALUES
  ('dddddddd-0000-0000-0000-000000000005', 'eeeeeeee-0000-0000-0000-000000000001', 7,
   'promo_champions', 'ffffffff-0000-0000-0000-000000000005', 'ffffffff-0000-0000-0000-000000000006');
INSERT INTO public.pedidos
  (id, numero, status, solicitacao_id, fornecedor_id, valor_total, data_previsao, tenant_id)
VALUES
  ('11111111-0000-0000-0000-000000000005', 'OC-9005', 'pendente',
   'dddddddd-0000-0000-0000-000000000005', 'bbbbbbbb-0000-0000-0000-000000000001',
   70.00, '2026-12-30', 'eeeeeeee-0000-0000-0000-000000000001');
UPDATE public.solicitacoes SET produto_id = NULL, produto_sku = NULL
 WHERE id = 'dddddddd-0000-0000-0000-000000000003';

UPDATE public.pedidos SET status = 'enviado'
 WHERE id = '11111111-0000-0000-0000-000000000005';

DO $$
DECLARE v_motivo text;
BEGIN
  SELECT motivo INTO v_motivo FROM public.evento_publicacao_falha
   WHERE chave_negocio = 'compra.emitida:11111111-0000-0000-0000-000000000005';
  IF v_motivo IS NULL OR v_motivo NOT LIKE '%itens.sku%' THEN
    RAISE EXCEPTION 'sem produto devia faltar itens.sku: %', COALESCE(v_motivo, '(nulo)');
  END IF;
END $$;

-- 8. Update que nao muda de status nao republica nem duplica ------------------
UPDATE public.pedidos SET valor_total = valor_total
 WHERE id = '11111111-0000-0000-0000-000000000001';

DO $$
DECLARE v_n int;
BEGIN
  SELECT count(*) INTO v_n FROM public.integration_outbox
   WHERE payload ->> 'idempotency_key' = 'compra.emitida:11111111-0000-0000-0000-000000000001';
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'update sem mudanca de status duplicou: %', v_n;
  END IF;
END $$;