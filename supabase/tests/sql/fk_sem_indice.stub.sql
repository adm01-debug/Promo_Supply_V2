-- Esquema MINIMO para provar a migration 20261220110000 em Postgres DESCARTAVEL: so as
-- tabelas citadas por ela, com as MESMAS FKs que producao tem (conferidas em
-- docs/contexto/supabase/tables/). Nada aqui e regra de negocio.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE public.organizations (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
CREATE TABLE public.produtos (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
CREATE TABLE public.pagamentos (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
CREATE TABLE public.pedidos (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
CREATE TABLE public.outbox (evento_id uuid PRIMARY KEY DEFAULT gen_random_uuid());

CREATE TABLE public.approval_delegations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delegante_id uuid REFERENCES public.organizations(id),
  delegado_id uuid
);

CREATE TABLE public.comprovantes_fornecedor (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pagamento_id uuid REFERENCES public.pagamentos(id),
  pedido_id uuid REFERENCES public.pedidos(id),
  evento_id uuid REFERENCES public.outbox(evento_id)
);
CREATE INDEX ON public.comprovantes_fornecedor (pedido_id);
CREATE INDEX ON public.comprovantes_fornecedor (evento_id);

CREATE TABLE public.pedido_ocorrencias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id uuid REFERENCES public.pedidos(id)
);

CREATE TABLE public.produto_personalizacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES public.organizations(id),
  produto_id uuid NOT NULL REFERENCES public.produtos(id)
);
CREATE INDEX ON public.produto_personalizacoes (produto_id);

CREATE TABLE public.evento_destinos (nome text PRIMARY KEY);
CREATE TABLE public.evento_inbox (evento_id uuid PRIMARY KEY);
CREATE TABLE public.evento_publicacao_falha (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
CREATE TABLE public.outbox_entregas (
  evento_id uuid, destino text, PRIMARY KEY (evento_id, destino)
);
CREATE TABLE public.xbz_api_cache (chave text PRIMARY KEY);
CREATE TABLE public.audit_logs_ancora (id boolean PRIMARY KEY DEFAULT true, sequencia bigint);
CREATE TABLE public.cron_watchdog_seen (jobid integer PRIMARY KEY, jobname text);
CREATE TABLE public.fk_tenant_zero_movidas (id text, tabela text, movido_em timestamptz DEFAULT now());
