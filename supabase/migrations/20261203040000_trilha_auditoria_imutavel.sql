-- ============================================================================
-- A trilha de auditoria de orcamento e a financeira podiam ser APAGADAS por
-- usuario comum.
--
-- DOCS/CODEBASE_ATLAS/02_FLUXOS_CRITICOS.md:70 promete que o trigger
-- `audit_pagamento_changes` grava "audit log imutavel". A escrita existe e
-- funciona (`trg_audit_pagamentos` em `pagamentos`, `trigger_log_budget_changes`
-- em `department_budgets`), mas a imutabilidade nao: medido no banco oficial
-- (lmypcdfsrgfftzhxawao) em 02/12/2026, `information_schema.role_table_grants`
-- devolvia, para `authenticated` E `anon`:
--
--   budget_audit_logs     DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
--   financial_audit_logs  DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
--
-- contra o padrao certo, que a propria trilha principal ja usa:
--
--   audit_logs            INSERT, REFERENCES, SELECT, TRIGGER
--
-- As duas tabelas tem RLS ligado (`pg_class.relrowsecurity` = true) e APENAS
-- policy de SELECT (`admin_view_budget_audit_logs` e "Admins can view all audit
-- logs"). Isso faz o Postgres negar UPDATE e DELETE em silencio, por falta de
-- policy -- mas **TRUNCATE nao passa por RLS**: row-level security nao se aplica
-- a TRUNCATE, por definicao. Com o GRANT acima, a trilha financeira e a de
-- orcamento podiam ser zeradas por completo, e nenhuma policy impediria.
--
-- Hoje ha 32 linhas em `budget_audit_logs` e 1 em `financial_audit_logs`: e a
-- unica evidencia de quem alterou teto de orcamento e pagamento.
--
-- O fix e so de privilegio, no padrao que o repo ja adota em `audit_logs`:
-- revogar UPDATE, DELETE e TRUNCATE de `authenticated` e `anon`.
--
-- Por que nao quebra nada:
--  1. As tres funcoes que escrevem ou expurgam sao SECURITY DEFINER
--     (`pg_proc.prosecdef` = true em `log_budget_changes`,
--     `audit_pagamento_changes` e `apply_lgpd_retention`), entao escrevem como
--     a dona da funcao e nao como quem chamou -- revogar de `authenticated` nao
--     as alcanca. O expurgo da LGPD roda pelo cron `lgpd_retention_daily`,
--     como `postgres`.
--  2. Nenhum codigo do repo toca essas tabelas:
--     `grep -rn "budget_audit_logs\|financial_audit_logs" src/ supabase/ scripts/`
--     fora do gerado `src/integrations/supabase/types.ts` nao devolve nada --
--     zero `.from(...)`, zero RPC.
--  3. INSERT e SELECT ficam como estao, igual a `audit_logs`. O INSERT de
--     `authenticated` ja era inerte, porque nenhuma das duas tabelas tem policy
--     de INSERT e a RLS nega por falta de policy; revogar seria churn.
--
-- `service_role` segue com tudo: e por ele que a automacao e o expurgo passam.
-- Idempotente: REVOKE de privilegio ausente nao falha.
-- ============================================================================

REVOKE UPDATE, DELETE, TRUNCATE ON public.budget_audit_logs FROM authenticated;
REVOKE UPDATE, DELETE, TRUNCATE ON public.budget_audit_logs FROM anon;

REVOKE UPDATE, DELETE, TRUNCATE ON public.financial_audit_logs FROM authenticated;
REVOKE UPDATE, DELETE, TRUNCATE ON public.financial_audit_logs FROM anon;

-- Prova: nenhum dos dois papeis de usuario mantem privilegio de escrita
-- destrutiva nas duas trilhas.
DO $prova$
DECLARE
  v_sobrou text;
BEGIN
  SELECT string_agg(format('%s/%s/%s', table_name, grantee, privilege_type), ', ' ORDER BY table_name, grantee, privilege_type)
    INTO v_sobrou
    FROM information_schema.role_table_grants
   WHERE table_schema = 'public'
     AND table_name IN ('budget_audit_logs', 'financial_audit_logs')
     AND grantee IN ('authenticated', 'anon')
     AND privilege_type IN ('UPDATE', 'DELETE', 'TRUNCATE');

  IF v_sobrou IS NOT NULL THEN
    RAISE EXCEPTION 'privilegio destrutivo ainda concedido na trilha de auditoria: %', v_sobrou;
  END IF;
END
$prova$;
