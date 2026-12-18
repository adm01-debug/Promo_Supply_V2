-- Complemento MINIMO do esquema para provar a migration 20261220090000 (fila de eventos
-- visivel para o admin) em Postgres DESCARTAVEL. Roda DEPOIS de outbox_do_kit.stub.sql e
-- de 20261211160000_promo_eventos.sql, que criam outbox/outbox_entregas/evento_destinos e
-- a view evento_fila_saude de verdade.
--
-- O que este arquivo acrescenta (nada aqui e' regra de negocio -- so a assinatura que a
-- migration precisa para compilar e para o gate de admin existir):
--   * enum app_role + user_roles + has_role (mesma logica da producao)
--   * enums de auditoria + audit_logs (sem o trigger de hash encadeado da producao)
--   * current_tenant_id / tenant_in_my_group
--   * security_definer_baseline
--   * integration_outbox com as colunas de PRODUCAO (o stub do kit cria uma versao
--     reduzida, sem tenant_id/retries/next_attempt_at, que nao compila com %ROWTYPE)

DO $papel$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    CREATE TYPE public.app_role AS ENUM
      ('admin', 'coordinator', 'buyer', 'finance', 'viewer', 'diretor', 'assistente');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'audit_action_type') THEN
    CREATE TYPE public.audit_action_type AS ENUM
      ('create', 'update', 'delete', 'view', 'export', 'login', 'logout', 'approve', 'reject', 'cancel', 'block');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'audit_entity_type') THEN
    CREATE TYPE public.audit_entity_type AS ENUM
      ('solicitacao', 'cotacao', 'pedido', 'pagamento', 'fornecedor', 'usuario', 'configuracao', 'relatorio');
  END IF;
END $papel$;

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $fn$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
$fn$;

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE,
  tenant_id uuid,
  grupo_id uuid
);

CREATE OR REPLACE FUNCTION public.current_tenant_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $fn$ SELECT p.tenant_id FROM public.profiles p WHERE p.user_id = auth.uid() LIMIT 1 $fn$;

CREATE OR REPLACE FUNCTION public.tenant_in_my_group(_tenant_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $fn$ SELECT _tenant_id IS NOT DISTINCT FROM public.current_tenant_id() $fn$;

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  action_type public.audit_action_type NOT NULL,
  entity_type public.audit_entity_type NOT NULL,
  entity_id text,
  entity_description text,
  old_values jsonb,
  new_values jsonb,
  metadata jsonb DEFAULT '{}'::jsonb,
  tenant_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.security_definer_baseline (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  schema_name text NOT NULL,
  function_name text NOT NULL,
  function_signature text NOT NULL UNIQUE,
  approved_by text,
  approved_at timestamptz DEFAULT now(),
  justification text
);

DROP TABLE IF EXISTS public.integration_outbox CASCADE;
CREATE TABLE public.integration_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  target text NOT NULL,
  endpoint text NOT NULL,
  payload jsonb NOT NULL,
  headers jsonb,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status = ANY (ARRAY['pending', 'retrying', 'delivered', 'dead'])),
  retries integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz,
  last_error text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
