-- Esquema MINIMO do Supply para provar a view public.prazo_aceite_por_fornecedor
-- em Postgres DESCARTAVEL e vazio. Nunca rode contra o banco de verdade.
-- Colunas copiadas do banco de producao (information_schema, 16/12/2026):
-- pedidos(id, fornecedor_id, tenant_id, created_at, triagem_ok_em,
-- producao_inicio_em, producao_inicio_origem) e
-- fornecedores(id, nome_fantasia, razao_social, tenant_id).
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
END $$;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

CREATE TABLE public.fornecedores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome_fantasia text,
  razao_social text,
  tenant_id uuid,
  prazo_medio_entrega integer
);

CREATE TABLE public.pedidos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text,
  fornecedor_id uuid REFERENCES public.fornecedores(id),
  tenant_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  triagem_ok_em timestamptz,
  producao_inicio_em timestamptz,
  producao_inicio_origem text,
  CONSTRAINT pedidos_producao_inicio_origem_check
    CHECK (producao_inicio_origem IS NULL OR producao_inicio_origem IN ('aceite_fornecedor', 'pagamento_confirmado'))
);