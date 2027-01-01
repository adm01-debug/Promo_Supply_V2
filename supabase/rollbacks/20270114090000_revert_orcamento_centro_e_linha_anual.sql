-- Desfazer da 20270114090000_orcamento_centro_e_linha_anual.sql
-- Devolve a main de 31/12/2026: corpos de update_cost_center_budget_totals e
-- check_budget_availability como estao na 20270111110000; os TRES gatilhos antigos
-- (trg_update_budget_on_solicitacao, trg_pedido_budget_sync, trg_sync_budget_payment)
-- de volta nas tabelas, com o corpo ATIVO que existia em producao (os mesmos corpos
-- do stub do harness, md5 conferido), SECURITY DEFINER e sem EXECUTE para a API --
-- como fez o rollback da 20270111110000; e o inventario volta com eles (na main eles
-- estao no security_definer_baseline). Sai o orcamento_saldo_inicial (a linha anual
-- deixa de existir: o saldo volta a ser a soma das colunas); a sobra saldo_sem_origem
-- sai do razao e e abatida das colunas de centro e linha anual.
-- As funcoes da regra nova (orcamento_ao_mudar, orcamento_sincronizar,
-- orcamento_saldo_do_razao, orcamento_saldo_inicial) nao existiam antes: sao
-- apagadas. O levantamento recalculate_department_budgets continua existindo.
-- Rodar dentro de transacao: em caso de erro nada muda. Em producao, com linhas
-- no razao (budget_transactions), o desfazer deixa os saldos sem lastro: as linhas
-- de movimentacao (commitment/actual de solicitacao/pedido/pagamento) NAO sao
-- apagadas aqui, so a sobra da conversao; decida antes se ha' linhas reais.
\set ON_ERROR_STOP on
begin;

-- 1. O gatilho de budget_transactions volta a somar por coluna (regra antiga)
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

-- 2. O fallback sem linha anual volta a ler as colunas antigas (corpo da main)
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

-- 3. Os 3 gatilhos antigos voltam a existir e a ser os gatilhos das 3 tabelas
drop trigger if exists trg_orcamento_solicitacoes on public.solicitacoes;
drop trigger if exists trg_orcamento_pedidos on public.pedidos;
drop trigger if exists trg_orcamento_pagamentos on public.pagamentos;
drop trigger if exists trg_orcamento_saldo_inicial on public.department_budgets;
drop function if exists public.orcamento_ao_mudar();
drop function if exists public.orcamento_sincronizar(p_tipo text, p_id uuid);
drop function if exists public.orcamento_saldo_inicial();
drop function if exists public.orcamento_saldo_do_razao(uuid, date);
drop function if exists public.orcamento_saldo_do_razao(uuid, text);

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
$function$;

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
$function$;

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
$function$;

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

-- 4. A sobra da conversao sai do razao e das colunas: o razao volta a ser so' o que
-- os documentos explicam. Assim o centro e' o total que ele tinha antes da 140.
create temp table if not exists _desf140 (cc uuid primary key, res numeric, con numeric);
truncate _desf140;
insert into _desf140 (cc, res, con)
select cost_center_id,
       coalesce(sum(amount) filter (where type = 'commitment'), 0),
       coalesce(sum(amount) filter (where type = 'actual'), 0)
  from public.budget_transactions
 where reference_type = 'saldo_sem_origem' and type in ('commitment', 'actual')
 group by cost_center_id;
-- sem a sobra no centro, a regra antiga (soma por coluna) poria o razao de volta;
-- o desfazer nao chama a regra antiga: as colunas ficam zeradas e o razao tem so' o explicado.
delete from public.budget_transactions where reference_type = 'saldo_sem_origem';
update public.cost_centers c
   set committed_amount = greatest(coalesce(c.committed_amount, 0) - d.res, 0),
       used_amount = greatest(coalesce(c.used_amount, 0) - d.con, 0)
  from _desf140 d where d.cc = c.id;
update public.department_budgets b
   set valor_comprometido = greatest(coalesce(b.valor_comprometido, 0) - d.res, 0),
       valor_utilizado = greatest(coalesce(b.valor_utilizado, 0) - d.con, 0)
  from _desf140 d where d.cc = b.cost_center_id and b.mes is null;
drop table if exists _desf140;
revoke all on function public.update_budget_on_solicitacao_change() from public, anon, authenticated;
revoke all on function public.handle_pedido_budget_realization() from public, anon, authenticated;
revoke all on function public.sync_budget_on_payment() from public, anon, authenticated;

-- 5. Inventario SECURITY DEFINER: na main, as 3 funcoes da regra antiga existem com o
-- corpo ATIVO (stub/rollback da 110000) e SEM EXECUTE; elas estao no baseline.
-- Os 3 gatilhos novos saem; os 3 gatilhos antigos voltam ao inventario.
delete from public.security_definer_baseline
 where function_signature in (
   'public.orcamento_sincronizar(p_tipo text, p_id uuid)',
   'public.orcamento_ao_mudar()',
   'public.orcamento_saldo_inicial()');

insert into public.security_definer_baseline
  (schema_name, function_name, function_signature, approved_by, justification)
select 'public', f.nome, f.assinatura, 'rollback 20270114090000', f.motivo
  from (values
    ('update_budget_on_solicitacao_change', 'public.update_budget_on_solicitacao_change()',
     'Gatilho da regra antiga de orcamento, devolvido pelo desfazer; sem EXECUTE para a API.'),
    ('handle_pedido_budget_realization', 'public.handle_pedido_budget_realization()',
     'Gatilho da regra antiga de orcamento, devolvido pelo desfazer; sem EXECUTE para a API.'),
    ('sync_budget_on_payment', 'public.sync_budget_on_payment()',
     'Gatilho da regra antiga de orcamento, devolvido pelo desfazer; sem EXECUTE para a API.')
  ) as f(nome, assinatura, motivo)
 where not exists (select 1 from public.security_definer_baseline b
                    where b.function_signature = f.assinatura);

commit;
