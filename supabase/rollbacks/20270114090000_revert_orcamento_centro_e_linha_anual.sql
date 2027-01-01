-- Rollback de 20270114090000_orcamento_centro_e_linha_anual.sql
--
-- Devolve os corpos que o banco tinha antes desta migration: os da 20270111110000
-- (gatilho do razao somando por delta, linha anual por delta, trava lendo
-- orcamento_saldo_do_razao) e o orcamento_sincronizar da 20270113090000, que
-- continua lendo `valor_devido`. Nada e apagado: sao CREATE OR REPLACE.
-- Rode com psql -v ON_ERROR_STOP=1.
begin;

CREATE OR REPLACE FUNCTION public.update_cost_center_budget_totals()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$

DECLARE
  v_res numeric := CASE NEW.type WHEN 'commitment' THEN NEW.amount WHEN 'release' THEN -NEW.amount
                                 WHEN 'actual' THEN -NEW.amount ELSE 0 END;
  v_con numeric := CASE WHEN NEW.type = 'actual' THEN NEW.amount ELSE 0 END;
BEGIN
  IF NEW.type = 'adjustment' THEN
    UPDATE public.cost_centers SET total_budget = COALESCE(total_budget, 0) + NEW.amount
     WHERE id = NEW.cost_center_id;
    RETURN NEW;
  END IF;

  UPDATE public.cost_centers
     SET committed_amount = COALESCE(committed_amount, 0) + v_res,
         used_amount = COALESCE(used_amount, 0) + v_con
   WHERE id = NEW.cost_center_id;

  UPDATE public.department_budgets
     SET valor_comprometido = valor_comprometido + v_res,
         valor_utilizado = valor_utilizado + v_con,
         updated_at = now()
   WHERE cost_center_id = NEW.cost_center_id
     AND ano = EXTRACT(YEAR FROM NEW.competencia)
     AND (mes IS NULL OR mes = EXTRACT(MONTH FROM NEW.competencia));
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.orcamento_saldo_inicial()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$

BEGIN
  IF NEW.cost_center_id IS NOT NULL THEN
    SELECT NEW.valor_comprometido + r.reservado, NEW.valor_utilizado + r.consumido
      INTO NEW.valor_comprometido, NEW.valor_utilizado
      FROM public.orcamento_saldo_do_razao(NEW.cost_center_id, NEW.ano, NEW.mes) r;
  END IF;
  RETURN NEW;
END;
$function$;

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
    v_tot_committed NUMERIC;
    v_tot_used NUMERIC;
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

            SELECT reservado, consumido INTO v_calc_committed, v_calc_used
              FROM public.orcamento_saldo_do_razao(p_cost_center_id, v_ano, NULL);
            SELECT reservado, consumido INTO v_tot_committed, v_tot_used
              FROM public.orcamento_saldo_do_razao(p_cost_center_id, NULL, NULL);

            -- As colunas de cost_centers viram PISO: se alguem as alimentou a mao
            -- com um numero maior, ele vale. Elas acumulam o razao de todos os
            -- anos, entao o que e de outro ano sai do piso.
            v_committed := GREATEST(v_cc_committed - (v_tot_committed - v_calc_committed), v_calc_committed);
            v_used := GREATEST(v_cc_used - (v_tot_used - v_calc_used), v_calc_used);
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

