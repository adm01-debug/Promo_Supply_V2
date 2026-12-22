-- Prova da 20261221224500 no cluster descartavel montado por coleta_autorizada.sh.
SET client_min_messages = error;
SELECT set_config('teste.tenant', 'aaaaaaaa-0000-0000-0000-000000000001', false);
INSERT INTO public.user_roles VALUES
  ('bbbbbbbb-0000-0000-0000-000000000001', 'buyer'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'finance');
INSERT INTO public.fornecedores (id, razao_social, singu_company_id)
VALUES ('cccccccc-0000-0000-0000-000000000001', 'Fornecedor Teste', 'cccccccc-0000-0000-0000-0000000000aa');
INSERT INTO public.solicitacoes (id, champions_pedido_id)
VALUES ('dddddddd-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-0000000000bb');
INSERT INTO public.pedidos (id, numero, status, valor_total, fornecedor_id, solicitacao_id, tenant_id)
SELECT ('eeeeeeee-0000-0000-0000-00000000000' || n)::uuid, 'PED-' || n, st, 1000,
       'cccccccc-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000001', t::uuid
  FROM (VALUES (1, 'enviado', 'aaaaaaaa-0000-0000-0000-000000000001'),
               (2, 'aprovado', 'aaaaaaaa-0000-0000-0000-000000000001'),
               (3, 'enviado', 'aaaaaaaa-0000-0000-0000-000000000001'),
               (4, 'enviado', 'aaaaaaaa-0000-0000-0000-000000000001'),
               (5, 'enviado', 'aaaaaaaa-0000-0000-0000-000000000009')) v(n, st, t);

CREATE FUNCTION pg_temp.recusa(p_sql text, p_trecho text) RETURNS void LANGUAGE plpgsql AS $f$
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    IF strpos(SQLERRM, p_trecho) = 0 THEN RAISE EXCEPTION 'motivo errado: % (esperado %)', SQLERRM, p_trecho; END IF;
    RETURN;
  END;
  RAISE EXCEPTION 'deveria recusar: %', p_trecho;
END $f$;

-- Quem nao e' de Compras, sem sessao, outra empresa.
SELECT set_config('request.jwt.claim.sub', '', false);
SELECT pg_temp.recusa($$SELECT public.autorizar_coleta_pedido('eeeeeeee-0000-0000-0000-000000000001','liso','interna',3,12.5)$$, 'Sessão obrigatória');
SELECT set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000002', false);
SELECT pg_temp.recusa($$SELECT public.autorizar_coleta_pedido('eeeeeeee-0000-0000-0000-000000000001','liso','interna',3,12.5)$$, 'Só Compras');
SELECT set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000001', false);
SELECT pg_temp.recusa($$SELECT public.autorizar_coleta_pedido('eeeeeeee-0000-0000-0000-000000000005','liso','interna',3,12.5)$$, 'não encontrado');
-- OC nao emitida e dados que o Loggi precisa.
SELECT pg_temp.recusa($$SELECT public.autorizar_coleta_pedido('eeeeeeee-0000-0000-0000-000000000002','liso','interna',3,12.5)$$, 'emitida');
SELECT pg_temp.recusa($$SELECT public.autorizar_coleta_pedido('eeeeeeee-0000-0000-0000-000000000001','liso','motoboy',3,12.5)$$, 'Tipo de coleta');
SELECT pg_temp.recusa($$SELECT public.autorizar_coleta_pedido('eeeeeeee-0000-0000-0000-000000000001','liso','interna',0,12.5)$$, 'volumes');
SELECT pg_temp.recusa($$SELECT public.autorizar_coleta_pedido('eeeeeeee-0000-0000-0000-000000000001','liso','interna',3,0)$$, 'peso');
-- P25: coleta externa so de produto sem gravacao.
SELECT pg_temp.recusa($$SELECT public.autorizar_coleta_pedido('eeeeeeee-0000-0000-0000-000000000001','gravacao_externa','externa',3,12.5)$$, 'sem gravação');

-- Importadora: sem pagamento, com metade paga e so depois com tudo pago.
SELECT pg_temp.recusa($$SELECT public.autorizar_coleta_pedido('eeeeeeee-0000-0000-0000-000000000003','importadora','externa',2,8)$$, 'pagamento integral');
INSERT INTO public.pagamentos (pedido_id, valor, status, gatilho, percentual, parcela) VALUES
  ('eeeeeeee-0000-0000-0000-000000000003', 500, 'pago', 'entrada', 50, 1),
  ('eeeeeeee-0000-0000-0000-000000000003', 500, 'aprovado', 'entrada', 50, 2);
