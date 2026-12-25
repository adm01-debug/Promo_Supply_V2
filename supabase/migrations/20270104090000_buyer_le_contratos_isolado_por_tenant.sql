-- ============================================
-- MIGRATION: isola buyer_le_* por tenancy em contratos
-- Refs: resgate do commit 04d94bae9 (fix(rls), 12/11/2026), nunca incorporado a main.
--
-- Causa: as policies tenant_isolation_* de contracts/contract_items/
-- contract_documents sao PERMISSIVE e combinam por OR. A policy buyer_le_* sem
-- check de tenant liberava, para qualquer buyer, leitura de contratos, itens e
-- documentos de TODAS as empresas.
--
-- Producao em 25/12/2026 confirmava a brecha: as 3 policies tinham apenas
--   USING (has_role(auth.uid(), 'buyer'::app_role))
-- sem tenant_in_my_group.
--
-- Efeito: buyer continua lendo (SELECT) — nao cria, nao altera, nao apaga.
-- Cada policy passa a exigir tenant_in_my_group(tenant_id) junto do papel.
-- ============================================

DROP POLICY IF EXISTS buyer_le_contracts ON public.contracts;
CREATE POLICY buyer_le_contracts ON public.contracts
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'buyer'::app_role)
         AND public.tenant_in_my_group(tenant_id));

DROP POLICY IF EXISTS buyer_le_contract_items ON public.contract_items;
CREATE POLICY buyer_le_contract_items ON public.contract_items
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'buyer'::app_role)
         AND public.tenant_in_my_group(tenant_id));

DROP POLICY IF EXISTS buyer_le_contract_documents ON public.contract_documents;
CREATE POLICY buyer_le_contract_documents ON public.contract_documents
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'buyer'::app_role)
         AND public.tenant_in_my_group(tenant_id));
