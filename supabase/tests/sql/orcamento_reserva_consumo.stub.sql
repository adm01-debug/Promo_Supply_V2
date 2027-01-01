-- Stub da prova orcamento_reserva_consumo: so o que a migration toca.
-- Funcoes e gatilhos abaixo de "REAIS DE PRODUCAO" sao copia de
-- pg_get_functiondef / pg_get_triggerdef do projeto lmypcdfsrgfftzhxawao em
-- 27/12/2026 (regra ANTIGA de orcamento inclusive, para a conversao ser real).

CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT (NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role' $$;
GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
-- mesmo default do projeto: tabela e funcao nova nascem abertas para a API
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO authenticated, service_role;

CREATE TYPE public.app_role AS ENUM ('admin', 'coordinator', 'buyer', 'finance', 'viewer');
CREATE TABLE public.tenants (id uuid PRIMARY KEY, organization_id uuid, created_at timestamptz DEFAULT now());
CREATE TABLE public.profiles (user_id uuid PRIMARY KEY, current_organization_id uuid);
CREATE TABLE public.user_roles (user_id uuid, role public.app_role);
CREATE TABLE public.cost_centers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, tenant_id uuid NOT NULL,
  total_budget numeric DEFAULT 0, committed_amount numeric DEFAULT 0, used_amount numeric DEFAULT 0);
CREATE TABLE public.department_budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cost_center_id uuid REFERENCES public.cost_centers(id) ON DELETE RESTRICT,
  tenant_id uuid, ano int NOT NULL DEFAULT EXTRACT(YEAR FROM CURRENT_DATE), mes int,
  valor_total numeric NOT NULL DEFAULT 0, valor_comprometido numeric NOT NULL DEFAULT 0,
  valor_utilizado numeric NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.budget_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cost_center_id uuid REFERENCES public.cost_centers(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type = ANY (ARRAY['commitment', 'actual', 'release', 'adjustment'])),
  amount numeric NOT NULL, reference_type text, reference_id uuid, description text,
  created_by uuid REFERENCES auth.users(id), created_at timestamptz DEFAULT now(), tenant_id uuid NOT NULL);
CREATE TABLE public.solicitacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), numero text NOT NULL DEFAULT 'SOL', titulo text,
  status text NOT NULL DEFAULT 'pendente', prioridade text NOT NULL DEFAULT 'media',
  valor_estimado numeric, valor_aprovado numeric, solicitante_id uuid, aprovador_id uuid, tenant_id uuid, organization_id uuid,
  cost_center_id uuid REFERENCES public.cost_centers(id) ON DELETE RESTRICT,
  quantidade int NOT NULL DEFAULT 1, quantidade_compra int,
  data_necessidade date, data_aprovacao timestamptz, data_conclusao timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.pedidos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), numero text NOT NULL DEFAULT 'PED',
  solicitacao_id uuid REFERENCES public.solicitacoes(id) ON DELETE RESTRICT,
  fornecedor_id uuid, tenant_id uuid, valor_total numeric NOT NULL, status text NOT NULL DEFAULT 'pendente',
  producao_inicio_em timestamptz, producao_inicio_origem text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.pagamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), numero text NOT NULL DEFAULT 'PAG',
  pedido_id uuid REFERENCES public.pedidos(id) ON DELETE RESTRICT, fornecedor_id uuid, tenant_id uuid,
  cost_center_id uuid REFERENCES public.cost_centers(id) ON DELETE RESTRICT,
  valor numeric NOT NULL, valor_pago numeric DEFAULT 0, status text NOT NULL DEFAULT 'pendente',
  data_pagamento date, data_agendamento date, aprovador_id uuid, data_aprovacao timestamptz,
  comprovante_url text, idempotency_key text, parcela smallint, gatilho text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.approval_rules (id uuid PRIMARY KEY, aprovadores jsonb);
CREATE TABLE public.approval_delegations (
  delegante_id uuid, delegado_id uuid, ativo boolean, data_inicio timestamptz, data_fim timestamptz);
CREATE TABLE public.approval_workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), rule_id uuid REFERENCES public.approval_rules(id),
  solicitacao_id uuid REFERENCES public.solicitacoes(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending', valor numeric NOT NULL DEFAULT 0,
  etapa_atual int NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.approval_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id uuid NOT NULL REFERENCES public.approval_workflows(id) ON DELETE CASCADE,
  etapa int NOT NULL DEFAULT 1, aprovador_id uuid, aprovador_efetivo_id uuid,
  delegacao_id uuid, prazo_limite timestamptz, tenant_id uuid,
  status text NOT NULL DEFAULT 'pending', comentario text, decidido_em timestamptz);
