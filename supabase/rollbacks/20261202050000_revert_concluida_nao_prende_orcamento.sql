-- ============================================================================
-- Rollback de 20261202050000_concluida_nao_prende_orcamento.sql
--
-- Restaura as DUAS funcoes exatamente como estavam em producao em 02/12/2026,
-- antes da etapa 092 (corpo lido por pg_get_functiondef; md5 do prosrc:
--   recalculate_department_budgets    57236da92648514c2d8802a1ef17e234
--   handle_pedido_budget_realization  05568b012b36f70fd16d1ad35b37b444).
--
-- ATENCAO: depois disto, solicitacao com status `concluida` e sem nenhum pedido
-- em gasto volta a RESERVAR orcamento indefinidamente -- dinheiro que ninguem
-- vai gastar sai do disponivel do centro de custo. Verificado em Postgres local:
-- o comprometido volta de 20.000 para 100.000 no mesmo cenario.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_pedido_budget_realization()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_sol_id UUID;
    v_cost_center_id UUID;
    v_valor_solicitado NUMERIC;
    v_sol_created_at TIMESTAMPTZ;
    v_sol_status TEXT;
    v_old_gasto BOOLEAN := false;
    v_new_gasto BOOLEAN := false;
    v_devolve_comprometido NUMERIC := 0;
