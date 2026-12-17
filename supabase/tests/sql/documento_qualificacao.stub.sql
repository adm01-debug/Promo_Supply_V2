-- Mundo minimo de producao para provar 20261220150000 em Postgres DESCARTAVEL.
-- So o que a migration toca: storage.objects com RLS e as duas policies de SELECT
-- que o bucket `documentos` tem hoje (dono e gestor), has_role,
-- user_belongs_to_tenant e auth.uid(). Nenhuma tabela de negocio entra: esta
-- migration nao cria funcao nem toca em tabela.
CREATE SCHEMA IF NOT EXISTS storage;
CREATE SCHEMA IF NOT EXISTS auth;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
END $$;
GRANT USAGE ON SCHEMA public, storage, auth TO anon, authenticated, service_role;

-- Producao da EXECUTE a anon em toda funcao nova (ver migration 20261216100100):
-- sem isto a prova de que a migration revoga anon nao valeria nada.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;

CREATE TYPE public.app_role AS ENUM ('admin','coordinator','buyer','finance','requester');

-- auth.uid() de mentira: le um GUC, para o teste trocar de usuario.
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('teste.uid', true), '')::uuid;
$$;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;

-- storage.foldername: mesma definicao do Supabase (partes do caminho sem o arquivo).
CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE _parts text[];
BEGIN
  SELECT string_to_array(name, '/') INTO _parts;
  RETURN _parts[1:array_length(_parts,1)-1];
END
$$;
GRANT EXECUTE ON FUNCTION storage.foldername(text) TO anon, authenticated, service_role;

CREATE TABLE public.user_roles (
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  PRIMARY KEY (user_id, role)
);
CREATE TABLE public.user_tenants (
  user_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  PRIMARY KEY (user_id, tenant_id)
);

CREATE FUNCTION public.has_role(p_user uuid, p_role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public','pg_catalog' AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p_user AND r.role = p_role);
$$;

CREATE FUNCTION public.user_belongs_to_tenant(p_user uuid, p_tenant uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public','pg_catalog' AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_tenants t WHERE t.user_id = p_user AND t.tenant_id = p_tenant);
$$;

CREATE TABLE storage.objects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id text NOT NULL,
  name text NOT NULL,
  owner uuid,
  metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON storage.objects TO authenticated;

-- As duas policies de SELECT que o bucket `documentos` tem hoje em producao
-- (copiadas de docs/contexto/supabase/policies.md, snapshot de 17/12/2026).
CREATE POLICY storage_tenant_dono_select ON storage.objects
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (
    bucket_id = ANY (ARRAY['documentos','comprovantes'])
    AND (storage.foldername(name))[2] = (auth.uid())::text
    AND CASE WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      THEN public.user_belongs_to_tenant(auth.uid(), ((storage.foldername(name))[1])::uuid) ELSE false END
  );

CREATE POLICY storage_tenant_gestor_select ON storage.objects
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (
    (((bucket_id = 'documentos') AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'coordinator')))
      OR ((bucket_id = 'comprovantes') AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'finance'))))
    AND CASE WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      THEN public.user_belongs_to_tenant(auth.uid(), ((storage.foldername(name))[1])::uuid) ELSE false END
  );

-- ---------------------------------------------------------------------------
-- Dados: duas empresas, um comprador em cada, documentos de qualificacao e
-- vizinhos que a policy NAO pode alcancar (solicitacao, contrato, outra empresa).
-- ---------------------------------------------------------------------------
-- empresa A: 11111111-1111-1111-1111-111111111111
-- empresa B: 22222222-2222-2222-2222-222222222222
-- coordenador A: aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa (subiu os arquivos)
-- comprador   A: bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb (da o parecer)
-- comprador   B: cccccccc-cccc-cccc-cccc-cccccccccccc (outra empresa)
INSERT INTO public.user_tenants (user_id, tenant_id) VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','11111111-1111-1111-1111-111111111111'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','11111111-1111-1111-1111-111111111111'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc','22222222-2222-2222-2222-222222222222');

INSERT INTO public.user_roles (user_id, role) VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','coordinator'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','buyer'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc','buyer');

INSERT INTO storage.objects (bucket_id, name, owner, metadata) VALUES
  -- documentos de qualificacao da empresa A, subidos pelo coordenador
  ('documentos','11111111-1111-1111-1111-111111111111/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/qualificacao/f0000001-0000-0000-0000-000000000001/r0000001-0000-0000-0000-000000000001/1700000000-certidao.pdf','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','{"size":"2048"}'),
  ('documentos','11111111-1111-1111-1111-111111111111/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/qualificacao/f0000001-0000-0000-0000-000000000001/r0000002-0000-0000-0000-000000000002/1700000001-iso.pdf','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','{"size":"4096"}'),
  -- vizinhos da MESMA empresa que esta policy nao pode alcancar
  ('documentos','11111111-1111-1111-1111-111111111111/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/contratos/9999/contrato.pdf','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','{"size":"77"}'),
  ('documentos','11111111-1111-1111-1111-111111111111/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/devolucoes/8888/laudo.pdf','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','{"size":"66"}'),
  -- documento de qualificacao da empresa B: nao pode vazar para o comprador A
  ('documentos','22222222-2222-2222-2222-222222222222/cccccccc-cccc-cccc-cccc-cccccccccccc/qualificacao/f0000002-0000-0000-0000-000000000002/r0000001-0000-0000-0000-000000000001/1700000003-outra-empresa.pdf','cccccccc-cccc-cccc-cccc-cccccccccccc','{"size":"55"}'),
  -- comprovante (outro bucket) com o mesmo prefixo: a policy e so do bucket documentos
  ('comprovantes','11111111-1111-1111-1111-111111111111/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/qualificacao/f0000001-0000-0000-0000-000000000001/r0000001-0000-0000-0000-000000000001/1700000004-recibo.pdf','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','{"size":"11"}');
