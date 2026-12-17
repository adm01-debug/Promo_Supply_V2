-- ============================================================================
-- Anexos da solicitação passam a ser legíveis por quem vai cotar
--
-- Causa (medido em 17/12/2026):
--   * `src/components/compras/NovaSolicitacaoModal.tsx:395` sobe o anexo em
--     `documentos/{tenant}/{user}/solicitacoes/{solicitacao_id}/{ts}-{nome}` e
--     NÃO grava linha nenhuma em tabela: o arquivo só existe no storage.
--   * Nenhuma tela lê esse prefixo. `grep -rn "storage.from('documentos')"` em
--     `src/` acha 7 ocorrências: 1 upload de solicitação, 3 de contrato e 3 de
--     devolução. Nenhum `.list(` e nenhum download sobre `solicitacoes/`.
--   * As policies de SELECT em `storage.objects` para o bucket `documentos` são
--     `storage_tenant_dono_select` (só o dono do arquivo) e
--     `storage_tenant_gestor_select` (admin ou coordinator). O papel `buyer`,
--     que é quem cota, não está em nenhuma das duas.
--   Resultado: a arte que o solicitante anexa não abre para o comprador.
--
-- O que esta migration faz:
--   1. Policy de SELECT em storage.objects para `buyer`, limitada ao bucket
--      `documentos` e ao prefixo `.../solicitacoes/...` — sem alcançar contrato
--      nem devolução — com a mesma checagem de empresa das policies existentes
--      (`user_belongs_to_tenant`), e sem tocar nas policies atuais.
--   2. RPC `public.solicitacao_anexos(uuid)` que lista os anexos de uma
--      solicitação. É necessária porque o caminho carrega o id de QUEM subiu o
--      arquivo e o front não o conhece: `solicitacoes.solicitante_id` é anulável
--      e pode diferir de quem criou. A RPC varre `storage.objects` pelo prefixo.
--
-- Precedente de papel: 20261112223906_comprador_le_contratos.sql
-- (decisão do dono, "buyer lê — não cria, não altera, não apaga").
--
-- Autorização do dono para DDL em produção, nesta sessão, textualmente:
--   "Você está autorizado por mim o dono do negócio a criar e implementar todos
--    as melhorias e correções em qualquer local do projeto (Schemas, tabelas,
--    colunas, PKs, FKs, índices e constraints. Views e materialized views...
--    Funções, argumentos, permissões e SECURITY DEFINER. Triggers... RLS: estado
--    habilitado, políticas, operações, roles e grants...)"
--
-- Idempotente: DROP ... IF EXISTS + CREATE, CREATE OR REPLACE, e prova no fim.
-- Rollback: supabase/rollbacks/20261220140000_revert_anexos_da_solicitacao_visiveis.sql
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Comprador lê os anexos de solicitação da própria empresa
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS storage_tenant_comprador_select_solicitacoes ON storage.objects;
CREATE POLICY storage_tenant_comprador_select_solicitacoes
  ON storage.objects
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (
    bucket_id = 'documentos'
    -- Só o prefixo de solicitação: {tenant}/{user}/solicitacoes/{id}/{arquivo}
    AND (storage.foldername(name))[3] = 'solicitacoes'
    AND public.has_role((select auth.uid()), 'buyer'::app_role)
    -- Mesma checagem de empresa das policies existentes deste bucket.
    AND CASE
      WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        THEN public.user_belongs_to_tenant((select auth.uid()), ((storage.foldername(name))[1])::uuid)
      ELSE false
    END
  );

COMMENT ON POLICY storage_tenant_comprador_select_solicitacoes ON storage.objects IS
  'Comprador (buyer) lê os anexos de solicitação da própria empresa. Só SELECT, só bucket documentos, só o prefixo .../solicitacoes/... — não alcança contrato nem devolução.';

