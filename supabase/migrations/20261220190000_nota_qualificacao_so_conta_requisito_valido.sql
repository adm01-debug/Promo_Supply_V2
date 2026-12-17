-- ============================================================================
-- MIGRATION: a nota de qualificacao so conta requisito que vale para o fornecedor
--
-- Causa (medida no corpo em producao,
-- docs/contexto/supabase/functions/public/calculate_supplier_qualification_score__20b7fc4e500f6410.sql):
-- o DENOMINADOR da nota de documentos filtra tres coisas --
--   WHERE is_active = true AND is_mandatory = true
--     AND v_supplier_type = ANY(applies_to_types)
-- -- e o NUMERADOR filtra so uma:
--   JOIN qualification_requirements qr ON qr.id = sd.requirement_id
--   WHERE sd.status = 'approved' AND (expiry_date IS NULL OR > CURRENT_DATE)
--     AND qr.is_mandatory = true
--
-- Duas consequencias em producao:
--   1. requisito DESATIVADO (is_active = false) sai do denominador e continua no
--      numerador: desativar um requisito SOBE a nota de todo fornecedor que ja
--      tinha documento aprovado nele;
--   2. requisito que NAO se aplica ao tipo do fornecedor (applies_to_types) sai
--      do denominador e continua no numerador: documento aprovado num requisito
--      de outro tipo conta a favor mesmo assim.
--
-- Com isso `v_document_score` passa de 100, e como
-- `v_overall_score >= 100` e o criterio de 'qualified', o fornecedor podia ser
-- dado como QUALIFICADO por documento que nao conta para os requisitos dele.
-- (Documento repetido no mesmo requisito nao e risco: existe
-- supplier_documents_fornecedor_id_requirement_id_key UNIQUE (fornecedor_id, requirement_id).)
--
-- Correcao: o numerador passa a varrer os MESMOS requisitos do denominador e a
-- perguntar se ha documento aprovado valido para cada um (EXISTS). Assim
-- achieved <= total por construcao, e nao so "na media".
--
-- O resto do corpo e byte a byte o de producao: nota de conformidade, de
-- validade, media ponderada, faixas de status e o upsert nao mudam.
--
-- CREATE OR REPLACE preserva o ACL, mas o REVOKE/GRANT abaixo reafirma o estado
-- que a 20261112171300_secdef_revoga_anon.sql deixou (so service_role executa).
-- Idempotente: CREATE OR REPLACE + REVOKE/GRANT repetidos nao falham.
-- Rollback: supabase/rollbacks/20261220190000_revert_nota_qualificacao_so_conta_requisito_valido.sql
-- ============================================================================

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
  v_next_expiry DATE;
  v_docs_pending INTEGER := 0;
  v_docs_approved INTEGER := 0;
  v_docs_expired INTEGER := 0;
  v_docs_rejected INTEGER := 0;
  v_status TEXT := 'pending';
  v_supplier_type TEXT;