SELECT pg_temp.recusa($$SELECT public.autorizar_coleta_pedido('eeeeeeee-0000-0000-0000-000000000003','importadora','externa',2,8)$$, 'pagamento integral');
-- Marcar outro tipo nao fura a trava: a OC foi pedida com 100% de entrada.
SELECT pg_temp.recusa($$SELECT public.autorizar_coleta_pedido('eeeeeeee-0000-0000-0000-000000000003','liso','externa',2,8)$$, 'pagamento integral');
DO $t$ BEGIN
  IF EXISTS (SELECT 1 FROM public.pedidos WHERE coleta_autorizada_em IS NOT NULL) OR EXISTS (SELECT 1 FROM public.outbox) THEN
    RAISE EXCEPTION 'recusa deixou rastro gravado';
  END IF;
END $t$;
UPDATE public.pagamentos SET status = 'pago';
SELECT public.autorizar_coleta_pedido('eeeeeeee-0000-0000-0000-000000000003','importadora','externa',2,8);

-- Liberacao normal: evento no contrato v1, so para quem esta ligado (Finance).
DO $t$ DECLARE v jsonb; o record; BEGIN
  v := public.autorizar_coleta_pedido('eeeeeeee-0000-0000-0000-000000000001','gravacao_externa','interna',3,12.5,'2026-12-28');
  IF v ->> 'ja_autorizada' <> 'false' OR v -> 'destinos' <> '["finance"]'::jsonb THEN RAISE EXCEPTION 'resposta errada: %', v; END IF;
  SELECT * INTO o FROM public.outbox WHERE evento_id = (v ->> 'evento_id')::uuid;
  IF o.tipo <> 'compra.coleta_autorizada' OR o.origem <> 'supply' OR o.versao <> 1
     OR o.ids <> '{"supply_pedido_compra_id":"eeeeeeee-0000-0000-0000-000000000001","champions_pedido_id":"dddddddd-0000-0000-0000-0000000000bb","singu_fornecedor_id":"cccccccc-0000-0000-0000-0000000000aa"}'::jsonb
     OR (o.dados - 'autorizada_em') <> '{"tipo_coleta":"interna","volumes":3,"peso_kg":12.5,"disponivel_a_partir_de":"2026-12-28"}'::jsonb
     OR (o.dados ->> 'autorizada_em')::timestamptz IS NULL THEN
    RAISE EXCEPTION 'evento fora do contrato: % %', o.ids, o.dados;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.pedidos WHERE id = 'eeeeeeee-0000-0000-0000-000000000001'
       AND coleta_autorizada_em IS NOT NULL AND coleta_tipo = 'interna'
       AND coleta_autorizada_por = 'bbbbbbbb-0000-0000-0000-000000000001') THEN
    RAISE EXCEPTION 'pedido sem registro de quem liberou';
  END IF;
END $t$;

-- Loggi ligado depois: chamar de novo entrega so a ele, sem segundo evento.
UPDATE public.evento_destinos SET ativo = true WHERE nome = 'loggi';
DO $t$ DECLARE v jsonb; BEGIN
  v := public.autorizar_coleta_pedido('eeeeeeee-0000-0000-0000-000000000001','gravacao_externa','interna',9,99);
  IF v ->> 'ja_autorizada' <> 'true' OR v -> 'destinos' <> '["finance", "loggi"]'::jsonb THEN RAISE EXCEPTION 'reenvio errado: %', v; END IF;
  IF (SELECT count(*) FROM public.outbox WHERE chave_unica = 'compra.coleta_autorizada:eeeeeeee-0000-0000-0000-000000000001') <> 1 THEN
    RAISE EXCEPTION 'evento duplicado';
  END IF;
END $t$;

-- Ninguem ligado: recusa e nao marca a OC como liberada.
UPDATE public.evento_destinos SET ativo = false;
SELECT pg_temp.recusa($$SELECT public.autorizar_coleta_pedido('eeeeeeee-0000-0000-0000-000000000004','liso','interna',1,1)$$, 'Nenhum sistema');
DO $t$ BEGIN
  IF (SELECT coleta_autorizada_em FROM public.pedidos WHERE id = 'eeeeeeee-0000-0000-0000-000000000004') IS NOT NULL THEN
    RAISE EXCEPTION 'OC marcada sem aviso';
  END IF;
END $t$;
