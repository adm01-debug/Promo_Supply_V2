-- Rollback de 20270111110000_orcamento_reserva_na_aprovacao_consumo_no_pagamento.sql
--
-- Volta a regra antiga: a solicitacao pendente reserva e o pedido aprovado consome.
-- Os corpos abaixo sao os que estavam em producao em 31/12/2026 (md5 conferido).
--
-- Recusa se o razao (`budget_transactions`) ja tiver linha: a partir da primeira
-- aprovacao com centro de custo, os saldos saem dele, e desfazer os deixaria sem lastro.
-- Ficam no banco a coluna `budget_transactions.competencia` e o indice: sao aditivos.
--
-- TRANSACAO: sem ela, a recusa aborta so o bloco DO e o psql segue nos DROP.
-- Rode com psql -v ON_ERROR_STOP=1.
begin;

do $guarda$
declare
  v_linhas bigint;
begin
  select count(*) into v_linhas from public.budget_transactions;
  if v_linhas > 0 then
    raise exception 'budget_transactions tem % linha(s): desfazer deixaria os saldos sem lastro. Decida antes.', v_linhas;
  end if;
end
$guarda$;

drop trigger if exists trg_orcamento_solicitacoes on public.solicitacoes;
drop trigger if exists trg_orcamento_pedidos on public.pedidos;
drop trigger if exists trg_orcamento_pagamentos on public.pagamentos;
drop trigger if exists trg_orcamento_saldo_inicial on public.department_budgets;
drop trigger if exists trg_approval_steps_fecha_fluxo on public.approval_steps;

CREATE OR REPLACE FUNCTION public.update_cost_center_budget_totals()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    IF (TG_OP = 'INSERT') THEN
        IF (NEW.type = 'commitment') THEN
            UPDATE public.cost_centers 
            SET committed_amount = committed_amount + NEW.amount
            WHERE id = NEW.cost_center_id;
        ELSIF (NEW.type = 'actual') THEN
            UPDATE public.cost_centers 
            SET used_amount = used_amount + NEW.amount,
                committed_amount = GREATEST(0, committed_amount - NEW.amount)
            WHERE id = NEW.cost_center_id;
        ELSIF (NEW.type = 'release') THEN
            UPDATE public.cost_centers 
            SET committed_amount = GREATEST(0, committed_amount - NEW.amount)
            WHERE id = NEW.cost_center_id;
        ELSIF (NEW.type = 'adjustment') THEN
            UPDATE public.cost_centers 
            SET total_budget = total_budget + NEW.amount
            WHERE id = NEW.cost_center_id;
        END IF;
    END IF;
    RETURN NEW;
END;
$function$

;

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
$function$

;

CREATE OR REPLACE FUNCTION public.guard_solicitacao_exige_orcamento()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_check json;
    v_papel text;
    v_requerido numeric;
    v_old_contado boolean := false;
