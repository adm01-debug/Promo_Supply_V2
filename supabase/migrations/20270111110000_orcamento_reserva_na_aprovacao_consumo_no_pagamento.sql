-- ---------------------------------------------------------------------------
-- Orcamento: reserva na APROVACAO, consumo no PAGAMENTO (regra do dono, 27/12/2026)
--
-- Antes: a solicitacao pendente ja reservava (update_budget_on_solicitacao_change),
-- o pedido aprovado ja consumia (handle_pedido_budget_realization) e o razao
-- `budget_transactions` nunca recebia linha.
--
-- Agora uma conciliacao (`orcamento_sincronizar`) calcula quanto cada solicitacao
-- (ou pagamento avulso) deve ter reservado e consumido, grava SO a diferenca no
-- razao, e o razao atualiza os saldos:
--   * pendente / em_cotacao: nada;
--   * aprovada / em_andamento: reserva o valor estimado; havendo pedido, o valor
--     dos pedidos menos o que ja foi pago;
--   * concluida: segue reservado o que os pedidos ainda nao tiveram pago;
--   * rejeitada / cancelada: libera; pedido cancelado libera a parte dele (sem
--     nenhum pedido ativo, volta a reservar o valor estimado); o pago continua
--     consumido;
--   * pagamento pago ou parcial: reserva vira consumo.
--
-- So o `valor_estimado` entra na conta: a outra coluna de valor aprovado e
-- gravavel por `authenticated` sem nenhum guard e furaria a trava.
-- Aditiva nos dados: nenhuma linha e apagada. Aplicada pelo merge; idempotente.
-- ---------------------------------------------------------------------------

-- 1. O razao e a fonte dos saldos -------------------------------------------
ALTER TABLE public.budget_transactions
  ADD COLUMN IF NOT EXISTS competencia date NOT NULL DEFAULT CURRENT_DATE;
CREATE INDEX IF NOT EXISTS idx_budget_transactions_ref
  ON public.budget_transactions (reference_type, reference_id);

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

  -- cost_centers acumula TODOS os anos. O saldo de um lancamento e o que ele
  -- deixa disponivel no centro: o do ano mais o que sobrou dos anos anteriores.
  -- Reserva (commitment) soma; pagamento/consumo (actual) tira do disponivel
  -- do ano e tambem do que veio de outros anos? Nao: o valor lancado a mao no
  -- centro soma.
  UPDATE public.cost_centers c
     SET committed_amount = COALESCE(c.committed_amount, 0) + v_res,
         used_amount = COALESCE(c.used_amount, 0) + v_con
   WHERE c.id = NEW.cost_center_id
     AND (EXTRACT(YEAR FROM NEW.competencia) = EXTRACT(YEAR FROM CURRENT_DATE)
          OR NOT EXISTS (SELECT 1 FROM public.department_budgets b
                          WHERE b.cost_center_id = NEW.cost_center_id
                            AND b.ano = EXTRACT(YEAR FROM NEW.competencia)
                            AND b.mes IS NULL));

  -- So a linha DO MES do lancamento.
  UPDATE public.department_budgets
     SET valor_comprometido = valor_comprometido + v_res,
         valor_utilizado = valor_utilizado + v_con,
         updated_at = now()
   WHERE cost_center_id = NEW.cost_center_id
     AND ano = EXTRACT(YEAR FROM NEW.competencia)
     AND mes = EXTRACT(MONTH FROM NEW.competencia);
  RETURN NEW;
END;
$function$;

-- p_ano NULL = todos os anos; p_mes NULL = o ano inteiro.
CREATE OR REPLACE FUNCTION public.orcamento_saldo_do_razao(
  p_cc uuid, p_ano int, p_mes int, OUT reservado numeric, OUT consumido numeric)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(SUM(CASE type WHEN 'commitment' THEN amount WHEN 'release' THEN -amount
                                WHEN 'actual' THEN -amount ELSE 0 END), 0),
         COALESCE(SUM(amount) FILTER (WHERE type = 'actual'), 0)
    FROM public.budget_transactions
   WHERE cost_center_id = p_cc
     AND (p_ano IS NULL OR EXTRACT(YEAR FROM competencia) = p_ano)
     AND (p_mes IS NULL OR EXTRACT(MONTH FROM competencia) = p_mes)
$function$;

-- Linha de orcamento criada DEPOIS dos lancamentos nao pode nascer zerada.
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

DROP TRIGGER IF EXISTS trg_orcamento_saldo_inicial ON public.department_budgets;
CREATE TRIGGER trg_orcamento_saldo_inicial
  BEFORE INSERT ON public.department_budgets
  FOR EACH ROW EXECUTE FUNCTION public.orcamento_saldo_inicial();

