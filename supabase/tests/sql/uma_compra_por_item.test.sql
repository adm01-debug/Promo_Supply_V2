-- Prova da migration 20270111172000_uma_compra_por_item.sql (E353).
-- So roda no cluster descartavel criado por uma_compra_por_item.sh.
--
-- O vendedor (pedido do Champions) e o Design (O.S. fechada) pedem a compra do mesmo
-- item. O banco tem de recusar a segunda solicitacao, venha de onde vier, e continuar
-- aceitando a compra da gravacao (papel diferente) e a de outro item.

-- 1. Primeira origem (vendedor): entra -----------------------------------------
INSERT INTO public.solicitacoes
  (id, tenant_id, quantidade, origem_sistema, champions_pedido_id, champions_item_id)
VALUES
  ('dddddddd-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001', 80,
   'promo_champions', 'ffffffff-0000-0000-0000-000000000001',
   'ffffffff-0000-0000-0000-000000000002');

DO $prova$
BEGIN
  IF (SELECT papel_compra FROM public.solicitacoes
       WHERE id = 'dddddddd-0000-0000-0000-000000000001') <> 'principal' THEN
    RAISE EXCEPTION 'i: compra nova nasceu sem papel principal';
  END IF;
END
$prova$;

-- 2. Segunda origem (Design), mesmo item: o banco recusa -----------------------
DO $prova$
BEGIN
  BEGIN
    INSERT INTO public.solicitacoes
      (tenant_id, quantidade, origem_sistema, champions_pedido_id, champions_item_id)
    VALUES
      ('eeeeeeee-0000-0000-0000-000000000001', 80, 'promo_design',
       'ffffffff-0000-0000-0000-000000000001', 'ffffffff-0000-0000-0000-000000000002');
    RAISE EXCEPTION 'i: o banco aceitou compra em dobro do mesmo item';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;
END
$prova$;

-- 3. Gravacao do mesmo item: papel diferente, entra ---------------------------
INSERT INTO public.solicitacoes
  (id, tenant_id, quantidade, origem_sistema, champions_pedido_id, champions_item_id, papel_compra)
VALUES
  ('dddddddd-0000-0000-0000-000000000002', 'eeeeeeee-0000-0000-0000-000000000001', 80,
   'promo_champions', 'ffffffff-0000-0000-0000-000000000001',
   'ffffffff-0000-0000-0000-000000000002', 'gravacao');

-- 4. Gravacao repetida: tambem recusada ---------------------------------------
DO $prova$
BEGIN
  BEGIN
    INSERT INTO public.solicitacoes
      (tenant_id, quantidade, origem_sistema, champions_pedido_id, champions_item_id, papel_compra)
    VALUES
      ('eeeeeeee-0000-0000-0000-000000000001', 80, 'promo_champions',
       'ffffffff-0000-0000-0000-000000000001', 'ffffffff-0000-0000-0000-000000000002', 'gravacao');
    RAISE EXCEPTION 'i: o banco aceitou gravacao em dobro do mesmo item';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;
END
$prova$;

-- 5. Outro item do mesmo pedido: entra ----------------------------------------
INSERT INTO public.solicitacoes
  (id, tenant_id, quantidade, origem_sistema, champions_pedido_id, champions_item_id)
VALUES
  ('dddddddd-0000-0000-0000-000000000003', 'eeeeeeee-0000-0000-0000-000000000001', 10,
   'promo_champions', 'ffffffff-0000-0000-0000-000000000001',
   'ffffffff-0000-0000-0000-000000000003');

-- 6. Solicitacao de hoje, sem item do Champions: nada a trava ------------------
INSERT INTO public.solicitacoes (id, tenant_id, quantidade)
VALUES ('dddddddd-0000-0000-0000-000000000004', 'eeeeeeee-0000-0000-0000-000000000001', 5);
INSERT INTO public.solicitacoes (id, tenant_id, quantidade)
VALUES ('dddddddd-0000-0000-0000-000000000005', 'eeeeeeee-0000-0000-0000-000000000001', 5);

-- 7. Papel fora da lista: recusado --------------------------------------------
DO $prova$
BEGIN
  BEGIN
    INSERT INTO public.solicitacoes (tenant_id, quantidade, papel_compra)
    VALUES ('eeeeeeee-0000-0000-0000-000000000001', 1, 'brinde');
    RAISE EXCEPTION 'i: o banco aceitou papel de compra fora da lista';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END
$prova$;

-- 8. Saldo final --------------------------------------------------------------
DO $prova$
DECLARE
  v_total int;
  v_principal int;
  v_gravacao int;
BEGIN
  -- Entraram: principal do item 1, gravacao do item 1, item 2 e duas de hoje sem item.
  SELECT count(*) INTO v_total FROM public.solicitacoes;
  IF v_total <> 5 THEN
    RAISE EXCEPTION 'i: esperava 5 solicitacoes, achou %', v_total;
  END IF;
  SELECT count(*) INTO v_principal FROM public.solicitacoes WHERE papel_compra = 'principal';
  SELECT count(*) INTO v_gravacao FROM public.solicitacoes WHERE papel_compra = 'gravacao';
  IF v_principal <> 4 OR v_gravacao <> 1 THEN
    RAISE EXCEPTION 'i: papeis errados: principal=% gravacao=%', v_principal, v_gravacao;
  END IF;
  IF (SELECT count(*) FROM public.solicitacoes
       WHERE champions_item_id = 'ffffffff-0000-0000-0000-000000000002') <> 2 THEN
    RAISE EXCEPTION 'i: o item 1 deveria ter exatamente 2 compras (principal e gravacao)';
  END IF;
END
$prova$;