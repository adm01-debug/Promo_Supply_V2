-- Esquema MINIMO do Supply para provar a migration 20261210200000 (RB-013) em
-- Postgres DESCARTAVEL e vazio. Nunca rode contra o banco de verdade: cria
-- papeis, schemas auth/storage e tabelas-esqueleto com os nomes reais.
-- Colunas e tipos copiados de 20251220181110 (pedidos, pagamentos) e 20251220145628
-- (notifications); a trava a0_guard_pagamento_supply_so_pede e extraida da
-- migration 20261207010000 pelo comprovante_fornecedor.sh (nao e copia).
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
END $$;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
AS $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

CREATE SCHEMA IF NOT EXISTS storage;
CREATE TABLE IF NOT EXISTS storage.objects (bucket_id text NOT NULL, name text NOT NULL);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public, auth, storage TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
GRANT SELECT ON storage.objects TO authenticated;

CREATE TYPE public.app_role AS ENUM ('admin', 'coordinator', 'buyer', 'finance', 'viewer');
CREATE TABLE public.user_roles (user_id uuid NOT NULL, role public.app_role NOT NULL);
CREATE TABLE public.user_tenants (user_id uuid NOT NULL, tenant_id uuid NOT NULL);
CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;
CREATE FUNCTION public.tenant_in_my_group(_tenant_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_tenants WHERE user_id = auth.uid() AND tenant_id = _tenant_id) $$;

CREATE TABLE public.fornecedores (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
CREATE TABLE public.pedidos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text NOT NULL UNIQUE,
  fornecedor_id uuid NOT NULL REFERENCES public.fornecedores(id),
  status text NOT NULL DEFAULT 'pendente'
    CHECK (status IN ('pendente', 'aprovado', 'enviado', 'em_transito', 'entregue', 'parcial', 'cancelado')),
  comprador_id uuid,
  tenant_id uuid NOT NULL,
  valor_total numeric(12,2) NOT NULL
);
CREATE TABLE public.pagamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text NOT NULL,
  pedido_id uuid REFERENCES public.pedidos(id),
  fornecedor_id uuid NOT NULL REFERENCES public.fornecedores(id),
  valor numeric(12,2) NOT NULL,
  valor_pago numeric(12,2) DEFAULT 0,
  status text NOT NULL DEFAULT 'pendente'
    CHECK (status IN ('pendente', 'aprovado', 'agendado', 'pago', 'parcial', 'cancelado', 'atrasado')),
  data_vencimento date NOT NULL DEFAULT CURRENT_DATE,
  data_pagamento date,
  data_agendamento date,
  data_aprovacao timestamptz,
  aprovador_id uuid,
  comprovante_url text,
  tenant_id uuid NOT NULL,
  parcela smallint, gatilho text, percentual numeric(5,2), prioridade text, banco_pagador text,
  idempotency_key text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.notifications (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL, type text NOT NULL, title text NOT NULL, message text NOT NULL,
  priority text NOT NULL DEFAULT 'medium', data jsonb DEFAULT '{}', action_url text, action_label text,
  read boolean DEFAULT false, tenant_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
-- Como no Supabase: tabelas novas de public nascem com ALL para anon/authenticated/service_role.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
