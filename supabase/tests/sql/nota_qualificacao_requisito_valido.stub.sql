-- Reproduz o minimo de producao para provar a 20261220190000: fornecedores com
-- tipo, requisitos de qualificacao, documentos do fornecedor, a tabela de notas
-- e a funcao de nota COMO ESTA EM PRODUCAO HOJE (numerador varrendo documentos).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
END
$$;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.fornecedores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  razao_social text NOT NULL,
  tipo text NOT NULL,
  CONSTRAINT fornecedores_tipo_check CHECK (tipo = ANY (ARRAY['nacional','internacional','local']))
);

CREATE TABLE IF NOT EXISTS public.qualification_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'geral',
  is_mandatory boolean NOT NULL DEFAULT true,
  validity_days integer,
  applies_to_types text[] DEFAULT ARRAY['nacional','internacional','local'],
  weight integer NOT NULL DEFAULT 10,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  is_active boolean NOT NULL DEFAULT true,
  CONSTRAINT qualification_requirements_applies_to_types_check CHECK (
    applies_to_types IS NULL OR (
      coalesce(array_length(applies_to_types, 1), 0) >= 1
      AND applies_to_types <@ ARRAY['nacional','internacional','local']
    )
  )
);

CREATE TABLE IF NOT EXISTS public.supplier_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fornecedor_id uuid NOT NULL REFERENCES public.fornecedores(id),
  requirement_id uuid NOT NULL REFERENCES public.qualification_requirements(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending',
  expiry_date date,
  CONSTRAINT supplier_documents_fornecedor_id_requirement_id_key UNIQUE (fornecedor_id, requirement_id)
);

CREATE TABLE IF NOT EXISTS public.supplier_qualification_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fornecedor_id uuid NOT NULL UNIQUE REFERENCES public.fornecedores(id),
  overall_score numeric NOT NULL DEFAULT 0,
  document_score numeric NOT NULL DEFAULT 0,
  compliance_score numeric NOT NULL DEFAULT 0,
  expiry_score numeric NOT NULL DEFAULT 0,
  qualification_status text NOT NULL DEFAULT 'pending',
  next_expiry_date date,
  documents_pending integer NOT NULL DEFAULT 0,
  documents_approved integer NOT NULL DEFAULT 0,
  documents_expired integer NOT NULL DEFAULT 0,
  documents_rejected integer NOT NULL DEFAULT 0,
  last_calculated_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Cenario.
--   DISTRIBUIDORA (tipo 'local'):
--     R1 ativo, obrigatorio, vale para 'local', peso 20  -> documento PENDENTE
--     R2 DESATIVADO, obrigatorio, vale para 'local', peso 30 -> documento aprovado
--     R3 ativo, obrigatorio, vale so para 'nacional', peso 50 -> documento aprovado
--   Nenhum documento aprovado conta para os requisitos que valem para ela, mas
--   em producao R2 e R3 entram no numerador e a nota estoura.
--
--   FABRICANTE (tipo 'nacional'): R3 vale, documento aprovado. Caso legitimo,
--   que o conserto nao pode mudar.
-- ---------------------------------------------------------------------------
INSERT INTO public.fornecedores (id, razao_social, tipo) VALUES
  ('11111111-1111-4111-8111-111111111111', 'Distribuidora Teste', 'local'),
  ('22222222-2222-4222-8222-222222222222', 'Fabricante Teste', 'nacional')
ON CONFLICT DO NOTHING;

INSERT INTO public.qualification_requirements (id, name, is_mandatory, applies_to_types, weight, is_active) VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Contrato social', true, ARRAY['local'], 20, true),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Requisito aposentado', true, ARRAY['local'], 30, false),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'Licenca de fabricacao', true, ARRAY['nacional'], 50, true)
ON CONFLICT DO NOTHING;

INSERT INTO public.supplier_documents (fornecedor_id, requirement_id, status, expiry_date) VALUES
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'pending',  NULL),
  ('11111111-1111-4111-8111-111111111111', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'approved', NULL),
  ('11111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'approved', NULL),
  ('22222222-2222-4222-8222-222222222222', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'approved', NULL)
ON CONFLICT DO NOTHING;

-- A funcao como esta em producao (numerador varre documentos e filtra so
-- is_mandatory). E o mesmo corpo do rollback da migration.
\i supabase/rollbacks/20261220190000_revert_nota_qualificacao_so_conta_requisito_valido.sql
