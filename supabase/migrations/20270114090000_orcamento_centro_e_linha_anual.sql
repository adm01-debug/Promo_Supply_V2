-- ---------------------------------------------------------------------------
-- Orcamento: centro e linha anual batem com o razao; o piso lancado a mao fica
--
-- Correcao que veio na PR #1615 escrita DENTRO de 20270111110000, arquivo que ja
-- esta aplicado em producao: mudar arquivo aplicado nao chega ao banco. Por isso a
-- mesma correcao vem aqui, como migration NOVA, e reescreve as funcoes sobre o
-- corpo que o banco tem HOJE (20270111110000 + 20270113090000, que le valor_devido).
--
-- O gatilho de budget_transactions tinha dois corpos no mesmo arquivo da
-- 20270111110000 (o segundo apagava o primeiro). Aqui fica um so: centro = custo do
-- razao no ano + sobra da conversao, linha anual = razao do ano por
-- orcamento_saldo_do_razao, e o piso lancado a mao continua valendo quando nao ha
-- lancamento que o explique.
--
-- O ramo 'pedido' de orcamento_sincronizar NAO volta: nenhum gatilho o chama (o de
-- pedidos concilia a solicitacao) e ele nao existe no corpo que o desfazer devolve.
-- Volta: supabase/rollbacks/20270114090000_revert_orcamento_centro_e_linha_anual.sql
-- Aplicada pelo merge; idempotente; nenhuma linha e apagada.
-- ---------------------------------------------------------------------------

-- 1. Gatilho do razao: centro e linha anual sao reescritos a partir do razao, sem delta.
CREATE OR REPLACE FUNCTION public.update_cost_center_budget_totals()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_res numeric;
  v_sobra numeric := 0;
BEGIN
  IF NEW.type = 'adjustment' THEN
    -- 'adjustment' so mexe no total previsto, nunca nas colunas de reserva/consumo.
    UPDATE public.cost_centers SET total_budget = COALESCE(total_budget, 0) + NEW.amount
     WHERE id = NEW.cost_center_id;
    RETURN NEW;
  END IF;

  UPDATE public.cost_centers c
     SET committed_amount = r.res,
         used_amount = r.con
    FROM (SELECT v.res + v.sobra AS res, v.con
            FROM (SELECT COALESCE(SUM(CASE type WHEN 'commitment' THEN amount WHEN 'release' THEN -amount
                                              WHEN 'actual' THEN -amount ELSE 0 END)
                                  FILTER (WHERE reference_type IS DISTINCT FROM 'saldo_sem_origem'
                                          OR EXTRACT(YEAR FROM competencia) <> EXTRACT(YEAR FROM CURRENT_DATE)), 0) AS res,
                         COALESCE(SUM(amount) FILTER (WHERE type = 'actual'
                                                      AND (reference_type IS DISTINCT FROM 'saldo_sem_origem'
                                                           OR EXTRACT(YEAR FROM competencia) <> EXTRACT(YEAR FROM CURRENT_DATE))), 0) AS con,
                         COALESCE(SUM(CASE type WHEN 'commitment' THEN amount WHEN 'release' THEN -amount
                                               WHEN 'actual' THEN -amount ELSE 0 END)
                                  FILTER (WHERE reference_type = 'saldo_sem_origem'
                                          AND EXTRACT(YEAR FROM competencia) = EXTRACT(YEAR FROM CURRENT_DATE)), 0) AS sobra
                    FROM public.budget_transactions
                   WHERE cost_center_id = NEW.cost_center_id) v) r
   WHERE c.id = NEW.cost_center_id;

  -- A LINHA ANUAL (mes nulo) e' a soma do razao do ano: e' ela que a trava le e
  -- que check_budget_availability usa como teto. Sem isto, cada aprovacao mudava o
  -- razao (1000) e o saldo (0): o gasto nao aparecia em lugar nenhum.
  UPDATE public.department_budgets b
     SET valor_comprometido = r.reservado,
         valor_utilizado = r.consumido,
         updated_at = now()
    FROM public.orcamento_saldo_do_razao(NEW.cost_center_id, EXTRACT(YEAR FROM NEW.competencia)::int, NULL) r
   WHERE b.cost_center_id = NEW.cost_center_id
     AND b.ano = EXTRACT(YEAR FROM NEW.competencia)
     AND b.mes IS NULL;
  -- A linha do MES do lancamento nao e' escrita aqui: a linha mensal e' teto do mes
  -- e o mes do lancamento pode nao ser o mes da aprovacao.
  RETURN NEW;
END;
$function$;

