-- Stub minimo de producao para provar a 20261220160000: so o que a funcao
-- `catalogo_produtos_resumo` toca. Nao e copia do schema real.
SET client_min_messages TO WARNING;

DO $$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- `auth.uid()` do Supabase, trocado por um ajuste de sessao no teste.
CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('teste.uid', true), '')::uuid $$;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.produtos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  codigo text NOT NULL,
  nome text NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  preco_referencia numeric,
  preco_medio numeric,
  origem text NOT NULL DEFAULT 'manual',
  gifts_product_id uuid,
  gifts_sincronizado_em timestamptz,
  CONSTRAINT produtos_origem_check CHECK (origem IN ('gifts', 'manual'))
);
GRANT SELECT ON public.produtos TO authenticated;

-- A paginacao do catalogo depende deste indice; o bloco DO da migration cobra.
CREATE INDEX IF NOT EXISTS idx_produtos_org_nome ON public.produtos (organization_id, nome);

-- Quem e de qual empresa (o `user_belongs_to_tenant` real e SECURITY DEFINER
-- sobre user_roles/tenants; aqui basta a tabela de vinculo).
CREATE TABLE IF NOT EXISTS public.vinculo_usuario_tenant (
  user_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  PRIMARY KEY (user_id, tenant_id)
);

CREATE OR REPLACE FUNCTION public.tenant_in_my_group(p_tenant uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public','pg_catalog','pg_temp' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.vinculo_usuario_tenant v
     WHERE v.user_id = auth.uid() AND v.tenant_id = p_tenant
  );
$$;

-- Espelha `tenant_isolation_produtos` de producao: RESTRICTIVE por empresa.
ALTER TABLE public.produtos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_produtos ON public.produtos;
CREATE POLICY tenant_isolation_produtos ON public.produtos
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.tenant_in_my_group(tenant_id))
  WITH CHECK (public.tenant_in_my_group(tenant_id));
DROP POLICY IF EXISTS produtos_select ON public.produtos;
CREATE POLICY produtos_select ON public.produtos
  AS PERMISSIVE FOR SELECT TO authenticated USING (true);

-- `ALTER DEFAULT PRIVILEGES` deste projeto da EXECUTE a anon/authenticated em
-- funcao nova. Sem reproduzir isso, o teste de "anon nao executa" passaria de
-- graca e nao provaria o REVOKE da migration.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;

-- ---------------------------------------------------------------- dados
-- Empresa A (a do usuario do teste): 3 do Gifts + 1 manual.
INSERT INTO public.produtos (organization_id, tenant_id, codigo, nome, ativo, preco_referencia, preco_medio, origem, gifts_sincronizado_em)
VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','11111111-1111-1111-1111-111111111111','G-1','Caneca',   true,  10, 12, 'gifts',  '2026-12-16T06:00:00Z'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','11111111-1111-1111-1111-111111111111','G-2','Caderno',  true,  20, 22, 'gifts',  '2026-12-17T06:00:00Z'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','11111111-1111-1111-1111-111111111111','G-3','Garrafa',  false, 0,  NULL,'gifts',  '2026-12-10T06:00:00Z'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','11111111-1111-1111-1111-111111111111','M-1','Avulso',   true,  30, 30, 'manual', NULL);

-- Empresa B (outra organizacao E outro tenant): nao pode entrar em conta nenhuma.
INSERT INTO public.produtos (organization_id, tenant_id, codigo, nome, ativo, preco_referencia, preco_medio, origem, gifts_sincronizado_em)
VALUES
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','22222222-2222-2222-2222-222222222222','G-9','Mochila', true, 90, 90, 'gifts', '2026-01-01T06:00:00Z');

INSERT INTO public.vinculo_usuario_tenant (user_id, tenant_id)
VALUES ('cccccccc-cccc-cccc-cccc-cccccccccccc','11111111-1111-1111-1111-111111111111');
