-- Portal do fornecedor, PR1: isolamento da conta externa.
--
-- CAUSA: `handle_new_user` da a TODO usuario novo a empresa, a organizacao e o papel 'viewer'.
-- Um fornecedor criado assim leria dezenas de tabelas de compras (inclusive preco de
-- concorrente), gravaria em varias e usaria edges que custam dinheiro.
--
-- REGRA (dono, 27/12/2026): a conta do fornecedor nao e' um usuario interno. Ela recebe no JWT o
-- papel Postgres proprio `supplier` (`auth.users.role`), que nao tem privilegio em nenhuma tabela
-- de `public` nem de `storage`; o portal usara so funcoes `portal_*` (PR3/PR4). Isso fecha RLS,
-- RPC, Storage e Realtime de uma vez, sem mexer nas politicas existentes. Nenhum fornecedor e'
-- criado por esta migration e usuario interno nao muda.
--
-- CONTRATO PARA O CONVITE (PR3): gravar a linha em `fornecedor_usuarios` com `convite_hash` e
-- `convite_expira_em` ANTES de `auth.admin.createUser`. E' o convite PENDENTE que faz a conta
-- nascer `supplier`; e-mail sem convite pendente nasce usuario interno, como sempre.
-- Dois fornecedores podem ter convite pendente para o mesmo e-mail: o "aceitar" so define senha se
-- a conta ainda nao tiver aceite em outro vinculo (senao o segundo link troca a senha da conta).
--
-- SECURITY DEFINER justificado: os dois gatilhos leem `auth.users`/`fornecedor_usuarios` e rodam
-- sob `service_role` e `supabase_auth_admin`, que nao tem SELECT ali. EXECUTE revogado de
-- PUBLIC, anon e authenticated; `search_path` vazio.

-- `auth.users` e' tabela quente (login): espera no maximo 5 s por trava, senao nada e' aplicado.
set local lock_timeout = '5s';

-- ---------------------------------------------------------------------------
-- 1. Papel sem acesso
-- ---------------------------------------------------------------------------
DO $papel$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'supplier') THEN
    CREATE ROLE supplier NOLOGIN NOINHERIT;
  END IF;
END
$papel$;

-- PostgREST e Storage conectam como `authenticator` e fazem SET ROLE para o papel do JWT.
-- NUNCA conceder anon/authenticated/service_role A supplier.
GRANT supplier TO authenticator;
GRANT USAGE ON SCHEMA public TO supplier;

-- As tres ja sao do login anonimo (tela /auth).
GRANT EXECUTE ON FUNCTION
  public.check_login_access(text),
  public.get_email_lockout_status(text),
  public.log_login_attempt(text, text, text, boolean, text)
TO supplier;

-- ---------------------------------------------------------------------------
-- 2. Vinculo conta externa x fornecedor (N para N)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fornecedor_usuarios (
  id                uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid        NOT NULL REFERENCES public.tenants(id),
  fornecedor_id     uuid        NOT NULL REFERENCES public.fornecedores(id) ON DELETE CASCADE,
  email             text        NOT NULL CHECK (email = lower(btrim(email)) AND email <> ''),
  user_id           uuid        REFERENCES auth.users(id) ON DELETE CASCADE,
  ativo             boolean     NOT NULL DEFAULT true,
  convite_hash      text        UNIQUE,
  convite_expira_em timestamptz,
  aceito_em         timestamptz,
  convidado_por     uuid,
  created_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (fornecedor_id, email)
);

CREATE INDEX IF NOT EXISTS idx_fornecedor_usuarios_tenant_id ON public.fornecedor_usuarios (tenant_id);
CREATE INDEX IF NOT EXISTS idx_fornecedor_usuarios_user_id ON public.fornecedor_usuarios (user_id);
CREATE INDEX IF NOT EXISTS idx_fornecedor_usuarios_email ON public.fornecedor_usuarios (email);

ALTER TABLE public.fornecedor_usuarios ENABLE ROW LEVEL SECURITY;

-- Escrita so por service_role (edge do convite). `convite_hash` nao sai para a tela.
REVOKE ALL ON public.fornecedor_usuarios FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, tenant_id, fornecedor_id, email, user_id, ativo, convite_expira_em, aceito_em,
              convidado_por, created_at)
  ON public.fornecedor_usuarios TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fornecedor_usuarios TO service_role;

DROP POLICY IF EXISTS fornecedor_usuarios_select_compras ON public.fornecedor_usuarios;
CREATE POLICY fornecedor_usuarios_select_compras ON public.fornecedor_usuarios
  FOR SELECT TO authenticated
  USING (
    public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    OR public.has_role((SELECT auth.uid()), 'coordinator'::public.app_role)
    OR public.has_role((SELECT auth.uid()), 'buyer'::public.app_role)
  );

