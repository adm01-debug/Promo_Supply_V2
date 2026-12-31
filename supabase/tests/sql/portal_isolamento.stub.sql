-- Andaime da prova do isolamento do portal do fornecedor. Roda como `supabase_admin`
-- (superusuario do cluster descartavel) e reproduz o que importa de producao, medido por SELECT
-- em lmypcdfsrgfftzhxawao em 27/12/2026: papeis e atributos, donos, default privileges, o
-- gatilho de auth.users e as funcoes que o cadastro de usuario percorre (copiadas de
-- pg_get_functiondef).

CREATE ROLE postgres LOGIN NOSUPERUSER CREATEROLE CREATEDB BYPASSRLS;
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE ROLE authenticator LOGIN NOINHERIT;
CREATE ROLE supabase_auth_admin LOGIN NOINHERIT CREATEROLE;
GRANT anon, authenticated, service_role, authenticator TO postgres WITH ADMIN OPTION;
GRANT anon, authenticated, service_role TO authenticator;
ALTER DATABASE postgres OWNER TO postgres;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role, supabase_auth_admin;

-- auth: o schema e a tabela nao sao do `postgres`.
CREATE SCHEMA auth;
GRANT USAGE ON SCHEMA auth TO postgres, anon, authenticated, service_role;
GRANT USAGE, CREATE ON SCHEMA auth TO supabase_auth_admin;
SET ROLE supabase_auth_admin;
CREATE TABLE auth.users (
  id uuid PRIMARY KEY,
  aud varchar(255),
  role varchar(255),
  email varchar(255),
  encrypted_password varchar(255),
  raw_app_meta_data jsonb,
  raw_user_meta_data jsonb,
  last_sign_in_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  banned_until timestamptz,
  deleted_at timestamptz,
  is_sso_user boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX users_email_partial_key ON auth.users (email) WHERE (is_sso_user = false);
ALTER TABLE auth.users ENABLE ROW LEVEL SECURITY;
-- producao: postgres=ar*wdDxtm; service_role NAO tem acesso nenhum.
GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON auth.users TO postgres;
RESET ROLE;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;

-- storage: tabela com os grants de anon/authenticated/service_role.
CREATE SCHEMA storage;
GRANT USAGE ON SCHEMA storage TO postgres, anon, authenticated, service_role;
CREATE TABLE storage.objects (id uuid PRIMARY KEY, name text);
GRANT ALL ON storage.objects TO postgres, anon, authenticated, service_role;

-- Producao: no Supabase `auth.users` pertence ao `supabase_auth_admin`, nao ao `postgres`.
-- O `RESET ROLE` devolveu o dono; volta a ser dele para a tabela ficar como em producao.

-- Default privileges de producao (pg_default_acl do papel postgres).
ALTER DEFAULT PRIVILEGES FOR ROLE postgres REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT EXECUTE ON FUNCTIONS TO authenticated, service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE, REFERENCES, TRIGGER ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT ALL ON SEQUENCES TO authenticated, service_role;

SET ROLE postgres;

CREATE TYPE public.app_role AS ENUM
  ('admin', 'coordinator', 'buyer', 'finance', 'viewer', 'diretor', 'assistente');
CREATE TYPE public.audit_action_type AS ENUM ('create', 'update', 'delete');

CREATE TABLE public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, slug text NOT NULL);
CREATE TABLE public.tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, slug text NOT NULL,
  organization_id uuid REFERENCES public.organizations(id), created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE CASCADE,
  full_name text, email text, phone text,
  current_organization_id uuid REFERENCES public.organizations(id) ON DELETE RESTRICT,
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role));
CREATE TABLE public.user_tenants (
  user_id uuid NOT NULL, tenant_id uuid NOT NULL, is_default boolean NOT NULL DEFAULT false,
  joined_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (user_id, tenant_id));
CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, user_email text, user_name text,
  action_type public.audit_action_type, entity_type text, entity_id text, entity_description text,
  old_values jsonb, new_values jsonb, metadata jsonb,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id));
CREATE TABLE public.fornecedores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id), email text);
CREATE TABLE public.security_definer_baseline (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), schema_name text NOT NULL,
  function_name text NOT NULL, function_signature text NOT NULL UNIQUE, approved_by text,
  approved_at timestamptz NOT NULL DEFAULT now(), justification text,
  created_at timestamptz NOT NULL DEFAULT now());

CREATE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public' AS $function$
DECLARE
  v_tenant uuid;
  v_org    uuid;
BEGIN
  SELECT id INTO v_tenant FROM public.tenants LIMIT 2;
  IF (SELECT count(*) FROM public.tenants) <> 1 THEN
    v_tenant := NULL;
  END IF;

  SELECT id INTO v_org FROM public.organizations LIMIT 2;
  IF (SELECT count(*) FROM public.organizations) <> 1 THEN
    v_org := NULL;
  END IF;

  INSERT INTO public.profiles (user_id, full_name, email, tenant_id, current_organization_id)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.email),
    NEW.email,
    v_tenant,
    v_org
  )
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'viewer')
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$function$;

CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT CASE
    WHEN _user_id IS DISTINCT FROM auth.uid()
     AND COALESCE(NULLIF(current_setting('role', true), ''), 'none')
         NOT IN ('none', 'postgres', 'service_role', 'supabase_admin')
      THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.user_roles
      WHERE user_id = _user_id
        AND role = _role
    )
  END
$function$;
CREATE FUNCTION public.get_user_grupo_id() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER
 SET search_path TO 'public' AS $function$
  SELECT current_organization_id FROM public.profiles WHERE user_id = auth.uid() LIMIT 1;
$function$;
CREATE FUNCTION public.get_my_organization() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER
 SET search_path TO 'public' AS $function$
    SELECT current_organization_id FROM public.profiles WHERE user_id = auth.uid();
$function$;
CREATE FUNCTION public.tenant_in_my_group(_tenant_id uuid) RETURNS boolean LANGUAGE sql STABLE
 SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = _tenant_id AND t.organization_id = public.get_user_grupo_id());
$function$;
CREATE FUNCTION public.current_tenant_id() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER
 SET search_path TO 'public' AS $function$
  SELECT tenant_id FROM public.profiles WHERE user_id = auth.uid() LIMIT 1;
$function$;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role), public.get_user_grupo_id(),
  public.get_my_organization(), public.tenant_in_my_group(uuid), public.current_tenant_id()
  TO PUBLIC, anon, authenticated;

-- Login: so a assinatura e os grants interessam aqui.
CREATE FUNCTION public.check_login_access(_country_code text DEFAULT NULL) RETURNS jsonb
 LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $$ SELECT '{"allowed":true}'::jsonb $$;
CREATE FUNCTION public.get_email_lockout_status(_email text) RETURNS jsonb
 LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $$ SELECT '{"locked":false}'::jsonb $$;
CREATE FUNCTION public.log_login_attempt(_email text, _ip_address text, _user_agent text,
  _success boolean, _failure_reason text DEFAULT NULL) RETURNS uuid
 LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $$ SELECT gen_random_uuid() $$;
GRANT EXECUTE ON FUNCTION public.check_login_access(text), public.get_email_lockout_status(text),
  public.log_login_attempt(text, text, text, boolean, text) TO anon, authenticated;

