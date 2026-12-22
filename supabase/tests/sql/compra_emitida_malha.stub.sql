-- Complemento de outbox_do_kit.stub.sql: colunas e tabelas que a OC le alem das
-- do kit. Postgres DESCARTAVEL; nunca rodar contra o banco de verdade.
CREATE TABLE IF NOT EXISTS public.produtos (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), codigo text);
ALTER TABLE public.fornecedores
  ADD COLUMN IF NOT EXISTS endereco text, ADD COLUMN IF NOT EXISTS cidade text,
  ADD COLUMN IF NOT EXISTS estado text, ADD COLUMN IF NOT EXISTS cep text,
  ADD COLUMN IF NOT EXISTS telefone text;
ALTER TABLE public.solicitacoes ADD COLUMN IF NOT EXISTS produto_id uuid;
ALTER TABLE public.pedido_itens ADD COLUMN IF NOT EXISTS produto_id uuid;
ALTER TABLE public.integration_outbox ADD COLUMN IF NOT EXISTS tenant_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS uq_integration_outbox_idempotency_key
  ON public.integration_outbox ((payload ->> 'idempotency_key')) WHERE (payload ? 'idempotency_key');
CREATE TABLE IF NOT EXISTS public.system_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid, alert_type text NOT NULL,
  severity text, title text, description text, source text, metadata jsonb
);
