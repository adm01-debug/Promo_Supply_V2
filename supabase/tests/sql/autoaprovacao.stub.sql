-- Stub para autoaprovacao.sh. Funções, gatilhos e policies copiados de produção
-- (pg_get_functiondef / pg_get_triggerdef / pg_policies, 27/12/2026); tabelas só com as colunas usadas.

CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY, deleted_at timestamptz, banned_until timestamptz, last_sign_in_at timestamptz);
-- auth.uid()/auth.role() de mentira: leem GUCs, para o teste trocar de usuário.
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.role', true), '') $$;
GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
-- Como no Supabase: tabela e função novas em public nascem liberadas para a API.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;

CREATE TYPE public.app_role AS ENUM ('admin', 'coordinator', 'buyer', 'finance', 'viewer');
CREATE TABLE public.user_roles (user_id uuid, role public.app_role);
CREATE TABLE public.tenants (id uuid PRIMARY KEY, organization_id uuid, created_at timestamptz DEFAULT now());
CREATE TABLE public.user_tenants (user_id uuid, tenant_id uuid, role public.app_role DEFAULT 'viewer', is_default boolean DEFAULT true, joined_at timestamptz DEFAULT now());
CREATE TABLE public.profiles (id uuid DEFAULT gen_random_uuid(), user_id uuid, current_organization_id uuid, tenant_id uuid, created_at timestamptz DEFAULT now());
CREATE TABLE public.user_organizations (user_id uuid, organization_id uuid);
CREATE TABLE public.cost_centers (id uuid PRIMARY KEY, approval_threshold numeric, manager_id uuid);
CREATE TABLE public.notifications (user_id uuid, title text, message text, type text, priority text, tenant_id uuid, action_url text, action_label text);
CREATE TABLE public.approval_delegations (id uuid, delegante_id uuid, delegado_id uuid, tenant_id uuid, ativo boolean, data_inicio timestamptz, data_fim timestamptz, categorias_permitidas jsonb, valor_maximo numeric, created_at timestamptz);
CREATE TABLE public.approval_rules (id uuid PRIMARY KEY, ativo boolean DEFAULT true, tenant_id uuid, organization_id uuid, valor_min numeric, valor_max numeric DEFAULT 999999999, categoria_id uuid, aprovadores jsonb NOT NULL DEFAULT '[]');
CREATE TABLE public.solicitacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), numero text DEFAULT 'SOL', solicitante_id uuid,
  status text NOT NULL DEFAULT 'pendente', valor_estimado numeric, cost_center_id uuid, categoria_id uuid,
  aprovador_id uuid, organization_id uuid, tenant_id uuid NOT NULL, triagem_motivo text, triagem_em timestamptz,
  data_aprovacao timestamptz, updated_at timestamptz,
  quantidade integer NOT NULL DEFAULT 1, quantidade_compra integer, grupo_material text, grupo_producao text);
CREATE TABLE public.approval_workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), solicitacao_id uuid REFERENCES public.solicitacoes(id) ON DELETE CASCADE, rule_id uuid,
  status text NOT NULL DEFAULT 'pending', etapa_atual integer NOT NULL DEFAULT 1, total_etapas integer NOT NULL DEFAULT 1,
  valor numeric NOT NULL, categoria_id uuid, updated_at timestamptz, organization_id uuid, tenant_id uuid NOT NULL);
CREATE TABLE public.approval_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workflow_id uuid NOT NULL REFERENCES public.approval_workflows(id) ON DELETE CASCADE, etapa integer NOT NULL DEFAULT 1,
  aprovador_id uuid NOT NULL, aprovador_efetivo_id uuid, delegacao_id uuid, status text NOT NULL DEFAULT 'pending',
  prazo_limite timestamptz, organization_id uuid, tenant_id uuid NOT NULL);
CREATE TABLE public.cotacoes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), solicitacao_id uuid, status text DEFAULT 'pendente', selecionada boolean DEFAULT false, justificativa_selecao text);
CREATE TABLE public.security_definer_baseline (schema_name text, function_name text, function_signature text, approved_by text, approved_at timestamptz, justification text);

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
$function$;

