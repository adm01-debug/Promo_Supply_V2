-- ============================================================================
-- Rollback de 20261207360000_qualificacao_historico_com_produtor_e_tenant.sql
--
-- NAO esta no fluxo de deploy: so rode a mao se a trilha de qualificacao
-- precisar voltar ao estado anterior.
--
-- ATENCAO: devolver UPDATE/DELETE/TRUNCATE a `authenticated` e `anon` permite
-- zerar a trilha (TRUNCATE nao passa por RLS), e remover a policy restritiva
-- volta a deixar qualquer comprador ler a trilha de todas as empresas. As linhas
-- ja gravadas pelos gatilhos permanecem na tabela.
-- ============================================================================

DROP TRIGGER IF EXISTS a_qualification_history_documento ON public.supplier_documents;
DROP TRIGGER IF EXISTS qualification_history_nota_insert ON public.supplier_qualification_scores;
DROP TRIGGER IF EXISTS qualification_history_nota_update ON public.supplier_qualification_scores;

DROP FUNCTION IF EXISTS public.registrar_historico_documento_qualificacao();
DROP FUNCTION IF EXISTS public.registrar_historico_nota_qualificacao();

DROP INDEX IF EXISTS public.idx_qualification_history_created_at;

GRANT UPDATE, DELETE, TRUNCATE ON public.qualification_history TO authenticated;

DROP POLICY IF EXISTS tenant_isolation_qualification_history ON public.qualification_history;