-- Recalculo manual passa a ler o razao. A versao antiga voltaria a reservar as
-- pendentes. So mexe em centro que tem lancamento (senao zeraria sem medir nada).
CREATE OR REPLACE FUNCTION public.recalculate_department_budgets(p_cost_center_id uuid DEFAULT NULL::uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_afetadas integer := 0;
BEGIN
  UPDATE public.department_budgets b
     SET (valor_comprometido, valor_utilizado, updated_at) =
         (SELECT r.reservado, r.consumido, now()
            FROM public.orcamento_saldo_do_razao(b.cost_center_id, b.ano, b.mes) r)
   WHERE (p_cost_center_id IS NULL OR b.cost_center_id = p_cost_center_id)
     AND EXISTS (SELECT 1 FROM public.budget_transactions t WHERE t.cost_center_id = b.cost_center_id);
  GET DIAGNOSTICS v_afetadas = ROW_COUNT;
  RETURN v_afetadas;
END;
$function$;

-- 2. Conciliacao idempotente -------------------------------------------------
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
             COALESCE(SUM(GREATEST(p.valor_total - x.baixa, 0)) FILTER (WHERE p.status <> 'cancelado'), 0),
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
  ELSIF p_tipo = 'pedido' THEN
    -- O pedido nao reserva: a reserva e a da solicitacao dele, que ja cobre o
    -- valor. Aqui entra so o consumo, que e a soma das parcelas pagas.
    SELECT so.cost_center_id, pe.created_at::date, pe.numero,
           COALESCE((SELECT SUM(COALESCE(NULLIF(a.valor_pago, 0), a.valor))
                       FROM public.pagamentos a
                      WHERE a.pedido_id = pe.id AND a.status = 'pago'), 0)
      INTO v_cc, v_comp, v_doc, v_con
      FROM public.pedidos pe
      JOIN public.solicitacoes so ON so.id = pe.solicitacao_id
     WHERE pe.id = p_id
       AND so.cost_center_id IS NOT NULL
       AND pe.status <> 'cancelado';
    v_con := COALESCE(v_con, 0);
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

-- 3. Gatilhos que chamam a conciliacao ---------------------------------------
CREATE OR REPLACE FUNCTION public.orcamento_ao_mudar()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_old uuid;  -- solicitacao (pedidos) ou pedido (pagamentos) antes e depois
  v_new uuid;
  v_id uuid;
  v_exige boolean := TG_OP = 'INSERT';  -- a linha passou a pedir saldo?
BEGIN
  IF TG_TABLE_NAME = 'solicitacoes' THEN
    IF TG_OP = 'DELETE' THEN
      PERFORM public.orcamento_sincronizar('solicitacao', OLD.id);
    ELSE
      PERFORM public.orcamento_sincronizar('solicitacao', NEW.id);
      IF TG_OP = 'UPDATE' THEN
        v_exige := OLD.status NOT IN ('aprovada', 'em_andamento')
                   OR NEW.cost_center_id IS DISTINCT FROM OLD.cost_center_id
                   OR COALESCE(NEW.valor_estimado, 0) > COALESCE(OLD.valor_estimado, 0);
        IF NEW.cost_center_id IS DISTINCT FROM OLD.cost_center_id THEN
          -- ganhar ou perder centro muda quem e "avulso"
          PERFORM public.orcamento_sincronizar('pagamento', a.id)
             FROM public.pagamentos a JOIN public.pedidos p ON p.id = a.pedido_id
            WHERE p.solicitacao_id = NEW.id;
        END IF;
      END IF;
      -- Os AFTER de um comando com varias linhas so rodam no fim dele: o guard
      -- BEFORE nao ve a reserva das outras (aprovacao em lote passaria do teto).
      -- Confere de novo com o razao ja gravado.
      IF v_exige AND NEW.status IN ('aprovada', 'em_andamento') AND NEW.cost_center_id IS NOT NULL
         AND NEW.prioridade IS DISTINCT FROM 'urgente'
         AND COALESCE(auth.role(), current_user) NOT IN ('service_role', 'postgres') THEN
        IF NOT (public.check_budget_availability(NEW.cost_center_id, 0, NEW.created_at::date)
                ->> 'available')::boolean THEN
          RAISE EXCEPTION 'orcamento_insuficiente: saldo insuficiente no centro de custo para o conjunto das aprovações';
        END IF;
      END IF;
    END IF;

  ELSIF TG_TABLE_NAME = 'pedidos' THEN
    IF TG_OP <> 'INSERT' THEN v_old := OLD.solicitacao_id; v_id := OLD.id; END IF;
    IF TG_OP <> 'DELETE' THEN v_new := NEW.solicitacao_id; v_id := NEW.id; END IF;
    IF v_old IS NOT NULL THEN
      PERFORM public.orcamento_sincronizar('solicitacao', v_old);
    END IF;
    IF v_new IS DISTINCT FROM v_old THEN
      IF v_new IS NOT NULL THEN
        PERFORM public.orcamento_sincronizar('solicitacao', v_new);
      END IF;
      PERFORM public.orcamento_sincronizar('pagamento', a.id)
         FROM public.pagamentos a WHERE a.pedido_id = v_id;
    END IF;

  ELSE -- pagamentos
    IF TG_OP <> 'INSERT' THEN v_old := OLD.pedido_id; v_id := OLD.id; END IF;
    IF TG_OP <> 'DELETE' THEN v_new := NEW.pedido_id; v_id := NEW.id; END IF;
    PERFORM public.orcamento_sincronizar('solicitacao', x.solicitacao_id)
       FROM (SELECT DISTINCT p.solicitacao_id FROM public.pedidos p
              WHERE p.id IN (v_old, v_new) AND p.solicitacao_id IS NOT NULL) x;
    PERFORM public.orcamento_sincronizar('pagamento', v_id);
  END IF;
  RETURN NULL;
END;
$function$;

DROP TRIGGER IF EXISTS trg_orcamento_solicitacoes ON public.solicitacoes;
CREATE TRIGGER trg_orcamento_solicitacoes
  AFTER INSERT OR UPDATE OR DELETE ON public.solicitacoes
  FOR EACH ROW EXECUTE FUNCTION public.orcamento_ao_mudar();
DROP TRIGGER IF EXISTS trg_orcamento_pedidos ON public.pedidos;
CREATE TRIGGER trg_orcamento_pedidos
  AFTER INSERT OR UPDATE OR DELETE ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.orcamento_ao_mudar();
DROP TRIGGER IF EXISTS trg_orcamento_pagamentos ON public.pagamentos;
CREATE TRIGGER trg_orcamento_pagamentos
  AFTER INSERT OR UPDATE OR DELETE ON public.pagamentos
  FOR EACH ROW EXECUTE FUNCTION public.orcamento_ao_mudar();

-- 4. Trava: muda o QUANTO exigir (pendente nao reserva; a aprovacao confere tudo)
CREATE OR REPLACE FUNCTION public.guard_solicitacao_exige_orcamento()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_check json;
    v_papel text;
    v_val numeric := COALESCE(NEW.valor_estimado, 0);
    v_requerido numeric;
BEGIN
    BEGIN
        v_papel := coalesce(auth.role(), current_user);
    EXCEPTION WHEN others THEN
        v_papel := current_user;
    END;

    -- created_at decide o ano/mes da reserva e da conferencia: quem vem pela API
    -- nao o escolhe (senao jogaria a reserva num periodo sem consumo).
    IF v_papel IN ('authenticated', 'anon') THEN
        IF TG_OP = 'INSERT' THEN NEW.created_at := now(); ELSE NEW.created_at := OLD.created_at; END IF;
    END IF;

    IF NEW.cost_center_id IS NULL OR v_val <= 0 THEN
        RETURN NEW;
    END IF;

    IF NEW.status IN ('cancelada', 'rejeitada', 'concluida') THEN
        RETURN NEW;
    END IF;

    IF v_papel = 'service_role' OR v_papel = 'postgres' THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        v_requerido := v_val;
    ELSIF NEW.cost_center_id IS DISTINCT FROM OLD.cost_center_id
       OR (NEW.status = 'aprovada' AND OLD.status IN ('pendente', 'em_cotacao'))
       OR (NEW.status = 'pendente' AND OLD.status = 'rejeitada') THEN
        v_requerido := v_val;
    ELSIF v_val > COALESCE(OLD.valor_estimado, 0) THEN
        -- So o que ja estava reservado (aprovada/em_andamento) desconta.
        v_requerido := v_val - CASE WHEN OLD.status IN ('aprovada', 'em_andamento')
                                    THEN COALESCE(OLD.valor_estimado, 0) ELSE 0 END;
    ELSE
        RETURN NEW;
    END IF;

    -- Duas aprovacoes ao mesmo tempo nao furam o teto: a segunda espera a primeira.
    PERFORM 1 FROM public.cost_centers WHERE id = NEW.cost_center_id FOR NO KEY UPDATE;

    v_check := public.check_budget_availability(
        NEW.cost_center_id,
        v_requerido,
        COALESCE(NEW.created_at, now())::date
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
$function$;

COMMENT ON FUNCTION public.guard_solicitacao_exige_orcamento() IS
  'Recusa (P0001 orcamento_insuficiente) criar, aprovar, trocar de centro ou aumentar valor_estimado sem saldo. Reserva so na aprovacao. Urgente passa com WARNING; service_role/postgres passam; centro sem orcamento passa.';

-- 5. check_budget_availability: o fallback (sem linha anual) passa a ler o razao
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

-- 6. A ultima etapa fecha o fluxo na MESMA transacao --------------------------
-- O app gravava a etapa e depois o fluxo, ignorando o erro do segundo: sem saldo
-- a etapa ficava aprovada (imutavel) e o fluxo preso em pending. Agora a recusa
-- desfaz tambem a decisao da etapa.
CREATE OR REPLACE FUNCTION public.approval_steps_fecha_fluxo()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.approval_workflows
     SET status = 'approved', updated_at = now()
   WHERE id = NEW.workflow_id
     AND status = 'pending'
     AND NOT EXISTS (SELECT 1 FROM public.approval_steps s
                      WHERE s.workflow_id = NEW.workflow_id
                        AND s.status NOT IN ('approved', 'skipped'));
  RETURN NULL;
END;
$function$;

DROP TRIGGER IF EXISTS trg_approval_steps_fecha_fluxo ON public.approval_steps;
CREATE TRIGGER trg_approval_steps_fecha_fluxo
  AFTER UPDATE OF status ON public.approval_steps
  FOR EACH ROW WHEN (NEW.status = 'approved' AND OLD.status IS DISTINCT FROM 'approved')
  EXECUTE FUNCTION public.approval_steps_fecha_fluxo();

-- 7. Sai a regra antiga ------------------------------------------------------
DROP TRIGGER IF EXISTS trg_update_budget_on_solicitacao ON public.solicitacoes;
DROP TRIGGER IF EXISTS trg_pedido_budget_sync ON public.pedidos;
DROP TRIGGER IF EXISTS trg_sync_budget_payment ON public.pagamentos;

-- Conversao, so na primeira vez: tira o que a regra antiga somou nos orcamentos de
-- centro com fonte e reconcilia pelo razao. A primeira vez se reconhece pelo CORPO da
-- funcao antiga: mais abaixo ela fica vazia, mas continua existindo, e a conversao
-- repetida descontaria de novo as reservas ja gravadas.
DO $conv$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc
                  WHERE oid = to_regprocedure('public.update_budget_on_solicitacao_change()')
                    AND prosrc ~ 'department_budgets') THEN
    RETURN;
  END IF;

  -- O que as colunas tinham ANTES de tirar a regra antiga vira saldo sem origem:
  -- nao veio de documento nenhum, entra no razao como saldo_sem_origem para a coluna
  -- e o razao continuarem batendo. A sobra e a diferenca entre o que a linha anual
  -- tinha e o razao do ano que a regra antiga deixou: primeiro tira-se a foto.
  CREATE TEMP TABLE IF NOT EXISTS conv_foto (cc uuid, res numeric, con numeric, tinha boolean);
  TRUNCATE pg_temp.conv_foto;
  INSERT INTO pg_temp.conv_foto (cc, res, con, tinha)
  SELECT b.cost_center_id, COALESCE(b.valor_comprometido, 0), COALESCE(b.valor_utilizado, 0), true
    FROM public.department_budgets b WHERE b.mes IS NULL;
  -- Centro sem linha anual: nasce com o total previsto no cadastro e marcada como nova.
  INSERT INTO pg_temp.conv_foto (cc, res, con, tinha)
  SELECT c.id, COALESCE(c.total_budget, 0), 0, false
    FROM public.cost_centers c
   WHERE NOT EXISTS (SELECT 1 FROM pg_temp.conv_foto f WHERE f.cc = c.id);
  INSERT INTO public.department_budgets (cost_center_id, tenant_id, valor_total)
  SELECT c.id, c.tenant_id, COALESCE(c.total_budget, 0)
    FROM public.cost_centers c
   WHERE NOT EXISTS (SELECT 1 FROM pg_temp.conv_foto f WHERE f.cc = c.id AND f.tinha);

  PERFORM public.orcamento_sincronizar('solicitacao', id)
     FROM public.solicitacoes WHERE cost_center_id IS NOT NULL;
  -- A conversao sincronizava solicitacao e pagamento, mas nunca o pedido: o
  -- consumo por pedido ficava fora do razao e o saldo nao fechava.
  PERFORM public.orcamento_sincronizar('pedido', pe.id)
     FROM public.pedidos pe JOIN public.solicitacoes so ON so.id = pe.solicitacao_id
    WHERE so.cost_center_id IS NOT NULL AND pe.status <> 'cancelado';
  PERFORM public.orcamento_sincronizar('pagamento', id)
     FROM public.pagamentos a
    WHERE a.cost_center_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM public.pedidos p
                        JOIN public.solicitacoes so ON so.id = p.solicitacao_id
                       WHERE p.id = a.pedido_id AND so.cost_center_id IS NOT NULL);

  -- A sobra e o que a regra antiga somava SOZINHA (saldo que nao veio de
  -- documento nenhum): pendente + avulso pago. No legado a foto 1050/570 fica
  -- com a aprovada 500, o pedido 400 e a sobra 50/70, que entra no ano pelo
  -- lancamento abaixo e fica fora do centro (la o razao dos documentos: 400/100).
  CREATE TEMP TABLE IF NOT EXISTS conv_sobra (cc uuid, res numeric, con numeric);
  TRUNCATE pg_temp.conv_sobra;
  -- Materializada de proposito: no mesmo comando do INSERT a subconsulta sobre
  -- solicitacoes/pedidos/pagamentos lia o estado anterior aos syncs.
  DROP TABLE IF EXISTS pg_temp.conv_doc;
  CREATE TEMP TABLE conv_doc AS
    SELECT s.cost_center_id AS cc,
           COALESCE(SUM(CASE WHEN s.status NOT IN ('aprovada','em_andamento','concluida','rejeitada','cancelada')
                             THEN COALESCE(s.valor_estimado, 0) ELSE 0 END), 0) AS res_pend,
           COALESCE(SUM(CASE WHEN s.status IN ('aprovada','em_andamento','concluida')
                             THEN COALESCE(s.valor_estimado, 0) ELSE 0 END), 0) AS res_aprov
      FROM public.solicitacoes s WHERE s.cost_center_id IS NOT NULL GROUP BY s.cost_center_id;
  ALTER TABLE pg_temp.conv_doc ADD COLUMN con_ped numeric NOT NULL DEFAULT 0, ADD COLUMN con_av numeric NOT NULL DEFAULT 0;
  UPDATE pg_temp.conv_doc d SET con_ped = COALESCE(p.con_ped, 0)
    FROM (SELECT so.cost_center_id AS cc, COALESCE(SUM(COALESCE(pe.valor_total, 0)), 0) AS con_ped
            FROM public.pedidos pe JOIN public.solicitacoes so ON so.id = pe.solicitacao_id
           WHERE pe.status <> 'cancelado' GROUP BY so.cost_center_id) p
   WHERE p.cc = d.cc;
  UPDATE pg_temp.conv_doc d SET con_av = COALESCE(a.con_av, 0)
    FROM (SELECT pa.cost_center_id AS cc, COALESCE(SUM(COALESCE(NULLIF(pa.valor_pago, 0), pa.valor, 0)), 0) AS con_av
            FROM public.pagamentos pa WHERE pa.status = 'pago'
             AND NOT EXISTS (SELECT 1 FROM public.pedidos pe JOIN public.solicitacoes so ON so.id = pe.solicitacao_id
                              WHERE pe.id = pa.pedido_id AND so.cost_center_id IS NOT NULL)
           GROUP BY pa.cost_center_id) a
   WHERE a.cc = d.cc;
  INSERT INTO pg_temp.conv_sobra (cc, res, con)
  SELECT f.cc,
         GREATEST(f.res - COALESCE(d.res_pend, 0), 0),
         GREATEST(f.con - COALESCE(d.con_ped + d.con_av, 0), 0)
    FROM pg_temp.conv_foto f
    LEFT JOIN pg_temp.conv_doc d ON d.cc = f.cc
   WHERE f.tinha;

  -- Saldo sem origem no razao: commitment com a reserva+consumo e actual com o
  -- consumo. A sobra e o que a regra antiga somou sozinha (pendente + pago avulso)
  -- e ficou nas colunas: 50/70 no legado, onde a linha anual tinha 1050/570 e o
  -- razao dos documentos so explica 400/100.
  INSERT INTO public.budget_transactions
    (cost_center_id, type, amount, reference_type, reference_id, description, created_by, tenant_id, competencia)
  SELECT s.cc, v.tipo, v.valor, 'saldo_sem_origem', NULL, 'Sobra', auth.uid(), c.tenant_id,
         make_date(EXTRACT(year FROM CURRENT_DATE)::int, 1, 1)
    FROM pg_temp.conv_sobra s
    JOIN public.cost_centers c ON c.id = s.cc
    CROSS JOIN LATERAL (VALUES (1, 'commitment', s.res + s.con), (2, 'actual', s.con)) v(ord, tipo, valor)
   WHERE v.valor <> 0;

  -- Ultimo passo da conversao: centro e linha anual sao reescritos a partir do razao
  -- do ano (o gatilho pode estar executando a versao antiga durante o INSERT acima,
  -- que soma por delta; aqui o valor passa a ser a soma do razao, sem delta).
  -- Centro sem lancamento que explique as colunas (as do stub) nao e zerado: la o
  -- valor lancado a mao continua sendo o piso do saldo.
  UPDATE public.cost_centers c
     SET committed_amount = COALESCE(r.res, 0), used_amount = COALESCE(r.con, 0)
    FROM (SELECT x.cost_center_id AS cc,
                 SUM(CASE x.type WHEN 'commitment' THEN x.amount WHEN 'release' THEN -x.amount
                                 WHEN 'actual' THEN -x.amount ELSE 0 END) AS res,
                 SUM(x.amount) FILTER (WHERE x.type = 'actual') AS con
            FROM public.budget_transactions x
           WHERE EXTRACT(YEAR FROM x.competencia) = EXTRACT(YEAR FROM CURRENT_DATE)
             AND x.reference_type <> 'saldo_sem_origem'
           GROUP BY x.cost_center_id) r
   WHERE c.id = r.cc
     AND (c.committed_amount IS NULL OR c.used_amount IS NULL
          OR (SELECT count(*) FROM public.budget_transactions z
               WHERE z.cost_center_id = c.id AND z.reference_type IS DISTINCT FROM 'saldo_sem_origem') > 0
          OR (c.committed_amount = 0 AND c.used_amount = 0));
  UPDATE public.department_budgets b
     SET valor_comprometido = COALESCE(r.res, 0), valor_utilizado = COALESCE(r.con, 0), updated_at = now()
    FROM (SELECT x.cost_center_id AS cc,
                 SUM(CASE x.type WHEN 'commitment' THEN x.amount WHEN 'release' THEN -x.amount
                                 WHEN 'actual' THEN -x.amount ELSE 0 END) AS res,
                 SUM(x.amount) FILTER (WHERE x.type = 'actual') AS con
            FROM public.budget_transactions x
           WHERE EXTRACT(YEAR FROM x.competencia) = EXTRACT(YEAR FROM CURRENT_DATE)
           GROUP BY x.cost_center_id) r
   WHERE b.cost_center_id = r.cc AND b.mes IS NULL;

