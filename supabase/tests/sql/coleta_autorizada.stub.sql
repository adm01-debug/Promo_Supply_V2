-- Complemento de outbox_do_kit.stub.sql: papeis e grupo de empresa que a RPC
-- confere. Postgres DESCARTAVEL; nunca rodar contra o banco de verdade.
DO $t$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    CREATE TYPE public.app_role AS ENUM ('admin', 'coordinator', 'buyer', 'finance', 'viewer');
  END IF;
END $t$;
CREATE TABLE IF NOT EXISTS public.user_roles (user_id uuid NOT NULL, role public.app_role NOT NULL);
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
LANGUAGE sql STABLE AS $fn$ SELECT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _user_id AND r.role = _role) $fn$;
CREATE OR REPLACE FUNCTION public.tenant_in_my_group(_tenant_id uuid) RETURNS boolean
LANGUAGE sql STABLE AS $fn$ SELECT _tenant_id::text = current_setting('teste.tenant', true) $fn$;
