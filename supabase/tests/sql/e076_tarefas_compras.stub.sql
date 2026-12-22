-- Esquema MINIMO do Supply para provar a migration 20261222120000 (E076: adocao do
-- promo-tarefas) em Postgres DESCARTAVEL e vazio. Nunca rode contra o banco de
-- verdade: cria papeis, schemas auth/vault/cron e tabelas-esqueleto com os nomes e
-- as colunas reais (copiados de 20261210200000, 20261213180000, 20261215103000 e
-- 20261215180000).
--
-- O motor de tarefas (20261221100000_promo_tarefas_modelo.sql), as tabelas do kit
-- de eventos e o proprio kit NAO sao stub: o harness aplica as migrations reais.
--
-- `pg_cron` e' de mentira de proposito (a extensao existe instalada no Postgres do
-- Supabase, e parte do que a E076 promete so roda com ela ligada). O harness instala a
-- extensao fantasma `pg_cron` (arquivo de controle no TMP do Postgres, sem .so) so
-- para `pg_extension` enxergar o nome; o schema `cron` abaixo e' o de verdade do teste.
-- A chave para as reaplicacoes NAO duplicarem o job esta na E076 (schedule por nome
-- substitui).
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $papeis$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
END $papeis$;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
AS $fn$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $fn$;

-- --- Vault (segredo dos eventos: a E076 nao grava em vault, mas o kit e as RPCs leem) ----
CREATE SCHEMA IF NOT EXISTS vault;
CREATE TABLE IF NOT EXISTS vault.secrets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text UNIQUE,
  description text, secret text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE OR REPLACE VIEW vault.decrypted_secrets AS
  SELECT id, name, description, secret AS decrypted_secret, created_at FROM vault.secrets;