CREATE FUNCTION public.guard_profile_org_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public' AS $function$
BEGIN
  IF COALESCE(NULLIF(current_setting('role', true), ''), 'none') NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  IF NEW.tenant_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id)
     AND NOT EXISTS (
       SELECT 1 FROM public.user_tenants ut
        WHERE ut.user_id = NEW.user_id AND ut.tenant_id = NEW.tenant_id
     ) THEN
    RAISE EXCEPTION 'Usuário sem vínculo com o tenant %', NEW.tenant_id USING ERRCODE = '42501';
  END IF;

  IF NEW.current_organization_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.current_organization_id IS DISTINCT FROM OLD.current_organization_id)
     AND NOT EXISTS (
       SELECT 1 FROM public.user_tenants ut
         JOIN public.tenants t ON t.id = ut.tenant_id
        WHERE ut.user_id = NEW.user_id AND t.organization_id = NEW.current_organization_id
     ) THEN
    RAISE EXCEPTION 'Usuário sem vínculo com a organização %', NEW.current_organization_id USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE FUNCTION public.fill_tenant_id_from_profile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp' AS $function$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_org uuid;
  v_tem_org boolean := to_jsonb(new) ? 'organization_id';
begin
  if v_tem_org then
    if new.organization_id is null then
      if v_uid is not null then
        select p.current_organization_id into new.organization_id
          from public.profiles p
         where p.user_id = v_uid or p.id = v_uid
         order by (p.user_id = v_uid) desc nulls last
         limit 1;
      end if;
      if new.organization_id is null then
        select p.current_organization_id into new.organization_id
          from public.profiles p
         where p.tenant_id = new.tenant_id and p.current_organization_id is not null
         order by p.created_at, p.id
         limit 1;
      end if;
    end if;
  end if;

  if v_uid is null then
    if new.tenant_id is null and v_tem_org then
      v_org := (to_jsonb(new) ->> 'organization_id')::uuid;
      if v_org is not null then
        select t.id into new.tenant_id
          from public.tenants t
         where t.organization_id = v_org
         order by t.created_at
         limit 1;
      end if;
    end if;
    return new;
  end if;

  if new.tenant_id is not null
     and exists (select 1 from public.tenants t where t.id = new.tenant_id)
     and not exists (select 1 from public.tenants t where t.organization_id = new.tenant_id) then
    return new;
  end if;

  select ut.tenant_id into v_tenant
    from public.user_tenants ut
   where ut.user_id = v_uid and ut.is_default
   order by ut.joined_at
   limit 1;

  if v_tenant is null then
    select p.tenant_id into v_tenant
      from public.profiles p
     where p.user_id = v_uid or p.id = v_uid
     order by (p.user_id = v_uid) desc nulls last
     limit 1;
  end if;

  if v_tenant is not null then
    new.tenant_id := v_tenant;
  end if;

  return new;
end;
$function$;

CREATE FUNCTION public.normalize_email_lowercase() RETURNS trigger LANGUAGE plpgsql
 SET search_path TO 'public' AS $function$
BEGIN
  IF TG_TABLE_NAME = 'profiles' THEN
    NEW.email := lower(btrim(NEW.email));
    IF NEW.phone IS NOT NULL THEN
      NEW.phone := btrim(NEW.phone);
    END IF;
  ELSE
    NEW.email := lower(btrim(NEW.email));
  END IF;
  RETURN NEW;
END;
$function$;