CREATE TABLE public.cotacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  solicitacao_id uuid REFERENCES public.solicitacoes(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'recebida', selecionada boolean DEFAULT false, justificativa_selecao text);
CREATE TABLE public.security_definer_baseline (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), schema_name text NOT NULL, function_name text NOT NULL,
  function_signature text NOT NULL UNIQUE, approved_by text, approved_at timestamptz, justification text);
CREATE TABLE public.evento_inbox (
  evento_id uuid PRIMARY KEY, tipo text, origem text, ocorrido_em timestamptz, ids jsonb, dados jsonb,
  processado_em timestamptz);
CREATE TABLE public.comprovantes_fornecedor (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid, pedido_id uuid, pagamento_id uuid,
  fornecedor_id uuid, evento_id uuid, chave_idempotencia text UNIQUE, parcela smallint,
  total_parcelas smallint, valor numeric, valor_solicitado numeric, data_pagamento date, meio text,
  pago_em timestamptz, finance_conta_pagar_id uuid, finance_transferencia_id uuid,
  envio_status text DEFAULT 'aguardando_arquivo', arquivo_caminho text);
CREATE FUNCTION public.supply_processar_evento_tarefas(uuid, text, text, jsonb) RETURNS void
  LANGUAGE sql AS 'SELECT';

-- ===================== REAIS DE PRODUCAO =====================
CREATE OR REPLACE FUNCTION public.auto_transition_solicitacao_on_cotacao_approval()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status = 'aprovada' AND OLD.status IS DISTINCT FROM 'aprovada' AND NEW.solicitacao_id IS NOT NULL THEN
    UPDATE public.solicitacoes s
    SET status = 'aprovada', updated_at = now()
    WHERE s.id = NEW.solicitacao_id
      AND s.status IN ('pendente', 'em_cotacao')
      AND NOT EXISTS (
        SELECT 1
        FROM public.approval_workflows w
        WHERE w.solicitacao_id = s.id
          AND w.status <> 'approved'
      );
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.auto_transition_solicitacao_on_pedido_created()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.solicitacao_id IS NOT NULL THEN
    UPDATE public.solicitacoes
    SET status = 'em_andamento', updated_at = now()
    WHERE id = NEW.solicitacao_id
    AND status = 'aprovada';
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.auto_transition_solicitacao_on_workflow_approved()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status = 'approved'
     AND OLD.status IS DISTINCT FROM 'approved'
     AND NEW.solicitacao_id IS NOT NULL THEN
    UPDATE public.solicitacoes
    SET status = 'aprovada', updated_at = now()
    WHERE id = NEW.solicitacao_id
      AND status IN ('pendente', 'em_cotacao');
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

CREATE OR REPLACE FUNCTION public.get_user_grupo_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT current_organization_id FROM public.profiles WHERE user_id = auth.uid() LIMIT 1;
$function$
;

CREATE OR REPLACE FUNCTION public.guard_pagamento_supply_so_pede()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  -- Mesmo calculo do auth.role() de producao, sem depender da versao dele.
  v_papel text := COALESCE(
    NULLIF(current_setting('request.jwt.claim.role', true), ''),
    NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );
  c_msg constant text := 'Aprovar, agendar e pagar fornecedor é do Financeiro (Promo Finance). O Supply só pede o pagamento.';
BEGIN
  -- So sessao de usuario e barrada. service_role (recebedor do Finance) e
  -- sessao sem JWT (cron, migration, gatilho de sistema) passam.
  IF v_papel NOT IN ('authenticated', 'anon') THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF OLD.idempotency_key IS NOT NULL THEN
      RAISE EXCEPTION 'Parcela % já pedida ao Financeiro não pode ser excluída pelo Supply.', OLD.idempotency_key
        USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status IS DISTINCT FROM 'pendente'
       OR COALESCE(NEW.valor_pago, 0) <> 0
       OR NEW.data_pagamento IS NOT NULL
       OR NEW.aprovador_id IS NOT NULL
       OR NEW.data_aprovacao IS NOT NULL
       OR NEW.data_agendamento IS NOT NULL
       OR NEW.comprovante_url IS NOT NULL THEN
      RAISE EXCEPTION '%', c_msg USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE
  IF OLD.idempotency_key IS NOT NULL
     AND (to_jsonb(NEW) - 'updated_at') IS DISTINCT FROM (to_jsonb(OLD) - 'updated_at') THEN
    RAISE EXCEPTION 'Parcela % já pedida ao Financeiro: só o Financeiro altera.', OLD.idempotency_key
      USING ERRCODE = '42501';
  END IF;

  IF (NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('aprovado', 'agendado', 'pago', 'parcial'))
     OR NEW.valor_pago IS DISTINCT FROM OLD.valor_pago
     OR NEW.data_pagamento IS DISTINCT FROM OLD.data_pagamento
     OR NEW.aprovador_id IS DISTINCT FROM OLD.aprovador_id
     OR NEW.data_aprovacao IS DISTINCT FROM OLD.data_aprovacao
     OR NEW.data_agendamento IS DISTINCT FROM OLD.data_agendamento
     OR NEW.comprovante_url IS DISTINCT FROM OLD.comprovante_url THEN
    RAISE EXCEPTION '%', c_msg USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.guard_pedido_exige_solicitacao_aprovada()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_status TEXT;
  v_papel  TEXT;
