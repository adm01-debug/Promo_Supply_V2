-- ---------------------------------------------------------------------------
-- Escrita em approval_workflows passa a respeitar papel (auditoria 05/12 #8)
--
-- Causa: 20261205122300_hardening_workflow_lockout.sql:58-86 criou
-- `approval_workflows_manage_tenant` AS PERMISSIVE FOR ALL TO authenticated
-- checando so tenant + organizacao. Como policy PERMISSIVE e somada (OR) as
-- demais, as policies "Admins and coordinators can update/delete workflows"
-- deixaram de restringir nada: qualquer membro autenticado do tenant podia
-- UPDATE e DELETE no fluxo de aprovacao de qualquer compra. O DELETE e pior do
-- que parece: approval_steps_workflow_id_fkey e ON DELETE CASCADE (apaga as
-- etapas) e approval_history_workflow_id_fkey e SET NULL (cega o historico).
-- A 20261205150000:72 so provou que nao sobrou policy ALL para o role `public`,
-- nao para `authenticated`.
--
-- Nenhuma tela regride: o front so faz INSERT (useApprovalWorkflow.ts:264,
-- useAlcadaSemRegra.ts:36), UPDATE de total_etapas/motivo_sem_alcada
-- (useApprovalWorkflow.ts:343,349; useAlcadaSemRegra.ts:117) e UPDATE de
-- status/etapa_atual pelo aprovador (useApprovalWorkflow.ts:458,468,509).
-- Nao existe `.delete()` em approval_workflows em src/. A edge
-- check-approval-escalations usa SUPABASE_SERVICE_ROLE_KEY (index.ts:26-28) e
-- ignora RLS.
--
-- A leitura continua pelas policies que ja existem ("Users can view their
-- organization workflows" e "Role-restricted workflow access"); o DELETE
-- continua pela policy de admin/coordenador que ja existe.
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS approval_workflows_manage_tenant ON public.approval_workflows;
DROP POLICY IF EXISTS "Users can manage their organization workflows" ON public.approval_workflows;

-- INSERT: o solicitante abre o fluxo da propria solicitacao (mesmo desenho de
-- approval_steps_insert_workflow_proprio). Admin/coordenador continuam pela
-- policy "Admins and coordinators can create workflows".
DROP POLICY IF EXISTS approval_workflows_insert_solicitacao_propria ON public.approval_workflows;
CREATE POLICY approval_workflows_insert_solicitacao_propria
  ON public.approval_workflows
  AS PERMISSIVE
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.tenant_in_my_group(tenant_id)
    AND EXISTS (
      SELECT 1 FROM public.solicitacoes s
       WHERE s.id = approval_workflows.solicitacao_id
         AND s.solicitante_id = auth.uid()
    )
  );

-- UPDATE: admin/coordenador, o aprovador de alguma etapa do fluxo, ou o
-- solicitante (que precisa gravar total_etapas/motivo_sem_alcada logo apos o
-- insert). O que o solicitante NAO pode e aprovar: isso e barrado no trigger
-- guard_workflow_status_legitimo, abaixo, porque policy nao compara OLD/NEW.
DROP POLICY IF EXISTS approval_workflows_update_envolvido ON public.approval_workflows;
CREATE POLICY approval_workflows_update_envolvido
  ON public.approval_workflows
  AS PERMISSIVE
  FOR UPDATE
  TO authenticated
  USING (
    public.tenant_in_my_group(tenant_id)
    AND (
      public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'coordinator'::app_role)
      OR EXISTS (
        SELECT 1 FROM public.approval_steps st
         WHERE st.workflow_id = approval_workflows.id
           AND auth.uid() IN (st.aprovador_id, st.aprovador_efetivo_id)
      )
      OR EXISTS (
        SELECT 1 FROM public.solicitacoes s
         WHERE s.id = approval_workflows.solicitacao_id
           AND s.solicitante_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    public.tenant_in_my_group(tenant_id)
    AND (
      public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'coordinator'::app_role)
      OR EXISTS (
        SELECT 1 FROM public.approval_steps st
         WHERE st.workflow_id = approval_workflows.id
           AND auth.uid() IN (st.aprovador_id, st.aprovador_efetivo_id)
      )
      OR EXISTS (
        SELECT 1 FROM public.solicitacoes s
         WHERE s.id = approval_workflows.solicitacao_id
           AND s.solicitante_id = auth.uid()
      )
    )
  );

-- ---------------------------------------------------------------------------
-- Aprovar fluxo sem nenhuma etapa aprovada passa a ser recusado.
--
-- O guard contava etapas `pending` e `rejected`. No fluxo "sem alcada"
-- (total_etapas = 0, useApprovalWorkflow.ts:345-356) os dois contadores sao 0,
-- entao status = 'approved' passava — e trg_workflow_approved_promotes_solicitacao
-- promovia a solicitacao a 'aprovada'. Ou seja: compra aprovada sem aprovador.
-- Nenhum caminho legitimo aprova fluxo de zero etapas: o front deixa esse fluxo
-- em 'pending' com motivo_sem_alcada e manda corrigir a regra.
-- ---------------------------------------------------------------------------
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
$function$;

COMMENT ON FUNCTION public.guard_workflow_status_legitimo() IS
  'Auditoria 05/12 #8: status approved exige zero pendentes, zero rejeitadas e ao menos uma etapa aprovada (fluxo de total_etapas=0 nao aprova mais). Mantem solicitacao_id/valor imutaveis.';

-- ---------------------------------------------------------------------------
-- Prova
-- ---------------------------------------------------------------------------
DO $prova$
DECLARE
  v_all INTEGER;
  v_faltando TEXT[];
BEGIN
  SELECT count(*) INTO v_all
    FROM pg_policies
   WHERE schemaname = 'public' AND tablename = 'approval_workflows'
     AND cmd = 'ALL' AND permissive = 'PERMISSIVE';
  IF v_all > 0 THEN
    RAISE EXCEPTION 'approval_workflows ainda tem % policy ALL PERMISSIVE (escrita sem papel)', v_all;
  END IF;

  SELECT array_agg(p) INTO v_faltando
    FROM unnest(ARRAY[
      'approval_workflows_insert_solicitacao_propria',
      'approval_workflows_update_envolvido'
    ]) AS p
   WHERE NOT EXISTS (
     SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'approval_workflows' AND policyname = p
   );
  IF v_faltando IS NOT NULL THEN
    RAISE EXCEPTION 'policies nao criadas: %', v_faltando;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'approval_workflows'
       AND cmd = 'DELETE'
  ) THEN
    RAISE EXCEPTION 'approval_workflows ficou sem policy de DELETE (admin/coordenador)';
  END IF;

  IF position('v_aprovadas = 0' IN pg_get_functiondef('public.guard_workflow_status_legitimo()'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'guard_workflow_status_legitimo nao exige etapa aprovada';
  END IF;
END
$prova$;