CREATE OR REPLACE FUNCTION vault.create_secret(new_secret text, new_name text DEFAULT NULL,
                                                new_description text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE v_id uuid;
BEGIN
  INSERT INTO vault.secrets (name, description, secret) VALUES (new_name, new_description, new_secret)
  ON CONFLICT (name) DO UPDATE SET secret = EXCLUDED.secret RETURNING id INTO v_id;
  RETURN v_id;
END $fn$;

-- --- pg_cron (extensao de mentira: pg_extension ve 'pg_cron', cron.job aceita o job) --
-- cron.job com as colunas que a E076 le no bloco final (jobname) e que o controle de
-- idempotencia confere (schedule, command, active). A extensao de mentira e' um arquivo
-- de controle no proprio TMP do Postgres (packaged, version '1.0'), sem .so nenhum.
CREATE SCHEMA IF NOT EXISTS cron;
CREATE SEQUENCE IF NOT EXISTS cron.job_jobid_seq;
CREATE TABLE IF NOT EXISTS cron.job (
  jobid bigint PRIMARY KEY DEFAULT nextval('cron.job_jobid_seq'),
  jobname text UNIQUE,
  schedule text,
  command text,
  active boolean NOT NULL DEFAULT true
);
CREATE OR REPLACE FUNCTION cron.schedule(p_jobname text, p_schedule text, p_command text)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE v_id bigint;
BEGIN
  INSERT INTO cron.job AS j (jobname, schedule, command)
  VALUES (p_jobname, p_schedule, p_command)
  ON CONFLICT (jobname) DO UPDATE SET schedule = EXCLUDED.schedule, command = EXCLUDED.command,
    active = true
  RETURNING j.jobid INTO v_id;
  RETURN v_id;
END $fn$;
CREATE OR REPLACE FUNCTION cron.unschedule(p_jobname text)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $fn$
  DELETE FROM cron.job WHERE jobname = p_jobname;
  SELECT true;
$fn$;

-- --- pg_net (o kit nao chama, o despachante sim; inerte aqui) -------------------
CREATE SCHEMA IF NOT EXISTS net;
CREATE TABLE IF NOT EXISTS net.http_post_enviados (
  id bigserial PRIMARY KEY, url text, headers jsonb, body jsonb, timeout_milliseconds int
);
CREATE OR REPLACE FUNCTION net.http_post(url text, headers jsonb DEFAULT '{}'::jsonb,
                                         body jsonb DEFAULT '{}'::jsonb,
                                         timeout_milliseconds int DEFAULT 5000)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE v_id bigint;
BEGIN
  INSERT INTO net.http_post_enviados (url, headers, body, timeout_milliseconds)
  VALUES (url, headers, body, timeout_milliseconds) RETURNING id INTO v_id;
  RETURN v_id;
END $fn$;

-- --- Negocio do Supply (colunas reais) -----------------------------------------
CREATE TABLE IF NOT EXISTS public.fornecedores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  razao_social text,
  cnpj text,
  tipo text,
  singu_company_id uuid,
  endereco text,
  cidade text,
  estado text,
  cep text,
  telefone text
);
CREATE TABLE IF NOT EXISTS public.produtos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text,
  nome text
);
CREATE TABLE IF NOT EXISTS public.solicitacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  origem_sistema text,
  champions_pedido_id uuid,
  champions_item_id uuid,
  quantidade numeric,
  produto_id uuid,
  produto_sku text
);
CREATE TABLE IF NOT EXISTS public.cotacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quantidade numeric,
  valor_unitario numeric
);
CREATE TABLE IF NOT EXISTS public.pedidos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text NOT NULL UNIQUE,
  fornecedor_id uuid NOT NULL REFERENCES public.fornecedores(id),
  status text NOT NULL DEFAULT 'pendente'
    CHECK (status IN ('pendente', 'aprovado', 'enviado', 'em_transito', 'entregue', 'parcial', 'cancelado')),
  comprador_id uuid,
  tenant_id uuid NOT NULL,
  valor_total numeric(12,2),
  data_previsao date,
  moeda text,
  currency text,
  solicitacao_id uuid REFERENCES public.solicitacoes(id),
  cotacao_id uuid REFERENCES public.cotacoes(id),
  producao_inicio_em timestamptz,
  producao_inicio_origem text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.pedido_itens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id uuid REFERENCES public.pedidos(id),
  produto_id uuid,
  descricao text,
  quantidade numeric,
  unidade text,
  valor_unitario numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.pagamentos (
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
  tenant_id uuid NOT NULL,
  parcela smallint CHECK (parcela BETWEEN 1 AND 12),
  gatilho text,
  idempotency_key text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Caixa de entrada do kit. Fica no stub (e nao no kit) porque a copia da E076 nao a
-- recria: o contrato do corpo e' o do banco real (evento_id, tipo, origem,
-- ocorrido_em, ids, dados, recebido_em, processado_em). O harness confere no kit.
CREATE TABLE IF NOT EXISTS public.evento_inbox (
  evento_id uuid PRIMARY KEY,
  tipo text NOT NULL,
  origem text,
  ocorrido_em timestamptz,
  ids jsonb NOT NULL DEFAULT '{}'::jsonb,
  dados jsonb NOT NULL DEFAULT '{}'::jsonb,
  recebido_em timestamptz NOT NULL DEFAULT now(),
  processado_em timestamptz
);
CREATE TABLE IF NOT EXISTS public.comprovantes_fornecedor (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  pedido_id uuid NOT NULL REFERENCES public.pedidos(id),
  pagamento_id uuid REFERENCES public.pagamentos(id),
  fornecedor_id uuid NOT NULL,
  evento_id uuid NOT NULL UNIQUE REFERENCES public.evento_inbox(evento_id),
  chave_idempotencia text NOT NULL UNIQUE,
  parcela smallint NOT NULL CHECK (parcela BETWEEN 1 AND 12),
  total_parcelas smallint NOT NULL CHECK (total_parcelas BETWEEN 1 AND 12),
  valor numeric(14,2) NOT NULL CHECK (valor > 0),
  valor_solicitado numeric(14,2) NOT NULL CHECK (valor_solicitado > 0),
  data_pagamento date NOT NULL,
  meio text NOT NULL,
  pago_em timestamptz NOT NULL,
  finance_conta_pagar_id uuid NOT NULL,
  finance_transferencia_id uuid NOT NULL,
  arquivo_bucket text NOT NULL DEFAULT 'comprovantes',
  arquivo_caminho text,
  envio_status text NOT NULL DEFAULT 'aguardando_arquivo'
    CHECK (envio_status IN ('aguardando_arquivo', 'pendente_envio', 'enviado')),
  enviado_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.pedido_ocorrencias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  pedido_id uuid NOT NULL REFERENCES public.pedidos(id) ON DELETE RESTRICT,
  origem text NOT NULL DEFAULT 'estoki',
  ocorrencia_id text NOT NULL,
  motivo text NOT NULL,
  quantidade_divergente numeric(12,3),
  champions_item_id text,
  singu_fornecedor_id text,
  champions_pedido_id text,
  detalhes jsonb NOT NULL DEFAULT '{}'::jsonb,
  aberta_em timestamptz NOT NULL,
  recebida_em timestamptz NOT NULL DEFAULT now(),
  resolvida_em timestamptz,
  resolvida_por uuid,
  resolucao text,
  evento_id uuid,
  CONSTRAINT pedido_ocorrencias_idempotente UNIQUE (tenant_id, origem, ocorrencia_id),
  CONSTRAINT pedido_ocorrencias_motivo_nao_vazio CHECK (btrim(motivo) <> ''),
  CONSTRAINT pedido_ocorrencias_quantidade_positiva CHECK (quantidade_divergente IS NULL OR quantidade_divergente > 0),
  CONSTRAINT pedido_ocorrencias_resolucao_coerente CHECK (resolvida_em IS NOT NULL OR resolucao IS NULL)
);
-- Legado da fila do Estoki (o gatilho de 20261215180000 ainda grava aqui).
CREATE TABLE IF NOT EXISTS public.integration_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  target text,
  endpoint text,
  payload jsonb,
  status text DEFAULT 'pending',
  tentativas int DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS integration_outbox_idempotencia_uidx
  ON public.integration_outbox ((payload ->> 'idempotency_key')) WHERE payload ? 'idempotency_key';
CREATE TABLE IF NOT EXISTS public.system_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  alert_type text,
  severity text,
  title text,
  description text,
  source text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Estado anterior do kit (a E076 faz alter/add; a tabela tem de existir) --------
CREATE TABLE IF NOT EXISTS public.evento_publicacao_falha (
  id bigserial PRIMARY KEY,
  evento_id uuid,
  tipo text NOT NULL,
  chave_negocio text,
  origem text,
  motivo text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now()
);

-- Como no Supabase: tabelas novas de public nascem com ALL para os tres papeis.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
GRANT USAGE ON SCHEMA public, auth, vault, cron, net TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
