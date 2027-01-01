-- Desfazer da 20270114090000_orcamento_centro_e_linha_anual.sql
-- Devolve os corpos da main (update_cost_center_budget_totals, check_budget_availability),
-- os 3 gatilhos antigos (update_budget_on_solicitacao_change, handle_pedido_budget_realization,
-- sync_budget_on_payment), tira a linha anual orcamento_saldo_inicial e tira a sobra
-- saldo_sem_origem do razao e do centro. O levantamento (orcamento_saldo_do_razao,
-- orcamento_ao_mudar, orcamento_sincronizar) e o recalculate_department_budgets
-- continuam existindo; nao sao apagados.
-- Rodar dentro de transacao: em caso de erro nada muda.
\set ON_ERROR_STOP on
begin;

-- 1. O gatilho de budget_transactions volta a somar por coluna (regra antiga)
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

-- 3. Os 3 gatilhos antigos voltam a existir e a ser os gatilhos das 3 tabelas
drop trigger if exists trg_orcamento_solicitacoes on public.solicitacoes;
drop trigger if exists trg_orcamento_pedidos on public.pedidos;
drop trigger if exists trg_orcamento_pagamentos on public.pagamentos;
drop trigger if exists trg_orcamento_saldo_inicial on public.department_budgets;

create or replace function public.update_budget_on_solicitacao_change()
returns trigger language plpgsql security definer set search_path to 'public'
as $function$
begin
  return new;
end;
$function$;

create or replace function public.handle_pedido_budget_realization()
returns trigger language plpgsql security definer set search_path to 'public'
as $function$
begin
  return new;
end;
$function$;

create or replace function public.sync_budget_on_payment()
returns trigger language plpgsql security definer set search_path to 'public'
as $function$
begin
  return new;
end;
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

-- 5. Inventario SECURITY DEFINER: o que a 140 tirou volta; o que ela criou sai
delete from public.security_definer_baseline
 where function_signature in (
   'public.orcamento_sincronizar(p_tipo text, p_id uuid)',
   'public.orcamento_ao_mudar()',
   'public.orcamento_saldo_inicial()');
insert into public.security_definer_baseline
  (schema_name, function_name, function_signature, approved_by, justification)
select 'public', f.nome, 'public.' || f.nome || '()', 'rollback 20270114090000',
       'Gatilho da regra antiga de orcamento, devolvido pelo rollback.'
  from (values ('update_budget_on_solicitacao_change'),
               ('handle_pedido_budget_realization'),
               ('sync_budget_on_payment')) as f(nome)
 where not exists (select 1 from public.security_definer_baseline b
                    where b.function_signature = 'public.' || f.nome || '()');

commit;