DROP POLICY IF EXISTS fornecedor_usuarios_select_grupo ON public.fornecedor_usuarios;
CREATE POLICY fornecedor_usuarios_select_grupo ON public.fornecedor_usuarios
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.tenant_in_my_group(tenant_id));

-- Conta interna nunca vira conta de fornecedor, nem pelo e-mail (vinculo ativo) nem pelo id.
-- E-mail que ja tem conta `supplier` (mesmo contato em outro fornecedor) e' ligado a ela na hora,
-- sem convite de senha: o link de um fornecedor nao troca a senha da conta usada em outro.
CREATE OR REPLACE FUNCTION public.guard_fornecedor_usuario_conta()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = ''
AS $function$
DECLARE
  v_conta uuid;
BEGIN
  NEW.email := lower(btrim(NEW.email));

  IF EXISTS (
    SELECT 1 FROM auth.users u
     WHERE ((NEW.ativo AND lower(u.email) = NEW.email) OR u.id = NEW.user_id)
       AND u.role IS DISTINCT FROM 'supplier'
  ) THEN
    RAISE EXCEPTION 'portal: % pertence a um usuario interno', NEW.email USING ERRCODE = '42501';
  END IF;

  IF NEW.ativo AND NEW.user_id IS NULL THEN
    SELECT u.id INTO v_conta
      FROM auth.users u
     WHERE lower(u.email) = NEW.email AND u.role = 'supplier' AND u.deleted_at IS NULL
     ORDER BY u.created_at
     LIMIT 1;
    IF v_conta IS NOT NULL THEN
      NEW.user_id := v_conta;
      NEW.convite_hash := NULL;
      NEW.convite_expira_em := NULL;
    END IF;
  ELSIF TG_OP = 'INSERT' AND NEW.user_id IS NOT NULL THEN
    NEW.convite_hash := NULL;
    NEW.convite_expira_em := NULL;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.guard_fornecedor_usuario_conta() FROM PUBLIC, anon, authenticated;

-- `ativo` e `convite_hash` tambem: reativar ou reconvidar nao pode ligar conta interna nem deixar
-- link de senha em e-mail que ja ganhou conta `supplier`.
CREATE OR REPLACE TRIGGER guard_fornecedor_usuario_conta
  BEFORE INSERT OR UPDATE OF email, user_id, ativo, convite_hash ON public.fornecedor_usuarios
  FOR EACH ROW EXECUTE FUNCTION public.guard_fornecedor_usuario_conta();

-- ---------------------------------------------------------------------------
-- 3. Nascimento do usuario: conta externa nasce sem profile e sem papel
-- ---------------------------------------------------------------------------
-- O papel e' posto no INSERT (convite pendente) e reposto em toda gravacao de `role`/`email` da
-- conta vinculada: o GoTrue grava o papel padrao num UPDATE logo depois de criar o usuario.
CREATE OR REPLACE FUNCTION public.forcar_papel_fornecedor()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = ''
AS $function$
BEGIN
  IF EXISTS (SELECT 1 FROM public.fornecedor_usuarios f WHERE f.user_id = NEW.id) THEN
    NEW.role := 'supplier';
  ELSIF TG_OP = 'INSERT' AND EXISTS (
    -- Por e-mail SO no nascimento e SO com convite pendente: vinculo revogado ou vencido nao
    -- transforma o usuario interno criado depois (SCIM, painel) em fornecedor.
    SELECT 1 FROM public.fornecedor_usuarios f
     WHERE f.email = lower(btrim(NEW.email))
       AND f.user_id IS NULL AND f.ativo AND f.aceito_em IS NULL
       AND f.convite_hash IS NOT NULL AND f.convite_expira_em > now()
  ) THEN
    NEW.role := 'supplier';
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.forcar_papel_fornecedor() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE TRIGGER forcar_papel_fornecedor
  BEFORE INSERT OR UPDATE OF role, email ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.forcar_papel_fornecedor();

-- Definicao vigente em producao + o desvio do fornecedor no inicio.
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_tenant uuid;
  v_org    uuid;
BEGIN
  -- Conta do portal (papel posto por forcar_papel_fornecedor): nao ganha empresa, organizacao
  -- nem 'viewer'; so liga a conta aos convites pendentes do e-mail.
  IF NEW.role = 'supplier' THEN
    UPDATE public.fornecedor_usuarios
       SET user_id = NEW.id
     WHERE email = lower(btrim(NEW.email))
       AND user_id IS NULL AND ativo AND aceito_em IS NULL
       AND convite_hash IS NOT NULL AND convite_expira_em > now();
    RETURN NEW;
  END IF;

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