-- ---------------------------------------------------------------------------
-- 2. RPC que lista os anexos de uma solicitação
-- ---------------------------------------------------------------------------
-- SECURITY DEFINER porque storage.objects não é exposto ao PostgREST; o corpo faz
-- a checagem que a RLS faria: exige sessão, exige que a solicitação exista e que
-- a empresa dela seja uma das do chamador. Fail-closed: sem auth.uid() devolve
-- zero linha. Não devolve URL — quem abre é `createSignedUrl` do front, que
-- continua passando pelas policies de storage.
CREATE OR REPLACE FUNCTION public.solicitacao_anexos(p_solicitacao_id uuid)
RETURNS TABLE (
  caminho text,
  nome text,
  tamanho_bytes bigint,
  enviado_em timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'storage', 'pg_catalog', 'pg_temp'
AS $fn$
  SELECT o.name                                           AS caminho,
         -- Ultimo segmento do caminho, nao `split_part(...,5)`: o nome do
         -- arquivo e o fim do caminho, qualquer que seja a profundidade.
         (string_to_array(o.name, '/'))[array_length(string_to_array(o.name, '/'), 1)] AS nome,
         nullif((o.metadata ->> 'size'), '')::bigint      AS tamanho_bytes,
         o.created_at                                     AS enviado_em
    FROM storage.objects o
   WHERE o.bucket_id = 'documentos'
     AND (select auth.uid()) IS NOT NULL
     AND o.name LIKE '%/solicitacoes/' || p_solicitacao_id::text || '/%'
     AND EXISTS (
           SELECT 1
             FROM public.solicitacoes s
            WHERE s.id = p_solicitacao_id
              AND s.tenant_id IS NOT NULL
              AND public.user_belongs_to_tenant((select auth.uid()), s.tenant_id)
              -- O primeiro segmento do caminho tem de ser a empresa da própria
              -- solicitação: arquivo de outra empresa não vaza por aqui.
              AND (storage.foldername(o.name))[1] = s.tenant_id::text
         )
   ORDER BY o.created_at DESC;
$fn$;

COMMENT ON FUNCTION public.solicitacao_anexos(uuid) IS
  'Lista os anexos (bucket documentos, prefixo .../solicitacoes/<id>/) de uma solicitação. SECURITY DEFINER porque storage.objects não é exposto ao PostgREST; o corpo exige sessão e que a empresa da solicitação seja uma das do chamador. Não devolve URL: o front assina pelo storage, que ainda aplica as policies.';

-- O projeto tem ALTER DEFAULT PRIVILEGES dando EXECUTE a anon em toda função
-- criada (ver 20261216100100): revogar explicitamente.
REVOKE ALL ON FUNCTION public.solicitacao_anexos(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.solicitacao_anexos(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.solicitacao_anexos(uuid) TO authenticated, service_role;

-- Baseline de SECURITY DEFINER (fecha o alerta security_definer_drift).
INSERT INTO public.security_definer_baseline (
  schema_name, function_name, function_signature, approved_by, approved_at, justification
)
SELECT 'public', 'solicitacao_anexos',
       'public.solicitacao_anexos(p_solicitacao_id uuid)',
       'owner_authorization_20261217', now(),
       'Lista anexos de solicitacao a partir de storage.objects, que o PostgREST nao expoe. Fail-closed: exige auth.uid(), exige que a solicitacao exista e que user_belongs_to_tenant() aceite a empresa dela, e confere que o primeiro segmento do caminho e essa mesma empresa. EXECUTE revogado de anon; so authenticated e service_role.'
 WHERE NOT EXISTS (
   SELECT 1 FROM public.security_definer_baseline b
    WHERE b.schema_name = 'public'
      AND b.function_name = 'solicitacao_anexos'
 );

-- ---------------------------------------------------------------------------
-- Prova
-- ---------------------------------------------------------------------------
DO $prova$
DECLARE
  v_qtd int;
BEGIN
  SELECT count(*) INTO v_qtd
    FROM pg_policies
   WHERE schemaname = 'storage'
     AND tablename = 'objects'
     AND policyname = 'storage_tenant_comprador_select_solicitacoes';
  IF v_qtd <> 1 THEN
    RAISE EXCEPTION 'prova 1 falhou: policy do comprador nao existe em storage.objects';
  END IF;

  SELECT count(*) INTO v_qtd
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname = 'solicitacao_anexos'
     AND pg_get_function_identity_arguments(p.oid) = 'p_solicitacao_id uuid';
  IF v_qtd <> 1 THEN
    RAISE EXCEPTION 'prova 2 falhou: solicitacao_anexos(uuid) nao existe com a assinatura esperada';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'solicitacao_anexos' AND p.prosecdef
  ) THEN
    RAISE EXCEPTION 'prova 3 falhou: solicitacao_anexos deveria ser SECURITY DEFINER';
  END IF;

  IF has_function_privilege('anon', 'public.solicitacao_anexos(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'prova 4 falhou: anon ainda pode executar solicitacao_anexos';
  END IF;

  IF NOT has_function_privilege('authenticated', 'public.solicitacao_anexos(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'prova 5 falhou: authenticated nao pode executar solicitacao_anexos';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.security_definer_baseline
     WHERE schema_name = 'public' AND function_name = 'solicitacao_anexos'
  ) THEN
    RAISE EXCEPTION 'prova 6 falhou: solicitacao_anexos nao entrou no security_definer_baseline';
  END IF;

  RAISE NOTICE 'anexos da solicitacao: 6 provas OK';
END
$prova$;
