-- Reverte 20261127200000_severity_canonica_system_alerts.sql.
--
-- O arquivo original (de outra sessao) documentou os passos da reversao apenas
-- como comentario no cabecalho, sem criar este arquivo -- a convencao do repo e
-- um rollback versionado por migration. Aqui estao os mesmos tres passos.
--
-- ATENCAO: o `UPDATE` de normalizacao do original NAO e revertido, de proposito.
-- Ele passou valores como 'critical'/'high' para 'CRITICAL'/'HIGH'; voltar
-- exigiria saber a caixa anterior linha por linha, que nao foi guardada. A forma
-- canonica (maiuscula) e a que o indice
-- `idx_system_alerts_pending_dispatch` e o `useCriticalAlertsBadge` esperam,
-- entao manter o dado normalizado e o comportamento seguro: so a TRAVA sai.
DROP TRIGGER IF EXISTS trg_system_alerts_severity_canonica ON public.system_alerts;
DROP FUNCTION IF EXISTS public.system_alerts_severity_canonica();
ALTER TABLE public.system_alerts
  DROP CONSTRAINT IF EXISTS system_alerts_severity_canonica_check;
