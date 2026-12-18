-- ============================================================================
-- RLS-04 / RLS-05: o papel `admin` em public.profiles e public.user_roles valia
-- para TODOS os grupos (organizations). Policies do snapshot de producao
-- (ref lmypcdfsrgfftzhxawao):
--   profiles   "Admins can manage all profiles"  ALL     has_role(admin)
--              "Admins can view all profiles"    SELECT  has_role(admin)
--              "Users can view their own profile" SELECT (auth.uid()=user_id OR has_role(admin))
--   user_roles "Admins can manage all roles"     ALL     has_role(admin), sem WITH CHECK
-- Efeito: admin de um grupo lia e/ou alterava perfil (email, telefone, depto) e
-- papeis (inclusive promover a 'admin') de usuarios de qualquer outro grupo.
--
-- Correcao, no padrao das demais tabelas (tenant_in_my_group / get_user_grupo_id):
--   * helper public.perfil_no_meu_grupo(tenant_id, current_organization_id):
--     true se o tenant esta no meu grupo, OU o perfil aponta para o meu grupo,
--     OU o perfil ainda nao tem grupo nenhum (tenant_id e current_organization_id
--     NULL). O ultimo caso e' o cadastro novo: handle_new_user deixa os dois NULL
--     quando ha mais de um tenant/grupo, e sem isso nenhum admin conseguiria
--     atribuir o usuario novo (tela /admin/usuarios, #910).
--   * profiles: as tres policies de admin ficam `has_role(admin) AND
--     perfil_no_meu_grupo(...)`, com WITH CHECK (admin nao "empurra" perfil para
--     outro grupo). A "Users can view their own profile" volta a ser so o proprio.
--   * user_roles: "Admins can manage all roles" exige que o dono da linha tenha
--     perfil no meu grupo, em USING e WITH CHECK (nao da para criar/mover papel
--     para usuario de outro grupo).
-- Preservado: usuario le o proprio perfil/papel ("Users can view their own roles",
-- own-row de profiles, "Users can update/insert their own profile",
-- profiles_tenant_isolation); handle_new_user e' SECURITY DEFINER e nao passa pela
-- RLS; has_role e' SECURITY DEFINER e le user_roles sem RLS; service_role (SCIM,
-- edges) ignora RLS.
-- Reversao: supabase/rollbacks/20261207340000_revert_rls_admin_profiles_user_roles_escopo_tenant.sql
-- ============================================================================

CREATE OR REPLACE FUNCTION public.perfil_no_meu_grupo(_tenant_id uuid, _org_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT public.tenant_in_my_group(_tenant_id)
      OR (_org_id IS NOT NULL AND _org_id = public.get_user_grupo_id())
      OR (_tenant_id IS NULL AND _org_id IS NULL);
$function$;

REVOKE ALL ON FUNCTION public.perfil_no_meu_grupo(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.perfil_no_meu_grupo(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.perfil_no_meu_grupo(uuid, uuid) TO authenticated, service_role;

-- profiles --------------------------------------------------------------------
DROP POLICY IF EXISTS "Admins can manage all profiles" ON public.profiles;
CREATE POLICY "Admins can manage all profiles"
  ON public.profiles FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    AND public.perfil_no_meu_grupo(tenant_id, current_organization_id)
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::app_role)
    AND public.perfil_no_meu_grupo(tenant_id, current_organization_id)
  );

DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles"
  ON public.profiles FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    AND public.perfil_no_meu_grupo(tenant_id, current_organization_id)
  );

DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- user_roles ------------------------------------------------------------------
DROP POLICY IF EXISTS "Admins can manage all roles" ON public.user_roles;
CREATE POLICY "Admins can manage all roles"
  ON public.user_roles FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    AND EXISTS (
      SELECT 1 FROM public.profiles p
       WHERE p.user_id = user_roles.user_id
         AND public.perfil_no_meu_grupo(p.tenant_id, p.current_organization_id)
    )
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::app_role)
    AND EXISTS (
      SELECT 1 FROM public.profiles p
       WHERE p.user_id = user_roles.user_id
         AND public.perfil_no_meu_grupo(p.tenant_id, p.current_organization_id)
    )
  );

-- Prova do que foi criado.
DO $prova$
DECLARE
  v_ruim text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                  WHERE n.nspname = 'public' AND p.proname = 'perfil_no_meu_grupo') THEN
    RAISE EXCEPTION 'public.perfil_no_meu_grupo nao foi criada';
  END IF;

  IF has_function_privilege('anon', 'public.perfil_no_meu_grupo(uuid, uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'perfil_no_meu_grupo ainda executavel por anon';
  END IF;

  -- Toda policy de profiles/user_roles que cita has_role tem de citar o escopo.
  SELECT string_agg(tablename || '.' || policyname, ', ') INTO v_ruim
    FROM pg_policies
   WHERE schemaname = 'public' AND tablename IN ('profiles', 'user_roles')
     AND (coalesce(qual, '') || coalesce(with_check, '')) ILIKE '%has_role%'
     AND (coalesce(qual, '') || coalesce(with_check, '')) NOT ILIKE '%perfil_no_meu_grupo%';
  IF v_ruim IS NOT NULL THEN
    RAISE EXCEPTION 'policy de admin sem escopo de grupo: %', v_ruim;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_roles'
                  AND policyname = 'Admins can manage all roles' AND cmd = 'ALL'
                  AND with_check ILIKE '%perfil_no_meu_grupo%') THEN
    RAISE EXCEPTION 'user_roles: policy de admin sem WITH CHECK escopado';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles'
                  AND policyname = 'Admins can manage all profiles' AND cmd = 'ALL'
                  AND with_check ILIKE '%perfil_no_meu_grupo%') THEN
    RAISE EXCEPTION 'profiles: policy de admin sem WITH CHECK escopado';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles'
                  AND policyname = 'Users can view their own profile'
                  AND qual NOT ILIKE '%has_role%') THEN
    RAISE EXCEPTION 'profiles: "Users can view their own profile" ainda libera admin';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_roles'
                  AND policyname = 'Users can view their own roles') THEN
    RAISE EXCEPTION 'user_roles: perdeu "Users can view their own roles"';
  END IF;

  IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relname IN ('profiles', 'user_roles') AND c.relrowsecurity) <> 2 THEN
    RAISE EXCEPTION 'profiles/user_roles sem RLS habilitado';
  END IF;
END
$prova$;
