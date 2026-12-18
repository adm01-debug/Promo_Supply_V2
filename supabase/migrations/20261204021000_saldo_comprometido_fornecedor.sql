-- Credito comprometido do fornecedor passa a valer a divida real dele.
--
-- Causa medida em producao (lmypcdfsrgfftzhxawao, 02/12/2026), no corpo entao vigente de
-- public.recalculate_saldo_comprometido(uuid) (migration 20260315151013, linhas 7-34),
-- chamada pelos gatilhos trg_update_saldo_on_pedido e trg_update_saldo_on_pagamento:
--
-- 1) A soma dos pedidos filtrava status IN ('pendente','aprovado','enviado','em_transito').
--    O recebimento NAO exige pagamento nenhum: recebimentoHelpers.ts:114-118 grava
--    'entregue' ou 'parcial' no pedido, e os dois caiam fora da lista. Resultado: a divida
--    saia do comprometido no ato do recebimento e liberava limite de credito.
--    Medido: 24 pedidos 'entregue', R$ 206.630,00, NENHUM com linha em pagamentos, fora da
--    conta; os 8 fornecedores com movimento estavam subdimensionados em R$ 153.960,00 no
--    total. Quem consome isso e o alerta de credito (SupplierAlertsPanel.tsx:73-83, dispara
--    em 80% do limite), que portanto deixava de avisar.
--
-- 2) A segunda parcela somava os pagamentos em aberto SEM olhar pagamentos.pedido_id. Um
--    pagamento de um pedido que ainda estava na lista de status abertos era somado em cima
--    do valor_total do mesmo pedido: a mesma divida contada duas vezes. Medido: pedido
--    PED-2026-3002 (Brindex, 'aprovado', R$ 11.400,00) + pagamento PAG-2026-4002
--    ('atrasado', R$ 11.400,00, pedido_id do mesmo pedido) = R$ 22.800,00 comprometidos
--    para uma divida de R$ 11.400,00.
--
-- Regra aplicada: a divida de um pedido nao cancelado e o valor_total dele, abatido SO pelo
-- que foi efetivamente liquidado nos pagamentos daquele pedido. Status de pedido nao abate
-- nada. Pagamento vinculado a pedido nunca soma, so abate (e a liquidacao do mesmo documento),
-- e por isso nao ha como contar a mesma divida duas vezes. Pagamento sem pedido (avulso)
-- entra pelo residual em aberto.
-- 'pago' conta como liquidacao integral do valor do pagamento porque e isso que o sistema
-- grava (src/lib/creditoFornecedor.ts:43-45: valor_pago >= valor_total => status 'pago');
-- ha 2 linhas em producao com status 'pago' e valor_pago = 0,00 por esse caminho.
--
-- Esta migration NAO corrige dado existente: nenhum UPDATE em fornecedores.saldo_comprometido
-- e disparado aqui. Os valores gravados hoje continuam como estao ate que um pedido ou
-- pagamento do fornecedor seja tocado (gatilho) ou que o dono mande reconciliar.
--
-- Idempotente: CREATE OR REPLACE, pode rodar mais de uma vez.