CREATE OR REPLACE FUNCTION public.get_user_role(_user_id uuid)
 RETURNS app_role
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT role FROM public.user_roles WHERE user_id = _user_id LIMIT 1
$function$;

CREATE OR REPLACE FUNCTION public.get_user_grupo_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT current_organization_id FROM public.profiles WHERE user_id = auth.uid() LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION public.tenant_in_my_group(_tenant_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = _tenant_id AND t.organization_id = public.get_user_grupo_id());
$function$;

CREATE OR REPLACE FUNCTION public.get_effective_approver(p_approver_id uuid, p_categoria_id uuid DEFAULT NULL::uuid, p_valor numeric DEFAULT NULL::numeric)
 RETURNS TABLE(approver_id uuid, delegation_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    COALESCE(d.delegado_id, p_approver_id) as approver_id,
    d.id as delegation_id
  FROM (SELECT p_approver_id as uid) base
  LEFT JOIN public.approval_delegations d ON
    d.delegante_id = p_approver_id
    AND (auth.uid() IS NULL OR public.tenant_in_my_group(d.tenant_id))
    AND d.ativo = true
    AND now() BETWEEN d.data_inicio AND d.data_fim
    AND (d.categorias_permitidas = '[]'::jsonb OR p_categoria_id IS NULL OR d.categorias_permitidas @> to_jsonb(p_categoria_id))
    AND (d.valor_maximo IS NULL OR p_valor IS NULL OR p_valor <= d.valor_maximo)
  ORDER BY d.created_at DESC
  LIMIT 1;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fill_tenant_id_from_profile()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_org uuid;
  v_tem_org boolean := to_jsonb(new) ? 'organization_id';
begin
  if v_tem_org then
    if new.organization_id is null then
      if v_uid is not null then
        select p.current_organization_id into new.organization_id
          from public.profiles p
         where p.user_id = v_uid or p.id = v_uid
         order by (p.user_id = v_uid) desc nulls last
         limit 1;
      end if;
      if new.organization_id is null then
        select p.current_organization_id into new.organization_id
          from public.profiles p
         where p.tenant_id = new.tenant_id and p.current_organization_id is not null
         order by p.created_at, p.id
         limit 1;
      end if;
    end if;
  end if;

  if v_uid is null then
    if new.tenant_id is null and v_tem_org then
      v_org := (to_jsonb(new) ->> 'organization_id')::uuid;
      if v_org is not null then
        select t.id into new.tenant_id
          from public.tenants t
         where t.organization_id = v_org
         order by t.created_at
         limit 1;
      end if;
    end if;
    return new;
  end if;

  if new.tenant_id is not null
     and exists (select 1 from public.tenants t where t.id = new.tenant_id)
     and not exists (select 1 from public.tenants t where t.organization_id = new.tenant_id) then
    return new;
  end if;

  select ut.tenant_id into v_tenant
    from public.user_tenants ut
   where ut.user_id = v_uid and ut.is_default
   order by ut.joined_at
   limit 1;

  if v_tenant is null then
    select p.tenant_id into v_tenant
      from public.profiles p
     where p.user_id = v_uid or p.id = v_uid
     order by (p.user_id = v_uid) desc nulls last
     limit 1;
  end if;

  if v_tenant is not null then
    new.tenant_id := v_tenant;
  end if;

  return new;
end;
$function$;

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
$function$;

CREATE OR REPLACE FUNCTION public.auto_approve_low_value_solicitacao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_tenant uuid;
  v_limite_regra numeric;
  v_limite_centro numeric;
  v_limite numeric;
  v_limite_txt text;
BEGIN
  v_tenant := COALESCE(
    (SELECT t.id FROM public.tenants t WHERE t.id = NEW.tenant_id),
    (SELECT t.id FROM public.tenants t
      WHERE t.organization_id = COALESCE(NEW.organization_id, NEW.tenant_id)
      ORDER BY t.created_at LIMIT 1)
  );

  IF NEW.status = 'pendente' AND NEW.valor_estimado IS NOT NULL THEN
    SELECT min(r.valor_min) INTO v_limite_regra
      FROM public.approval_rules r
     WHERE r.ativo
       AND ((v_tenant IS NOT NULL AND r.tenant_id = v_tenant)
         OR (NEW.organization_id IS NOT NULL AND r.organization_id = NEW.organization_id));

    IF NEW.cost_center_id IS NOT NULL THEN
      SELECT cc.approval_threshold INTO v_limite_centro
        FROM public.cost_centers cc
       WHERE cc.id = NEW.cost_center_id;
      IF v_limite_centro IS NOT NULL AND v_limite_centro <= 0 THEN
        v_limite_centro := NULL;
      END IF;
    END IF;

    v_limite := least(
      COALESCE(v_limite_regra, v_limite_centro, 1000),
      COALESCE(v_limite_centro, v_limite_regra, 1000)
    );

    IF NEW.valor_estimado < v_limite THEN
      NEW.status := 'aprovada';
      v_limite_txt := 'R$ ' || replace(round(v_limite, 2)::text, '.', ',');

      INSERT INTO public.notifications (user_id, title, message, type, priority, tenant_id)
      SELECT NEW.solicitante_id,
             'Solicitação auto-aprovada',
             'A solicitação #' || NEW.numero || ' foi aprovada automaticamente (valor abaixo da alçada de ' || v_limite_txt || ')',
             'approval',
             'normal',
             v_tenant
      WHERE NEW.solicitante_id IS NOT NULL AND v_tenant IS NOT NULL;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.recalcular_solicitacao_ao_informar_valor()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_piso numeric;
  v_centro numeric;
  v_aprovador uuid;
  v_total_etapas int;
  v_tenant uuid;
  v_workflow uuid;
BEGIN
  IF NEW.valor_estimado IS NULL
     OR OLD.valor_estimado IS NOT NULL
     OR NEW.status IS DISTINCT FROM 'pendente'
     OR NEW.triagem_motivo IS NOT NULL THEN
    RETURN NEW;
  END IF;

  v_tenant := COALESCE(
    (SELECT t.id FROM public.tenants t WHERE t.id = NEW.tenant_id),
    (SELECT t.id FROM public.tenants t
      WHERE t.organization_id = COALESCE(NEW.organization_id, NEW.tenant_id)
      ORDER BY t.created_at LIMIT 1)
  );

  SELECT min(r.valor_min) INTO v_piso
    FROM public.approval_rules r
   WHERE r.ativo
     AND ((v_tenant IS NOT NULL AND r.tenant_id = v_tenant)
       OR (NEW.organization_id IS NOT NULL AND r.organization_id = NEW.organization_id));

  IF NEW.cost_center_id IS NOT NULL THEN
    SELECT cc.approval_threshold INTO v_centro
      FROM public.cost_centers cc
     WHERE cc.id = NEW.cost_center_id;
    IF v_centro IS NOT NULL AND v_centro > 0 THEN
      v_piso := least(COALESCE(v_piso, v_centro), v_centro);
    END IF;
  END IF;

  IF v_piso IS NOT NULL AND NEW.valor_estimado < v_piso THEN
    NEW.status := 'aprovada';
  ELSE
    NEW.status := 'em_cotacao';
  END IF;

  IF NEW.status = 'em_cotacao'
     AND NOT EXISTS (
       SELECT 1 FROM public.approval_workflows w
        WHERE w.solicitacao_id = NEW.id
          AND w.status IN ('pending', 'escalated')
     ) THEN
    SELECT count(*) INTO v_total_etapas
      FROM public.approval_rules r
     WHERE r.ativo
       AND NEW.valor_estimado >= r.valor_min
       AND NEW.valor_estimado <= r.valor_max
       AND (r.categoria_id IS NULL OR r.categoria_id = NEW.categoria_id)
       AND ((v_tenant IS NOT NULL AND r.tenant_id = v_tenant)
         OR (NEW.organization_id IS NOT NULL AND r.organization_id = NEW.organization_id));
    v_total_etapas := GREATEST(COALESCE(v_total_etapas, 0), 1);

    SELECT COALESCE(a.approver_id, NEW.aprovador_id, cc.manager_id) INTO v_aprovador
      FROM (SELECT 1) AS base
      LEFT JOIN LATERAL public.get_effective_approver(NEW.aprovador_id, NEW.categoria_id, NEW.valor_estimado) a ON true
      LEFT JOIN public.cost_centers cc ON cc.id = NEW.cost_center_id;

    IF v_aprovador IS NOT NULL THEN
      INSERT INTO public.approval_workflows (solicitacao_id, status, etapa_atual, total_etapas, valor, categoria_id, tenant_id)
      VALUES (NEW.id, 'pending', 1, v_total_etapas, NEW.valor_estimado, NEW.categoria_id, v_tenant)
      RETURNING id INTO v_workflow;

      INSERT INTO public.approval_steps (workflow_id, etapa, aprovador_id, status)
      VALUES (v_workflow, 1, v_aprovador, 'pending');
    END IF;
  END IF;

  NEW.triagem_em := NULL;

  INSERT INTO public.notifications (user_id, title, message, type, priority, tenant_id, action_url, action_label)
  SELECT ut.user_id,
         CASE WHEN NEW.status = 'aprovada'
              THEN 'Pedido da triagem liberado (auto-aprovado)'
              ELSE 'Pedido da triagem liberado para cotacao' END,
         'A solicitacao ' || NEW.numero || ' recebeu o valor estimado de R$ ' ||
         replace(to_char(NEW.valor_estimado, 'FM999G999G999D00'), '.', ',') ||
         CASE WHEN NEW.status = 'aprovada'
              THEN ' e foi aprovada automaticamente, abaixo da alcada.'
              ELSE ' e seguiu para cotacao com o fluxo de aprovacao aberto.' END,
         'approval',
         'normal',
         ut.tenant_id,
         '/aprovacoes',
         'Ver aprovacoes'
    FROM public.user_tenants ut
   WHERE ut.tenant_id = v_tenant
     AND ut.role IN ('buyer', 'admin');

  IF NEW.status = 'em_cotacao' AND v_aprovador IS NULL THEN
    INSERT INTO public.notifications (user_id, title, message, type, priority, tenant_id, action_url, action_label)
    SELECT p.user_id,
           'Pedido da triagem espera aprovador',
           'A solicitacao ' || NEW.numero || ' recebeu valor e precisa de aprovador: nao ha regra de alcada nem gestor de centro de custo nesta empresa.',
           'approval',
           'high',
           ut.tenant_id,
           '/aprovacoes',
           'Definir aprovador'
      FROM public.profiles p
      JOIN public.user_tenants ut ON ut.user_id = p.user_id
     WHERE ut.tenant_id = v_tenant
       AND ut.role IN ('admin', 'coordinator')
       AND public.get_user_role(p.user_id) IN ('admin'::app_role, 'coordinator'::app_role)
       AND NOT EXISTS (
             SELECT 1 FROM public.notifications n
              WHERE n.user_id = p.user_id
                AND n.action_url = '/aprovacoes'
                AND n.message LIKE '%' || NEW.numero || '%'
           );
  END IF;

  RETURN NEW;
END;
$function$;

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
$function$;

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
$function$;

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
  BEGIN
    v_papel := coalesce(auth.role(), current_user);
  EXCEPTION WHEN others THEN
    v_papel := current_user;
  END;

  IF v_papel NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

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

  IF NEW.status = 'rejected' AND v_rejeitadas = 0 THEN
    RAISE EXCEPTION 'Fluxo nao pode ser rejeitado: nenhuma etapa foi rejeitada'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.aprovador_pode_decidir_etapa(p_workflow_id uuid, p_etapa integer, p_status text, p_aprovador_id uuid, p_aprovador_efetivo_id uuid, p_uid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT CASE
    WHEN p_uid IS NULL THEN FALSE
    WHEN p_status NOT IN ('approved', 'rejected') THEN FALSE
    WHEN NOT (
      p_uid = p_aprovador_id
      OR p_uid = p_aprovador_efetivo_id
      OR public.has_role(p_uid, 'admin'::app_role)
      OR public.has_role(p_uid, 'coordinator'::app_role)
    ) THEN FALSE
    ELSE EXISTS (
      SELECT 1
        FROM public.approval_workflows w
        LEFT JOIN public.solicitacoes s ON s.id = w.solicitacao_id
       WHERE w.id = p_workflow_id
         AND w.status = 'pending'
         AND (p_status <> 'approved' OR w.etapa_atual = p_etapa)
         AND (p_status <> 'approved' OR s.solicitante_id IS NULL OR s.solicitante_id <> p_uid)
    )
  END;
$function$;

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
$function$;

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
$function$;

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
$function$;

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
  SELECT c.solicitacao_id, c.status
    INTO v_solicitacao, v_status
    FROM public.cotacoes c
   WHERE c.id = p_cotacao_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cotacao % inexistente ou sem permissao', p_cotacao_id
      USING ERRCODE = 'no_data_found';
  END IF;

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
$function$;

CREATE OR REPLACE FUNCTION public.quantidade_a_comprar(p_grupo_material text, p_quantidade integer, p_grupo_producao text DEFAULT NULL::text, p_tem_gravacao boolean DEFAULT NULL::boolean)
 RETURNS integer
 LANGUAGE plpgsql
 IMMUTABLE PARALLEL SAFE
AS $function$
DECLARE
  -- `translate` dobra acento sem depender de unaccent (que exige extensao) e
  -- `_` vira espaco para "plastico_flexivel" tambem casar.
  v_material text := lower(translate(coalesce(p_grupo_material, ''),
                     'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ',
                     'aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN'));
  v_compra integer;
  v_minimo integer;
BEGIN
  IF p_quantidade IS NULL OR p_quantidade <= 0 THEN
    RETURN NULL;
  END IF;

  v_compra := ceil(
    p_quantidade * CASE
                     WHEN v_material LIKE '%vidro%' OR v_material LIKE '%porcelana%' THEN 1.03
                     ELSE 1.02
                   END
  )::integer;

  -- "Com no minimo 1 peca a mais quando ha gravacao" (MANUAL P21). Sem valor
  -- explicito, a gravacao e a gravacao externa (a tecnica so e conhecida na
  -- O.S., que chega depois da solicitacao).
  IF coalesce(p_tem_gravacao, p_grupo_producao = 'gravacao_externa') THEN
    v_minimo := p_quantidade + 1;
    IF v_compra < v_minimo THEN
      v_compra := v_minimo;
    END IF;
  END IF;

  RETURN v_compra;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tg_solicitacao_quantidade_compra()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  -- Quantidade fixada pelo comprador (positiva e diferente da vendida): a
  -- decisao e' dele, o gatilho nao opina. Igual a vendida = "volta ao calculo".
  -- Em UPDATE, a trava so vale quando o proprio UPDATE trouxe a coluna: se ele
  -- mudou `quantidade`/`grupo_material`, o valor guardado ficou velho e o
  -- calculo tem de rodar de novo (senao 200 pecas viram 204 de vidro em vez de
  -- 206).
  IF NEW.quantidade_compra IS NOT NULL
     AND NEW.quantidade_compra > 0
     AND NEW.quantidade_compra IS DISTINCT FROM NEW.quantidade
     AND (TG_OP = 'INSERT' OR NEW.quantidade_compra IS DISTINCT FROM OLD.quantidade_compra) THEN
    RETURN NEW;
  END IF;

  NEW.quantidade_compra := public.quantidade_a_comprar(
    NEW.grupo_material,
    NEW.quantidade,
    NEW.grupo_producao,
    NULL
  );
  RETURN NEW;
END;
$function$;

-- Gatilhos como em produção, antes da migration.
CREATE TRIGGER trg_solicitacao_quantidade_compra BEFORE INSERT OR UPDATE OF quantidade, grupo_material, grupo_producao, quantidade_compra ON public.solicitacoes FOR EACH ROW EXECUTE FUNCTION public.tg_solicitacao_quantidade_compra();
CREATE TRIGGER a0_guard_solicitacao_escrita BEFORE INSERT OR UPDATE ON public.solicitacoes FOR EACH ROW EXECUTE FUNCTION public.guard_solicitacao_escrita();
CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.solicitacoes FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();
CREATE TRIGGER b0_recalcular_ao_informar_valor BEFORE UPDATE OF valor_estimado ON public.solicitacoes FOR EACH ROW EXECUTE FUNCTION public.recalcular_solicitacao_ao_informar_valor();
CREATE TRIGGER trg_auto_approve_low_value BEFORE INSERT ON public.solicitacoes FOR EACH ROW EXECUTE FUNCTION public.auto_approve_low_value_solicitacao();
CREATE TRIGGER validate_solicitacao_status BEFORE UPDATE OF status ON public.solicitacoes FOR EACH ROW EXECUTE FUNCTION public.validate_solicitacao_status_transition();
CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.approval_steps FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();
CREATE TRIGGER trg_approval_steps_decisao BEFORE UPDATE ON public.approval_steps FOR EACH ROW EXECUTE FUNCTION public.validar_decisao_approval_step();
CREATE TRIGGER a1_guard_workflow_status_legitimo BEFORE UPDATE ON public.approval_workflows FOR EACH ROW EXECUTE FUNCTION public.guard_workflow_status_legitimo();
CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.approval_workflows FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();
CREATE TRIGGER trg_workflow_approved_promotes_solicitacao AFTER UPDATE OF status ON public.approval_workflows FOR EACH ROW WHEN ((new.status = 'approved'::text)) EXECUTE FUNCTION public.auto_transition_solicitacao_on_workflow_approved();
CREATE TRIGGER trg_auto_transition_on_cotacao_approval AFTER UPDATE ON public.cotacoes FOR EACH ROW EXECUTE FUNCTION public.auto_transition_solicitacao_on_cotacao_approval();
CREATE TRIGGER trg_cotacao_approved_status AFTER UPDATE ON public.cotacoes FOR EACH ROW EXECUTE FUNCTION public.trg_cotacao_approved_transition();

-- RLS como em produção (pg_policies).
ALTER TABLE public.solicitacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_workflows ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_solicitacoes ON public.solicitacoes AS RESTRICTIVE FOR ALL TO authenticated
  USING (tenant_in_my_group(tenant_id)) WITH CHECK (tenant_in_my_group(tenant_id));
CREATE POLICY "Users can create requests" ON public.solicitacoes FOR INSERT WITH CHECK ((SELECT auth.uid()) = solicitante_id);
CREATE POLICY "Tenant isolation for solicitacoes" ON public.solicitacoes FOR SELECT
  USING (organization_id IN (SELECT organization_id FROM public.user_organizations WHERE user_id = (SELECT auth.uid())));
CREATE POLICY "Users can view their own requests" ON public.solicitacoes FOR SELECT
  USING (((SELECT auth.uid()) = solicitante_id) OR has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator'));
CREATE POLICY solicitacoes_select_grupo ON public.solicitacoes FOR SELECT TO authenticated USING (tenant_in_my_group(tenant_id));
CREATE POLICY solicitacoes_update_admin_coord ON public.solicitacoes FOR UPDATE TO authenticated
  USING (has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator'))
  WITH CHECK (has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator'));
CREATE POLICY solicitacoes_update_comprador_gera_ordem ON public.solicitacoes FOR UPDATE TO authenticated
  USING (has_role((SELECT auth.uid()), 'buyer') AND status = 'aprovada')
  WITH CHECK (has_role((SELECT auth.uid()), 'buyer') AND status = 'em_andamento');
CREATE POLICY solicitacoes_update_proprias_nao_aprovadas ON public.solicitacoes FOR UPDATE TO authenticated
  USING ((solicitante_id = (SELECT auth.uid())) AND status = ANY (ARRAY['pendente', 'rejeitada']))
  WITH CHECK ((solicitante_id = (SELECT auth.uid())) AND status = ANY (ARRAY['pendente', 'cancelada']));

CREATE POLICY "Only admins can delete requests" ON public.solicitacoes FOR DELETE
  USING (has_role((SELECT auth.uid()), 'admin'));

CREATE POLICY tenant_isolation_approval_steps ON public.approval_steps AS RESTRICTIVE FOR ALL TO authenticated
  USING (tenant_in_my_group(tenant_id)) WITH CHECK (tenant_in_my_group(tenant_id));
CREATE POLICY approval_steps_escrita_admin_coord ON public.approval_steps FOR ALL TO authenticated
  USING (has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator'))
  WITH CHECK (has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator'));
CREATE POLICY approval_steps_insert_workflow_proprio ON public.approval_steps FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.approval_workflows w JOIN public.solicitacoes s ON s.id = w.solicitacao_id
                       WHERE w.id = approval_steps.workflow_id AND s.solicitante_id = (SELECT auth.uid())));
CREATE POLICY approval_steps_select_grupo ON public.approval_steps FOR SELECT TO authenticated USING (tenant_in_my_group(tenant_id));
CREATE POLICY approval_steps_aprovador_decide_etapa ON public.approval_steps FOR UPDATE TO authenticated
  USING (status = 'pending' AND (((SELECT auth.uid()) = aprovador_id) OR ((SELECT auth.uid()) = aprovador_efetivo_id)
         OR has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator')))
  WITH CHECK (status = ANY (ARRAY['approved', 'rejected'])
         AND aprovador_pode_decidir_etapa(workflow_id, etapa, status, aprovador_id, aprovador_efetivo_id, (SELECT auth.uid())));
CREATE POLICY approval_steps_skip_workflow_rejeitado ON public.approval_steps FOR UPDATE TO authenticated
  USING (status = 'pending' AND EXISTS (SELECT 1 FROM public.approval_workflows w
                                         WHERE w.id = approval_steps.workflow_id AND w.status = 'rejected'))
  WITH CHECK (status = 'skipped');

CREATE POLICY tenant_isolation_approval_workflows ON public.approval_workflows AS RESTRICTIVE FOR ALL TO authenticated
  USING (tenant_in_my_group(tenant_id)) WITH CHECK (tenant_in_my_group(tenant_id));
CREATE POLICY "Admins and coordinators can create workflows" ON public.approval_workflows FOR INSERT TO authenticated
  WITH CHECK (has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator'));
CREATE POLICY approval_workflows_insert_solicitacao_propria ON public.approval_workflows FOR INSERT TO authenticated
  WITH CHECK (tenant_in_my_group(tenant_id) AND EXISTS (SELECT 1 FROM public.solicitacoes s
                WHERE s.id = approval_workflows.solicitacao_id AND s.solicitante_id = (SELECT auth.uid())));
CREATE POLICY "Admins and coordinators can delete workflows" ON public.approval_workflows FOR DELETE TO authenticated
  USING ((has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator'))
         AND organization_id IN (SELECT p.current_organization_id FROM public.profiles p WHERE p.user_id = (SELECT auth.uid())));
CREATE POLICY "Role-restricted workflow access" ON public.approval_workflows FOR SELECT TO authenticated
  USING (has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator') OR has_role((SELECT auth.uid()), 'finance'));
CREATE POLICY "Users can view their organization workflows" ON public.approval_workflows FOR SELECT
  USING (organization_id IN (SELECT current_organization_id FROM public.profiles WHERE user_id = (SELECT auth.uid())));
CREATE POLICY "Admins and coordinators can update workflows" ON public.approval_workflows FOR UPDATE TO authenticated
  USING (has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator'));
CREATE POLICY approval_workflows_update_envolvido ON public.approval_workflows FOR UPDATE TO authenticated
  USING (tenant_in_my_group(tenant_id) AND (has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator')
         OR EXISTS (SELECT 1 FROM public.approval_steps st WHERE st.workflow_id = approval_workflows.id
                     AND ((SELECT auth.uid()) = st.aprovador_id OR (SELECT auth.uid()) = st.aprovador_efetivo_id))
         OR EXISTS (SELECT 1 FROM public.solicitacoes s WHERE s.id = approval_workflows.solicitacao_id AND s.solicitante_id = (SELECT auth.uid()))))
  WITH CHECK (tenant_in_my_group(tenant_id) AND (has_role((SELECT auth.uid()), 'admin') OR has_role((SELECT auth.uid()), 'coordinator')
         OR EXISTS (SELECT 1 FROM public.approval_steps st WHERE st.workflow_id = approval_workflows.id
                     AND ((SELECT auth.uid()) = st.aprovador_id OR (SELECT auth.uid()) = st.aprovador_efetivo_id))
         OR EXISTS (SELECT 1 FROM public.solicitacoes s WHERE s.id = approval_workflows.solicitacao_id AND s.solicitante_id = (SELECT auth.uid()))));
