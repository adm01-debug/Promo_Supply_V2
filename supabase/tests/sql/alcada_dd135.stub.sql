do $r$ begin if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if; if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if; if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if; end $r$;
-- Stub minimo da prova DD-135: so as tabelas/funcoes que a migration e os casos leem.
CREATE TYPE public.app_role AS ENUM ('admin', 'coordinator', 'buyer', 'finance', 'viewer', 'diretor', 'assistente');
CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
CREATE TABLE public.profiles (id uuid PRIMARY KEY, user_id uuid, created_at timestamptz DEFAULT now());
CREATE TABLE public.user_roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, role public.app_role, created_at timestamptz DEFAULT now());
CREATE TABLE public.approval_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nome text, ativo boolean DEFAULT true,
  valor_min numeric, valor_max numeric DEFAULT 999999999, aprovadores jsonb NOT NULL DEFAULT '[]',
  tempo_limite_horas integer DEFAULT 24, escalacao_automatica boolean DEFAULT false,
  escalacao_para uuid, prioridade integer DEFAULT 0, updated_at timestamptz DEFAULT now(), created_at timestamptz DEFAULT now());
CREATE TABLE public.approval_workflows (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), status text DEFAULT 'pending', valor numeric, rule_id uuid REFERENCES public.approval_rules(id), solicitacao_id uuid, etapa_atual integer DEFAULT 1);
CREATE TABLE public.approval_steps (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workflow_id uuid REFERENCES public.approval_workflows(id), etapa integer DEFAULT 1, aprovador_id uuid, status text DEFAULT 'pending', prazo_limite timestamptz, decidido_em timestamptz, escalado_em timestamptz, escalado_para uuid);
CREATE TABLE public.approval_history (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workflow_id uuid, acao text, usuario_id uuid, created_at timestamptz DEFAULT now());
CREATE TABLE public.solicitacoes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), numero integer, valor_estimado numeric, status text DEFAULT 'pendente');