CREATE OR REPLACE FUNCTION public.orcamento_sincronizar(p_tipo text, p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$

DECLARE
  s public.solicitacoes%ROWTYPE;
  r record;
  v_cc uuid;
  v_comp date;
  v_doc text;
  v_res numeric := 0;
  v_con numeric := 0;
  v_aberto numeric := 0;
  v_pedidos integer := 0;
  v_du numeric;
  v_dr numeric;
BEGIN
  IF p_tipo = 'solicitacao' THEN
    -- Trava a linha: duas conciliacoes da mesma solicitacao serializam aqui.
    SELECT * INTO s FROM public.solicitacoes WHERE id = p_id FOR NO KEY UPDATE;
    IF FOUND AND s.cost_center_id IS NOT NULL THEN
      v_cc := s.cost_center_id;
      v_comp := s.created_at::date;
      v_doc := s.numero;

      SELECT count(*) FILTER (WHERE p.status <> 'cancelado'),
             COALESCE(SUM(GREATEST(COALESCE(p.valor_devido, p.valor_total) - x.baixa, 0)) FILTER (WHERE p.status <> 'cancelado'), 0),
             COALESCE(SUM(x.pago), 0)
        INTO v_pedidos, v_aberto, v_con
        FROM public.pedidos p
        CROSS JOIN LATERAL (
          -- baixa: quanto da reserva a parcela libera (paga = inteira);
          -- pago: quanto vira consumo (o que o Finance transferiu).
          SELECT COALESCE(SUM(CASE WHEN a.status = 'pago' THEN GREATEST(a.valor, COALESCE(a.valor_pago, 0))
                                   ELSE COALESCE(a.valor_pago, 0) END), 0) AS baixa,
                 COALESCE(SUM(CASE WHEN a.status = 'pago' THEN COALESCE(NULLIF(a.valor_pago, 0), a.valor)
                                   ELSE COALESCE(a.valor_pago, 0) END), 0) AS pago
            FROM public.pagamentos a
           WHERE a.pedido_id = p.id
        ) x
       WHERE p.solicitacao_id = s.id;

      IF s.status IN ('aprovada', 'em_andamento') AND v_pedidos = 0 THEN
        v_res := GREATEST(COALESCE(s.valor_estimado, 0) - v_con, 0);
      ELSIF s.status IN ('aprovada', 'em_andamento', 'concluida') THEN
        v_res := v_aberto;
      END IF;
    END IF;
  ELSE
    -- Pagamento sem solicitacao com centro de custo: consome no centro dele.
    SELECT a.cost_center_id, a.created_at::date, a.numero,
           CASE WHEN a.status = 'pago' THEN COALESCE(NULLIF(a.valor_pago, 0), a.valor)
                ELSE COALESCE(a.valor_pago, 0) END
      INTO v_cc, v_comp, v_doc, v_con
      FROM public.pagamentos a
     WHERE a.id = p_id
       AND NOT EXISTS (SELECT 1 FROM public.pedidos p
                         JOIN public.solicitacoes so ON so.id = p.solicitacao_id
                        WHERE p.id = a.pedido_id AND so.cost_center_id IS NOT NULL);
    v_con := COALESCE(v_con, 0);
  END IF;

  -- Alvo x o que o razao ja tem, por centro e competencia (centro trocado zera o antigo).
  FOR r IN
    SELECT t.cc, t.comp, SUM(t.ar) AS alvo_res, SUM(t.ac) AS alvo_con,
           SUM(t.hr) AS tem_res, SUM(t.hc) AS tem_con
      FROM (
        SELECT v_cc AS cc, v_comp AS comp, v_res AS ar, v_con AS ac, 0::numeric AS hr, 0::numeric AS hc
         WHERE v_cc IS NOT NULL
        UNION ALL
        SELECT b.cost_center_id, b.competencia, 0, 0,
               CASE b.type WHEN 'commitment' THEN b.amount WHEN 'release' THEN -b.amount
                           WHEN 'actual' THEN -b.amount ELSE 0 END,
               CASE WHEN b.type = 'actual' THEN b.amount ELSE 0 END
          FROM public.budget_transactions b
         WHERE b.reference_type = p_tipo AND b.reference_id = p_id
      ) t
     GROUP BY t.cc, t.comp
  LOOP
    v_du := r.alvo_con - r.tem_con;
    -- o lancamento 'actual' ja tira v_du da reserva
    v_dr := r.alvo_res - (r.tem_res - v_du);
    INSERT INTO public.budget_transactions
      (cost_center_id, type, amount, reference_type, reference_id, description, created_by, tenant_id, competencia)
    SELECT r.cc, v.tipo, v.valor, p_tipo, p_id, rtrim(v.rotulo || ' ' || COALESCE(v_doc, '')),
           auth.uid(), c.tenant_id, r.comp
      FROM (VALUES
             (1, CASE WHEN v_dr > 0 THEN 'commitment' ELSE 'release' END, abs(v_dr),
                 CASE WHEN v_dr > 0 THEN 'Reserva' ELSE 'Liberação' END),
             (2, 'actual', v_du, CASE WHEN v_du > 0 THEN 'Pagamento' ELSE 'Estorno' END)
           ) AS v(ord, tipo, valor, rotulo)
      JOIN public.cost_centers c ON c.id = r.cc
     WHERE v.valor <> 0
     ORDER BY v.ord;
  END LOOP;
END;
$function$;

commit;