BEGIN
  -- Get supplier type
  SELECT tipo INTO v_supplier_type FROM public.fornecedores WHERE id = p_fornecedor_id;

  -- Calculate total possible weight from applicable requirements
  SELECT COALESCE(SUM(weight), 0) INTO v_total_weight
  FROM public.qualification_requirements
  WHERE is_active = true
  AND is_mandatory = true
  AND v_supplier_type = ANY(applies_to_types);

  -- Calculate achieved weight: os MESMOS requisitos do total acima que ja tem
  -- documento aprovado e valido. Varrer os requisitos (e nao os documentos)
  -- garante achieved <= total: requisito desativado ou de outro tipo nao entra
  -- no numerador, como nunca deveria ter entrado.
  SELECT COALESCE(SUM(qr.weight), 0) INTO v_achieved_weight
  FROM public.qualification_requirements qr
  WHERE qr.is_active = true
  AND qr.is_mandatory = true
  AND v_supplier_type = ANY(qr.applies_to_types)
  AND EXISTS (
    SELECT 1 FROM public.supplier_documents sd
    WHERE sd.requirement_id = qr.id
    AND sd.fornecedor_id = p_fornecedor_id
    AND sd.status = 'approved'
    AND (sd.expiry_date IS NULL OR sd.expiry_date > CURRENT_DATE)
  );

  -- Count documents by status
  SELECT 
    COUNT(*) FILTER (WHERE status = 'pending'),
    COUNT(*) FILTER (WHERE status = 'approved' AND (expiry_date IS NULL OR expiry_date > CURRENT_DATE)),
    COUNT(*) FILTER (WHERE status = 'approved' AND expiry_date <= CURRENT_DATE),
    COUNT(*) FILTER (WHERE status = 'rejected')
  INTO v_docs_pending, v_docs_approved, v_docs_expired, v_docs_rejected
  FROM public.supplier_documents
  WHERE fornecedor_id = p_fornecedor_id;

  -- Get next expiry date
  SELECT MIN(expiry_date) INTO v_next_expiry
  FROM public.supplier_documents
  WHERE fornecedor_id = p_fornecedor_id
  AND status = 'approved'
  AND expiry_date > CURRENT_DATE;

  -- Calculate scores
  IF v_total_weight > 0 THEN
    v_document_score := (v_achieved_weight::NUMERIC / v_total_weight) * 100;
  END IF;

  -- Compliance score (penalize pending and rejected)
  IF (v_docs_pending + v_docs_approved + v_docs_expired + v_docs_rejected) > 0 THEN
    v_compliance_score := (v_docs_approved::NUMERIC / (v_docs_pending + v_docs_approved + v_docs_expired + v_docs_rejected)) * 100;
  END IF;

  -- Expiry score (penalize expired documents)
  IF (v_docs_approved + v_docs_expired) > 0 THEN
    v_expiry_score := (v_docs_approved::NUMERIC / (v_docs_approved + v_docs_expired)) * 100;
  ELSE
    v_expiry_score := 100;
  END IF;

  -- Overall score (weighted average)
  v_overall_score := (v_document_score * 0.5) + (v_compliance_score * 0.3) + (v_expiry_score * 0.2);

  -- Determine status
  IF v_docs_expired > 0 OR v_docs_rejected > 0 THEN
    v_status := 'disqualified';
  ELSIF v_overall_score >= 100 THEN
    v_status := 'qualified';
  ELSIF v_overall_score >= 70 THEN
    v_status := 'partially_qualified';
  ELSIF v_docs_pending > 0 THEN
    v_status := 'pending';
  ELSE
    v_status := 'disqualified';
  END IF;

  -- Upsert score record
  INSERT INTO public.supplier_qualification_scores (
    fornecedor_id, overall_score, document_score, compliance_score, expiry_score,
    qualification_status, next_expiry_date, documents_pending, documents_approved,
    documents_expired, documents_rejected, last_calculated_at
  ) VALUES (
    p_fornecedor_id, v_overall_score, v_document_score, v_compliance_score, v_expiry_score,
    v_status, v_next_expiry, v_docs_pending, v_docs_approved,
    v_docs_expired, v_docs_rejected, now()
  )
  ON CONFLICT (fornecedor_id) DO UPDATE SET
    overall_score = EXCLUDED.overall_score,
    document_score = EXCLUDED.document_score,
    compliance_score = EXCLUDED.compliance_score,
    expiry_score = EXCLUDED.expiry_score,
    qualification_status = EXCLUDED.qualification_status,
    next_expiry_date = EXCLUDED.next_expiry_date,
    documents_pending = EXCLUDED.documents_pending,
    documents_approved = EXCLUDED.documents_approved,
    documents_expired = EXCLUDED.documents_expired,
    documents_rejected = EXCLUDED.documents_rejected,
    last_calculated_at = now(),
    updated_at = now();

  RETURN v_overall_score;
END;
$function$;

-- Estado de privilegios da 20261112171300: so service_role executa.
REVOKE EXECUTE ON FUNCTION public.calculate_supplier_qualification_score(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.calculate_supplier_qualification_score(uuid) TO service_role;

COMMENT ON FUNCTION public.calculate_supplier_qualification_score(uuid) IS
  'Recalcula a nota de qualificacao do fornecedor. O numerador da nota de documentos '
  'varre os MESMOS requisitos do denominador (is_active, is_mandatory e applies_to_types) '
  'e pergunta por documento aprovado valido, para que achieved <= total por construcao: '
  'antes de 20261220190000 requisito desativado ou de outro tipo contava a favor e a nota '
  'passava de 100.';

-- Prova do que esta migration deixou no banco.
DO $$
DECLARE
  v_corpo text;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO v_corpo
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'calculate_supplier_qualification_score';

  IF v_corpo IS NULL THEN
    RAISE EXCEPTION 'calculate_supplier_qualification_score nao existe depois da migration';
  END IF;
  IF v_corpo NOT LIKE '%qr.is_active = true%' THEN
    RAISE EXCEPTION 'o numerador continua sem filtrar is_active';
  END IF;
  IF v_corpo NOT LIKE '%v_supplier_type = ANY(qr.applies_to_types)%' THEN
    RAISE EXCEPTION 'o numerador continua sem filtrar applies_to_types';
  END IF;
  IF v_corpo NOT LIKE '%SECURITY DEFINER%' OR v_corpo NOT LIKE '%search_path%' THEN
    RAISE EXCEPTION 'a funcao perdeu SECURITY DEFINER ou o search_path fixo';
  END IF;
  IF has_function_privilege('anon', 'public.calculate_supplier_qualification_score(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon ganhou EXECUTE na funcao de nota';
  END IF;

  RAISE NOTICE 'nota de qualificacao: numerador alinhado ao denominador (is_active, is_mandatory, applies_to_types).';
END
$$;
