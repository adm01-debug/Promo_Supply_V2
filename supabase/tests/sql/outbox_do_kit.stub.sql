-- Esquema MINIMO para provar a migration 20261215120000 (outbox do kit) em
-- Postgres DESCARTAVEL e vazio. Nunca rode contra o banco de verdade: cria
-- papeis e os schemas vault/cron/net com a MESMA assinatura que a producao usa,
-- so que inertes.
--
-- O DDL do barramento (evento_destinos, outbox, outbox_entregas, evento_inbox,
-- evento_publicacao_falha e as RPCs do kit) NAO e' stub: o harness aplica
-- `20261211160000_promo_eventos.sql` de verdade, que e' a fonte das tabelas.
--
-- `vault.secrets` comeca com `edge_invoke_service_key` de proposito: prova que a
-- migration nao sobrescreve segredo existente e que a RPC aceita o token do
-- Vault. `promo_eventos_cron` fica ausente: a migration gera.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $papeis$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
END $papeis$;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
AS $fn$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $fn$;

-- --- Vault -------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS vault;
CREATE TABLE IF NOT EXISTS vault.secrets (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text UNIQUE,
  description text,
  secret      text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE OR REPLACE VIEW vault.decrypted_secrets AS
  SELECT id, name, description, secret AS decrypted_secret, created_at FROM vault.secrets;
CREATE OR REPLACE FUNCTION vault.create_secret(
  new_secret text, new_name text DEFAULT NULL, new_description text DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE v_id uuid;
BEGIN
  INSERT INTO vault.secrets (name, description, secret)
  VALUES (new_name, new_description, new_secret)
  ON CONFLICT (name) DO UPDATE SET secret = EXCLUDED.secret
  RETURNING id INTO v_id;
  RETURN v_id;
END $fn$;

INSERT INTO vault.secrets (name, description, secret)
VALUES ('edge_invoke_service_key', 'chave que os crons mandam no Bearer (valor de teste)',
        'edge-invoke-key-de-teste-0123456789abcdef')
ON CONFLICT (name) DO NOTHING;

-- --- pg_cron -----------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS cron;
CREATE TABLE IF NOT EXISTS cron.job (
  jobid    bigserial PRIMARY KEY,
  jobname  text UNIQUE,
  schedule text NOT NULL,
  command  text NOT NULL,
  active   boolean NOT NULL DEFAULT true
);
CREATE OR REPLACE FUNCTION cron.schedule(p_jobname text, p_schedule text, p_command text)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE v_id bigint;
BEGIN
  INSERT INTO cron.job (jobname, schedule, command, active)
  VALUES (p_jobname, p_schedule, p_command, true)
  ON CONFLICT (jobname) DO UPDATE
     SET schedule = EXCLUDED.schedule, command = EXCLUDED.command, active = true
  RETURNING jobid INTO v_id;
  RETURN v_id;
END $fn$;
CREATE OR REPLACE FUNCTION cron.unschedule(p_jobname text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE v_n int;
BEGIN
  DELETE FROM cron.job WHERE jobname = p_jobname;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n > 0;
END $fn$;
CREATE OR REPLACE FUNCTION cron.unschedule(p_jobid bigint)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE v_n int;
BEGIN
  DELETE FROM cron.job WHERE jobid = p_jobid;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n > 0;
END $fn$;

-- --- pg_net ------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS net;
CREATE TABLE IF NOT EXISTS net.http_post_enviados (
  id bigserial PRIMARY KEY, url text, headers jsonb, body jsonb, timeout_milliseconds int
);
CREATE OR REPLACE FUNCTION net.http_post(
  url text, headers jsonb DEFAULT '{}'::jsonb, body jsonb DEFAULT '{}'::jsonb,
  timeout_milliseconds int DEFAULT 5000
) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE v_id bigint;
BEGIN
  INSERT INTO net.http_post_enviados (url, headers, body, timeout_milliseconds)
  VALUES (url, headers, body, timeout_milliseconds) RETURNING id INTO v_id;
  RETURN v_id;
END $fn$;

-- Tabela de negocio que os emissores declaram com %ROWTYPE. O plpgsql resolve
-- %ROWTYPE na compilacao, entao a relation precisa existir mesmo sem uso no teste.
CREATE TABLE IF NOT EXISTS public.pedidos (id uuid PRIMARY KEY DEFAULT gen_random_uuid());

GRANT USAGE ON SCHEMA public, auth, vault, cron, net TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
