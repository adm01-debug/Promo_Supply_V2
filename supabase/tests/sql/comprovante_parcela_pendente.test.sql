-- Prova: comprovante de parcela `pendente` com a matriz de transicoes REAL ligada.
-- Roda via comprovante_parcela_pendente.sh. Cada bloco levanta excecao se a afirmacao falhar.
CREATE TEMP TABLE _fx (k text PRIMARY KEY, v uuid NOT NULL);
GRANT ALL ON _fx TO PUBLIC;
INSERT INTO _fx SELECT k, gen_random_uuid() FROM unnest(ARRAY[
  't1','comprador','forn','oc1','p1a','p1b','p1c','ev1','ev2','ev3','fin_cp','fin_tr']) k;
CREATE FUNCTION pg_temp.u(p text) RETURNS uuid LANGUAGE sql AS $$ SELECT v FROM _fx WHERE k = p $$;

INSERT INTO public.fornecedores (id) VALUES (pg_temp.u('forn'));
INSERT INTO public.pedidos (id, numero, fornecedor_id, status, comprador_id, tenant_id, valor_total) VALUES
  (pg_temp.u('oc1'), 'OC-P-1', pg_temp.u('forn'), 'aprovado', pg_temp.u('comprador'), pg_temp.u('t1'), 3000);
-- p1a nasce pendente (como em registrar_pedido_pagamento); p1b ja aprovada; p1c cancelada.
INSERT INTO public.pagamentos (id, numero, pedido_id, fornecedor_id, valor, tenant_id, parcela, gatilho, idempotency_key) VALUES
  (pg_temp.u('p1a'), 'PAG-P-1', pg_temp.u('oc1'), pg_temp.u('forn'), 1000, pg_temp.u('t1'), 1, 'entrada',          pg_temp.u('oc1') || ':1'),
  (pg_temp.u('p1b'), 'PAG-P-2', pg_temp.u('oc1'), pg_temp.u('forn'), 1000, pg_temp.u('t1'), 2, 'triagem_aprovada', pg_temp.u('oc1') || ':2'),
  (pg_temp.u('p1c'), 'PAG-P-3', pg_temp.u('oc1'), pg_temp.u('forn'), 1000, pg_temp.u('t1'), 3, 'triagem_aprovada', pg_temp.u('oc1') || ':3');
UPDATE public.pagamentos SET status = 'aprovado'  WHERE id = pg_temp.u('p1b');
UPDATE public.pagamentos SET status = 'cancelado' WHERE id = pg_temp.u('p1c');

CREATE FUNCTION pg_temp.dados(p_parcela int) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object(
    'idempotency_key', 'pagamento.efetuado:' || pg_temp.u('oc1') || ':' || p_parcela,
    'parcela', p_parcela, 'total_parcelas', 3, 'valor', 1000, 'valor_solicitado', 1000,
    'moeda', 'BRL', 'data_pagamento', '2031-01-09', 'meio', 'pix')
$$;
CREATE FUNCTION pg_temp.ids() RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('supply_pedido_compra_id', pg_temp.u('oc1'),
    'finance_conta_pagar_id', pg_temp.u('fin_cp'), 'finance_transferencia_id', pg_temp.u('fin_tr'))
$$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA pg_temp TO PUBLIC;

-- 0. A matriz real esta ligada: pendente -> pago direto continua proibido para qualquer outro caminho.
DO $t$
BEGIN
  BEGIN
    UPDATE public.pagamentos SET status = 'pago' WHERE id = pg_temp.u('p1a');
    RAISE EXCEPTION '0: a matriz de transicoes nao esta ligada nesta prova';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'Transi%' THEN RAISE; END IF;
  END;
END $t$;

SET ROLE service_role;
SELECT set_config('request.jwt.claim.role', 'service_role', false);

-- 1. Parcela pendente: o comprovante entra e a parcela vira paga.
DO $t$
DECLARE r jsonb; pag record;
BEGIN
  r := public.registrar_pagamento_efetuado(pg_temp.u('ev1'), 'finance', now(), pg_temp.ids(), pg_temp.dados(1));
  IF (r ->> 'repetido')::boolean OR r ->> 'comprovante_id' IS NULL THEN RAISE EXCEPTION '1a: %', r; END IF;
  SELECT status, valor_pago, data_pagamento INTO pag FROM public.pagamentos WHERE id = pg_temp.u('p1a');
  IF pag.status <> 'pago' OR pag.valor_pago <> 1000 OR pag.data_pagamento <> DATE '2031-01-09' THEN
    RAISE EXCEPTION '1b: %', row_to_json(pag);
  END IF;
  -- repetido nao regrava
  r := public.registrar_pagamento_efetuado(pg_temp.u('ev1'), 'finance', now(), pg_temp.ids(), pg_temp.dados(1));
  IF NOT (r ->> 'repetido')::boolean THEN RAISE EXCEPTION '1c: %', r; END IF;
END $t$;

-- 2. Parcela ja aprovada: segue virando paga, como antes.
DO $t$
DECLARE r jsonb; s text;
BEGIN
  r := public.registrar_pagamento_efetuado(pg_temp.u('ev2'), 'finance', now(), pg_temp.ids(), pg_temp.dados(2));
  SELECT status INTO s FROM public.pagamentos WHERE id = pg_temp.u('p1b');
  IF s <> 'pago' THEN RAISE EXCEPTION '2: % %', s, r; END IF;
END $t$;

-- 3. Parcela cancelada: o comprovante fica guardado e a parcela NAO sai de cancelado.
DO $t$
DECLARE r jsonb; s text; n int;
BEGIN
  r := public.registrar_pagamento_efetuado(pg_temp.u('ev3'), 'finance', now(), pg_temp.ids(), pg_temp.dados(3));
  SELECT status INTO s FROM public.pagamentos WHERE id = pg_temp.u('p1c');
  SELECT count(*) INTO n FROM public.comprovantes_fornecedor WHERE pagamento_id = pg_temp.u('p1c');
  IF s <> 'cancelado' OR n <> 1 THEN RAISE EXCEPTION '3: % % %', s, n, r; END IF;
END $t$;
RESET ROLE;
