DO $do$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF; IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated; END IF; IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role; END IF; END $do$;

-- Esquema MINIMO para a migration 20270111172000 (uma compra por item do pedido).
-- Postgres DESCARTAVEL e vazio: nunca rodar contra o banco de verdade.

CREATE TABLE IF NOT EXISTS public.solicitacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  quantidade integer,
  origem_sistema text,
  champions_pedido_id uuid,
  champions_item_id uuid
);