BEGIN
    SELECT s.id, s.cost_center_id, s.valor_estimado, s.created_at, s.status
      INTO v_sol_id, v_cost_center_id, v_valor_solicitado, v_sol_created_at, v_sol_status
      FROM public.solicitacoes s
     WHERE s.id = NEW.solicitacao_id;

    IF v_cost_center_id IS NULL THEN
        RETURN NEW;
    END IF;

    IF (TG_OP = 'UPDATE') THEN
        v_old_gasto := COALESCE(OLD.status = ANY (ARRAY['aprovado', 'enviado', 'em_transito', 'entregue', 'parcial']), false);
    END IF;
    v_new_gasto := COALESCE(NEW.status = ANY (ARRAY['aprovado', 'enviado', 'em_transito', 'entregue', 'parcial']), false);

    -- Solicitacao encerrada sem compra: nao devolve comprometido (ela nao retem mais).
    IF v_sol_status IS NOT NULL AND v_sol_status NOT IN ('cancelada', 'rejeitada') THEN
        v_devolve_comprometido := COALESCE(v_valor_solicitado, 0);
    END IF;

    IF v_new_gasto AND NOT v_old_gasto THEN
        -- Entrou em gasto: o pedido assume o valor da solicitacao.
        UPDATE public.department_budgets
           SET valor_comprometido = GREATEST(0, valor_comprometido - COALESCE(v_valor_solicitado, 0)),
               valor_utilizado = valor_utilizado + COALESCE(NEW.valor_total, 0),
               updated_at = now()
         WHERE cost_center_id = v_cost_center_id
           AND ano = EXTRACT(YEAR FROM v_sol_created_at)
           AND (mes IS NULL OR mes = EXTRACT(MONTH FROM v_sol_created_at));

    ELSIF v_new_gasto AND v_old_gasto
          AND COALESCE(OLD.valor_total, 0) IS DISTINCT FROM COALESCE(NEW.valor_total, 0) THEN
        -- Continua em gasto e o valor do pedido mudou: ajusta so o utilizado pelo delta.
        UPDATE public.department_budgets
           SET valor_utilizado = GREATEST(0, valor_utilizado - COALESCE(OLD.valor_total, 0) + COALESCE(NEW.valor_total, 0)),
               updated_at = now()
         WHERE cost_center_id = v_cost_center_id
           AND ano = EXTRACT(YEAR FROM v_sol_created_at)
           AND (mes IS NULL OR mes = EXTRACT(MONTH FROM v_sol_created_at));

    ELSIF v_old_gasto AND NOT v_new_gasto THEN
        -- Saiu do gasto (cancelado ou devolvido para pendente): devolve o valor.
        UPDATE public.department_budgets
           SET valor_utilizado = GREATEST(0, valor_utilizado - COALESCE(OLD.valor_total, 0)),
               valor_comprometido = valor_comprometido + v_devolve_comprometido,
               updated_at = now()
         WHERE cost_center_id = v_cost_center_id
           AND ano = EXTRACT(YEAR FROM v_sol_created_at)
           AND (mes IS NULL OR mes = EXTRACT(MONTH FROM v_sol_created_at));
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.recalculate_department_budgets(p_cost_center_id uuid DEFAULT NULL::uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_afetadas INTEGER := 0;
    v_puladas INTEGER := 0;
    r RECORD;
    v_comprometido NUMERIC;
    v_utilizado NUMERIC;
    v_tem_fonte BOOLEAN;
BEGIN
    FOR r IN
        SELECT b.id, b.cost_center_id, b.ano, b.mes
          FROM public.department_budgets b
         WHERE p_cost_center_id IS NULL OR b.cost_center_id = p_cost_center_id
    LOOP
        -- Existe alguma linha de origem apontando para este centro de custo?
        -- As três somas abaixo dependem de `cost_center_id`; sem nenhuma fonte,
        -- um resultado 0 nao mede nada e sobrescrever seria perda de dado.
        SELECT EXISTS (
                 SELECT 1 FROM public.solicitacoes s WHERE s.cost_center_id = r.cost_center_id
               )
               OR EXISTS (
                 SELECT 1 FROM public.pagamentos pg WHERE pg.cost_center_id = r.cost_center_id
               )
          INTO v_tem_fonte;

        IF NOT v_tem_fonte THEN
            v_puladas := v_puladas + 1;
            RAISE NOTICE 'recalculate_department_budgets: linha % (centro %, ano %, mes %) PULADA -- nenhuma solicitacao nem pagamento com cost_center_id apontando para este centro de custo; recalcular zeraria o consumo registrado sem medir nada.',
              r.id, r.cost_center_id, r.ano, r.mes;
            CONTINUE;
        END IF;

        SELECT COALESCE(SUM(s.valor_estimado), 0)
          INTO v_comprometido
          FROM public.solicitacoes s
         WHERE s.cost_center_id = r.cost_center_id
           AND s.status NOT IN ('cancelada', 'rejeitada')
           AND NOT EXISTS (
                 SELECT 1 FROM public.pedidos p
                  WHERE p.solicitacao_id = s.id
                    AND p.status IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial')
               )
           AND EXTRACT(YEAR FROM s.created_at) = r.ano
           AND (r.mes IS NULL OR EXTRACT(MONTH FROM s.created_at) = r.mes);

        SELECT COALESCE(SUM(p.valor_total), 0)
          INTO v_utilizado
          FROM public.pedidos p
          JOIN public.solicitacoes s ON s.id = p.solicitacao_id
         WHERE s.cost_center_id = r.cost_center_id
           AND p.status IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial')
           AND EXTRACT(YEAR FROM s.created_at) = r.ano
           AND (r.mes IS NULL OR EXTRACT(MONTH FROM s.created_at) = r.mes);

        v_utilizado := v_utilizado + COALESCE((
            SELECT SUM(pg.valor)
              FROM public.pagamentos pg
             WHERE pg.cost_center_id = r.cost_center_id
               AND pg.pedido_id IS NULL
               AND pg.status = 'pago'
               AND EXTRACT(YEAR FROM pg.created_at) = r.ano
               AND (r.mes IS NULL OR EXTRACT(MONTH FROM pg.created_at) = r.mes)
        ), 0);

        UPDATE public.department_budgets
           SET valor_comprometido = v_comprometido,
               valor_utilizado = v_utilizado,
               updated_at = now()
         WHERE id = r.id;

        v_afetadas := v_afetadas + 1;
    END LOOP;

    IF v_puladas > 0 THEN
        RAISE NOTICE 'recalculate_department_budgets: % linha(s) recalculada(s), % pulada(s) por falta de fonte. Para recalcular de verdade, preencha solicitacoes.cost_center_id / pagamentos.cost_center_id.',
          v_afetadas, v_puladas;
    END IF;

    RETURN v_afetadas;
END;
$function$;
