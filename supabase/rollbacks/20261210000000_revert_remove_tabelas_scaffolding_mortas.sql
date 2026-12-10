-- Rollback de 20261210000000_remove_tabelas_scaffolding_mortas.sql
--
-- Recria as 9 tabelas exatamente como estavam em produção em 10/12/2026
-- (colunas, constraints, RLS e policies), vazias -- não havia dado a
-- restaurar (todas tinham 0 linhas antes do DROP). Só rode isto se alguma das
-- 9 ganhar um consumidor real antes do mecanismo que a substituiu evoluir
-- (ver comentário da migration de ida para qual tabela cobre o que hoje).

BEGIN;

CREATE TABLE IF NOT EXISTS public.aliquotas_tributarias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE CASCADE,
  regime public.regime_tributario NOT NULL,
  uf_origem text,
  uf_destino text,
  ncm text,
  icms numeric(6,4) DEFAULT 0,
  pis numeric(6,4) DEFAULT 0,
  cofins numeric(6,4) DEFAULT 0,
  iss numeric(6,4) DEFAULT 0,
  ipi numeric(6,4) DEFAULT 0,
  vigencia_inicio date NOT NULL DEFAULT CURRENT_DATE,
  vigencia_fim date,
  observacoes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.aliquotas_tributarias ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Grupo ve suas aliquotas" ON public.aliquotas_tributarias
  FOR SELECT TO authenticated USING (organization_id = get_user_grupo_id());
CREATE POLICY "Admin coord gerencia aliquotas" ON public.aliquotas_tributarias
  FOR ALL TO authenticated
  USING (organization_id = get_user_grupo_id() AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role)))
  WITH CHECK (organization_id = get_user_grupo_id() AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role)));

CREATE TABLE IF NOT EXISTS public.approval_hierarchy (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  superior_id uuid REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  cost_center_id uuid REFERENCES public.cost_centers(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  max_approval_amount numeric(15,2) DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  UNIQUE (user_id, cost_center_id)
);
ALTER TABLE public.approval_hierarchy ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_approval_hierarchy" ON public.approval_hierarchy
  FOR ALL TO authenticated USING (tenant_in_my_group(tenant_id)) WITH CHECK (tenant_in_my_group(tenant_id));
CREATE POLICY "approval_hierarchy_select_grupo" ON public.approval_hierarchy
  FOR SELECT TO authenticated USING (tenant_in_my_group(tenant_id));
CREATE POLICY "approval_hierarchy_escrita_gestao" ON public.approval_hierarchy
  FOR ALL TO authenticated
  USING (tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role)))
  WITH CHECK (tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role)));

CREATE TABLE IF NOT EXISTS public.entity_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  version_number int NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  changed_by uuid REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  changed_at timestamptz NOT NULL DEFAULT now(),
  change_summary text,
  CONSTRAINT unique_entity_version UNIQUE (entity_type, entity_id, version_number)
);
CREATE INDEX IF NOT EXISTS idx_versions_entity ON public.entity_versions(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_versions_date ON public.entity_versions(changed_at DESC);
ALTER TABLE public.entity_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Author or admin can view versions" ON public.entity_versions
  FOR SELECT USING (changed_by = auth.uid() OR has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "Author can insert own version" ON public.entity_versions
  FOR INSERT WITH CHECK (changed_by = auth.uid());

CREATE TABLE IF NOT EXISTS public.erp_field_mappings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id uuid NOT NULL REFERENCES public.erp_connections(id) ON UPDATE CASCADE ON DELETE CASCADE,
  entity text NOT NULL CHECK (entity = ANY (ARRAY['fornecedor','pedido','pagamento','nota_fiscal','solicitacao'])),
  source_field text NOT NULL,
  target_field text NOT NULL,
  transform_fn text,
  is_required boolean DEFAULT false,
  UNIQUE (connection_id, entity, source_field)
);
ALTER TABLE public.erp_field_mappings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ERP field mappings are visible to tenant admins" ON public.erp_field_mappings
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM erp_connections c WHERE c.id = erp_field_mappings.connection_id AND c.tenant_id = current_tenant_id()));

CREATE TABLE IF NOT EXISTS public.sourcing_pipeline (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo text NOT NULL,
  categoria_id uuid REFERENCES public.categorias(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  status text DEFAULT 'identification' CHECK (status = ANY (ARRAY['identification','baseline','strategy','execution','negotiation','completed','cancelled'])),
  baseline_value numeric,
  target_saving_percent numeric,
  estimated_saving_value numeric,
  actual_saving_value numeric,
  comprador_id uuid REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  start_date date,
  end_date date,
  organization_id uuid REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT
);
ALTER TABLE public.sourcing_pipeline ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_sourcing_pipeline" ON public.sourcing_pipeline
  FOR ALL TO authenticated USING (tenant_in_my_group(tenant_id)) WITH CHECK (tenant_in_my_group(tenant_id));
CREATE POLICY "sourcing_pipeline_select_grupo" ON public.sourcing_pipeline
  FOR SELECT TO authenticated USING (tenant_in_my_group(tenant_id));
CREATE POLICY "sourcing_pipeline_escrita_gestao" ON public.sourcing_pipeline
  FOR ALL TO authenticated
  USING (tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role)))
  WITH CHECK (tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role)));

