-- Limites de SLA de pedido por empresa. A tela guardava os valores so no navegador e a edge
-- check-sla-alerts usava 2 dias fixos; agora os dois leem daqui. Sem linha, a edge mantem 2 dias.
CREATE TABLE IF NOT EXISTS public.sla_config (
  tenant_id     uuid        PRIMARY KEY REFERENCES public.tenants(id) ON UPDATE CASCADE ON DELETE CASCADE,
  warning_days  integer     NOT NULL DEFAULT 2,
  critical_days integer     NOT NULL DEFAULT 1,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sla_config_dias_check
    CHECK (critical_days >= 1 AND warning_days >= critical_days AND warning_days <= 30)
);

ALTER TABLE public.sla_config ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.sla_config FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.sla_config TO authenticated;
GRANT ALL ON public.sla_config TO service_role;

DROP TRIGGER IF EXISTS a_fill_tenant_id ON public.sla_config;
CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.sla_config
  FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();

DROP TRIGGER IF EXISTS update_sla_config_updated_at ON public.sla_config;
CREATE TRIGGER update_sla_config_updated_at BEFORE UPDATE ON public.sla_config
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP POLICY IF EXISTS tenant_isolation_sla_config ON public.sla_config;
CREATE POLICY tenant_isolation_sla_config ON public.sla_config
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.tenant_in_my_group(tenant_id))
  WITH CHECK (public.tenant_in_my_group(tenant_id));

DROP POLICY IF EXISTS sla_config_select_grupo ON public.sla_config;
CREATE POLICY sla_config_select_grupo ON public.sla_config
  FOR SELECT TO authenticated
  USING (public.tenant_in_my_group(tenant_id));

DROP POLICY IF EXISTS sla_config_escrita_gestao ON public.sla_config;
-- Configuracao se troca, nao se apaga: sem FOR ALL e sem DELETE para quem esta logado.
CREATE POLICY sla_config_insere_gestao ON public.sla_config
  FOR INSERT TO authenticated
  WITH CHECK (
    public.tenant_in_my_group(tenant_id)
    AND (public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
      OR public.has_role((SELECT auth.uid()), 'coordinator'::public.app_role))
  );
DROP POLICY IF EXISTS sla_config_altera_gestao ON public.sla_config;
CREATE POLICY sla_config_altera_gestao ON public.sla_config
  FOR UPDATE TO authenticated
  USING (
    public.tenant_in_my_group(tenant_id)
    AND (public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
      OR public.has_role((SELECT auth.uid()), 'coordinator'::public.app_role))
  )
  WITH CHECK (
    public.tenant_in_my_group(tenant_id)
    AND (public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
      OR public.has_role((SELECT auth.uid()), 'coordinator'::public.app_role))
  );

DO $$
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.sla_config'::regclass) THEN
    RAISE EXCEPTION 'sla_config sem RLS';
  END IF;
  IF has_table_privilege('anon', 'public.sla_config', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE') THEN
    RAISE EXCEPTION 'sla_config acessivel por anon';
  END IF;
  IF has_table_privilege('authenticated', 'public.sla_config', 'TRUNCATE') THEN
    RAISE EXCEPTION 'sla_config com TRUNCATE para authenticated';
  END IF;
  IF (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = 'sla_config') <> 4 THEN
    RAISE EXCEPTION 'sla_config sem as 4 politicas esperadas';
  END IF;
  -- Configuracao se troca, nao se apaga: quem esta logado nao pode DELETE.
  IF has_table_privilege('authenticated', 'public.sla_config', 'DELETE') THEN
    RAISE EXCEPTION 'sla_config permite apagar configuracao';
  END IF;
  IF (SELECT count(*) FROM pg_trigger WHERE tgrelid = 'public.sla_config'::regclass AND NOT tgisinternal) <> 2 THEN
    RAISE EXCEPTION 'sla_config sem os 2 gatilhos esperados';
  END IF;
END $$;