BEGIN
    IF NEW.cost_center_id IS NULL OR COALESCE(NEW.valor_estimado, 0) <= 0 THEN
        RETURN NEW;
    END IF;

    IF NEW.status IN ('cancelada', 'rejeitada') THEN
        RETURN NEW;
    END IF;

    BEGIN
        v_papel := coalesce(auth.role(), current_user);
    EXCEPTION WHEN others THEN
        v_papel := current_user;
    END;

    IF v_papel = 'service_role' OR v_papel = 'postgres' THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        -- Nada que mexa em orcamento mudou: nao ha o que checar.
        IF NEW.valor_estimado IS NOT DISTINCT FROM OLD.valor_estimado
           AND NEW.cost_center_id IS NOT DISTINCT FROM OLD.cost_center_id
           AND NEW.status IS NOT DISTINCT FROM OLD.status THEN
            RETURN NEW;
        END IF;

        -- O valor antigo ja esta somado no consumo do MESMO centro, a menos que
        -- a solicitacao estivesse em status terminal (nao soma em lugar nenhum).
        v_old_contado := NEW.cost_center_id IS NOT DISTINCT FROM OLD.cost_center_id
                         AND COALESCE(OLD.status, '') NOT IN ('cancelada', 'rejeitada')
                         AND COALESCE(OLD.valor_estimado, 0) > 0;

        v_requerido := COALESCE(NEW.valor_estimado, 0)
                       - CASE WHEN v_old_contado THEN COALESCE(OLD.valor_estimado, 0) ELSE 0 END;

        -- Reduzir valor, ou manter, nunca estoura o teto.
        IF v_requerido <= 0 THEN
            RETURN NEW;
        END IF;
    ELSE
        v_requerido := COALESCE(NEW.valor_estimado, 0);
    END IF;

    v_check := public.check_budget_availability(
        NEW.cost_center_id,
        v_requerido,
        COALESCE(NEW.data_necessidade::date, CURRENT_DATE)
    );

    IF v_check IS NULL OR COALESCE((v_check ->> 'has_budget')::boolean, false) = false THEN
        RETURN NEW;
    END IF;

    IF COALESCE((v_check ->> 'available')::boolean, true) = false THEN
        IF NEW.prioridade = 'urgente' THEN
            RAISE WARNING 'orcamento_insuficiente_auth urgente: solicitacao % passa sem saldo (%)',
                COALESCE(NEW.numero, NEW.id::text), v_check ->> 'message';
            RETURN NEW;
        END IF;

        RAISE EXCEPTION USING
            ERRCODE = 'P0001',
            MESSAGE = 'orcamento_insuficiente: ' || COALESCE(v_check ->> 'message', 'saldo insuficiente no centro de custo');
    END IF;

    RETURN NEW;
END;
$function$

;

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
    v_cc_tenant UUID;
    v_papel TEXT;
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
    SELECT c.name, c.tenant_id INTO v_cc_name, v_cc_tenant
      FROM public.cost_centers c
     WHERE c.id = p_cost_center_id;

    -- FN-11: esta funcao e SECURITY DEFINER (ignora RLS) e tem EXECUTE para
    -- `authenticated`. Sem a checagem abaixo, qualquer usuario logado de
    -- qualquer empresa podia mandar o `p_cost_center_id` de outra e receber de
    -- volta o NOME do centro de custo, o teto, o comprometido e o utilizado.
    -- A guarda so vale para quem vem pela API: escrita de sistema (psql,
    -- migration, cron, service_role) passa, como nos outros guards desta base.
    BEGIN
      v_papel := coalesce(auth.role(), current_user);
    EXCEPTION WHEN others THEN
      v_papel := current_user;
    END;

    IF v_papel IN ('authenticated', 'anon')
       AND v_cc_tenant IS NOT NULL
       AND NOT public.tenant_in_my_group(v_cc_tenant) THEN
      RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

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
$function$

;

CREATE OR REPLACE FUNCTION public.update_budget_on_solicitacao_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_old_retem BOOLEAN := false;
    v_new_retem BOOLEAN := false;
