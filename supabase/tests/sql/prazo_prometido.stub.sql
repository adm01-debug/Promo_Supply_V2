-- Esquema MINIMO que a migration 20261215140000 (pedido.prazo_iniciado) precisa.
-- Postgres DESCARTAVEL e vazio: nunca rodar contra o banco de verdade.

CREATE TABLE IF NOT EXISTS public.pedidos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  numero text NOT NULL,
  status text NOT NULL DEFAULT 'aberto',
  data_previsao date,
  data_entrega date,
  updated_at timestamptz NOT NULL DEFAULT now()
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

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN;
  END IF;
END $$;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
