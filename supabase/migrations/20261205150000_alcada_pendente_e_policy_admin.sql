-- Critico 2 + critico 8 da auditoria de 05/12/2026.
--
-- 2) Solicitacao criada sem regra de alcada so existia na DLQ do localStorage:
--    quem reprocessava era o navegador que criou, e limpar o navegador apagava
--    o rastro. As colunas abaixo deixam a pendencia visivel em /aprovacoes.
--
-- 8) A policy ALL "Users can manage their organization workflows" (roles=public)
--    permitia que qualquer membro inserisse/alterasse/apagasse o processo de
--    aprovacao da organizacao. As policies de INSERT/UPDATE de admin/coordinator
--    ja existem; a de DELETE entra aqui, e so depois disso a ALL permissiva sai.

ALTER TABLE public.approval_workflows
  ADD COLUMN IF NOT EXISTS motivo_sem_alcada text,
  ADD COLUMN IF NOT EXISTS sem_alcada_registrado_por uuid;

COMMENT ON COLUMN public.approval_workflows.motivo_sem_alcada IS
  'Por que a solicitacao entrou na fila de aprovacao sem regra de alcada nem gestor de centro de custo.';
COMMENT ON COLUMN public.approval_workflows.sem_alcada_registrado_por IS
  'Quem estava logado quando o sistema registrou a solicitacao sem alcada.';

DROP POLICY IF EXISTS "Admins and coordinators can delete workflows" ON public.approval_workflows;
CREATE POLICY "Admins and coordinators can delete workflows"
  ON public.approval_workflows
  FOR DELETE
  TO authenticated
  USING (
    (has_role(auth.uid(), 'admin'::public.app_role) OR has_role(auth.uid(), 'coordinator'::public.app_role))
    AND organization_id IN (
      SELECT p.current_organization_id
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can manage their organization workflows" ON public.approval_workflows;

DO $$
DECLARE
  v_colunas integer;
  v_delete_policy integer;
  v_all_public integer;
BEGIN
  SELECT count(*) INTO v_colunas
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'approval_workflows'
    AND column_name IN ('motivo_sem_alcada', 'sem_alcada_registrado_por');

  IF v_colunas <> 2 THEN
    RAISE EXCEPTION 'alcada: colunas de pendencia faltando (esperado 2, encontrado %)', v_colunas;
  END IF;

  SELECT count(*) INTO v_delete_policy
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'approval_workflows'
    AND cmd = 'DELETE'
    AND 'authenticated' = ANY(roles);

  IF v_delete_policy = 0 THEN
    RAISE EXCEPTION 'alcada: nenhuma policy de DELETE para authenticated em approval_workflows';
  END IF;

  SELECT count(*) INTO v_all_public
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'approval_workflows'
    AND cmd = 'ALL'
    AND 'public' = ANY(roles);

  IF v_all_public > 0 THEN
    RAISE EXCEPTION 'alcada: policy ALL para public ainda existe em approval_workflows';
  END IF;
END $$;
