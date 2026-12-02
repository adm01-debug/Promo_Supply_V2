-- ============================================================================
-- Etapa 092: solicitacao CONCLUIDA sem compra parava de ser reserva de orcamento.
--
-- A regra em producao, medida em 02/12/2026, nas duas funcoes que mexem em
-- `department_budgets.valor_comprometido`, e a mesma:
--
--   NOT IN ('cancelada', 'rejeitada')
--
-- Ou seja: tudo que nao foi cancelado nem rejeitado conta como comprometido --
-- inclusive `concluida`. Uma solicitacao encerrada a mao (useSolicitacoes.ts ou a
-- alteracao em massa de useBulkOperations.ts) sem nenhum pedido em gasto
-- (aprovado, enviado, em_transito, entregue, parcial) segue reservando o dinheiro
-- indefinidamente. Para o negocio: orcamento que ninguem vai gastar fica
-- bloqueado e some do disponivel do centro de custo.
--
-- `pendente` CONTINUA retendo, de proposito: ela ainda pode virar compra. O que
-- muda e so `concluida`, que por definicao nao vira mais nada.
--
-- As duas funcoes mudam JUNTAS porque elas tem de concordar: se o recalculo
-- parasse de contar `concluida` e o gatilho continuasse devolvendo comprometido
-- para ela, o proximo pedido que saisse de gasto re-reservaria o valor de uma
-- solicitacao encerrada, e o recalculo seguinte o tiraria de novo -- o numero
-- ficaria oscilando conforme quem rodasse por ultimo.
--
-- Partiu do corpo DE PRODUCAO, nao do arquivo do repo (que pode estar defasado).
-- md5 do prosrc lido antes da troca:
--   recalculate_department_budgets    57236da92648514c2d8802a1ef17e234
--   handle_pedido_budget_realization  05568b012b36f70fd16d1ad35b37b444
-- Unica alteracao em cada: a lista de status ganha 'concluida'. O resto do corpo
-- segue byte a byte igual, e a prova no fim cobra as duas marcas que NAO podem ser
-- perdidas -- cada uma na funcao onde ela de fato vive (medido em 02/12/2026):
--   recalculate_department_budgets   -> a guarda `v_tem_fonte` de 20261202000000
--   handle_pedido_budget_realization -> os `GREATEST(0, ...)` que impedem
--                                       comprometido/utilizado negativo
-- (`recalculate_department_budgets` NAO tem GREATEST: o fallback com GREATEST de
--  20261201230000 ficou em `check_budget_availability`, que este arquivo nao toca.)
--
-- Impacto medido em producao HOJE: nenhuma linha muda. Existe 1 solicitacao
-- `concluida` e ela TEM pedido em gasto, portanto o `NOT EXISTS` da formula ja a
-- excluia; e `cost_center_id` e NULL nas 296 solicitacoes, entao a formula nao
-- casa com nenhuma. Isto fecha o furo antes de ele custar dinheiro.
--
-- Reversao: supabase/rollbacks/20261202050000_revert_concluida_nao_prende_orcamento.sql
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
    IF v_sol_status IS NOT NULL AND v_sol_status NOT IN ('cancelada', 'rejeitada', 'concluida') THEN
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
           AND s.status NOT IN ('cancelada', 'rejeitada', 'concluida')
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
-- Prova: nenhuma das duas funcoes aceita mais `concluida` como comprometido.
DO $prova$
DECLARE
  v_nome text;
  v_src  text;
BEGIN
  FOREACH v_nome IN ARRAY ARRAY['recalculate_department_budgets', 'handle_pedido_budget_realization'] LOOP
    SELECT p.prosrc INTO v_src
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = v_nome;

    IF v_src IS NULL THEN
      RAISE EXCEPTION 'funcao % nao existe depois do CREATE OR REPLACE', v_nome;
    END IF;
    IF position('''concluida''' in v_src) = 0 THEN
      RAISE EXCEPTION '% nao tem mais a lista de status esperada (concluida ausente)', v_nome;
    END IF;
    IF position('NOT IN (''cancelada'', ''rejeitada'')' in v_src) > 0 THEN
      RAISE EXCEPTION '% ainda tem a lista antiga sem concluida', v_nome;
    END IF;
  END LOOP;

  -- Cada marca na funcao onde ela de fato vive.
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'recalculate_department_budgets'
       AND p.prosrc LIKE '%v_tem_fonte%'
  ) THEN
    RAISE EXCEPTION 'recalculate_department_budgets perdeu a guarda v_tem_fonte de 20261202000000';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'handle_pedido_budget_realization'
       AND p.prosrc LIKE '%GREATEST%'
  ) THEN
    RAISE EXCEPTION 'handle_pedido_budget_realization perdeu os GREATEST que evitam valor negativo';
  END IF;

  RAISE NOTICE 'etapa 092: concluida deixou de prender comprometido nas duas funcoes.';
END $prova$;