CREATE OR REPLACE FUNCTION public.recalculate_saldo_comprometido(p_fornecedor_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_saldo numeric;
BEGIN
  -- Pedidos nao cancelados, abatidos pelo que foi liquidado em pagamentos do proprio pedido.
  -- Sem filtro por status de pedido: mercadoria recebida e nao paga continua divida.
  SELECT COALESCE(SUM(GREATEST(p.valor_total - COALESCE(liq.liquidado, 0), 0)), 0)
    INTO v_saldo
    FROM public.pedidos p
    LEFT JOIN (
      SELECT pg.pedido_id,
             SUM(CASE WHEN pg.status = 'pago' THEN pg.valor
                      ELSE COALESCE(pg.valor_pago, 0) END) AS liquidado
        FROM public.pagamentos pg
       WHERE pg.pedido_id IS NOT NULL
         AND pg.status <> 'cancelado'
       GROUP BY pg.pedido_id
    ) liq ON liq.pedido_id = p.id
   WHERE p.fornecedor_id = p_fornecedor_id
     AND p.status <> 'cancelado';

  -- Pagamentos avulsos (sem pedido) ainda em aberto. Pagamento COM pedido_id nao entra
  -- aqui: a divida dele ja esta no valor_total do pedido, e somar os dois era o
  -- contado-duas-vezes.
  v_saldo := v_saldo + COALESCE((
    SELECT SUM(GREATEST(pg.valor - COALESCE(pg.valor_pago, 0), 0))
      FROM public.pagamentos pg
     WHERE pg.fornecedor_id = p_fornecedor_id
       AND pg.pedido_id IS NULL
       AND pg.status NOT IN ('pago', 'cancelado')
  ), 0);

  UPDATE public.fornecedores
  SET saldo_comprometido = v_saldo, updated_at = now()
  WHERE id = p_fornecedor_id;

  RETURN v_saldo;
END;
$function$;

COMMENT ON FUNCTION public.recalculate_saldo_comprometido(uuid) IS
  'Credito comprometido do fornecedor = soma dos pedidos nao cancelados menos o liquidado em pagamentos de cada pedido, mais pagamentos avulsos em aberto. Recebimento (entregue/parcial) nao libera limite e pagamento vinculado a pedido nao soma em cima dele.';

DO $prova$
DECLARE
  v_fonte text;
  v_fake uuid := '00000000-0000-0000-0000-000000000000';
  v_retorno numeric;
  v_gatilhos integer;
BEGIN
  SELECT p.prosrc INTO v_fonte
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.oid = 'public.recalculate_saldo_comprometido(uuid)'::regprocedure;

  IF v_fonte IS NULL THEN
    RAISE EXCEPTION 'prova falhou: public.recalculate_saldo_comprometido(uuid) nao existe depois da migration';
  END IF;

  -- Invariante 1: a soma dos pedidos nao pode voltar a filtrar a lista de status abertos,
  -- que era o que fazia o recebimento liberar credito.
  IF v_fonte LIKE '%''enviado''%' OR v_fonte LIKE '%''em_transito''%' THEN
    RAISE EXCEPTION 'prova falhou: corpo ainda filtra pedidos pela lista de status abertos (recebimento voltaria a liberar credito)';
  END IF;

  -- Invariante 2: pagamento vinculado a pedido nao pode somar junto do pedido.
  IF v_fonte NOT LIKE '%pg.pedido_id IS NULL%' THEN
    RAISE EXCEPTION 'prova falhou: a parcela de pagamentos nao esta restrita a avulsos (pedido_id IS NULL); a mesma divida contaria duas vezes';
  END IF;

  -- Invariante 3: o corpo executa de verdade contra o schema real. plpgsql so analisa os
  -- SQL do corpo na primeira execucao, entao CREATE OR REPLACE sozinho nao prova nada.
  -- Fornecedor inexistente: le tudo, o UPDATE nao casa nenhuma linha e nada e gravado.
  IF EXISTS (SELECT 1 FROM public.fornecedores WHERE id = v_fake) THEN
    RAISE EXCEPTION 'prova falhou: o uuid sentinela % existe em fornecedores; a prova gravaria dado real', v_fake;
  END IF;

  SELECT public.recalculate_saldo_comprometido(v_fake) INTO v_retorno;

  IF v_retorno IS DISTINCT FROM 0 THEN
    RAISE EXCEPTION 'prova falhou: fornecedor inexistente devolveu % em vez de 0', v_retorno;
  END IF;

  -- Invariante 4: os dois gatilhos que alimentam o campo continuam ligados na funcao.
  SELECT count(*) INTO v_gatilhos
    FROM pg_trigger t
   WHERE NOT t.tgisinternal
     AND t.tgname IN ('trg_update_saldo_on_pedido', 'trg_update_saldo_on_pagamento')
     AND t.tgrelid IN ('public.pedidos'::regclass, 'public.pagamentos'::regclass);

  IF v_gatilhos <> 2 THEN
    RAISE EXCEPTION 'prova falhou: esperados 2 gatilhos de saldo em pedidos/pagamentos, encontrados %', v_gatilhos;
  END IF;
END;
$prova$;