CREATE FUNCTION public.audit_user_roles_changes() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public' AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_actor_email text;
  v_target_email text;
  v_tenant uuid;
  v_action audit_action_type;
  v_old jsonb;
  v_new jsonb;
  v_target uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_action := 'create'; v_target := NEW.user_id;
    v_new := jsonb_build_object('user_id', NEW.user_id, 'role', NEW.role);
  ELSIF TG_OP = 'UPDATE' THEN
    v_action := 'update'; v_target := NEW.user_id;
    v_old := jsonb_build_object('user_id', OLD.user_id, 'role', OLD.role);
    v_new := jsonb_build_object('user_id', NEW.user_id, 'role', NEW.role);
    IF OLD.role IS NOT DISTINCT FROM NEW.role AND OLD.user_id IS NOT DISTINCT FROM NEW.user_id THEN
      RETURN NEW;
    END IF;
  ELSE
    v_action := 'delete'; v_target := OLD.user_id;
    v_old := jsonb_build_object('user_id', OLD.user_id, 'role', OLD.role);
  END IF;

  SELECT email INTO v_actor_email FROM auth.users WHERE id = v_actor;
  SELECT email, tenant_id INTO v_target_email, v_tenant
    FROM public.profiles WHERE user_id = v_target LIMIT 1;

  IF v_tenant IS NULL THEN
    SELECT tenant_id INTO v_tenant FROM public.profiles WHERE user_id = v_actor LIMIT 1;
  END IF;
  IF v_tenant IS NULL AND (SELECT count(*) FROM public.tenants) = 1 THEN
    SELECT id INTO v_tenant FROM public.tenants LIMIT 1;
  END IF;

  IF v_tenant IS NULL THEN
    RAISE LOG 'audit_user_roles_changes: tenant nao resolvido para user %, auditoria ignorada', v_target;
    RETURN COALESCE(NEW, OLD);
  END IF;

  INSERT INTO public.audit_logs (
    user_id, user_email, user_name, action_type, entity_type,
    entity_id, entity_description, old_values, new_values, metadata, tenant_id
  ) VALUES (
    v_actor, COALESCE(v_actor_email, 'system'), 'user_roles_trigger', v_action, 'usuario',
    v_target::text,
    format('Role %s: %s (alvo=%s)', TG_OP, COALESCE(NEW.role::text, OLD.role::text), COALESCE(v_target_email, v_target::text)),
    v_old, v_new,
    jsonb_build_object('source', 'user_roles_audit', 'op', TG_OP, 'target_user_id', v_target, 'target_email', v_target_email),
    v_tenant
  );

  RETURN COALESCE(NEW, OLD);
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user(), public.guard_profile_org_change(),
  public.fill_tenant_id_from_profile(), public.normalize_email_lowercase(),
  public.audit_user_roles_changes() FROM authenticated;

CREATE TRIGGER a0_guard_profile_org_change BEFORE INSERT OR UPDATE OF tenant_id, current_organization_id
  ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.guard_profile_org_change();
CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();
CREATE TRIGGER trg_normalize_email BEFORE INSERT OR UPDATE OF email, phone ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.normalize_email_lowercase();
CREATE TRIGGER trg_audit_user_roles AFTER INSERT OR DELETE OR UPDATE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.audit_user_roles_changes();


-- PR3: o que as funcoes portal_* leem, com os tipos de producao e RLS ligada.
ALTER TABLE public.tenants ADD COLUMN razao_social text, ADD COLUMN nome_fantasia text;
ALTER TABLE public.fornecedores ADD COLUMN razao_social text, ADD COLUMN nome_fantasia text;
CREATE TYPE public.sourcing_status AS ENUM
  ('draft', 'published', 'in_progress', 'evaluation', 'awarded', 'cancelled');
CREATE TYPE public.sourcing_type AS ENUM ('rfi', 'rfp', 'rfq', 'auction');
CREATE TYPE public.invitation_status AS ENUM ('pending', 'viewed', 'declined', 'submitted', 'expired');
CREATE TYPE public.question_type AS ENUM
  ('text', 'number', 'single_choice', 'multi_choice', 'file', 'date');
CREATE TABLE public.sourcing_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), numero text NOT NULL UNIQUE,
  type public.sourcing_type NOT NULL, status public.sourcing_status NOT NULL DEFAULT 'draft',
  title text NOT NULL, description text, budget_estimate numeric, currency text NOT NULL DEFAULT 'BRL',
  starts_at timestamptz, closes_at timestamptz NOT NULL, sealed_bid boolean NOT NULL DEFAULT false,
  auction_config jsonb DEFAULT '{}', metadata jsonb DEFAULT '{}',
  tenant_id uuid NOT NULL REFERENCES public.tenants(id));
