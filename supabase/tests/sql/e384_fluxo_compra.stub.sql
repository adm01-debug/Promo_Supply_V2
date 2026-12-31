-- Esqueleto minimo de um projeto Supabase, so para as provas SQL de banco:
-- sem rede, sem secret, sem Docker. As funcoes reais do fluxo vem do repositorio
-- e sao lidas por e384_fluxo_compra.test.sql -- este arquivo nao as recria.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
GRANT anon, authenticated, service_role TO postgres;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $do$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'gen_random_bytes') THEN
    RAISE EXCEPTION 'pgcrypto nao disponivel: a imagem do Postgres nao traz gen_random_bytes()';
  END IF;
END
$do$;

CREATE TYPE public.app_role AS ENUM ('admin', 'buyer', 'coordinator', 'diretor', 'diretora_financeira');

CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
  LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

CREATE OR REPLACE FUNCTION auth.role() RETURNS text
  LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), 'anon') $$;

CREATE TABLE public.tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text,
  organization_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  tenant_id uuid,
  UNIQUE (user_id, role)
);

CREATE TABLE public.solicitacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text NOT NULL DEFAULT ('E384-' || substr(gen_random_uuid()::text, 1, 8)),
  titulo text NOT NULL,
  tipo text NOT NULL DEFAULT 'compra',
  status text NOT NULL DEFAULT 'pendente',
  prioridade text NOT NULL DEFAULT 'media',
  quantidade numeric NOT NULL DEFAULT 1,
  valor_total numeric,
  solicitante_id uuid,
  tenant_id uuid NOT NULL,
  organization_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.pedidos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text NOT NULL DEFAULT ('E384-' || substr(gen_random_uuid()::text, 1, 8)),
  solicitacao_id uuid REFERENCES public.solicitacoes(id),
  fornecedor_id uuid NOT NULL,
  valor_total numeric NOT NULL,
  status text NOT NULL DEFAULT 'pendente',
  comprador_id uuid,
  tenant_id uuid NOT NULL,
  organization_id uuid,
  data_emissao date NOT NULL DEFAULT current_date,
  currency char(3) NOT NULL DEFAULT 'BRL',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.approval_workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  solicitacao_id uuid REFERENCES public.solicitacoes(id),
  status text NOT NULL DEFAULT 'pending',
  etapa_atual integer NOT NULL DEFAULT 1,
  total_etapas integer NOT NULL DEFAULT 1,
  valor numeric NOT NULL CHECK (valor >= 0),
  tenant_id uuid NOT NULL,
  organization_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Como no Supabase, sem policy nao ha leitura para authenticated: e por isso que a
-- prova precisa das policies de verdade, e nao de um esqueleto permissivo.
ALTER TABLE public.solicitacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_workflows ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON public.solicitacoes, public.pedidos, public.approval_workflows TO authenticated;
GRANT SELECT, UPDATE ON public.user_roles TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
-- As tabelas que os triggers reais alcancam de passagem (publicacao de evento,
-- outbox) existem vazias aqui: elas nao fazem parte do fluxo que esta prova mede.
CREATE TABLE public.integration_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text,
  payload jsonb,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.integration_outbox ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.approval_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id uuid NOT NULL REFERENCES public.approval_workflows(id) ON DELETE CASCADE,
  etapa integer NOT NULL,
  aprovador_id uuid NOT NULL,
  aprovador_efetivo_id uuid,
  status text NOT NULL DEFAULT 'pending',
  comentario text,
  decidido_em timestamptz,
  tenant_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workflow_id, etapa)
);
ALTER TABLE public.approval_steps ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON public.approval_steps TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
CREATE TYPE public.audit_action_type AS ENUM (
  'create', 'update', 'delete', 'view', 'login', 'logout', 'export', 'approve', 'reject'
);
CREATE TABLE public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  action public.audit_action_type,
  entity_type text,
  entity_id uuid,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
CREATE TYPE public.audit_entity_type AS ENUM (
  'solicitacao', 'pedido', 'cotacao', 'pagamento', 'fornecedor', 'usuario', 'aprovacao', 'outro'
);
CREATE SCHEMA IF NOT EXISTS supabase_migrations;
CREATE TABLE IF NOT EXISTS supabase_migrations.schema_migrations (
  version text PRIMARY KEY, name text, statements text[], applied_at timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE,
  current_organization_id uuid,
  tenant_id uuid,
  email text,
  full_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;