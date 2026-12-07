-- ============================================================================
-- public.exchange_rates: escrita so para admin (tela /admin/cambio).
--
-- Estado medido no snapshot de producao (branch contexto, 07/12/2026):
-- exchange_rates tem RLS ligada e UMA policy (exchange_rates_authenticated_read,
-- SELECT USING true). Os grants dao DML a `authenticated`, mas sem policy de
-- INSERT/UPDATE a RLS nega tudo: a tela de cotacao de cambio nao conseguiria
-- gravar. A tabela e' global (sem tenant_id), por isso a escrita fica restrita
-- ao papel admin via has_role(auth.uid(), 'admin').
--
-- Sem DELETE de proposito: cotacao errada se corrige por UPDATE.
-- Idempotente: DROP POLICY IF EXISTS + CREATE POLICY.
-- ============================================================================

DROP POLICY IF EXISTS exchange_rates_admin_insert ON public.exchange_rates;
CREATE POLICY exchange_rates_admin_insert
  ON public.exchange_rates
  FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS exchange_rates_admin_update ON public.exchange_rates;
CREATE POLICY exchange_rates_admin_update
  ON public.exchange_rates
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DO $$
DECLARE
  v_ins integer;
  v_upd integer;
  v_read integer;
BEGIN
  SELECT count(*) INTO v_ins FROM pg_policies
   WHERE schemaname = 'public' AND tablename = 'exchange_rates'
     AND policyname = 'exchange_rates_admin_insert' AND cmd = 'INSERT'
     AND 'authenticated' = ANY(roles);
  SELECT count(*) INTO v_upd FROM pg_policies
   WHERE schemaname = 'public' AND tablename = 'exchange_rates'
     AND policyname = 'exchange_rates_admin_update' AND cmd = 'UPDATE'
     AND 'authenticated' = ANY(roles);
  SELECT count(*) INTO v_read FROM pg_policies
   WHERE schemaname = 'public' AND tablename = 'exchange_rates'
     AND cmd = 'SELECT';

  IF v_ins <> 1 THEN
    RAISE EXCEPTION 'exchange_rates: policy de INSERT admin ausente (encontradas %)', v_ins;
  END IF;
  IF v_upd <> 1 THEN
    RAISE EXCEPTION 'exchange_rates: policy de UPDATE admin ausente (encontradas %)', v_upd;
  END IF;
  IF v_read < 1 THEN
    RAISE EXCEPTION 'exchange_rates: policy de SELECT sumiu';
  END IF;
END
$$;
