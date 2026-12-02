-- ============================================================================
-- Rollback de 20261202040000_fecha_policies_globais.sql
--
-- ATENCAO: isto REABRE a leitura global. Depois de rodar, qualquer usuario
-- logado, de qualquer empresa, volta a ler `entity_versions` inteira (inclusive
-- `data jsonb` de entidade de outra empresa) e `cron_heartbeats` inteira.
-- So rode se o fechamento estiver barrando um fluxo legitimo -- e nesse caso o
-- certo e corrigir o predicado, nao reabrir a porta.
-- ============================================================================

DROP POLICY IF EXISTS "Admins can read cron heartbeats" ON public.cron_heartbeats;
CREATE POLICY "Authenticated users can read cron heartbeats" ON public.cron_heartbeats
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Author or admin can view versions" ON public.entity_versions;
CREATE POLICY "Authenticated can view versions" ON public.entity_versions
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Author can insert own version" ON public.entity_versions;
CREATE POLICY "Authenticated can insert versions" ON public.entity_versions
  FOR INSERT TO authenticated
  WITH CHECK ((changed_by IS NULL) OR (auth.uid() = changed_by));