BEGIN
  IF NEW.solicitacao_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- auth.role() le request.jwt.claims. A definicao oficial do Supabase protege o
  -- cast com nullif, mas se ela for substituida por uma versao que estoura sem
  -- JWT, um erro aqui bloquearia TODA escrita em pedidos. O bloco abaixo cai em
  -- current_user nesse caso -- que para requisicao da API ainda e
  -- 'authenticated', entao a checagem continua valendo onde importa.
  BEGIN
    v_papel := coalesce(auth.role(), current_user);
  EXCEPTION WHEN others THEN
    v_papel := current_user;
  END;

  -- Escrita de sistema (psql, migration, cron, service_role) passa; usuario que
  -- vem pela API (authenticated/anon) e verificado.
  IF v_papel NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  SELECT s.status INTO v_status
  FROM public.solicitacoes s
  WHERE s.id = NEW.solicitacao_id;

  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Solicitacao % nao encontrada para a ordem de compra', NEW.solicitacao_id
      USING ERRCODE = '23503';
  END IF;

  IF v_status NOT IN ('aprovada', 'em_andamento') THEN
    RAISE EXCEPTION 'Ordem de compra exige solicitacao aprovada (solicitacao % esta em %)',
      NEW.solicitacao_id, v_status
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.guard_solicitacao_escrita()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Sistema (postgres/service_role, funções SECURITY DEFINER), admin e coordinator passam.
  IF current_user NOT IN ('authenticated', 'anon')
     OR public.has_role(auth.uid(), 'admin'::app_role)
     OR public.has_role(auth.uid(), 'coordinator'::app_role) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status IS DISTINCT FROM 'pendente' THEN
      RAISE EXCEPTION 'Solicitação deve ser criada como pendente (recebido: %)', NEW.status USING ERRCODE = '42501';
    END IF;
    IF NEW.organization_id IS NOT NULL AND NEW.organization_id IS DISTINCT FROM public.get_user_grupo_id() THEN
      RAISE EXCEPTION 'Organização da solicitação não é a do usuário' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE: fora da própria solicitação ainda não aprovada, só o status pode mudar.
  IF NOT (OLD.solicitante_id = auth.uid() AND OLD.status IN ('pendente', 'rejeitada'))
     AND (to_jsonb(NEW) - ARRAY['status', 'updated_at']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status', 'updated_at']) THEN
    RAISE EXCEPTION 'Sem permissão para alterar esta solicitação' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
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

CREATE OR REPLACE FUNCTION public.guard_workflow_status_legitimo()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_papel TEXT;
  v_pendentes INTEGER;
  v_rejeitadas INTEGER;
  v_aprovadas INTEGER;
BEGIN
  -- `current_user` dentro de SECURITY DEFINER e sempre o dono da funcao, nunca
  -- quem chamou: sem ler o papel do JWT o guard nunca dispararia (foi o defeito
  -- de 20261201210000). Leitura em bloco proprio porque sem JWT isto estoura.
  BEGIN
    v_papel := coalesce(auth.role(), current_user);
  EXCEPTION WHEN others THEN
    v_papel := current_user;
  END;

  IF v_papel NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  -- 3. Valor e solicitacao sao imutaveis.
  IF NEW.solicitacao_id IS DISTINCT FROM OLD.solicitacao_id THEN
    RAISE EXCEPTION 'A solicitacao de um fluxo de aprovacao nao pode ser trocada'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.valor IS DISTINCT FROM OLD.valor THEN
    RAISE EXCEPTION 'O valor de um fluxo de aprovacao nao pode ser alterado (mudaria a alcada aplicada)'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  SELECT
    count(*) FILTER (WHERE s.status = 'pending'),
    count(*) FILTER (WHERE s.status = 'rejected'),
    count(*) FILTER (WHERE s.status = 'approved')
    INTO v_pendentes, v_rejeitadas, v_aprovadas
  FROM public.approval_steps s
  WHERE s.workflow_id = NEW.id;

  -- 1. Aprovar exige nenhuma etapa pendente, nenhuma rejeitada e ao menos uma
  --    aprovada (fluxo sem etapa nao aprova ninguem).
  IF NEW.status = 'approved' THEN
    IF v_pendentes > 0 THEN
      RAISE EXCEPTION 'Fluxo nao pode ser aprovado: ainda ha % etapa(s) pendente(s)', v_pendentes
        USING ERRCODE = '42501';
    END IF;
    IF v_rejeitadas > 0 THEN
      RAISE EXCEPTION 'Fluxo nao pode ser aprovado: ha % etapa(s) rejeitada(s)', v_rejeitadas
        USING ERRCODE = '42501';
    END IF;
    IF v_aprovadas = 0 THEN
      RAISE EXCEPTION 'Fluxo nao pode ser aprovado: nenhuma etapa de aprovacao foi aprovada'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  -- 2. Rejeitar exige uma etapa rejeitada de fato.
  IF NEW.status = 'rejected' AND v_rejeitadas = 0 THEN
    RAISE EXCEPTION 'Fluxo nao pode ser rejeitado: nenhuma etapa foi rejeitada'
      USING ERRCODE = '42501';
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

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT CASE
    WHEN _user_id IS DISTINCT FROM auth.uid()
     AND COALESCE(NULLIF(current_setting('role', true), ''), 'none')
         NOT IN ('none', 'postgres', 'service_role', 'supabase_admin')
      THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.user_roles
      WHERE user_id = _user_id
        AND role = _role
    )
  END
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

