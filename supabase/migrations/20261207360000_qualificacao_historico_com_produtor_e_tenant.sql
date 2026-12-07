-- ============================================================================
-- Qualificacao de fornecedor: a trilha (`qualification_history`) nunca recebia
-- linha e, se recebesse, vazava entre empresas.
--
-- Estado medido em origin/main + snapshot da branch `contexto` (07/12/2026):
--
--  1. Sem produtor. `src/components/compras/QualificationHistoryTimeline.tsx:37`
--     le a tabela e `QualificacaoFornecedores.tsx:337` a mostra na aba Historico,
--     mas nada grava nela: `trigger_recalculate_qualification_score` (em
--     supplier_documents) so chama `calculate_supplier_qualification_score`, que
--     so faz upsert em supplier_qualification_scores. As telas gravam aprovar/
--     rejeitar documento (`useSupplierQualification.ts` updateDocumentStatus) e
--     Bloquear/Desbloquear (#889), e nenhuma dessas acoes deixava rastro: a
--     timeline mostrava para sempre "Nenhum historico de qualificacao".
--  2. Sem isolamento por empresa. A tabela nao tem tenant_id e suas duas policies
--     (select admin/coordinator/buyer; insert admin/coordinator) nao olham
--     empresa: qualquer comprador lia a trilha de TODAS as empresas. As irmas
--     supplier_documents e supplier_qualification_scores tem policy RESTRICTIVE
--     `tenant_isolation_*`; esta ficou de fora.
--  3. Sem imutabilidade. `authenticated` tem UPDATE/DELETE/TRUNCATE; a RLS barra
--     UPDATE/DELETE por falta de policy, mas TRUNCATE nao passa por RLS (mesmo
--     problema ja resolvido para as trilhas de orcamento e financeira em
--     20261203040000).
--  4. Sem indice para a ordem da timeline (`order by created_at desc limit 50`).
--
-- O que NAO entra aqui, e por que:
--  - FK de fornecedor_id em qualification_history/supplier_documents: e da #928.
--  - workflow_audit_log e entity_versions (GD-11): RLS e indices ja estao
--    completos (tenant_isolation + escrita admin/coordinator; autor/admin) e
--    nenhuma tela as usa. O que falta e decisao de produto (gravar ou remover as
--    tabelas), nao DDL.
--  - supplier_documents / supplier_qualification_scores / qualification_requirements:
--    policies e grants ja deixam as telas atuais gravarem e lerem; o que falta ali
--    (upload de documento, CRUD de requisitos, edicao de score) e tela, nao banco.
--
-- Mudanca:
--  - policy RESTRICTIVE tenant_isolation_qualification_history (via fornecedor);
--  - REVOKE UPDATE, DELETE, TRUNCATE de authenticated e anon;
--  - indice (created_at DESC);
--  - gatilhos SECURITY DEFINER que gravam a trilha com o vocabulario que a
--    timeline ja conhece (qualified, disqualified, document_approved,
--    document_rejected, score_updated, review):
--      * supplier_documents.status mudou           -> document_approved/rejected/review
--      * supplier_qualification_scores INSERT      -> estado inicial da nota
--      * ... status da nota mudou                  -> qualified/disqualified/score_updated
--      * ... blocked_at mudou                      -> disqualified (bloqueio) / review (desbloqueio)
--
-- Idempotente (CREATE OR REPLACE, DROP ... IF EXISTS, IF NOT EXISTS).
-- Reversao: supabase/rollbacks/20261207360000_revert_qualificacao_historico_com_produtor_e_tenant.sql
-- ============================================================================

-- 1. Isolamento por empresa (a empresa da linha e a do fornecedor).
DROP POLICY IF EXISTS tenant_isolation_qualification_history ON public.qualification_history;
CREATE POLICY tenant_isolation_qualification_history ON public.qualification_history
  AS RESTRICTIVE
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.fornecedores f
       WHERE f.id = qualification_history.fornecedor_id
         AND public.tenant_in_my_group(f.tenant_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.fornecedores f
       WHERE f.id = qualification_history.fornecedor_id
         AND public.tenant_in_my_group(f.tenant_id)
    )
  );

-- 2. Trilha so cresce: sem UPDATE/DELETE/TRUNCATE para usuario.
REVOKE UPDATE, DELETE, TRUNCATE ON public.qualification_history FROM authenticated;
REVOKE UPDATE, DELETE, TRUNCATE ON public.qualification_history FROM anon;

-- 3. Ordem da timeline.
CREATE INDEX IF NOT EXISTS idx_qualification_history_created_at
  ON public.qualification_history (created_at DESC);

-- 4a. Produtor: decisao sobre documento.
CREATE OR REPLACE FUNCTION public.registrar_historico_documento_qualificacao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.qualification_history
    (fornecedor_id, action_type, description, old_value, new_value, performed_by, created_at)
  VALUES (
    NEW.fornecedor_id,
    CASE NEW.status
      WHEN 'approved' THEN 'document_approved'
      WHEN 'rejected' THEN 'document_rejected'
      ELSE 'review'
    END,
    CASE NEW.status
      WHEN 'approved' THEN 'Documento aprovado: ' || NEW.file_name
      WHEN 'rejected' THEN 'Documento rejeitado: ' || NEW.file_name
                           || COALESCE(' (' || NULLIF(btrim(NEW.rejection_reason), '') || ')', '')
      ELSE 'Documento voltou para ' || NEW.status || ': ' || NEW.file_name
    END,
    OLD.status,
    NEW.status,
    auth.uid(),
    clock_timestamp()
  );

  RETURN NEW;
END;
$function$;

