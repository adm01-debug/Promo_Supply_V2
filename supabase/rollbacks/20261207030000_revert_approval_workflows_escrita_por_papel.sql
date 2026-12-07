-- ============================================================================
-- Rollback de 20261207030000_approval_workflows_escrita_por_papel.sql
--
-- ATENCAO: isto devolve a QUALQUER membro autenticado do tenant o poder de
-- alterar e APAGAR o fluxo de aprovacao de qualquer compra. Como
-- approval_steps_workflow_id_fkey e ON DELETE CASCADE e
-- approval_history_workflow_id_fkey e SET NULL, um DELETE apaga as etapas e
-- cega o historico -- nao fica evidencia de quem aprovou o que. Tambem volta a
-- permitir aprovar fluxo de ZERO etapas (compra aprovada sem aprovador), que o
-- gatilho trg_workflow_approved_promotes_solicitacao promove para 'aprovada'.
--
-- Use apenas se a escrita por papel tiver quebrado um caminho de tela que nao
-- foi previsto. Medido em 06/12: nenhum `.delete()` em approval_workflows em
-- src/, e os 3 UPDATEs do front (total_etapas/motivo_sem_alcada pelo
-- solicitante, status/etapa_atual pelo aprovador) seguem cobertos.
-- ============================================================================

DROP POLICY IF EXISTS approval_workflows_insert_solicitacao_propria ON public.approval_workflows;
DROP POLICY IF EXISTS approval_workflows_update_envolvido ON public.approval_workflows;

CREATE POLICY approval_workflows_manage_tenant
  ON public.approval_workflows
  AS PERMISSIVE
  FOR ALL
  TO authenticated
  USING (
    public.tenant_in_my_group(tenant_id)
    AND organization_id IN (
      SELECT p.current_organization_id FROM public.profiles p WHERE p.user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.tenant_in_my_group(tenant_id)
    AND organization_id IN (
      SELECT p.current_organization_id FROM public.profiles p WHERE p.user_id = auth.uid()
    )
  );

-- Guard de status volta a contar so pendentes e rejeitadas (fluxo de zero
-- etapas aprova de novo).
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
    count(*) FILTER (WHERE s.status = 'rejected')
    INTO v_pendentes, v_rejeitadas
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
  END IF;

  IF NEW.status = 'rejected' AND v_rejeitadas = 0 THEN
    RAISE EXCEPTION 'Fluxo nao pode ser rejeitado: nenhuma etapa foi rejeitada'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;