BEGIN
    IF (TG_OP = 'DELETE') THEN
        IF public.solicitacao_retem_orcamento(OLD.id, OLD.status) AND OLD.cost_center_id IS NOT NULL THEN
            UPDATE public.department_budgets
               SET valor_comprometido = GREATEST(0, valor_comprometido - COALESCE(OLD.valor_estimado, 0)),
                   updated_at = now()
             WHERE cost_center_id = OLD.cost_center_id
               AND ano = EXTRACT(YEAR FROM OLD.created_at)
               AND (mes IS NULL OR mes = EXTRACT(MONTH FROM OLD.created_at));
        END IF;
        RETURN OLD;
    END IF;

    IF (TG_OP = 'INSERT') THEN
        IF public.solicitacao_retem_orcamento(NEW.id, NEW.status) AND NEW.cost_center_id IS NOT NULL THEN
            UPDATE public.department_budgets
               SET valor_comprometido = valor_comprometido + COALESCE(NEW.valor_estimado, 0),
                   updated_at = now()
             WHERE cost_center_id = NEW.cost_center_id
               AND ano = EXTRACT(YEAR FROM NEW.created_at)
               AND (mes IS NULL OR mes = EXTRACT(MONTH FROM NEW.created_at));
        END IF;
        RETURN NEW;
    END IF;

    -- UPDATE
    v_old_retem := public.solicitacao_retem_orcamento(OLD.id, OLD.status);
    v_new_retem := public.solicitacao_retem_orcamento(NEW.id, NEW.status);

    IF (OLD.cost_center_id IS DISTINCT FROM NEW.cost_center_id) THEN
        -- Mudou de centro de custo: devolve no antigo e retira no novo.
        IF v_old_retem AND OLD.cost_center_id IS NOT NULL THEN
            UPDATE public.department_budgets
               SET valor_comprometido = GREATEST(0, valor_comprometido - COALESCE(OLD.valor_estimado, 0)),
                   updated_at = now()
             WHERE cost_center_id = OLD.cost_center_id
               AND ano = EXTRACT(YEAR FROM OLD.created_at)
               AND (mes IS NULL OR mes = EXTRACT(MONTH FROM OLD.created_at));
        END IF;
        IF v_new_retem AND NEW.cost_center_id IS NOT NULL THEN
            UPDATE public.department_budgets
               SET valor_comprometido = valor_comprometido + COALESCE(NEW.valor_estimado, 0),
                   updated_at = now()
             WHERE cost_center_id = NEW.cost_center_id
               AND ano = EXTRACT(YEAR FROM NEW.created_at)
               AND (mes IS NULL OR mes = EXTRACT(MONTH FROM NEW.created_at));
        END IF;
    ELSIF (NEW.cost_center_id IS NOT NULL) THEN
        IF v_old_retem AND NOT v_new_retem THEN
            -- Encerrou (concluida, rejeitada, cancelada) ou um pedido assumiu o valor.
            UPDATE public.department_budgets
               SET valor_comprometido = GREATEST(0, valor_comprometido - COALESCE(OLD.valor_estimado, 0)),
                   updated_at = now()
             WHERE cost_center_id = NEW.cost_center_id
               AND ano = EXTRACT(YEAR FROM NEW.created_at)
               AND (mes IS NULL OR mes = EXTRACT(MONTH FROM NEW.created_at));
        ELSIF NOT v_old_retem AND v_new_retem THEN
            -- Reaberta (ex.: rejeitada -> pendente): volta a comprometer.
            UPDATE public.department_budgets
               SET valor_comprometido = valor_comprometido + COALESCE(NEW.valor_estimado, 0),
                   updated_at = now()
             WHERE cost_center_id = NEW.cost_center_id
               AND ano = EXTRACT(YEAR FROM NEW.created_at)
               AND (mes IS NULL OR mes = EXTRACT(MONTH FROM NEW.created_at));
        ELSIF v_old_retem AND v_new_retem
              AND COALESCE(OLD.valor_estimado, 0) IS DISTINCT FROM COALESCE(NEW.valor_estimado, 0) THEN
            -- Ainda retem e o valor mudou: ajusta pelo delta.
            UPDATE public.department_budgets
               SET valor_comprometido = GREATEST(0,
                       valor_comprometido - COALESCE(OLD.valor_estimado, 0) + COALESCE(NEW.valor_estimado, 0)),
                   updated_at = now()
             WHERE cost_center_id = NEW.cost_center_id
               AND ano = EXTRACT(YEAR FROM NEW.created_at)
               AND (mes IS NULL OR mes = EXTRACT(MONTH FROM NEW.created_at));
        END IF;
    END IF;

    RETURN NEW;
END;
$function$