-- 4b. Produtor: nota/status/bloqueio do fornecedor.
CREATE OR REPLACE FUNCTION public.registrar_historico_nota_qualificacao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_acao text;
BEGIN
  IF TG_OP = 'INSERT'
     OR OLD.qualification_status IS DISTINCT FROM NEW.qualification_status THEN
    v_acao := CASE NEW.qualification_status
      WHEN 'qualified' THEN 'qualified'
      WHEN 'disqualified' THEN 'disqualified'
      ELSE 'score_updated'
    END;

    INSERT INTO public.qualification_history
      (fornecedor_id, action_type, description, old_value, new_value, performed_by, created_at)
    VALUES (
      NEW.fornecedor_id,
      v_acao,
      CASE WHEN TG_OP = 'INSERT'
        THEN 'Qualificacao calculada pela primeira vez (nota ' || round(NEW.overall_score, 1) || ')'
        ELSE 'Status de qualificacao alterado (nota ' || round(NEW.overall_score, 1) || ')'
      END,
      CASE WHEN TG_OP = 'UPDATE' THEN OLD.qualification_status END,
      NEW.qualification_status,
      auth.uid(),
      clock_timestamp()
    );
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.blocked_at IS DISTINCT FROM NEW.blocked_at THEN
    IF NEW.blocked_at IS NOT NULL THEN
      INSERT INTO public.qualification_history
        (fornecedor_id, action_type, description, old_value, new_value, performed_by, created_at)
      VALUES (
        NEW.fornecedor_id,
        'disqualified',
        'Fornecedor bloqueado: ' || COALESCE(NEW.blocked_reason, 'sem motivo informado'),
        OLD.qualification_status,
        'blocked',
        COALESCE(NEW.blocked_by, auth.uid()),
        clock_timestamp()
      );
    ELSE
      INSERT INTO public.qualification_history
        (fornecedor_id, action_type, description, old_value, new_value, performed_by, created_at)
      VALUES (
        NEW.fornecedor_id,
        'review',
        'Bloqueio removido' || COALESCE(' (motivo anterior: ' || OLD.blocked_reason || ')', ''),
        'blocked',
        NEW.qualification_status,
        auth.uid(),
        clock_timestamp()
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.registrar_historico_documento_qualificacao() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.registrar_historico_nota_qualificacao() FROM PUBLIC, anon, authenticated;

-- O prefixo `a_` faz a linha do documento nascer antes da linha de status da nota
-- que o recalculo (gatilho `recalculate_qualification_on_document_change`) grava
-- em seguida.
DROP TRIGGER IF EXISTS a_qualification_history_documento ON public.supplier_documents;
CREATE TRIGGER a_qualification_history_documento
  AFTER UPDATE OF status ON public.supplier_documents
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.registrar_historico_documento_qualificacao();

DROP TRIGGER IF EXISTS qualification_history_nota_insert ON public.supplier_qualification_scores;
CREATE TRIGGER qualification_history_nota_insert
  AFTER INSERT ON public.supplier_qualification_scores
  FOR EACH ROW
  EXECUTE FUNCTION public.registrar_historico_nota_qualificacao();

DROP TRIGGER IF EXISTS qualification_history_nota_update ON public.supplier_qualification_scores;
CREATE TRIGGER qualification_history_nota_update
  AFTER UPDATE ON public.supplier_qualification_scores
  FOR EACH ROW
  WHEN (OLD.qualification_status IS DISTINCT FROM NEW.qualification_status
        OR OLD.blocked_at IS DISTINCT FROM NEW.blocked_at)
  EXECUTE FUNCTION public.registrar_historico_nota_qualificacao();

-- Prova: aborta se algo do que a migration promete nao ficou no banco.
DO $prova$
DECLARE
  v_sobrou text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'qualification_history'
       AND policyname = 'tenant_isolation_qualification_history'
       AND permissive = 'RESTRICTIVE' AND cmd = 'ALL'
       AND qual LIKE '%tenant_in_my_group%' AND with_check LIKE '%tenant_in_my_group%'
  ) THEN
    RAISE EXCEPTION 'prova falhou: policy restritiva por empresa ausente em qualification_history';
  END IF;

  SELECT string_agg(format('%s/%s', grantee, privilege_type), ', ' ORDER BY grantee, privilege_type)
    INTO v_sobrou
    FROM information_schema.role_table_grants
   WHERE table_schema = 'public' AND table_name = 'qualification_history'
     AND grantee IN ('authenticated', 'anon')
     AND privilege_type IN ('UPDATE', 'DELETE', 'TRUNCATE');
  IF v_sobrou IS NOT NULL THEN
    RAISE EXCEPTION 'prova falhou: privilegio destrutivo ainda concedido: %', v_sobrou;
  END IF;

  IF to_regclass('public.idx_qualification_history_created_at') IS NULL THEN
    RAISE EXCEPTION 'prova falhou: indice idx_qualification_history_created_at ausente';
  END IF;

  IF (SELECT count(*) FROM pg_trigger
       WHERE NOT tgisinternal AND tgname IN
         ('a_qualification_history_documento',
          'qualification_history_nota_insert',
          'qualification_history_nota_update')) <> 3 THEN
    RAISE EXCEPTION 'prova falhou: os 3 gatilhos da trilha de qualificacao nao estao ligados';
  END IF;

  IF has_function_privilege('authenticated', 'public.registrar_historico_documento_qualificacao()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.registrar_historico_nota_qualificacao()', 'EXECUTE') THEN
    RAISE EXCEPTION 'prova falhou: funcao de gatilho executavel por authenticated';
  END IF;
END
$prova$;
