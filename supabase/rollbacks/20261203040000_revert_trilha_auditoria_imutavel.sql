-- ============================================================================
-- Rollback de 20261203040000_trilha_auditoria_imutavel.sql
--
-- ATENCAO: isto devolve a `authenticated` e a `anon` o poder de APAGAR a trilha
-- de auditoria de orcamento e a financeira. Com TRUNCATE concedido, qualquer um
-- desses papeis zera as duas tabelas por completo, e a RLS NAO impede --
-- row-level security nao se aplica a TRUNCATE. Depois disso nao existe mais
-- evidencia de quem alterou teto de orcamento ou pagamento, e a promessa de
-- "audit log imutavel" (DOCS/CODEBASE_ATLAS/02_FLUXOS_CRITICOS.md:70) deixa de
-- valer.
--
-- Nenhum codigo do repo precisa desses privilegios: as funcoes que escrevem sao
-- SECURITY DEFINER e nenhuma tela toca essas tabelas. So rode se um fluxo
-- legitimo e novo estiver sendo barrado -- e nesse caso prefira uma funcao
-- SECURITY DEFINER a reabrir o privilegio.
-- ============================================================================

GRANT UPDATE, DELETE, TRUNCATE ON public.budget_audit_logs TO authenticated;
GRANT UPDATE, DELETE, TRUNCATE ON public.budget_audit_logs TO anon;

GRANT UPDATE, DELETE, TRUNCATE ON public.financial_audit_logs TO authenticated;
GRANT UPDATE, DELETE, TRUNCATE ON public.financial_audit_logs TO anon;
