-- Stub minimo de producao para provar a 20261220170000. Reproduz o DEFAULT
-- errado de `applies_to_types`, o CHECK real de `fornecedores.tipo` e a funcao
-- de nota, para medir o efeito no distribuidor.
SET client_min_messages TO WARNING;

CREATE TABLE IF NOT EXISTS public.fornecedores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  razao_social text NOT NULL,
  tipo text NOT NULL DEFAULT 'nacional',
  CONSTRAINT fornecedores_tipo_check CHECK (tipo = ANY (ARRAY['nacional'::text, 'internacional'::text, 'local'::text]))
);

-- DEFAULT exatamente como esta em producao: dois tipos que nao existem e sem
-- 'local'. E o que esta migration conserta.
CREATE TABLE IF NOT EXISTS public.qualification_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'geral',
  is_mandatory boolean NOT NULL DEFAULT true,
  validity_days integer,
  applies_to_types text[] DEFAULT ARRAY['nacional'::text, 'internacional'::text, 'fabricante'::text, 'distribuidor'::text],
  weight integer NOT NULL DEFAULT 10,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.supplier_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fornecedor_id uuid NOT NULL REFERENCES public.fornecedores(id),
  requirement_id uuid NOT NULL REFERENCES public.qualification_requirements(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending',
  expiry_date date
);

CREATE TABLE IF NOT EXISTS public.supplier_qualification_scores (
  fornecedor_id uuid PRIMARY KEY REFERENCES public.fornecedores(id),
  overall_score numeric,
  document_score numeric,
  compliance_score numeric,
  expiry_score numeric,
  qualification_status text,
  next_expiry_date date,
  documents_pending integer,
  documents_approved integer,
  documents_expired integer,
  documents_rejected integer,
  last_calculated_at timestamptz
);

-- Copia fiel do trecho que importa de
-- public.calculate_supplier_qualification_score (snapshot 17/12/2026):
-- o peso total so soma requisito cujo applies_to_types contem o tipo.
CREATE OR REPLACE FUNCTION public.calculate_supplier_qualification_score(p_fornecedor_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_total_weight INTEGER := 0;
  v_achieved_weight INTEGER := 0;
  v_document_score NUMERIC := 0;
  v_compliance_score NUMERIC := 0;
  v_expiry_score NUMERIC := 0;
  v_overall_score NUMERIC := 0;
  v_docs_pending INTEGER := 0;
  v_docs_approved INTEGER := 0;
  v_docs_expired INTEGER := 0;
  v_docs_rejected INTEGER := 0;
  v_supplier_type TEXT;
BEGIN
  SELECT tipo INTO v_supplier_type FROM public.fornecedores WHERE id = p_fornecedor_id;

  SELECT COALESCE(SUM(weight), 0) INTO v_total_weight
    FROM public.qualification_requirements
   WHERE is_active = true AND is_mandatory = true
     AND v_supplier_type = ANY(applies_to_types);

  SELECT COALESCE(SUM(qr.weight), 0) INTO v_achieved_weight
    FROM public.supplier_documents sd
    JOIN public.qualification_requirements qr ON qr.id = sd.requirement_id
   WHERE sd.fornecedor_id = p_fornecedor_id
     AND sd.status = 'approved'
     AND (sd.expiry_date IS NULL OR sd.expiry_date > CURRENT_DATE)
     AND qr.is_mandatory = true;

  SELECT COUNT(*) FILTER (WHERE status = 'pending'),
         COUNT(*) FILTER (WHERE status = 'approved' AND (expiry_date IS NULL OR expiry_date > CURRENT_DATE)),
         COUNT(*) FILTER (WHERE status = 'approved' AND expiry_date <= CURRENT_DATE),
         COUNT(*) FILTER (WHERE status = 'rejected')
    INTO v_docs_pending, v_docs_approved, v_docs_expired, v_docs_rejected
    FROM public.supplier_documents WHERE fornecedor_id = p_fornecedor_id;

  IF v_total_weight > 0 THEN
    v_document_score := (v_achieved_weight::NUMERIC / v_total_weight) * 100;
  END IF;
  IF (v_docs_pending + v_docs_approved + v_docs_expired + v_docs_rejected) > 0 THEN
    v_compliance_score := (v_docs_approved::NUMERIC / (v_docs_pending + v_docs_approved + v_docs_expired + v_docs_rejected)) * 100;
  END IF;
  IF (v_docs_approved + v_docs_expired) > 0 THEN
    v_expiry_score := (v_docs_approved::NUMERIC / (v_docs_approved + v_docs_expired)) * 100;
  ELSE
    v_expiry_score := 100;
  END IF;

  v_overall_score := (v_document_score * 0.5) + (v_compliance_score * 0.3) + (v_expiry_score * 0.2);
  RETURN v_overall_score;
END
$function$;

-- ---------------------------------------------------------------- dados
-- Um requisito criado COM O DEFAULT (o caminho que o painel usa).
INSERT INTO public.qualification_requirements (id, name) VALUES
  ('11111111-1111-1111-1111-111111111111', 'Certidao Federal');

-- Um requisito criado a mao com o tipo fantasma explicito.
INSERT INTO public.qualification_requirements (id, name, applies_to_types) VALUES
  ('22222222-2222-2222-2222-222222222222', 'ISO 9001', ARRAY['distribuidor','fabricante']);

-- Um requisito ja correto: a migration nao pode mexer nele.
INSERT INTO public.qualification_requirements (id, name, applies_to_types) VALUES
  ('33333333-3333-3333-3333-333333333333', 'Alvara', ARRAY['internacional']);

-- Fornecedores: um de cada tipo real.
INSERT INTO public.fornecedores (id, razao_social, tipo) VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Fabrica Nacional', 'nacional'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Distribuidora Local', 'local');

-- Cada um entrega o mesmo documento, aprovado e sem vencimento.
INSERT INTO public.supplier_documents (fornecedor_id, requirement_id, status) VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'approved'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '11111111-1111-1111-1111-111111111111', 'approved');