-- A linha mensal nasce so com o que ja esta lancado; a sobra da conversao do ano
-- nao esta' no razao por ano (ela e' so' do ano da migracao).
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
    -- A linha nasce so com o que ja esta lancado; a sobra da conversao do ano
    -- nao esta' no razao por ano (ela e' so' do ano da migracao).
    SELECT NEW.valor_comprometido + COALESCE(SUM(CASE type WHEN 'commitment' THEN amount WHEN 'release' THEN -amount
                                                                 WHEN 'actual' THEN -amount ELSE 0 END), 0),
           NEW.valor_utilizado + COALESCE(SUM(amount) FILTER (WHERE type = 'actual'), 0)
      INTO NEW.valor_comprometido, NEW.valor_utilizado
      FROM public.budget_transactions
     WHERE cost_center_id = NEW.cost_center_id
       AND reference_type = 'saldo_sem_origem'
       AND EXTRACT(YEAR FROM competencia) = NEW.ano
       AND (NEW.mes IS NULL OR EXTRACT(MONTH FROM competencia) = NEW.mes
            OR NEW.mes = EXTRACT(MONTH FROM CURRENT_DATE));
  END IF;
  RETURN NEW;
END;
$function$;

-- 2. Trava: o custo do ano e' o razao do ano (sem a sobra, que so' entra no saldo do
--    centro) e o piso lancado a mao continua valendo.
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
              FROM (SELECT COALESCE(SUM(CASE type WHEN 'commitment' THEN amount WHEN 'release' THEN -amount
                                                  WHEN 'actual' THEN -amount ELSE 0 END), 0) AS reservado,
                           COALESCE(SUM(amount) FILTER (WHERE type = 'actual'), 0) AS consumido
                      FROM public.budget_transactions
                     WHERE cost_center_id = p_cost_center_id
                       AND EXTRACT(YEAR FROM competencia) = v_ano
                       AND reference_type IS DISTINCT FROM 'saldo_sem_origem') s;
            SELECT reservado, consumido INTO v_tot_committed, v_tot_used
              FROM (SELECT COALESCE(SUM(CASE type WHEN 'commitment' THEN amount WHEN 'release' THEN -amount
                                                  WHEN 'actual' THEN -amount ELSE 0 END), 0) AS reservado,
                           COALESCE(SUM(amount) FILTER (WHERE type = 'actual'), 0) AS consumido
                      FROM public.budget_transactions
                     WHERE cost_center_id = p_cost_center_id
                       AND reference_type IS DISTINCT FROM 'saldo_sem_origem') s;

            -- As colunas de cost_centers viram PISO: se alguem as alimentou a mao
            -- com um numero maior, ele vale. Elas acumulam o razao de todos os
            -- anos, entao o que e de outro ano sai do piso.
            v_committed := GREATEST(v_cc_committed - (v_tot_committed - v_calc_committed), v_calc_committed);
            v_used := GREATEST(v_cc_used - (v_tot_used - v_calc_used), v_calc_used);
            -- A sobra da conversao (saldo_sem_origem) nunca entrou nas colunas do
            -- centro: ela so existe no razao do ano e tem de ser somada aqui.
            v_committed := v_committed + COALESCE((SELECT SUM(amount) FROM public.budget_transactions
              WHERE cost_center_id = p_cost_center_id AND type = 'commitment'
                AND reference_type = 'saldo_sem_origem'
                AND EXTRACT(YEAR FROM competencia) = v_ano), 0);
            v_used := v_used + COALESCE((SELECT SUM(amount) FROM public.budget_transactions
              WHERE cost_center_id = p_cost_center_id AND type = 'actual'
                AND reference_type = 'saldo_sem_origem'
                AND EXTRACT(YEAR FROM competencia) = v_ano), 0);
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

-- 3. Conciliacao: corpo de hoje (20270113090000, le valor_devido) sem o ramo 'pedido'.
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

-- 4. Prova: o conserto esta no banco e a conciliacao continua lendo valor_devido.
DO $prova$
BEGIN
  IF position('saldo_sem_origem' IN
       pg_get_functiondef('public.update_cost_center_budget_totals()'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'update_cost_center_budget_totals nao conhece o saldo_sem_origem';
  END IF;
  IF position('COALESCE(p.valor_devido, p.valor_total)' IN
       pg_get_functiondef('public.orcamento_sincronizar(text,uuid)'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'orcamento_sincronizar perdeu a leitura de valor_devido (20270113090000)';
  END IF;
  IF position('saldo_sem_origem' IN
       pg_get_functiondef('public.check_budget_availability(uuid,numeric,date)'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'check_budget_availability nao soma a sobra';
  END IF;
  IF has_function_privilege('authenticated', 'public.orcamento_sincronizar(text,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'orcamento_sincronizar exposta para authenticated';
  END IF;
END $prova$;
