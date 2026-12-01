-- ============================================================================
-- QA-090: a trava de orçamento libera gasto em dois casos.
--
-- CASO 1 — centro de custo sem linha anual em `department_budgets`.
-- O fallback lê `cost_centers.total_budget/committed_amount/used_amount`. Só que
-- o consumo é mantido pelos gatilhos em `department_budgets`, NÃO nessas
-- colunas: elas ficam em zero enquanto a compra acontece. Resultado: para esses
-- centros de custo (a própria migration de origem cita Logística, Marketing e RH
-- em produção), `budget_available` = `total_budget` sempre, e a trava aprova
-- qualquer valor até o teto, quantas vezes forem pedidas.
--
-- Correção: o fallback passa a CALCULAR comprometido e utilizado com as mesmas
-- fórmulas de `public.recalculate_department_budgets()` — que é a definição
-- canônica do consumo neste sistema:
--   comprometido = SUM(solicitacoes.valor_estimado) do ano, fora de
--                  cancelada/rejeitada, sem pedido já materializado;
--   utilizado    = SUM(pedidos.valor_total) de pedido materializado do ano
--                  + SUM(pagamentos.valor) pagos sem pedido (avulsos) do ano.
-- As colunas de `cost_centers` seguem valendo apenas como PISO, para o caso de
-- elas terem sido alimentadas à mão: o consumo considerado é o MAIOR dos dois,
-- porque subestimar consumo é o defeito que este arquivo fecha.
--
-- CASO 2 — teto mensal ignorado.
-- A consulta principal filtra `b.mes IS NULL`, ou seja, só a linha ANUAL. Uma
-- linha mensal do mês de `p_data` não limitava nada, embora o modelo tenha
-- `department_budgets.mes` justamente para isso. Agora, quando existe linha
-- mensal do mês, o disponível é o MENOR entre o anual e o mensal — teto é teto,
-- e o mais restritivo manda. Sem linha mensal, o comportamento é idêntico ao de
-- hoje (nenhum risco para os dados atuais).
--
-- O que este arquivo NÃO faz, de propósito: continuar liberando quando o centro
-- de custo não tem orçamento nenhum (`total <= 0` -> `available: true,
-- has_budget: false`). Virar isso em recusa pararia compra de todo centro de
-- custo sem orçamento cadastrado, o que é decisão de negócio do dono, não de
-- engenharia. A barreira no servidor (gatilho em `solicitacoes`) e a regra do
-- 'urgente' (`useSolicitacoes.ts:214-217`) seguem como decisão do dono — ver
-- etapa-091 em docs/auditoria-revalidacao-2026-11-29.md.
--
-- Assinatura, STABLE, SECURITY DEFINER, search_path e grants inalterados.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.check_budget_availability(p_cost_center_id uuid, p_valor numeric, p_data date DEFAULT CURRENT_DATE)
 RETURNS json
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_ano INTEGER := EXTRACT(YEAR FROM COALESCE(p_data, CURRENT_DATE))::INTEGER;
    v_mes INTEGER := EXTRACT(MONTH FROM COALESCE(p_data, CURRENT_DATE))::INTEGER;
    v_cc_name TEXT;
    v_total NUMERIC;
    v_committed NUMERIC;
    v_used NUMERIC;
    v_available NUMERIC;
    v_source TEXT;
    v_valor NUMERIC := COALESCE(p_valor, 0);
    v_cc_total NUMERIC;
    v_cc_committed NUMERIC;
    v_cc_used NUMERIC;
    v_calc_committed NUMERIC;
    v_calc_used NUMERIC;
    v_mes_total NUMERIC;
    v_mes_committed NUMERIC;
    v_mes_used NUMERIC;
    v_mes_available NUMERIC;
    v_tem_mes BOOLEAN := false;