;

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

    -- Quanto do comprometido esta nas maos DESTA solicitacao: zero quando ela ja
    -- encerrou (cancelada/rejeitada/concluida), porque o gatilho da solicitacao
    -- ja devolveu o valor. Serve para os dois lados: o que o pedido tira ao
    -- entrar em gasto e o que ele devolve ao sair.
    IF v_sol_status IS NOT NULL AND v_sol_status NOT IN ('cancelada', 'rejeitada', 'concluida') THEN
        v_devolve_comprometido := COALESCE(v_valor_solicitado, 0);
    END IF;

    IF v_new_gasto AND NOT v_old_gasto THEN
        -- Entrou em gasto: o pedido assume o valor da solicitacao.
        UPDATE public.department_budgets
           SET valor_comprometido = GREATEST(0, valor_comprometido - v_devolve_comprometido),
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
$function$

;

CREATE OR REPLACE FUNCTION public.sync_budget_on_payment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    IF NEW.cost_center_id IS NULL OR NEW.pedido_id IS NOT NULL THEN
        RETURN NEW;
    END IF;

    IF NEW.status = 'pago' AND (OLD.status IS NULL OR OLD.status <> 'pago') THEN
        UPDATE public.department_budgets
           SET valor_utilizado = valor_utilizado + COALESCE(NEW.valor, 0),
               updated_at = now()
         WHERE cost_center_id = NEW.cost_center_id
           AND ano = EXTRACT(YEAR FROM NEW.created_at)
           AND (mes IS NULL OR mes = EXTRACT(MONTH FROM NEW.created_at));

    ELSIF OLD.status = 'pago' AND NEW.status <> 'pago' THEN
        UPDATE public.department_budgets
           SET valor_utilizado = GREATEST(0, valor_utilizado - COALESCE(OLD.valor, 0)),
               updated_at = now()
         WHERE cost_center_id = NEW.cost_center_id
           AND ano = EXTRACT(YEAR FROM OLD.created_at)
           AND (mes IS NULL OR mes = EXTRACT(MONTH FROM OLD.created_at));
    END IF;

    RETURN NEW;
END;
$function$

;

drop function if exists public.orcamento_ao_mudar();
drop function if exists public.orcamento_sincronizar(text, uuid);
drop function if exists public.orcamento_saldo_inicial();
drop function if exists public.orcamento_saldo_do_razao(uuid, int, int);
drop function if exists public.approval_steps_fecha_fluxo();

drop trigger if exists trg_update_budget_on_solicitacao on public.solicitacoes;
create trigger trg_update_budget_on_solicitacao
  after insert or delete or update on public.solicitacoes
  for each row execute function public.update_budget_on_solicitacao_change();

drop trigger if exists trg_pedido_budget_sync on public.pedidos;
create trigger trg_pedido_budget_sync
  after insert or update on public.pedidos
  for each row execute function public.handle_pedido_budget_realization();

drop trigger if exists trg_sync_budget_payment on public.pagamentos;
create trigger trg_sync_budget_payment
  after insert or update of status on public.pagamentos
  for each row execute function public.sync_budget_on_payment();

revoke all on function
  public.update_budget_on_solicitacao_change(),
  public.handle_pedido_budget_realization(),
  public.sync_budget_on_payment()
from public, anon, authenticated;

delete from public.security_definer_baseline
 where function_signature in (
   'public.orcamento_sincronizar(p_tipo text, p_id uuid)',
   'public.orcamento_ao_mudar()',
   'public.approval_steps_fecha_fluxo()');

insert into public.security_definer_baseline
  (schema_name, function_name, function_signature, approved_by, justification)
select 'public', f.nome, 'public.' || f.nome || '()', 'rollback 20270111110000',
       'Gatilho da regra antiga de orcamento, devolvido pelo rollback.'
  from (values ('update_budget_on_solicitacao_change'),
               ('handle_pedido_budget_realization'),
               ('sync_budget_on_payment')) as f(nome)
 where not exists (select 1 from public.security_definer_baseline b
                    where b.function_signature = 'public.' || f.nome || '()');

commit;