CREATE OR REPLACE FUNCTION public.registrar_pagamento_efetuado(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
DECLARE
  c_prefixo constant text := 'pagamento.efetuado:';
  v_ped record;
  v_pag record;
  v_comp record;
  v_id uuid;
  v_chave text := p_dados ->> 'idempotency_key';
  v_parcela_chave text;
BEGIN
  -- 1a trava: o mesmo evento_id nunca e processado 2x.
  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados, processado_em)
  VALUES (p_evento_id, 'pagamento.efetuado', p_origem, p_ocorrido_em,
          COALESCE(p_ids, '{}'::jsonb), COALESCE(p_dados, '{}'::jsonb), now())
  ON CONFLICT (evento_id) DO NOTHING;
  IF NOT FOUND THEN
    SELECT c.* INTO v_comp FROM public.comprovantes_fornecedor c WHERE c.evento_id = p_evento_id;
    RETURN jsonb_build_object(
      'repetido', true,
      'comprovante_id', v_comp.id, 'pedido_id', v_comp.pedido_id, 'tenant_id', v_comp.tenant_id,
      'envio_status', v_comp.envio_status, 'arquivo_pendente', v_comp.id IS NOT NULL AND v_comp.arquivo_caminho IS NULL
    );
  END IF;

  SELECT p.id, p.tenant_id, p.fornecedor_id, p.status INTO v_ped
    FROM public.pedidos p WHERE p.id = (p_ids ->> 'supply_pedido_compra_id')::uuid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'pedido_desconhecido: OC % nao existe no Supply.', p_ids ->> 'supply_pedido_compra_id'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_chave IS NULL OR left(v_chave, length(c_prefixo)) <> c_prefixo THEN
    RAISE EXCEPTION 'parcela_desconhecida: idempotency_key fora do padrao pagamento.efetuado:<parcela>.'
      USING ERRCODE = 'P0002';
  END IF;
  v_parcela_chave := substr(v_chave, length(c_prefixo) + 1);

  SELECT g.id, g.parcela, g.gatilho, g.status INTO v_pag
    FROM public.pagamentos g
   WHERE g.pedido_id = v_ped.id AND g.idempotency_key = v_parcela_chave;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'parcela_desconhecida: a OC % nao tem a parcela %.', v_ped.id, v_parcela_chave
      USING ERRCODE = 'P0002';
  END IF;
  IF (p_ids ->> 'supply_pagamento_id') IS NOT NULL AND (p_ids ->> 'supply_pagamento_id')::uuid <> v_pag.id THEN
    RAISE EXCEPTION 'pagamento_divergente: supply_pagamento_id nao e o da parcela %.', v_parcela_chave
      USING ERRCODE = '22023';
  END IF;
  IF (p_dados ->> 'parcela')::int <> v_pag.parcela THEN
    RAISE EXCEPTION 'pagamento_divergente: parcela do evento difere da parcela % da OC.', v_parcela_chave
      USING ERRCODE = '22023';
  END IF;

  -- 2a trava: um comprovante por parcela, mesmo que cheguem 2 eventos diferentes.
  INSERT INTO public.comprovantes_fornecedor (
    tenant_id, pedido_id, pagamento_id, fornecedor_id, evento_id, chave_idempotencia,
    parcela, total_parcelas, valor, valor_solicitado, data_pagamento, meio, pago_em,
    finance_conta_pagar_id, finance_transferencia_id
  ) VALUES (
    v_ped.tenant_id, v_ped.id, v_pag.id, v_ped.fornecedor_id, p_evento_id, v_chave,
    (p_dados ->> 'parcela')::smallint, (p_dados ->> 'total_parcelas')::smallint,
    (p_dados ->> 'valor')::numeric, (p_dados ->> 'valor_solicitado')::numeric,
    (p_dados ->> 'data_pagamento')::date, p_dados ->> 'meio', p_ocorrido_em,
    (p_ids ->> 'finance_conta_pagar_id')::uuid, (p_ids ->> 'finance_transferencia_id')::uuid
  )
  ON CONFLICT (chave_idempotencia) DO NOTHING
  RETURNING id INTO v_id;

  UPDATE public.evento_inbox SET processado_em = now() WHERE evento_id = p_evento_id;

  IF v_id IS NULL THEN
    SELECT c.* INTO v_comp FROM public.comprovantes_fornecedor c WHERE c.chave_idempotencia = v_chave;
    RETURN jsonb_build_object(
      'repetido', true, 'motivo', 'mesma_parcela',
      'comprovante_id', v_comp.id, 'pedido_id', v_comp.pedido_id, 'tenant_id', v_comp.tenant_id,
      'envio_status', v_comp.envio_status, 'arquivo_pendente', v_comp.arquivo_caminho IS NULL
    );
  END IF;

  -- A parcela vira paga com o que o Finance efetivamente transferiu.
  -- A matriz de transicoes (`validate_pagamento_status_transition`) nao aceita pendente -> pago,
  -- e a parcela de entrada nasce `pendente` e ninguem a aprova no Supply antes de o Financeiro
  -- pagar. Sem este passo o UPDATE abaixo levantava "Transicao de status invalida", o
  -- comprovante era recusado e o evento morria na fila. O Financeiro ja pagou: a parcela passa
  -- por `aprovado` na mesma transacao.
  UPDATE public.pagamentos SET status = 'aprovado' WHERE id = v_pag.id AND status = 'pendente';

  UPDATE public.pagamentos
     SET status = 'pago',
         valor_pago = (p_dados ->> 'valor')::numeric,
         data_pagamento = (p_dados ->> 'data_pagamento')::date
   WHERE id = v_pag.id AND status IN ('pendente', 'aprovado', 'agendado', 'atrasado', 'parcial');

  -- B5: pago antes (entrada confirmada com a OC ainda nao despachada) -> o prazo de
  -- producao conta da confirmacao do pagamento. O primeiro marco vale.
  IF v_pag.gatilho = 'entrada' AND v_ped.status IN ('pendente', 'aprovado') THEN
    UPDATE public.pedidos
       SET producao_inicio_em = p_ocorrido_em, producao_inicio_origem = 'pagamento_confirmado'
     WHERE id = v_ped.id AND producao_inicio_em IS NULL;
  END IF;

  -- E076 (R-02): o pagamento confirmado abre a tarefa "Enviar comprovante ao
  -- fornecedor pelo Zapp (uma vez)" no quadro Compras. Best-effort: o pagamento
  -- ja foi gravado; falha na ponte vira aviso e nao desfaz o comprovante.
  BEGIN
    PERFORM public.supply_processar_evento_tarefas(
      p_evento_id, 'pagamento.efetuado', p_origem,
      coalesce(p_dados, '{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
        'pedido_id', v_ped.id, 'compra_id', v_ped.id,
        'pagamento_id', v_pag.id, 'parcela', v_pag.parcela,
        'oc', nullif(btrim(coalesce(p_dados ->> 'oc', '')), '')
      ))
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'promo-tarefas: pagamento.efetuado % nao gerou tarefa: %', p_evento_id, SQLERRM;
  END;

  RETURN jsonb_build_object(
    'repetido', false, 'comprovante_id', v_id, 'pedido_id', v_ped.id, 'tenant_id', v_ped.tenant_id,
    'envio_status', 'aguardando_arquivo', 'arquivo_pendente', true
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.selecionar_cotacao_vencedora(p_cotacao_id uuid, p_justificativa text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  v_solicitacao uuid;
  v_status text;
  v_desmarcadas integer := 0;
BEGIN
  -- FOR UPDATE: duas selecoes simultaneas na mesma solicitacao serializam aqui
  -- em vez de se atropelarem. A RLS filtra a linha em silencio, por isso o
  -- NOT FOUND tambem cobre "sem permissao".
  SELECT c.solicitacao_id, c.status
    INTO v_solicitacao, v_status
    FROM public.cotacoes c
   WHERE c.id = p_cotacao_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cotacao % inexistente ou sem permissao', p_cotacao_id
      USING ERRCODE = 'no_data_found';
  END IF;

  -- `validate_cotacao_status_transition` nao deixa sair de 'expirada': sem esta
  -- recusa, as outras cotacoes seriam desmarcadas e o UPDATE final estouraria.
  IF v_status = 'expirada' THEN
    RAISE EXCEPTION 'Cotacao expirada: renove a validade com o fornecedor antes de selecionar.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF v_solicitacao IS NOT NULL THEN
    UPDATE public.cotacoes c
       SET selecionada = false
     WHERE c.solicitacao_id = v_solicitacao
       AND c.id <> p_cotacao_id
       AND c.selecionada IS TRUE;
    GET DIAGNOSTICS v_desmarcadas = ROW_COUNT;
  END IF;

  UPDATE public.cotacoes c
     SET selecionada = true,
         status = 'aprovada',
         justificativa_selecao = p_justificativa
   WHERE c.id = p_cotacao_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cotacao % nao gravada: sem permissao de escrita', p_cotacao_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  RETURN v_desmarcadas;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.solicitacao_retem_orcamento(p_solicitacao_id uuid, p_status text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT CASE
    WHEN p_status IS NULL THEN false
    WHEN p_status IN ('cancelada', 'rejeitada', 'concluida') THEN false
    WHEN EXISTS (
      SELECT 1
        FROM public.pedidos p
       WHERE p.solicitacao_id = p_solicitacao_id
         AND p.status IN ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial')
    ) THEN false
    ELSE true
  END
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

CREATE OR REPLACE FUNCTION public.tenant_in_my_group(_tenant_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = _tenant_id AND t.organization_id = public.get_user_grupo_id());
$function$
;

CREATE OR REPLACE FUNCTION public.trg_cotacao_approved_transition()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.selecionada = true AND (OLD.selecionada IS DISTINCT FROM NEW.selecionada) AND NEW.solicitacao_id IS NOT NULL THEN
    UPDATE public.solicitacoes s
    SET status = 'aprovada', updated_at = now()
    WHERE s.id = NEW.solicitacao_id
      AND s.status IN ('pendente', 'em_cotacao')
      AND NOT EXISTS (
        SELECT 1
        FROM public.approval_workflows w
        WHERE w.solicitacao_id = s.id
          AND w.status <> 'approved'
      );
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.trg_pedido_entregue_transition()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- O pagamento do pedido entregue é criado por auto_create_pagamento_on_delivery.
  IF NEW.status = 'entregue' AND OLD.status IS DISTINCT FROM 'entregue' AND NEW.solicitacao_id IS NOT NULL THEN
    UPDATE public.solicitacoes
    SET status = 'concluida', data_conclusao = COALESCE(data_conclusao, now()), updated_at = now()
    WHERE id = NEW.solicitacao_id
    AND status = 'em_andamento';
  END IF;
  RETURN NEW;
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

CREATE OR REPLACE FUNCTION public.validar_decisao_approval_step()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NEW.workflow_id IS DISTINCT FROM OLD.workflow_id
     OR NEW.etapa IS DISTINCT FROM OLD.etapa
     OR NEW.aprovador_id IS DISTINCT FROM OLD.aprovador_id THEN
    RAISE EXCEPTION 'approval_steps: workflow_id, etapa e aprovador_id sao imutaveis (etapa %)', OLD.id
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.status <> 'pending' THEN
      RAISE EXCEPTION 'approval_steps: etapa % ja decidida (status %) nao pode virar %', OLD.id, OLD.status, NEW.status
        USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.status NOT IN ('approved', 'rejected', 'skipped') THEN
      RAISE EXCEPTION 'approval_steps: status % invalido para a etapa %', NEW.status, OLD.id
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.validate_pagamento_status_transition()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  valid_targets text[];
BEGIN
  IF OLD.status = NEW.status THEN
    RETURN NEW;
  END IF;

  CASE OLD.status
    WHEN 'pendente' THEN valid_targets := ARRAY['aprovado', 'cancelado', 'atrasado'];
    -- pagamento parcial nasce de um pagamento ainda nao quitado
    WHEN 'aprovado' THEN valid_targets := ARRAY['agendado', 'pago', 'parcial', 'cancelado', 'atrasado'];
    WHEN 'agendado' THEN valid_targets := ARRAY['pago', 'parcial', 'cancelado', 'atrasado'];
    WHEN 'pago' THEN valid_targets := ARRAY['parcial'];
    WHEN 'parcial' THEN valid_targets := ARRAY['pago', 'cancelado'];
    WHEN 'cancelado' THEN valid_targets := ARRAY[]::text[];
    WHEN 'atrasado' THEN valid_targets := ARRAY['pago', 'parcial', 'cancelado', 'aprovado'];
    ELSE valid_targets := ARRAY[]::text[];
  END CASE;

  IF NOT (NEW.status = ANY(valid_targets)) THEN
    RAISE EXCEPTION 'Transição de status inválida: % → %', OLD.status, NEW.status;
  END IF;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.validate_pedido_status_transition()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  valid_targets text[];
BEGIN
  IF OLD.status = NEW.status THEN
    RETURN NEW;
  END IF;

  CASE OLD.status
    WHEN 'pendente' THEN valid_targets := ARRAY['aprovado', 'cancelado'];
    WHEN 'aprovado' THEN valid_targets := ARRAY['enviado', 'em_transito', 'cancelado'];
    WHEN 'enviado' THEN valid_targets := ARRAY['em_transito', 'entregue', 'cancelado'];
    WHEN 'em_transito' THEN valid_targets := ARRAY['entregue', 'parcial', 'cancelado'];
    WHEN 'entregue' THEN valid_targets := ARRAY['parcial'];
    -- entrega parcial pode ser cancelada (o front ja oferecia essa acao)
    WHEN 'parcial' THEN valid_targets := ARRAY['entregue', 'cancelado'];
    WHEN 'cancelado' THEN valid_targets := ARRAY[]::text[];
    WHEN 'concluido' THEN valid_targets := ARRAY[]::text[];
    ELSE valid_targets := ARRAY[]::text[];
  END CASE;

  IF NOT (NEW.status = ANY(valid_targets)) THEN
    RAISE EXCEPTION 'Transição de status inválida: % → %', OLD.status, NEW.status;
  END IF;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.validate_solicitacao_status_transition()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  valid_targets text[];
BEGIN
  IF OLD.status = NEW.status THEN
    RETURN NEW;
  END IF;

  CASE OLD.status
    WHEN 'pendente' THEN valid_targets := ARRAY['em_cotacao', 'aprovada', 'rejeitada', 'cancelada'];
    WHEN 'em_cotacao' THEN valid_targets := ARRAY['aprovada', 'rejeitada', 'cancelada'];
    WHEN 'aprovada' THEN valid_targets := ARRAY['em_andamento', 'cancelada'];
    WHEN 'em_andamento' THEN valid_targets := ARRAY['concluida', 'cancelada'];
    WHEN 'rejeitada' THEN valid_targets := ARRAY['pendente'];
    WHEN 'concluida' THEN valid_targets := ARRAY[]::text[];
    WHEN 'cancelada' THEN valid_targets := ARRAY[]::text[];
    ELSE valid_targets := ARRAY[]::text[];
  END CASE;

  IF NOT (NEW.status = ANY(valid_targets)) THEN
    RAISE EXCEPTION 'Transição de status inválida: % → %', OLD.status, NEW.status;
  END IF;

  RETURN NEW;
END;
$function$
;


CREATE TRIGGER trg_approval_steps_decisao BEFORE UPDATE ON public.approval_steps FOR EACH ROW EXECUTE FUNCTION validar_decisao_approval_step();
CREATE TRIGGER a1_guard_workflow_status_legitimo BEFORE UPDATE ON public.approval_workflows FOR EACH ROW EXECUTE FUNCTION guard_workflow_status_legitimo();
CREATE TRIGGER trg_workflow_approved_promotes_solicitacao AFTER UPDATE OF status ON public.approval_workflows FOR EACH ROW WHEN ((new.status = 'approved'::text)) EXECUTE FUNCTION auto_transition_solicitacao_on_workflow_approved();
CREATE TRIGGER tr_budget_transaction_update AFTER INSERT ON public.budget_transactions FOR EACH ROW EXECUTE FUNCTION update_cost_center_budget_totals();
CREATE TRIGGER trg_auto_transition_on_cotacao_approval AFTER UPDATE ON public.cotacoes FOR EACH ROW EXECUTE FUNCTION auto_transition_solicitacao_on_cotacao_approval();
CREATE TRIGGER trg_cotacao_approved_status AFTER UPDATE ON public.cotacoes FOR EACH ROW EXECUTE FUNCTION trg_cotacao_approved_transition();
CREATE TRIGGER a0_guard_pagamento_supply_so_pede BEFORE INSERT OR DELETE OR UPDATE ON public.pagamentos FOR EACH ROW EXECUTE FUNCTION guard_pagamento_supply_so_pede();
CREATE TRIGGER trg_sync_budget_payment AFTER INSERT OR UPDATE OF status ON public.pagamentos FOR EACH ROW EXECUTE FUNCTION sync_budget_on_payment();
CREATE TRIGGER trg_validate_pagamento_status BEFORE UPDATE ON public.pagamentos FOR EACH ROW EXECUTE FUNCTION validate_pagamento_status_transition();
CREATE TRIGGER a1_guard_pedido_exige_solicitacao_aprovada BEFORE INSERT ON public.pedidos FOR EACH ROW EXECUTE FUNCTION guard_pedido_exige_solicitacao_aprovada();
CREATE TRIGGER trg_pedido_budget_sync AFTER INSERT OR UPDATE ON public.pedidos FOR EACH ROW EXECUTE FUNCTION handle_pedido_budget_realization();
CREATE TRIGGER trg_pedido_created_status AFTER INSERT ON public.pedidos FOR EACH ROW EXECUTE FUNCTION auto_transition_solicitacao_on_pedido_created();
CREATE TRIGGER trg_pedido_entregue_status AFTER UPDATE ON public.pedidos FOR EACH ROW EXECUTE FUNCTION trg_pedido_entregue_transition();
CREATE TRIGGER validate_pedido_status BEFORE UPDATE OF status ON public.pedidos FOR EACH ROW EXECUTE FUNCTION validate_pedido_status_transition();
CREATE TRIGGER a0_guard_solicitacao_escrita BEFORE INSERT OR UPDATE ON public.solicitacoes FOR EACH ROW EXECUTE FUNCTION guard_solicitacao_escrita();
CREATE TRIGGER guard_solicitacao_exige_orcamento BEFORE INSERT OR UPDATE ON public.solicitacoes FOR EACH ROW EXECUTE FUNCTION guard_solicitacao_exige_orcamento();
CREATE TRIGGER trg_update_budget_on_solicitacao AFTER INSERT OR DELETE OR UPDATE ON public.solicitacoes FOR EACH ROW EXECUTE FUNCTION update_budget_on_solicitacao_change();
CREATE TRIGGER validate_solicitacao_status BEFORE UPDATE OF status ON public.solicitacoes FOR EACH ROW EXECUTE FUNCTION validate_solicitacao_status_transition();

ALTER TABLE public.budget_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_budget_transactions ON public.budget_transactions AS RESTRICTIVE
  FOR ALL TO authenticated
  USING (public.tenant_in_my_group(tenant_id)) WITH CHECK (public.tenant_in_my_group(tenant_id));
CREATE POLICY "Budget transactions viewable by finance roles" ON public.budget_transactions
  FOR SELECT TO authenticated
  USING (public.tenant_in_my_group(tenant_id) AND (public.has_role((SELECT auth.uid()), 'admin')
      OR public.has_role((SELECT auth.uid()), 'finance') OR public.has_role((SELECT auth.uid()), 'coordinator')));

INSERT INTO public.security_definer_baseline (schema_name, function_name, function_signature)
SELECT 'public', p.proname, 'public.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')'
  FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.prosecdef;

-- ===================== DADO ANTERIOR AO APPLY =====================
-- Empresa, um admin, um solicitante comum.
INSERT INTO auth.users VALUES ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
INSERT INTO public.tenants (id, organization_id) VALUES
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001');
INSERT INTO public.profiles VALUES
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-000000000001');
INSERT INTO public.user_roles VALUES ('00000000-0000-0000-0000-00000000000a', 'admin');

-- Centro "legado": orcamento com saldo sem origem (50 / 70), mais o que a regra
-- antiga soma sozinha: pendente 1000, pedido aprovado 400 e avulso pago 100.
INSERT INTO public.cost_centers (id, name, tenant_id, total_budget) VALUES
  ('30000000-0000-0000-0000-000000000001', 'Legado', '10000000-0000-0000-0000-000000000001', 100000);
INSERT INTO public.department_budgets (cost_center_id, tenant_id, valor_total, valor_comprometido, valor_utilizado)
VALUES ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 100000, 50, 70);