CREATE TABLE IF NOT EXISTS public.sourcing_response_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  response_id uuid NOT NULL REFERENCES public.sourcing_responses(id) ON UPDATE CASCADE ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.sourcing_event_questions(id) ON UPDATE CASCADE ON DELETE CASCADE,
  resposta_text text,
  resposta_number numeric,
  resposta_choice jsonb,
  resposta_file_url text,
  score_manual numeric,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  UNIQUE (response_id, question_id)
);
ALTER TABLE public.sourcing_response_answers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_sourcing_response_answers" ON public.sourcing_response_answers
  FOR ALL TO authenticated USING (tenant_in_my_group(tenant_id)) WITH CHECK (tenant_in_my_group(tenant_id));
CREATE POLICY "sourcing_response_answers_select_grupo" ON public.sourcing_response_answers
  FOR SELECT TO authenticated USING (tenant_in_my_group(tenant_id));
CREATE POLICY "sourcing_response_answers_escrita_ordem" ON public.sourcing_response_answers
  FOR ALL TO authenticated
  USING (tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_role) OR has_role(auth.uid(),'finance'::app_role)))
  WITH CHECK (tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role) OR has_role(auth.uid(),'buyer'::app_role) OR has_role(auth.uid(),'finance'::app_role)));

CREATE TABLE IF NOT EXISTS public.user_organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE CASCADE,
  organization_id uuid REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE CASCADE,
  role text DEFAULT 'member',
  is_default boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  UNIQUE (user_id, organization_id)
);
ALTER TABLE public.user_organizations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can see their own memberships" ON public.user_organizations
  FOR SELECT USING (user_id = auth.uid());

-- Criada depois de user_organizations: a policy de SELECT referencia essa tabela.
CREATE TABLE IF NOT EXISTS public.spend_forecasts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  categoria_id uuid REFERENCES public.categorias(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  forecast_date date NOT NULL,
  estimated_value numeric NOT NULL,
  confidence_level numeric,
  metadata jsonb DEFAULT '{}'::jsonb,
  organization_id uuid REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  created_at timestamptz DEFAULT now(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE RESTRICT
);
ALTER TABLE public.spend_forecasts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant isolation for spend_forecasts" ON public.spend_forecasts
  FOR SELECT USING (
    organization_id = get_user_grupo_id()
    OR organization_id IN (SELECT uo.organization_id FROM user_organizations uo WHERE uo.user_id = auth.uid())
    OR tenant_in_my_group(tenant_id)
  );
CREATE POLICY "tenant_isolation_spend_forecasts" ON public.spend_forecasts
  FOR ALL TO authenticated USING (tenant_in_my_group(tenant_id)) WITH CHECK (tenant_in_my_group(tenant_id));

CREATE TABLE IF NOT EXISTS public.workflow_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE CASCADE,
  instance_id uuid NOT NULL REFERENCES public.workflow_instances(id) ON UPDATE CASCADE ON DELETE CASCADE,
  node_id text NOT NULL,
  assigned_to_role public.app_role,
  assigned_to_user uuid REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  title text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'pending' CHECK (status = ANY (ARRAY['pending','completed','rejected','cancelled'])),
  due_at timestamptz,
  completed_at timestamptz,
  completed_by uuid REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  outcome text,
  comments text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.workflow_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_workflow_tasks" ON public.workflow_tasks
  FOR ALL TO authenticated USING (tenant_in_my_group(tenant_id)) WITH CHECK (tenant_in_my_group(tenant_id));
CREATE POLICY "workflow_tasks_select_grupo" ON public.workflow_tasks
  FOR SELECT TO authenticated USING (tenant_in_my_group(tenant_id));
CREATE POLICY "workflow_tasks_escrita_gestao" ON public.workflow_tasks
  FOR ALL TO authenticated
  USING (tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role)))
  WITH CHECK (tenant_in_my_group(tenant_id) AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'coordinator'::app_role)));

-- workflow_audit_log.task_id perdeu a FK quando workflow_tasks foi dropada
-- (CASCADE); com a tabela de volta, a FK pode ser restaurada.
ALTER TABLE public.workflow_audit_log
  ADD CONSTRAINT workflow_audit_log_task_id_fkey
  FOREIGN KEY (task_id) REFERENCES public.workflow_tasks(id) ON UPDATE CASCADE ON DELETE SET NULL;

COMMIT;
