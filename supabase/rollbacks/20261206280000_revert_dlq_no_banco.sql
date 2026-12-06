-- Reversao de 20261206280000_dlq_de_aprovacao_no_banco.sql
-- A fila volta a viver so no localStorage do hook useWorkflowDLQ.

BEGIN;

DROP POLICY IF EXISTS workflow_dlq_update_grupo ON public.workflow_dlq;
DROP POLICY IF EXISTS workflow_dlq_insert_proprio ON public.workflow_dlq;
DROP POLICY IF EXISTS workflow_dlq_select_grupo ON public.workflow_dlq;
DROP TABLE IF EXISTS public.workflow_dlq;

COMMIT;
