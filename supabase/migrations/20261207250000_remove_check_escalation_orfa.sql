-- public.check_escalation() e uma copia orfa do escalonamento de aprovacao vencida:
-- nenhum chamador (tela, edge, cron, gatilho). O escalonamento que roda e a edge
-- check-approval-escalations (job 114), corrigida de proposito para NAO mudar o status
-- do workflow: 'escalated' sem avancar etapa_atual faz a aprovacao sumir da fila do
-- aprovador e trava a solicitacao (QA J3-17). Esta funcao ainda faz exatamente isso e
-- tem EXECUTE para service_role; remove-la evita reintroduzir a falha por engano.
--
-- Sem CASCADE: se algo dependesse dela, o DROP falharia em vez de levar o dependente.
-- Reversao: supabase/rollbacks/20261207250000_restaura_check_escalation_orfa.sql

DROP FUNCTION IF EXISTS public.check_escalation();

DO $prova$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.proname = 'check_escalation'
    ) THEN
        RAISE EXCEPTION 'public.check_escalation ainda existe';
    END IF;
END
$prova$;