END;
$conv$;

-- As 4 funcoes abaixo deixaram de ser chamadas (os gatilhos que as usavam foram
-- trocados pelos trg_orcamento_* acima), mas NAO sao apagadas: rotina de outro
-- sistema pode chamar e apagar funcao e irreversivel. Ficam sem uso e sem permissao.
-- `orcamento_saldo_do_razao` e `orcamento_saldo_inicial` sao internas: o saldo do
-- orcamento nao vai para quem nao esta logado. `CREATE OR REPLACE` devolve
-- EXECUTE a PUBLIC, entao o corte tem de vir depois da criacao.
REVOKE ALL ON FUNCTION
  public.orcamento_saldo_do_razao(uuid, int, int),
  public.orcamento_saldo_inicial()
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
  public.orcamento_saldo_do_razao(uuid, int, int),
  public.orcamento_saldo_inicial()
TO authenticated, service_role;

REVOKE ALL ON FUNCTION
  public.update_budget_on_solicitacao_change(),
  public.handle_pedido_budget_realization(),
  public.sync_budget_on_payment(),
  public.solicitacao_retem_orcamento(uuid, text)
FROM PUBLIC, anon, authenticated;

-- As 4 funcoes da regra antiga continuam existindo com o mesmo nome e assinatura,
-- mas de corpo vazio: nenhum gatilho as chama (foram trocados pelos trg_orcamento_*)
-- e, se o gatilho antigo ainda estiver ligado em alguma tabela (banco de desenvolvimento
-- ou restauracao que nao criou o gatilho novo), ele nao soma nada em dobro.
-- Nao sao apagadas: apagar funcao e irreversivel e quebra quem ainda aponta para ela.
CREATE OR REPLACE FUNCTION public.update_budget_on_solicitacao_change()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $noop$
BEGIN
  RETURN COALESCE(NEW, OLD);
