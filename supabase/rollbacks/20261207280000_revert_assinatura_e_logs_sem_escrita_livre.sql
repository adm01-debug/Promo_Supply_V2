-- ============================================================================
-- Rollback de 20261207280000_assinatura_e_logs_sem_escrita_livre.sql
--
-- ATENCAO: reabre a brecha. Depois deste arquivo qualquer usuario logado do grupo volta a poder
-- marcar assinatura como 'signed' sem registro, inserir registro de assinatura arbitrario,
-- encher rate_limit_logs com o id de outro usuario (deixando-o em 429) e gravar geo_access_logs
-- falsos. Restaura o estado do snapshot (docs/contexto/supabase/tables/public/<tabela>.md):
-- policies `auth.uid() IS NOT NULL` e GRANT amplo a authenticated. So rode se um fluxo legitimo novo
-- estiver sendo barrado -- e nesse caso prefira funcao SECURITY DEFINER a reabrir o privilegio.
-- ============================================================================

GRANT ALL ON public.signature_requests TO authenticated;
GRANT ALL ON public.signature_records TO authenticated;
GRANT ALL ON public.rate_limit_logs TO authenticated;
GRANT ALL ON public.geo_access_logs TO authenticated;

DROP POLICY IF EXISTS assinatura_cria_solicitacao ON public.signature_requests;
CREATE POLICY assinatura_cria_solicitacao ON public.signature_requests
  FOR INSERT TO public
  WITH CHECK (auth.uid() IS NOT NULL AND requested_by = auth.uid());

DROP POLICY IF EXISTS assinatura_atualiza_solicitacao ON public.signature_requests;
CREATE POLICY assinatura_atualiza_solicitacao ON public.signature_requests
  FOR UPDATE TO public
  USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS assinatura_insere_registro ON public.signature_records;
CREATE POLICY assinatura_insere_registro ON public.signature_records
  FOR INSERT TO public
  WITH CHECK (auth.uid() IS NOT NULL AND signed_by = auth.uid());

DROP POLICY IF EXISTS "Authenticated insert rate limit logs" ON public.rate_limit_logs;
CREATE POLICY "Authenticated insert rate limit logs" ON public.rate_limit_logs
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Authenticated can insert geo access logs" ON public.geo_access_logs;
CREATE POLICY "Authenticated can insert geo access logs" ON public.geo_access_logs
  FOR INSERT TO public
  WITH CHECK (auth.uid() IS NOT NULL);
