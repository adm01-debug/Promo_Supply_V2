-- Esquema MINIMO para provar a migration 20261220100000 (auth.* em subselect nas policies
-- de public) em Postgres DESCARTAVEL. As policies abaixo sao COPIA das formas que existem
-- em producao (snapshot docs/contexto/supabase/policies.md de 17/12/2026): igualdade
-- simples, has_role, OR de varios auth.uid(), IN de subconsulta, EXISTS com JOIN,
-- INSERT so com WITH CHECK, policy RESTRICTIVE e auth.email().
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $papeis$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
END $papeis$;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
AS $fn$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $fn$;
CREATE OR REPLACE FUNCTION auth.email() RETURNS text LANGUAGE sql STABLE
AS $fn$ SELECT NULLIF(current_setting('request.jwt.claim.email', true), '') $fn$;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.uid(), auth.email() TO anon, authenticated, service_role;

CREATE TYPE public.app_role AS ENUM ('admin', 'coordinator', 'buyer', 'finance', 'viewer');

CREATE TABLE public.user_roles (
  user_id uuid NOT NULL, role public.app_role NOT NULL, PRIMARY KEY (user_id, role)
);
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $fn$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $fn$;

CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY, current_organization_id uuid, tenant_id uuid
);

-- 1) igualdade simples + policy de INSERT so com WITH CHECK
CREATE TABLE public.sessoes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid);
ALTER TABLE public.sessoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their own sessions" ON public.sessoes FOR SELECT
  USING (auth.uid() = user_id);
CREATE POLICY "Users can create their own sessions" ON public.sessoes FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- 2) has_role + OR de varios auth.uid() + ALL com USING e WITH CHECK
CREATE TABLE public.delegacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), delegante_id uuid, delegado_id uuid, tenant_id uuid
);
ALTER TABLE public.delegacoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view delegations they are part of" ON public.delegacoes FOR SELECT
  USING ((auth.uid() = delegante_id) OR (auth.uid() = delegado_id) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins manage delegations" ON public.delegacoes FOR ALL
  USING ((auth.uid() = delegante_id) AND has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK ((auth.uid() = delegante_id) AND has_role(auth.uid(), 'admin'::app_role));

-- 3) IN de subconsulta sobre profiles
CREATE TABLE public.regras (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid
);
ALTER TABLE public.regras ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their organization rules" ON public.regras FOR SELECT
  USING (organization_id IN (SELECT profiles.current_organization_id FROM profiles WHERE (profiles.user_id = auth.uid())));

-- 4) EXISTS com JOIN (forma da approval_steps_insert_workflow_proprio)
CREATE TABLE public.workflows (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), solicitante_id uuid);
CREATE TABLE public.etapas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workflow_id uuid, status text DEFAULT 'pending'
);
ALTER TABLE public.etapas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "etapas_do_proprio_workflow" ON public.etapas FOR SELECT
  USING (EXISTS (SELECT 1 FROM workflows w WHERE ((w.id = etapas.workflow_id) AND (w.solicitante_id = auth.uid()))));

-- 5) auth.email() + policy RESTRICTIVE junto de PERMISSIVE
CREATE TABLE public.travas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text, tenant_id uuid
);
ALTER TABLE public.travas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can check own lockout status" ON public.travas FOR SELECT
  USING ((email = auth.email()) OR has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "tenant_isolation_travas" ON public.travas AS RESTRICTIVE FOR ALL
  TO authenticated
  USING (tenant_id = (SELECT p.tenant_id FROM profiles p WHERE p.user_id = auth.uid()))
  WITH CHECK (tenant_id = (SELECT p.tenant_id FROM profiles p WHERE p.user_id = auth.uid()));

-- 6) Policy MISTA: uma chamada JA embrulhada e outra ainda crua. E o caso que um filtro
-- do tipo "a policy tem algum subselect?" deixaria passar inteiro -- e que a prova final,
-- com o mesmo filtro, nao acusaria. Aqui ela TEM de ser corrigida, sem duplicar o
-- subselect que ja existia.
CREATE TABLE public.mistas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, revisor_id uuid
);
ALTER TABLE public.mistas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dono_ou_revisor_misto" ON public.mistas FOR SELECT
  USING (user_id = ( SELECT auth.uid() AS uid) OR revisor_id = auth.uid());

-- Prova de escrita usada pela captura: roda como quem chamou (SECURITY INVOKER), entao a
-- policy de WITH CHECK vale.
CREATE OR REPLACE FUNCTION public.prova_escrita(p_user uuid)
RETURNS text LANGUAGE plpgsql AS $fn$
BEGIN
  INSERT INTO public.sessoes (user_id) VALUES (p_user);
  RETURN 'PASSOU';
EXCEPTION WHEN insufficient_privilege THEN
  RETURN 'BARRADA';
END $fn$;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;

-- --- Dados -------------------------------------------------------------------
-- u1 = admin do tenant A; u2 = usuario comum do tenant A; u3 = usuario do tenant B.
INSERT INTO public.profiles (user_id, current_organization_id, tenant_id) VALUES
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-00000000000a', 'cccccccc-0000-0000-0000-00000000000a'),
  ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-00000000000a', 'cccccccc-0000-0000-0000-00000000000a'),
  ('33333333-3333-3333-3333-333333333333', 'bbbbbbbb-0000-0000-0000-00000000000b', 'cccccccc-0000-0000-0000-00000000000b');
INSERT INTO public.user_roles (user_id, role) VALUES ('11111111-1111-1111-1111-111111111111', 'admin');

INSERT INTO public.sessoes (user_id) VALUES
  ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'),
  ('22222222-2222-2222-2222-222222222222'), ('33333333-3333-3333-3333-333333333333');

INSERT INTO public.delegacoes (delegante_id, delegado_id, tenant_id) VALUES
  ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'cccccccc-0000-0000-0000-00000000000a'),
  ('22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333', 'cccccccc-0000-0000-0000-00000000000a'),
  ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'cccccccc-0000-0000-0000-00000000000b');

INSERT INTO public.regras (organization_id) VALUES
  ('aaaaaaaa-0000-0000-0000-00000000000a'), ('aaaaaaaa-0000-0000-0000-00000000000a'),
  ('bbbbbbbb-0000-0000-0000-00000000000b');

INSERT INTO public.workflows (id, solicitante_id) VALUES
  ('dddddddd-0000-0000-0000-00000000000a', '22222222-2222-2222-2222-222222222222'),
  ('dddddddd-0000-0000-0000-00000000000b', '33333333-3333-3333-3333-333333333333');
INSERT INTO public.etapas (workflow_id) VALUES
  ('dddddddd-0000-0000-0000-00000000000a'), ('dddddddd-0000-0000-0000-00000000000a'),
  ('dddddddd-0000-0000-0000-00000000000b');

INSERT INTO public.travas (email, tenant_id) VALUES
  ('u1@teste.local', 'cccccccc-0000-0000-0000-00000000000a'),
  ('u2@teste.local', 'cccccccc-0000-0000-0000-00000000000a'),
  ('u3@teste.local', 'cccccccc-0000-0000-0000-00000000000b');
