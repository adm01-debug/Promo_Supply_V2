-- Stub minimo para provar 20261220120000 em Postgres descartavel.
-- Recria so o que a migration toca: a role `anon`, as 5 sequences com o grant
-- do default do Supabase, e as 2 tabelas que recebem comentario.
CREATE SCHEMA IF NOT EXISTS public;
DO $$ BEGIN
  IF to_regrole('anon') IS NULL THEN CREATE ROLE anon NOLOGIN; END IF;
  IF to_regrole('authenticated') IS NULL THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF to_regrole('service_role') IS NULL THEN CREATE ROLE service_role NOLOGIN; END IF;
END $$;

CREATE TABLE public.audit_logs (
  id          bigserial PRIMARY KEY,
  sequencia   bigint,
  criado_em   timestamptz NOT NULL DEFAULT now()
);
CREATE SEQUENCE public.audit_logs_sequencia_seq;

CREATE TABLE public.checkpoint_snapshots (
  id          bigserial PRIMARY KEY,
  captured_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.wal_rate_snapshots (
  id          bigserial PRIMARY KEY,
  captured_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.deadlock_snapshots (
  id          bigserial PRIMARY KEY,
  captured_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.temp_file_snapshots (
  id          bigserial PRIMARY KEY,
  captured_at timestamptz NOT NULL DEFAULT now()
);

-- O estado medido em producao em 16/12/2026: anon com USAGE, SELECT e UPDATE.
GRANT USAGE, SELECT, UPDATE ON SEQUENCE public.audit_logs_sequencia_seq      TO anon;
GRANT USAGE, SELECT, UPDATE ON SEQUENCE public.checkpoint_snapshots_id_seq   TO anon;
GRANT USAGE, SELECT, UPDATE ON SEQUENCE public.deadlock_snapshots_id_seq     TO anon;
GRANT USAGE, SELECT, UPDATE ON SEQUENCE public.temp_file_snapshots_id_seq    TO anon;
GRANT USAGE, SELECT, UPDATE ON SEQUENCE public.wal_rate_snapshots_id_seq     TO anon;

-- Sequence de controle: NAO e tocada pela migration e nao tem anon. Serve para
-- provar que o REVOKE nao varreu mais do que as 5 nomeadas.
CREATE SEQUENCE public.controle_intocada_seq;
GRANT USAGE, SELECT ON SEQUENCE public.controle_intocada_seq TO authenticated;

-- service_role continua precisando escrever: a migration nao pode derrubar isto.
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- Estado de producao que faz o furo se reabrir sozinho (grants.md, DEFAULT
-- PRIVILEGES, linha "| public | postgres | sequences | ... anon=rwU/postgres |"):
-- toda sequence NOVA em public nasce com anon podendo SELECT e UPDATE.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO anon;
