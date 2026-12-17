-- ============================================================================
-- Documento de qualificação passa a abrir para quem dá o parecer
--
-- Causa (medido em 17/12/2026):
--   * `public.supplier_documents` guarda o documento que prova cada requisito e
--     alimenta `supplier_qualification_scores`, mas NENHUMA tela inseria linha:
--     `grep -rn "supplier_documents" src/` só achava leitura e `update` de
--     status. Esta PR passa a cadastrar o documento pela tela, no bucket privado
--     `documentos`, em `{tenant}/{uid}/qualificacao/{fornecedor}/{requisito}/...`.
--   * As policies de SELECT em `storage.objects` para esse bucket são
--     `storage_tenant_dono_select` (só o dono do arquivo) e
--     `storage_tenant_gestor_select` (admin ou coordinator). O papel `buyer`
--     não está em nenhuma das duas — mas a RLS de `supplier_documents`
--     ("Admin coordinator buyer can manage supplier documents") dá a ELE o
--     direito de dar o parecer.
--   Resultado sem esta migration: um comprador aprovaria ou recusaria documento
--   que ele não consegue abrir, a menos que fosse ele quem subiu o arquivo.
--
-- O que esta migration faz: uma policy de SELECT em storage.objects para
-- `buyer`, limitada ao bucket `documentos` e ao prefixo `.../qualificacao/...`
-- — sem alcançar solicitação, contrato nem devolução — com a mesma checagem de
-- empresa das policies existentes (`user_belongs_to_tenant`), e sem tocar nas
-- policies atuais. Nenhuma tabela, coluna ou função muda.
--
-- Precedente do mesmo desenho: 20261220140000_anexos_da_solicitacao_visiveis.sql.
--
-- Atenção, dono: DDL em produção. Autorização textual desta sessão:
--   "Você está autorizado por mim o dono do negócio a criar e implementar todos
--    as melhorias e correções em qualquer local do projeto (Schemas, tabelas,
--    colunas, PKs, FKs, índices e constraints. Views e materialized views,
--    incluindo suas dependências. Funções, argumentos, permissões e SECURITY
--    DEFINER. Triggers e as funções acionadas por eles. Dependências entre
--    objetos... RLS: estado habilitado, políticas, operações, roles e grants e
--    demais funcionalidades e funções que descobrir)"
--
-- Idempotente: DROP POLICY IF EXISTS + CREATE, e prova no fim.
-- Rollback: supabase/rollbacks/20261220150000_revert_documento_qualificacao_visivel_para_comprador.sql
-- ============================================================================

DROP POLICY IF EXISTS storage_tenant_comprador_select_qualificacao ON storage.objects;
CREATE POLICY storage_tenant_comprador_select_qualificacao
  ON storage.objects
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (
    bucket_id = 'documentos'
    -- Só o prefixo de qualificação: {tenant}/{user}/qualificacao/{fornecedor}/{requisito}/{arquivo}
    AND (storage.foldername(name))[3] = 'qualificacao'
    AND public.has_role((select auth.uid()), 'buyer'::app_role)
    -- Mesma checagem de empresa das policies existentes deste bucket.
    AND CASE
      WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        THEN public.user_belongs_to_tenant((select auth.uid()), ((storage.foldername(name))[1])::uuid)
      ELSE false
    END
  );

COMMENT ON POLICY storage_tenant_comprador_select_qualificacao ON storage.objects IS
  'Comprador (buyer) lê os documentos de qualificação da própria empresa, porque a RLS de supplier_documents dá a ele o parecer. Só SELECT, só bucket documentos, só o prefixo .../qualificacao/... — não alcança solicitação, contrato nem devolução.';

-- ---------------------------------------------------------------------------
-- Prova
-- ---------------------------------------------------------------------------
DO $prova$
DECLARE
  v_qual text;
BEGIN
  SELECT pg_get_expr(pol.polqual, pol.polrelid)
    INTO v_qual
    FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'storage'
     AND c.relname = 'objects'
     AND pol.polname = 'storage_tenant_comprador_select_qualificacao';

  IF v_qual IS NULL THEN
    RAISE EXCEPTION 'prova 1 falhou: policy storage_tenant_comprador_select_qualificacao nao existe';
  END IF;

  IF v_qual NOT LIKE '%qualificacao%' THEN
    RAISE EXCEPTION 'prova 2 falhou: a policy nao esta presa ao prefixo qualificacao';
  END IF;

  IF v_qual NOT LIKE '%buyer%' THEN
    RAISE EXCEPTION 'prova 3 falhou: a policy nao exige o papel buyer';
  END IF;

  IF v_qual NOT LIKE '%user_belongs_to_tenant%' THEN
    RAISE EXCEPTION 'prova 4 falhou: a policy nao checa a empresa do caminho';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
      JOIN pg_class c ON c.oid = pol.polrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'storage' AND c.relname = 'objects'
       AND pol.polname = 'storage_tenant_comprador_select_qualificacao'
       AND pol.polcmd = 'r'
       AND pol.polpermissive
  ) THEN
    RAISE EXCEPTION 'prova 5 falhou: a policy deveria ser PERMISSIVE de SELECT';
  END IF;

  -- As policies que ja existiam continuam no lugar.
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
      JOIN pg_class c ON c.oid = pol.polrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'storage' AND c.relname = 'objects'
       AND pol.polname = 'storage_tenant_gestor_select'
  ) THEN
    RAISE EXCEPTION 'prova 6 falhou: storage_tenant_gestor_select sumiu';
  END IF;

  RAISE NOTICE 'documento de qualificacao: 6 provas OK';
END
$prova$;
