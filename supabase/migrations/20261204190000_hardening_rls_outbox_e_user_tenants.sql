-- ============================================================================
-- Varredura de RLS em producao (ref lmypcdfsrgfftzhxawao), 04/12/2026.
--
-- Medido no banco:
--   * 142 tabelas em `public`, todas com RLS habilitado.
--   * Nenhuma funcao SECURITY DEFINER em `public` sem `SET search_path`.
--   * Duas achados reais:
--
-- (1) `integration_outbox`: a policy de READ (`outbox_admin_read`) filtra so'
--     `has_role(auth.uid(),'admin')`; nada de tenant. O admin de um tenant lia
--     o payload de integracao outbound de TODOS os tenants (pedidos, dados de
--     ERP, PII de cliente). A de INSERT (`created_by = auth.uid()`) aceitava
--     enfileirar para qualquer `tenant_id`.
--
-- (2) `user_tenants`: INSERT e DELETE nao tinham policy. O GRANT default do
--     Supabase para `anon`/`authenticated` continua na tabela; sem policy o RLS
--     nega, mas qualquer grant/policy futura abriria a escrita. A escrita
--     legitima e' feita por trigger/RPC, entao INSERT e DELETE ficam negados
--     de forma explicita.
--
-- Reversao: DROP das policies novas e recriacao das duas originais de
-- integration_outbox (20260711153129) e das de user_tenants (20261127131500).
-- ============================================================================

-- (1) integration_outbox -----------------------------------------------------
DROP POLICY IF EXISTS outbox_admin_read ON public.integration_outbox;
CREATE POLICY outbox_admin_read
  ON public.integration_outbox FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    AND (public.tenant_in_my_group(tenant_id) OR tenant_id IS NULL)
  );

DROP POLICY IF EXISTS outbox_authenticated_enqueue ON public.integration_outbox;
CREATE POLICY outbox_authenticated_enqueue
  ON public.integration_outbox FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND (public.tenant_in_my_group(tenant_id) OR tenant_id IS NULL)
  );

-- (2) user_tenants: escrita so' pelo backend --------------------------------
DROP POLICY IF EXISTS user_tenants_sem_insert_cliente ON public.user_tenants;
CREATE POLICY user_tenants_sem_insert_cliente
  ON public.user_tenants FOR INSERT TO anon, authenticated
  WITH CHECK (false);

DROP POLICY IF EXISTS user_tenants_sem_delete_cliente ON public.user_tenants;
CREATE POLICY user_tenants_sem_delete_cliente
  ON public.user_tenants FOR DELETE TO anon, authenticated
  USING (false);

-- Prova do que foi criado.
DO $prova$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'integration_outbox'
       AND policyname = 'outbox_admin_read'
       AND qual::text ILIKE '%tenant%'
  ) THEN
    RAISE EXCEPTION 'outbox_admin_read continua sem filtro de tenant';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'integration_outbox'
       AND policyname = 'outbox_authenticated_enqueue'
       AND with_check::text ILIKE '%tenant%'
  ) THEN
    RAISE EXCEPTION 'outbox_authenticated_enqueue continua sem filtro de tenant';
  END IF;

  IF (SELECT count(*) FROM pg_policies
       WHERE schemaname = 'public' AND tablename = 'user_tenants' AND cmd = 'INSERT') <> 1
     OR (SELECT count(*) FROM pg_policies
          WHERE schemaname = 'public' AND tablename = 'user_tenants' AND cmd = 'DELETE') <> 1 THEN
    RAISE EXCEPTION 'user_tenants ficou com policies de escrita ambiguas';
  END IF;

  RAISE NOTICE 'Hardening: outbox isolada por tenant e user_tenants sem escrita de cliente.';
END $prova$;