BEGIN
    SELECT c.name INTO v_cc_name
      FROM public.cost_centers c
     WHERE c.id = p_cost_center_id;

    -- Fonte principal: orcamento anual do centro de custo (o que os gatilhos alimentam).
    SELECT COALESCE(b.valor_total, 0), COALESCE(b.valor_comprometido, 0), COALESCE(b.valor_utilizado, 0)
      INTO v_total, v_committed, v_used
      FROM public.department_budgets b
     WHERE b.cost_center_id = p_cost_center_id
       AND b.ano = v_ano
       AND b.mes IS NULL
     ORDER BY b.updated_at DESC
     LIMIT 1;

    IF FOUND THEN
        v_source := 'department_budgets_ano';
    ELSE
        -- Fallback: centro de custo sem linha anual (cadastro antigo).
        SELECT COALESCE(c.total_budget, 0), COALESCE(c.committed_amount, 0), COALESCE(c.used_amount, 0)
          INTO v_cc_total, v_cc_committed, v_cc_used
          FROM public.cost_centers c
         WHERE c.id = p_cost_center_id;

        IF FOUND THEN
            v_source := 'cost_centers';
            v_total := v_cc_total;

            -- QA-090 caso 1: nenhum gatilho alimenta committed_amount/used_amount
            -- de cost_centers, entao o consumo e calculado aqui com as mesmas
            -- formulas de recalculate_department_budgets().
            SELECT COALESCE(SUM(s.valor_estimado), 0)
              INTO v_calc_committed
              FROM public.solicitacoes s
             WHERE s.cost_center_id = p_cost_center_id
               AND s.status NOT IN ('cancelada', 'rejeitada')
               AND NOT EXISTS (
                     SELECT 1 FROM public.pedidos p
                      WHERE p.solicitacao_id = s.id
                        AND p.status IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial')
                   )
               AND EXTRACT(YEAR FROM s.created_at) = v_ano;

            SELECT COALESCE(SUM(p.valor_total), 0)
              INTO v_calc_used
              FROM public.pedidos p
              JOIN public.solicitacoes s ON s.id = p.solicitacao_id
             WHERE s.cost_center_id = p_cost_center_id
               AND p.status IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial')
               AND EXTRACT(YEAR FROM s.created_at) = v_ano;

            v_calc_used := v_calc_used + COALESCE((
                SELECT SUM(pg.valor)
                  FROM public.pagamentos pg
                 WHERE pg.cost_center_id = p_cost_center_id
                   AND pg.pedido_id IS NULL
                   AND pg.status = 'pago'
                   AND EXTRACT(YEAR FROM pg.created_at) = v_ano
            ), 0);

            -- As colunas de cost_centers viram PISO: se alguem as alimentou a
            -- mao com um numero maior, ele vale. Subestimar consumo e o defeito.
            v_committed := GREATEST(v_cc_committed, v_calc_committed);
            v_used := GREATEST(v_cc_used, v_calc_used);
        ELSE
            v_source := 'sem_orcamento';
            v_total := 0; v_committed := 0; v_used := 0;
        END IF;
    END IF;

    v_available := v_total - (v_committed + v_used);

    -- QA-090 caso 2: linha mensal do mes de p_data e TETO. Vale o mais restritivo.
    SELECT COALESCE(b.valor_total, 0), COALESCE(b.valor_comprometido, 0), COALESCE(b.valor_utilizado, 0)
      INTO v_mes_total, v_mes_committed, v_mes_used
      FROM public.department_budgets b
     WHERE b.cost_center_id = p_cost_center_id
       AND b.ano = v_ano
       AND b.mes = v_mes
     ORDER BY b.updated_at DESC
     LIMIT 1;

    IF FOUND THEN
        v_tem_mes := true;
        v_mes_available := v_mes_total - (v_mes_committed + v_mes_used);
        IF v_total <= 0 THEN
            -- Sem teto anual, o mensal e o unico teto que existe.
            v_total := v_mes_total;
            v_available := v_mes_available;
            v_source := v_source || '+mes';
        ELSIF v_mes_available < v_available THEN
            v_available := v_mes_available;
            v_source := v_source || '+mes';
        END IF;
    END IF;

    IF v_total <= 0 THEN
        RETURN json_build_object(
            'available', true,
            'has_budget', false,
            'budget_total', v_total,
            'budget_available', v_available,
            'message', 'Centro de custo sem orçamento cadastrado' ||
                       COALESCE(' para ' || v_cc_name, '') || '; solicitação liberada sem trava orçamentária.',
            'budget_source', v_source,
            'budget_year', v_ano
        );
    END IF;

    IF v_available >= v_valor THEN
        RETURN json_build_object(
            'available', true,
            'has_budget', true,
            'budget_total', v_total,
            'budget_available', v_available,
            'message', 'Saldo disponível no centro de custo ' || COALESCE(v_cc_name, ''),
            'budget_source', v_source,
            'budget_year', v_ano
        );
    ELSE
        RETURN json_build_object(
            'available', false,
            'has_budget', true,
            'budget_total', v_total,
            'budget_available', v_available,
            'message', 'Saldo insuficiente no centro de custo ' || COALESCE(v_cc_name, '') ||
                       CASE WHEN v_tem_mes THEN ' (teto do mês ' || v_mes || ' aplicado)' ELSE '' END ||
                       '. Disponível: ' || v_available,
            'budget_source', v_source,
            'budget_year', v_ano
        );
    END IF;
END;
$function$;

COMMENT ON FUNCTION public.check_budget_availability(uuid, numeric, date) IS
  'QA-090: consumo do fallback de cost_centers e calculado (as colunas committed_amount/used_amount nao sao alimentadas por gatilho nenhum) e a linha mensal de department_budgets passa a valer como teto.';