-- ---------------------------------------------------------------------------
-- 4. Baseline das SECURITY DEFINER novas (senao o drift diario abre alerta)
-- ---------------------------------------------------------------------------
INSERT INTO public.security_definer_baseline (
  schema_name, function_name, function_signature, approved_by, approved_at, justification
)
VALUES
  ('public', 'guard_fornecedor_usuario_conta', 'public.guard_fornecedor_usuario_conta()',
   'owner_authorization_20261227', now(),
   '27/12/2026 portal do fornecedor PR1: gatilho que impede ligar conta interna a fornecedor; le auth.users (service_role nao tem SELECT). Sem EXECUTE para anon/authenticated.'),
  ('public', 'forcar_papel_fornecedor', 'public.forcar_papel_fornecedor()',
   'owner_authorization_20261227', now(),
   '27/12/2026 portal do fornecedor PR1: gatilho em auth.users que mantem a conta externa no papel supplier. Sem EXECUTE para anon/authenticated.')
ON CONFLICT (function_signature) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 5. Prova
-- ---------------------------------------------------------------------------
DO $prova$
DECLARE
  v_supplier oid;
  v_falha    text;
BEGIN
  SELECT oid INTO v_supplier FROM pg_catalog.pg_roles WHERE rolname = 'supplier';
  IF v_supplier IS NULL OR NOT pg_has_role('authenticator', 'supplier', 'MEMBER') THEN
    RAISE EXCEPTION 'prova: authenticator nao consegue assumir o papel supplier';
  END IF;
  IF pg_has_role('supplier', 'anon', 'MEMBER') OR pg_has_role('supplier', 'authenticated', 'MEMBER')
     OR pg_has_role('supplier', 'service_role', 'MEMBER') THEN
    RAISE EXCEPTION 'prova: supplier herdou anon, authenticated ou service_role';
  END IF;

  SELECT string_agg(c.oid::regclass::text, ', ') INTO v_falha
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname IN ('public', 'storage')
     AND CASE
           WHEN c.relkind IN ('r', 'p', 'v', 'm', 'f') THEN
             has_table_privilege(v_supplier, c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
             OR has_any_column_privilege(v_supplier, c.oid, 'SELECT,INSERT,UPDATE,REFERENCES')
           WHEN c.relkind = 'S' THEN has_sequence_privilege(v_supplier, c.oid, 'USAGE,SELECT,UPDATE')
           ELSE false
         END;
  IF v_falha IS NOT NULL THEN
    RAISE EXCEPTION 'prova: supplier tem privilegio em %', v_falha;
  END IF;

  SELECT string_agg(p.oid::regprocedure::text, ', ') INTO v_falha
    FROM pg_catalog.pg_proc p
   WHERE p.pronamespace = 'public'::regnamespace
     AND p.prosecdef
     AND has_function_privilege(v_supplier, p.oid, 'EXECUTE')
     AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_depend d
                      WHERE d.classid = 'pg_catalog.pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e')
     AND NOT starts_with(p.proname, 'portal_')
     AND p.oid <> ALL (array_remove(ARRAY[
           to_regprocedure('public.current_tenant_id()'),
           to_regprocedure('public.get_my_organization()'),
           to_regprocedure('public.get_user_grupo_id()'),
           to_regprocedure('public.has_role(uuid,public.app_role)'),
           to_regprocedure('public.tenant_in_my_group(uuid)'),
           to_regprocedure('public.check_login_access(text)'),
           to_regprocedure('public.get_email_lockout_status(text)'),
           to_regprocedure('public.log_login_attempt(text,text,text,boolean,text)')
         ]::oid[], NULL));
  IF v_falha IS NOT NULL THEN
    RAISE EXCEPTION 'prova: supplier executa SECURITY DEFINER fora da lista: %', v_falha;
  END IF;

  IF (SELECT count(*) FROM pg_catalog.pg_trigger t
       WHERE t.tgrelid = 'auth.users'::regclass AND t.tgenabled <> 'D'
         AND t.tgname IN ('forcar_papel_fornecedor', 'on_auth_user_created')) <> 2 THEN
    RAISE EXCEPTION 'prova: gatilhos de auth.users ausentes ou desligados';
  END IF;
  IF has_column_privilege('authenticated', 'public.fornecedor_usuarios', 'convite_hash', 'SELECT')
     OR has_table_privilege('authenticated', 'public.fornecedor_usuarios', 'INSERT,UPDATE,DELETE')
     OR has_table_privilege('anon', 'public.fornecedor_usuarios', 'SELECT,INSERT,UPDATE,DELETE') THEN
    RAISE EXCEPTION 'prova: grants de fornecedor_usuarios abertos demais';
  END IF;
END
$prova$;
