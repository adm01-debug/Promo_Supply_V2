-- ============================================================================
-- Rollback de 20261202030000_guard_workflow_aprovacao_sem_etapa_pendente.sql
--
-- ATENCAO: depois disto, qualquer usuario da organizacao volta a poder marcar
-- `approval_workflows.status = 'approved'` com etapas ainda pendentes -- a
-- escalacao de privilegio medida em producao em 2026-12-02. Só rode se o
-- gatilho estiver barrando um fluxo legitimo, e nesse caso corrija a regra em
-- vez de deixar o buraco aberto.
-- ============================================================================

DROP TRIGGER IF EXISTS a1_guard_workflow_status_legitimo ON public.approval_workflows;
DROP FUNCTION IF EXISTS public.guard_workflow_status_legitimo();