END
$noop$;

CREATE OR REPLACE FUNCTION public.handle_pedido_budget_realization()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $noop$
BEGIN
  RETURN COALESCE(NEW, OLD);
END
$noop$;

CREATE OR REPLACE FUNCTION public.sync_budget_on_payment()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $noop$
BEGIN
  RETURN COALESCE(NEW, OLD);
END
$noop$;

-- O gatilho de budget_transactions tambem deixa de somar por coluna: quem recalcula
-- e a conciliacao. Sem isso, cada INSERT no razao somava de novo nas colunas antigas
-- (que ja estavam contadas) e o saldo do centro dobrava.
-- Continua SECURITY DEFINER com o nome no security_definer_baseline: esse gatilho
-- pode estar ligado em banco cujo inventario ja o aprovava, e a reescrita nao pode
-- mudar a assinatura do inventario (REVOKE/grants ficam como estao).
-- O corpo antigo ainda escreve em cost_centers e na linha MENSAL; ele roda depois
-- (z_*). A conciliacao roda em a_* e grava a soma nova do razao na linha anual.
CREATE OR REPLACE FUNCTION public.update_cost_center_budget_totals()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $noop$
BEGIN
  IF NEW.type = 'adjustment' THEN
    -- 'adjustment' so mexe no total previsto, nunca nas colunas de reserva/consumo.
    UPDATE public.cost_centers SET total_budget = COALESCE(total_budget, 0) + NEW.amount
     WHERE id = NEW.cost_center_id;
    RETURN NEW;
  END IF;
  -- O razao e a fonte: centro e linha anual passam a ser a soma do razao no ano.
  -- Centro sem documento que explique as colunas (so' sobra da conversao) nao e'
  -- reescrito: o valor lancado a mao ali continua sendo o piso do saldo.
  -- Centro = o que o razao manda (o custo do ano) MAIS o que so sobrou nele fora
  -- do razao: o valor lancado a mao e a sobra da conversao continuam sendo piso.
  UPDATE public.cost_centers c
     SET committed_amount = r.res,
         used_amount = r.con
    FROM (SELECT (CASE WHEN r0.docs > 0 THEN r0.res
                       ELSE GREATEST(COALESCE(bc.committed_amount, 0) + r0.res, 0) END)
              + r0.sobra_res AS res,
                 (CASE WHEN r0.docs > 0 THEN r0.con
                       ELSE GREATEST(COALESCE(bc.used_amount, 0) + r0.con, 0) END)
              + r0.sobra_con AS con
            FROM (SELECT COALESCE(SUM(CASE type WHEN 'commitment' THEN amount WHEN 'release' THEN -amount
                                                  WHEN 'actual' THEN -amount ELSE 0 END), 0) AS res,
                         COALESCE(SUM(amount) FILTER (WHERE type = 'actual'), 0) AS con,
                         COALESCE(SUM(CASE WHEN reference_type IS DISTINCT FROM 'saldo_sem_origem' THEN 1 ELSE 0 END), 0) AS docs,
                         COALESCE(SUM(CASE type WHEN 'commitment' THEN amount WHEN 'release' THEN -amount
                                                WHEN 'actual' THEN -amount ELSE 0 END)
                                  FILTER (WHERE reference_type = 'saldo_sem_origem'), 0) AS sobra_res,
                         COALESCE(SUM(amount) FILTER (WHERE type = 'actual' AND reference_type = 'saldo_sem_origem'), 0) AS sobra_con
                    FROM public.budget_transactions
                   WHERE cost_center_id = NEW.cost_center_id
                     AND EXTRACT(YEAR FROM competencia) = EXTRACT(YEAR FROM CURRENT_DATE)) r0
            LEFT JOIN public.cost_centers bc ON bc.id = NEW.cost_center_id) r
   WHERE c.id = NEW.cost_center_id
     AND EXTRACT(YEAR FROM NEW.competencia) = EXTRACT(YEAR FROM CURRENT_DATE);
  UPDATE public.department_budgets b
     SET valor_comprometido = COALESCE(r.res, 0),
         valor_utilizado = COALESCE(r.con, 0),
         updated_at = now()
    FROM (SELECT COALESCE(SUM(CASE type WHEN 'commitment' THEN amount WHEN 'release' THEN -amount
                                        WHEN 'actual' THEN -amount ELSE 0 END), 0) AS res,
                 COALESCE(SUM(amount) FILTER (WHERE type = 'actual'), 0) AS con
            FROM public.budget_transactions
           WHERE cost_center_id = NEW.cost_center_id
             AND EXTRACT(YEAR FROM competencia) = EXTRACT(YEAR FROM CURRENT_DATE)) r
   WHERE b.cost_center_id = NEW.cost_center_id AND b.mes IS NULL;
  RETURN NEW;
END
$noop$;

-- O gatilho antigo do razao escreve na coluna antiga do centro e na linha mensal;
-- os dois numeros saem do razao na conciliacao. Fora do gatilho (escrita direta no
-- razao) a conciliacao teria de rodar de novo por lancamento e o saldo dobraria.


-- 8. ACL, inventario SECURITY DEFINER e prova ---------------------------------
REVOKE ALL ON FUNCTION
  public.orcamento_sincronizar(text, uuid),
  public.orcamento_ao_mudar(),
  public.approval_steps_fecha_fluxo()
FROM PUBLIC, anon, authenticated;

DELETE FROM public.security_definer_baseline
 WHERE function_signature IN (
   'public.update_budget_on_solicitacao_change()',
   'public.handle_pedido_budget_realization()',
   'public.sync_budget_on_payment()');
-- solicitacao_retem_orcamento nao e apagada (ver acima): continua no inventario.

INSERT INTO public.security_definer_baseline
  (schema_name, function_name, function_signature, approved_by, justification)
SELECT 'public', f.nome, f.assinatura, 'migration 20270111110000', f.motivo
  FROM (VALUES
    ('orcamento_sincronizar', 'public.orcamento_sincronizar(p_tipo text, p_id uuid)',
     'Grava no razao de orcamento, onde authenticated nao insere; sem EXECUTE para a API.'),
    ('orcamento_ao_mudar', 'public.orcamento_ao_mudar()',
     'Gatilho que concilia o orcamento; sem EXECUTE para a API.'),
    ('approval_steps_fecha_fluxo', 'public.approval_steps_fecha_fluxo()',
     'Gatilho que fecha o fluxo na transacao da ultima etapa; sem EXECUTE para a API.')
  ) AS f(nome, assinatura, motivo)
 WHERE NOT EXISTS (SELECT 1 FROM public.security_definer_baseline b
                    WHERE b.function_signature = f.assinatura);

DO $prova$
DECLARE
  v_faltando text;
BEGIN
  SELECT string_agg(e.gatilho, ', ') INTO v_faltando
    FROM (VALUES
      ('trg_orcamento_solicitacoes', 'public.solicitacoes'),
      ('trg_orcamento_pedidos', 'public.pedidos'),
      ('trg_orcamento_pagamentos', 'public.pagamentos'),
      ('trg_orcamento_saldo_inicial', 'public.department_budgets'),
      ('trg_approval_steps_fecha_fluxo', 'public.approval_steps')
    ) AS e(gatilho, tabela)
   WHERE NOT EXISTS (SELECT 1 FROM pg_trigger t
                      WHERE t.tgname = e.gatilho AND t.tgrelid = e.tabela::regclass AND NOT t.tgisinternal);
  IF v_faltando IS NOT NULL THEN
    RAISE EXCEPTION 'orcamento: gatilho ausente: %', v_faltando;
  END IF;

  -- A regra antiga nao pode estar ATIVA: nenhum gatilho das 3 antigas pode existir
  -- (aqui estava a dupla contagem) e nenhuma das 3 pode ter corpo que altera saldo.
  IF EXISTS (SELECT 1 FROM pg_trigger
              WHERE tgname IN ('trg_update_budget_on_solicitacao', 'trg_pedido_budget_sync',
                               'trg_sync_budget_payment')) THEN
    RAISE EXCEPTION 'orcamento: ainda ha gatilho da regra antiga (contaria em dobro)';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_proc p
              WHERE p.pronamespace = 'public'::regnamespace
                AND p.proname IN ('update_budget_on_solicitacao_change',
                                  'handle_pedido_budget_realization',
                                  'sync_budget_on_payment')
                AND p.prosrc !~ 'RETURN COALESCE\(NEW, OLD\)') THEN
    RAISE EXCEPTION 'orcamento: funcao da regra antiga ainda mexe no saldo (contaria em dobro)';
  END IF;

  IF has_function_privilege('authenticated', 'public.orcamento_sincronizar(text,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'orcamento: authenticated nao pode executar a conciliacao';
  END IF;

  -- os saldos saem do razao: ninguem da API pode escrever nele
  IF EXISTS (SELECT 1 FROM pg_policies
              WHERE schemaname = 'public' AND tablename = 'budget_transactions'
                AND permissive = 'PERMISSIVE' AND cmd <> 'SELECT') THEN
    RAISE EXCEPTION 'orcamento: ha policy de escrita em budget_transactions';
  END IF;

  IF position('valor_aprovado' IN pg_get_functiondef('public.guard_solicitacao_exige_orcamento()'::regprocedure)) > 0
     OR position('valor_aprovado' IN pg_get_functiondef('public.orcamento_sincronizar(text,uuid)'::regprocedure)) > 0 THEN
    RAISE EXCEPTION 'orcamento: trava/conciliacao nao podem confiar em coluna gravavel pelo usuario';
  END IF;
END
$prova$;
