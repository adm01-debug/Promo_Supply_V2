-- Esquema MINIMO que a migration 20261215100000 (triagem.ok / RN-21) precisa e que o
-- stub do RB-013 nao tem (comprovante_fornecedor.stub.sql aplicado antes deste). Postgres
-- DESCARTAVEL e vazio: nunca rodar contra o banco de verdade.
-- Colunas copiadas de 20251220181110 (pedidos, pedido_itens) e 20251220145628 (solicitacoes).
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

GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;