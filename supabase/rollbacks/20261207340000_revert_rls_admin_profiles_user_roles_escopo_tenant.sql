-- ============================================================================
-- Rollback de 20261207340000_rls_admin_profiles_user_roles_escopo_tenant.sql
--
-- ATENCAO: devolve ao papel `admin` de QUALQUER grupo o poder de ler e alterar
-- perfis (email, telefone, departamento) e papeis -- inclusive promover a 'admin'
-- -- de usuarios de TODOS os outros grupos. So rode se o escopo por grupo barrar
-- um fluxo legitimo que nao foi previsto; nesse caso prefira ajustar
-- public.perfil_no_meu_grupo a reabrir a policy global.
-- ============================================================================

DROP POLICY IF EXISTS "Admins can manage all profiles" ON public.profiles;
CREATE POLICY "Admins can manage all profiles"
  ON public.profiles FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles"
  ON public.profiles FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING ((auth.uid() = user_id) OR public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can manage all roles" ON public.user_roles;
CREATE POLICY "Admins can manage all roles"
  ON public.user_roles FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Depois das policies: nenhuma delas depende mais do helper.
DROP FUNCTION IF EXISTS public.perfil_no_meu_grupo(uuid, uuid);
