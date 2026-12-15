DO $do$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF; IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated; END IF; IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role; END IF; END $do$;

-- Esquema MINIMO para a migration 20261215180000 (compra.emitida ao abrir a OC).
-- Postgres DESCARTAVEL e vazio: nunca rodar contra o banco de verdade.
-- Colunas copiadas das tabelas reais (producao em 15/12/2026).

CREATE TABLE IF NOT EXISTS public.fornecedores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  singu_company_id uuid
);

CREATE TABLE IF NOT EXISTS public.produtos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text
);

CREATE TABLE IF NOT EXISTS public.solicitacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  quantidade integer,
  produto_id uuid REFERENCES public.produtos (id),
  produto_sku text,
  origem_sistema text,
  champions_pedido_id uuid,
  champions_item_id uuid
);

ALTER TABLE public.solicitacoes DROP CONSTRAINT IF EXISTS solicitacoes_origem_sistema_check;
ALTER TABLE public.solicitacoes
  ADD CONSTRAINT solicitacoes_origem_sistema_check
  CHECK (origem_sistema IS NULL OR origem_sistema IN ('promo_design', 'promo_champions'));

CREATE TABLE IF NOT EXISTS public.pedidos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text,
  status text NOT NULL DEFAULT 'pendente',
  solicitacao_id uuid REFERENCES public.solicitacoes (id),
  cotacao_id uuid,
  fornecedor_id uuid REFERENCES public.fornecedores (id),
  valor_total numeric(14,2),
  data_previsao date,
  moeda text,
  currency char(1),
  tenant_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.pedido_itens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id uuid NOT NULL REFERENCES public.pedidos (id) ON DELETE CASCADE,
  produto_id uuid REFERENCES public.produtos (id),
  descricao text,
  quantidade integer NOT NULL,
  unidade text,
  valor_unitario numeric(12,2),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.cotacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quantidade integer,
  valor_unitario numeric(12,2)
);

CREATE TABLE IF NOT EXISTS public.integration_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  target text NOT NULL,
  endpoint text NOT NULL,
  payload jsonb NOT NULL,
  headers jsonb,
  status text NOT NULL DEFAULT 'pending',
  retries integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz,
  delivered_at timestamptz,
  last_error text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT integration_outbox_status_check
    CHECK (status IN ('pending', 'retrying', 'delivered', 'dead'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_integration_outbox_idempotency_key
  ON public.integration_outbox ((payload ->> 'idempotency_key'))
  WHERE (payload ? 'idempotency_key');

CREATE TABLE IF NOT EXISTS public.evento_publicacao_falha (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evento_id uuid,
  tipo text NOT NULL,
  chave_negocio text,
  origem text,
  motivo text,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.system_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  tenant_id uuid,
  alert_type text NOT NULL,
  severity text NOT NULL DEFAULT 'MEDIUM',
  title text,
  description text,
  message text,
  source text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  resolved_at timestamptz,
  resolved_by uuid
);