CREATE TABLE public.sourcing_event_lots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.sourcing_events(id), ordem int NOT NULL DEFAULT 1,
  codigo text, nome text NOT NULL, descricao text, quantidade numeric NOT NULL DEFAULT 1,
  unidade text NOT NULL DEFAULT 'UN', preco_referencia numeric, especificacoes jsonb DEFAULT '{}',
  tenant_id uuid NOT NULL);
CREATE TABLE public.sourcing_event_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.sourcing_events(id), ordem int NOT NULL DEFAULT 1,
  type public.question_type NOT NULL, pergunta text NOT NULL, ajuda text,
  obrigatoria boolean NOT NULL DEFAULT true, peso numeric NOT NULL DEFAULT 0, opcoes jsonb,
  validacao jsonb, tenant_id uuid NOT NULL);
CREATE TABLE public.sourcing_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.sourcing_events(id),
  fornecedor_id uuid NOT NULL REFERENCES public.fornecedores(id), email_contato text NOT NULL,
  token text NOT NULL UNIQUE, status public.invitation_status NOT NULL DEFAULT 'pending',
  invited_at timestamptz NOT NULL DEFAULT now(), viewed_at timestamptz, declined_at timestamptz,
  declined_reason text, tenant_id uuid NOT NULL,
  UNIQUE (event_id, fornecedor_id));
CREATE TABLE public.sourcing_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL, invitation_id uuid NOT NULL,
  fornecedor_id uuid NOT NULL, total_preco numeric(15,2), total_score numeric, ranking int,
  observacoes text, termos_aceitos boolean NOT NULL DEFAULT false, submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  tenant_id uuid NOT NULL, UNIQUE (event_id, fornecedor_id));
CREATE TABLE public.sourcing_response_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  response_id uuid NOT NULL REFERENCES public.sourcing_responses(id), lot_id uuid NOT NULL,
  preco_unitario numeric(15,2) NOT NULL, preco_total numeric(15,2) NOT NULL, prazo_dias int, validade_dias int,
  marca text, modelo text, metadata jsonb DEFAULT '{}', tenant_id uuid NOT NULL, UNIQUE (response_id, lot_id));
-- PR4: o gatilho de empresa roda nas gravacoes da proposta, como em producao.
CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.sourcing_responses
  FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();
CREATE TRIGGER a_fill_tenant_id BEFORE INSERT ON public.sourcing_response_items
  FOR EACH ROW EXECUTE FUNCTION public.fill_tenant_id_from_profile();
ALTER TABLE public.sourcing_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sourcing_event_lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sourcing_event_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sourcing_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sourcing_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sourcing_response_items ENABLE ROW LEVEL SECURITY;

RESET ROLE;

-- Empresa unica, como em producao, e fornecedores com o MESMO contato.
-- `auth.users` e' do `supabase_auth_admin` em producao; o `RESET ROLE` acima a tinha devolvido
-- ao `postgres`, o que fazia o desfazer parar em "must be owner of relation users".
SET ROLE supabase_auth_admin;
ALTER TABLE auth.users OWNER TO supabase_auth_admin;
RESET ROLE;

INSERT INTO public.organizations (id, name, slug) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 'Grupo', 'grupo');
INSERT INTO public.tenants (id, name, slug, organization_id) VALUES
  ('00000000-0000-0000-0000-0000000000b1', 'Promo', 'promo', '00000000-0000-0000-0000-0000000000a1');
INSERT INTO public.fornecedores (id, tenant_id, email) VALUES
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b1', 'forn@ext.com'),
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000b1', 'forn@ext.com'),
  ('00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-0000000000b1', 'forn@ext.com'),
  ('00000000-0000-0000-0000-0000000000f4', '00000000-0000-0000-0000-0000000000b1', 'forn@ext.com');

-- Gatilho do cadastro, criado como dono da tabela (o `supabase_auth_admin`), como em producao.
-- Em producao esse papel tem EXECUTE na funcao; sem isso o gatilho nem pode ser criado por ele.
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO supabase_auth_admin;
SET ROLE supabase_auth_admin;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
RESET ROLE;
