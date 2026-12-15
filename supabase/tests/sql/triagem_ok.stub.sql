-- Esquema MINIMO que a migration 20261215100000 (triagem.ok / RN-21) precisa e que o
-- stub do RB-013 nao tem (comprovante_fornecedor.stub.sql e aplicado antes deste).
-- Postgres DESCARTAVEL e vazio: nunca rodar contra o banco de verdade.
-- Colunas copiadas de 20251220181110 (pedidos, pedido_itens) e 20251220145628 (solicitacoes);
-- evento_inbox copiada do RB-013 (20261210200000).

ALTER TABLE public.pedidos
  ADD COLUMN IF NOT EXISTS solicitacao_id uuid,
  ADD COLUMN IF NOT EXISTS data_entrega date,
  ADD COLUMN IF NOT EXISTS moeda text;

CREATE TABLE IF NOT EXISTS public.solicitacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  champions_pedido_id uuid,
  champions_item_id uuid,
  comprador_id uuid,
  tenant_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pendente'
);

CREATE TABLE IF NOT EXISTS public.pedido_itens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id uuid NOT NULL REFERENCES public.pedidos(id) ON DELETE CASCADE,
  descricao text,
  quantidade integer NOT NULL,
  quantidade_recebida integer,
  valor_unitario numeric(12,2),
  status_producao text,
  tenant_id uuid
);

CREATE TABLE IF NOT EXISTS public.evento_inbox (
  evento_id uuid PRIMARY KEY,
  tipo text NOT NULL,
  origem text NOT NULL,
  ocorrido_em timestamptz NOT NULL,
  ids jsonb NOT NULL DEFAULT '{}'::jsonb,
  dados jsonb NOT NULL DEFAULT '{}'::jsonb,
  recebido_em timestamptz NOT NULL DEFAULT now(),
  processado_em timestamptz
);

GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;

-- system_alerts: colunas reais (20260214120000_observability_center.sql e afins).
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
  resolved_by uuid,
  dispatched_at timestamptz,
  dispatch_status text,
  dispatch_error text,
  dispatch_lease_until timestamptz
);