INSERT INTO public.solicitacoes (id, tenant_id, cost_center_id, valor_estimado, status) VALUES
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 1000, 'pendente'),
  ('40000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 500, 'aprovada');
INSERT INTO public.pedidos (solicitacao_id, tenant_id, valor_total, status) VALUES
  ('40000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 400, 'aprovado');
INSERT INTO public.pagamentos (tenant_id, cost_center_id, valor, status) VALUES
  ('10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 100, 'pendente');
UPDATE public.pagamentos SET status = 'aprovado';
UPDATE public.pagamentos SET status = 'pago';

DO $$ BEGIN
  IF (SELECT (valor_comprometido, valor_utilizado) FROM public.department_budgets
       WHERE cost_center_id = '30000000-0000-0000-0000-000000000001') IS DISTINCT FROM (1050::numeric, 570::numeric) THEN
    RAISE EXCEPTION 'stub: a regra antiga nao reproduziu o saldo esperado: %',
      (SELECT (valor_comprometido, valor_utilizado) FROM public.department_budgets
        WHERE cost_center_id = '30000000-0000-0000-0000-000000000001');
  END IF;
END $$;

-- Segunda aplicacao (o banco ja tem a regra nova): o mesmo legado chega com a sobra
-- que a regra antiga somou sozinha, sem documentos. Rodar de novo nao pode somar 2x.
INSERT INTO public.cost_centers (id, name, tenant_id, total_budget) VALUES
  ('30000000-0000-0000-0000-0000000000a2', 'Legado', '10000000-0000-0000-0000-000000000001', 100000);
INSERT INTO public.department_budgets (cost_center_id, tenant_id, valor_total, valor_comprometido, valor_utilizado)
VALUES ('30000000-0000-0000-0000-0000000000a2', '10000000-0000-0000-0000-000000000001', 100000, 50, 70);
UPDATE public.pagamentos SET status = 'aprovado'
 WHERE cost_center_id = '30000000-0000-0000-0000-0000000000a2';
UPDATE public.pagamentos SET status = 'pago'
 WHERE cost_center_id = '30000000-0000-0000-0000-0000000000a2';
