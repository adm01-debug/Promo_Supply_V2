-- Prova de 20261221213000. So roda no cluster descartavel de compra_emitida_malha.sh.

-- 0. Os destinos novos nascem inativos; aqui a chave "existe", entao ativa.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.evento_destinos WHERE nome IN ('loggi','singu') AND ativo) THEN
    RAISE EXCEPTION 'destino novo nasceu ativo sem segredo';
  END IF;
END $$;
UPDATE public.evento_destinos SET ativo = true WHERE nome IN ('estoki', 'loggi');

INSERT INTO public.produtos (id, codigo) VALUES ('aaaaaaaa-0000-0000-0000-000000000001', 'CAN-001');
INSERT INTO public.fornecedores (id, razao_social, cnpj, endereco, cidade, estado, cep, telefone, singu_company_id)
VALUES ('bbbbbbbb-0000-0000-0000-000000000001', 'Canecas Teste Ltda', '00000000000191', 'Rua Um, 10',
        'Sao Paulo', 'SP', '01000-000', ' ', 'cccccccc-0000-0000-0000-000000000001');
INSERT INTO public.solicitacoes (id, quantidade, produto_id, origem_sistema, champions_pedido_id, champions_item_id)
VALUES ('dddddddd-0000-0000-0000-000000000001', 80, 'aaaaaaaa-0000-0000-0000-000000000001', 'promo_champions',
        'ffffffff-0000-0000-0000-000000000001', 'ffffffff-0000-0000-0000-000000000002'),
       ('dddddddd-0000-0000-0000-000000000003', 5, NULL, NULL, NULL, NULL);

-- 1. OC que nasce emitida: um evento na outbox do kit, uma entrega por destino ativo.
INSERT INTO public.pedidos (id, numero, status, solicitacao_id, fornecedor_id, valor_total, data_previsao, moeda)
VALUES ('11111111-0000-0000-0000-000000000001', 'OC-9001', 'enviado', 'dddddddd-0000-0000-0000-000000000001',
        'bbbbbbbb-0000-0000-0000-000000000001', 8400.00, '2026-12-30', 'BRL');
DO $$
DECLARE v public.outbox%ROWTYPE; v_dest text[];
BEGIN
  SELECT * INTO v FROM public.outbox WHERE chave_unica = 'compra.emitida:11111111-0000-0000-0000-000000000001';
  IF v.evento_id IS NULL THEN RAISE EXCEPTION 'OC emitida nao publicou na outbox do kit'; END IF;
  SELECT array_agg(destino ORDER BY destino) INTO v_dest FROM public.outbox_entregas WHERE evento_id = v.evento_id;
  IF v_dest IS DISTINCT FROM ARRAY['estoki','loggi'] THEN RAISE EXCEPTION 'destinos errados: %', v_dest; END IF;
  IF v.versao <> 1 OR v.origem <> 'supply' THEN RAISE EXCEPTION 'envelope mudou: % %', v.versao, v.origem; END IF;
  -- Contrato v1: ids e obrigatorios de dados.
  IF v.ids <> jsonb_build_object(
       'supply_pedido_compra_id', '11111111-0000-0000-0000-000000000001',
       'champions_pedido_id', 'ffffffff-0000-0000-0000-000000000001',
       'champions_item_id', 'ffffffff-0000-0000-0000-000000000002',
       'singu_fornecedor_id', 'cccccccc-0000-0000-0000-000000000001') THEN
    RAISE EXCEPTION 'ids fora do contrato: %', v.ids;
  END IF;
  IF (v.dados ->> 'valor_total')::numeric <> 8400 OR v.dados ->> 'numero' <> 'OC-9001'
     OR (v.dados ->> 'previsao_chegada')::timestamptz <> '2026-12-30 03:00:00+00' THEN
    RAISE EXCEPTION 'dados obrigatorios errados: %', v.dados;
  END IF;
  IF v.dados #>> '{itens,0,sku}' <> 'CAN-001' OR (v.dados #>> '{itens,0,quantidade}')::numeric <> 80 THEN
    RAISE EXCEPTION 'item errado: %', v.dados -> 'itens';
  END IF;
  -- O que o Loggi exige para abrir a coleta; campo em branco nao vai.
  IF v.dados ->> 'fornecedor_nome' <> 'Canecas Teste Ltda' OR v.dados ->> 'fornecedor_cnpj' <> '00000000000191'
     OR v.dados ->> 'endereco_coleta' <> 'Rua Um, 10' OR v.dados ? 'contato_telefone' THEN
    RAISE EXCEPTION 'dados do fornecedor errados: %', v.dados;
  END IF;
  IF EXISTS (SELECT 1 FROM public.integration_outbox) THEN
    RAISE EXCEPTION 'publicou tambem na fila legada: o Estoki receberia 2x';
  END IF;
END $$;

-- 2. Voltar e emitir de novo nao duplica.
UPDATE public.pedidos SET status = 'aprovado' WHERE id = '11111111-0000-0000-0000-000000000001';
UPDATE public.pedidos SET status = 'enviado' WHERE id = '11111111-0000-0000-0000-000000000001';
-- 3. OC que ja saiu pela fila legada nao sai de novo.
INSERT INTO public.integration_outbox (target, endpoint, payload)
VALUES ('estoki', 'https://exemplo.invalid', '{"idempotency_key":"compra.emitida:11111111-0000-0000-0000-000000000002"}');
INSERT INTO public.pedidos (id, numero, status, solicitacao_id, fornecedor_id, valor_total, data_previsao)
VALUES ('11111111-0000-0000-0000-000000000002', 'OC-9002', 'pendente', 'dddddddd-0000-0000-0000-000000000001',
        'bbbbbbbb-0000-0000-0000-000000000001', 100, '2026-12-30');
UPDATE public.pedidos SET status = 'enviado' WHERE id = '11111111-0000-0000-0000-000000000002';
DO $$ BEGIN
  IF (SELECT count(*) FROM public.outbox) <> 1 OR (SELECT count(*) FROM public.outbox_entregas) <> 2 THEN
    RAISE EXCEPTION 'evento duplicado';
  END IF;
END $$;

-- 4. Contrato incompleto: a OC anda, nada sai, fica rastro e alerta.
INSERT INTO public.pedidos (id, numero, status, solicitacao_id, fornecedor_id, valor_total, data_previsao)
VALUES ('11111111-0000-0000-0000-000000000003', 'OC-9003', 'enviado', 'dddddddd-0000-0000-0000-000000000003',
        'bbbbbbbb-0000-0000-0000-000000000001', 50, '2026-12-30');
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.outbox WHERE chave_unica LIKE '%000000000003') THEN
    RAISE EXCEPTION 'OC incompleta publicou';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.evento_publicacao_falha
                  WHERE chave_negocio LIKE '%000000000003' AND motivo LIKE 'contrato_incompleto:%champions_pedido_id%')
     OR NOT EXISTS (SELECT 1 FROM public.system_alerts WHERE metadata ->> 'numero' = 'OC-9003') THEN
    RAISE EXCEPTION 'OC incompleta sem rastro ou alerta';
  END IF;
END $$;
