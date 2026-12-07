-- RLS-01 -- Alta
--
-- Problema: `authenticated` tem grant de TABELA INTEIRA em public.user_tenants
-- (DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE) --
-- default privileges do schema public. A migration 20261127131500 fez
-- `GRANT UPDATE (is_default)` achando que isso travava tenant_id/role, mas grant
-- por coluna NAO restringe quando o UPDATE de tabela inteira ja existe. A policy
-- "Users can toggle their own default tenant" so checa `user_id = auth.uid()`.
-- Resultado: o usuario logado faz PATCH em user_tenants trocando o proprio
-- tenant_id (ou role) e passa a ser "membro" de outra organizacao
-- (guard_profile_org_change, user_belongs_to_tenant, tenant_in_my_group,
-- policies storage_tenant_* e edges que resolvem tenant por user_tenants).
--
-- Correcao: tirar tudo de `authenticated` e devolver so o que o app usa:
--   SELECT              -> useAuth.tsx:170 e edges (ler os proprios vinculos)
--   UPDATE (is_default) -> unica coluna que o proprio usuario pode alternar
-- INSERT/DELETE ja eram barrados por policy (`..._sem_insert_cliente`,
-- `..._sem_delete_cliente`); o grant some tambem. TRUNCATE/TRIGGER/REFERENCES/
-- MAINTAIN nao sao usados por nenhum fluxo e RLS nao protege TRUNCATE.
-- As escritas legitimas em user_tenants (grant_tenant_access_on_insert) sao
-- SECURITY DEFINER (owner postgres) e service_role mantem seus grants.
-- A policy de UPDATE (user_id = auth.uid()) fica como esta: com o grant por
-- coluna ela so alcanca is_default.
--
-- Aplicacao: merge em main (GitHub App do Supabase). Idempotente.
-- Rollback:  supabase/rollbacks/20261207270000_revert_user_tenants_escrita_so_is_default.sql
-- Verificacao antes: SELECT privilege_type FROM information_schema.role_table_grants
--   WHERE table_schema = 'public' AND table_name = 'user_tenants' AND grantee = 'authenticated';

REVOKE ALL ON public.user_tenants FROM authenticated;
GRANT SELECT ON public.user_tenants TO authenticated;
GRANT UPDATE (is_default) ON public.user_tenants TO authenticated;

DO $$
DECLARE
  v_priv text;
  v_col  text;
BEGIN
  -- Nenhum privilegio de tabela alem de SELECT.
  FOREACH v_priv IN ARRAY ARRAY['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] LOOP
    IF has_table_privilege('authenticated', 'public.user_tenants', v_priv) THEN
      RAISE EXCEPTION 'user_tenants: authenticated ainda tem % na tabela inteira', v_priv;
    END IF;
  END LOOP;
  IF NOT has_table_privilege('authenticated', 'public.user_tenants', 'SELECT') THEN
    RAISE EXCEPTION 'user_tenants: authenticated perdeu SELECT';
  END IF;

  -- UPDATE so em is_default.
  FOREACH v_col IN ARRAY ARRAY['user_id','tenant_id','role','joined_at'] LOOP
    IF has_column_privilege('authenticated', 'public.user_tenants', v_col, 'UPDATE') THEN
      RAISE EXCEPTION 'user_tenants: authenticated ainda pode dar UPDATE em %', v_col;
    END IF;
  END LOOP;
  IF NOT has_column_privilege('authenticated', 'public.user_tenants', 'is_default', 'UPDATE') THEN
    RAISE EXCEPTION 'user_tenants: authenticated perdeu UPDATE em is_default';
  END IF;

  -- service_role (edges) intacto.
  IF NOT has_table_privilege('service_role', 'public.user_tenants', 'UPDATE') THEN
    RAISE EXCEPTION 'user_tenants: service_role perdeu UPDATE';
  END IF;

  -- Policy de toggle continua la.
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'user_tenants'
      AND policyname = 'Users can toggle their own default tenant' AND cmd = 'UPDATE'
  ) THEN
    RAISE EXCEPTION 'user_tenants: policy de toggle de is_default sumiu';
  END IF;

  RAISE NOTICE 'user_tenants: authenticated = SELECT + UPDATE(is_default); OK';
END
$$;
