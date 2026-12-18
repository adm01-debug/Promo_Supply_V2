-- Fecha a escrita livre de qualquer usuario logado em 4 tabelas (achados RLS-02, RLS-03, RLS-08).
--
-- Causa: policies `auth.uid() IS NOT NULL` + GRANT amplo a `authenticated`. A unica barreira era a
-- policy RESTRICTIVE de tenant, entao qualquer usuario do grupo (ate viewer) podia:
--   signature_requests : UPDATE em qualquer pedido -> status='signed'/signed_at sem registro de assinatura,
--                        trocar signer_email/document_name depois de assinado; INSERT ja como 'signed'.
--   signature_records  : INSERT direto com signature_png/content_sha256 arbitrarios, pulando as checagens
--                        (pendente, expiracao) do RPC assinar_documento.
--   rate_limit_logs    : INSERT com ip_address = id de outro usuario e endpoint = nome da edge -> deixa a
--                        vitima em 429 (check_rate_limit conta essas linhas).
--   geo_access_logs    : INSERT de linhas falsas no log de auditoria geografica lido pelo admin.
--
-- O que o app realmente usa (grep em src/ e supabase/functions/):
--   - assinatura: front faz INSERT em signature_requests (status default), assina so por
--     rpc('assinar_documento') (SECURITY DEFINER) e le signature_records; a PR #901 (aberta) faz
--     UPDATE de status/expires_at em pedido pendente/expirado (cancelar/reenviar). O front nunca
--     insere em signature_records.
--   - rate_limit_logs / geo_access_logs: front so le (admin). Escrita legitima = check_rate_limit
--     (SECURITY DEFINER) e service_role; nenhuma tela ou edge grava como usuario.
-- Funcoes SECURITY DEFINER (assinar_documento, expirar_solicitacoes_assinatura, check_rate_limit) e
-- service_role nao dependem destes grants/policies e ficam intactos.
--
-- Os GRANTs reais do snapshot sao mais largos que os da migration original (DELETE, TRUNCATE, TRIGGER,
-- REFERENCES, MAINTAIN): RLS nao se aplica a TRUNCATE, entao tambem sao revogados.

-- ---------------------------------------------------------------------------
-- signature_requests
-- ---------------------------------------------------------------------------
REVOKE ALL ON public.signature_requests FROM authenticated, anon;
GRANT SELECT, INSERT ON public.signature_requests TO authenticated;
-- UPDATE so nas colunas que o fluxo de cancelar/reenviar mexe: signed_at, tenant_id, requested_by,
-- signer_*, document_* ficam imutaveis para o usuario.
GRANT UPDATE (status, expires_at, contract_id, message) ON public.signature_requests TO authenticated;

DROP POLICY IF EXISTS assinatura_cria_solicitacao ON public.signature_requests;
CREATE POLICY assinatura_cria_solicitacao ON public.signature_requests
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL AND requested_by = auth.uid()
              AND status = 'pending' AND signed_at IS NULL);

-- Antes (OLD) o pedido tem de estar pendente ou expirado; depois (NEW) so pode ficar pendente
-- (reenviar) ou rejeitado (cancelar). 'signed' so nasce dentro de assinar_documento.
DROP POLICY IF EXISTS assinatura_atualiza_solicitacao ON public.signature_requests;
CREATE POLICY assinatura_atualiza_solicitacao ON public.signature_requests
  FOR UPDATE TO authenticated
  USING (auth.uid() IS NOT NULL AND status IN ('pending', 'expired'))
  WITH CHECK (auth.uid() IS NOT NULL AND status IN ('pending', 'rejected') AND signed_at IS NULL);

-- ---------------------------------------------------------------------------
-- signature_records: imutavel e so nasce em assinar_documento
-- ---------------------------------------------------------------------------
REVOKE ALL ON public.signature_records FROM authenticated, anon;
GRANT SELECT ON public.signature_records TO authenticated;
DROP POLICY IF EXISTS assinatura_insere_registro ON public.signature_records;

-- ---------------------------------------------------------------------------
-- rate_limit_logs e geo_access_logs: so admin le; so definer/service_role gravam
-- ---------------------------------------------------------------------------
REVOKE ALL ON public.rate_limit_logs FROM authenticated, anon;
GRANT SELECT ON public.rate_limit_logs TO authenticated;
DROP POLICY IF EXISTS "Authenticated insert rate limit logs" ON public.rate_limit_logs;

REVOKE ALL ON public.geo_access_logs FROM authenticated, anon;
GRANT SELECT ON public.geo_access_logs TO authenticated;
DROP POLICY IF EXISTS "Authenticated can insert geo access logs" ON public.geo_access_logs;

DO $prova$
DECLARE
  v_def text;
BEGIN
  -- signature_records: sem policy de INSERT e sem privilegio de escrita.
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'signature_records' AND cmd = 'INSERT') THEN
    RAISE EXCEPTION 'signature_records ainda tem policy de INSERT';
  END IF;
  IF has_table_privilege('authenticated', 'public.signature_records', 'INSERT')
     OR has_table_privilege('authenticated', 'public.signature_records', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.signature_records', 'DELETE')
     OR has_table_privilege('authenticated', 'public.signature_records', 'TRUNCATE') THEN
    RAISE EXCEPTION 'authenticated ainda escreve em signature_records';
  END IF;

  -- signature_requests: nao deixa gravar 'signed' nem signed_at; UPDATE so por coluna.
  SELECT with_check INTO v_def FROM pg_policies
   WHERE schemaname = 'public' AND tablename = 'signature_requests' AND policyname = 'assinatura_cria_solicitacao';
  IF v_def IS NULL OR v_def NOT LIKE '%pending%' THEN
    RAISE EXCEPTION 'assinatura_cria_solicitacao nao restringe status';
  END IF;
  SELECT with_check INTO v_def FROM pg_policies
   WHERE schemaname = 'public' AND tablename = 'signature_requests' AND policyname = 'assinatura_atualiza_solicitacao';
  IF v_def IS NULL OR v_def NOT LIKE '%rejected%' OR v_def LIKE '%signed''%' THEN
    RAISE EXCEPTION 'assinatura_atualiza_solicitacao nao esta restrita';
  END IF;
  IF has_table_privilege('authenticated', 'public.signature_requests', 'UPDATE') THEN
    RAISE EXCEPTION 'authenticated tem UPDATE na tabela inteira de signature_requests';
  END IF;
  IF has_column_privilege('authenticated', 'public.signature_requests', 'signed_at', 'UPDATE')
     OR has_column_privilege('authenticated', 'public.signature_requests', 'signer_email', 'UPDATE') THEN
    RAISE EXCEPTION 'authenticated atualiza colunas imutaveis de signature_requests';
  END IF;
  IF NOT has_column_privilege('authenticated', 'public.signature_requests', 'status', 'UPDATE') THEN
    RAISE EXCEPTION 'authenticated perdeu UPDATE de status (cancelar/reenviar)';
  END IF;
  IF has_table_privilege('authenticated', 'public.signature_requests', 'DELETE')
     OR has_table_privilege('authenticated', 'public.signature_requests', 'TRUNCATE') THEN
    RAISE EXCEPTION 'authenticated apaga signature_requests';
  END IF;

  -- logs: leitura admin preservada, escrita fechada.
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
              AND tablename IN ('rate_limit_logs', 'geo_access_logs') AND cmd = 'INSERT') THEN
    RAISE EXCEPTION 'rate_limit_logs/geo_access_logs ainda tem policy de INSERT';
  END IF;
  IF has_table_privilege('authenticated', 'public.rate_limit_logs', 'INSERT')
     OR has_table_privilege('authenticated', 'public.rate_limit_logs', 'TRUNCATE')
     OR has_table_privilege('authenticated', 'public.geo_access_logs', 'INSERT')
     OR has_table_privilege('authenticated', 'public.geo_access_logs', 'TRUNCATE') THEN
    RAISE EXCEPTION 'authenticated ainda escreve nos logs';
  END IF;
  IF NOT (has_table_privilege('authenticated', 'public.rate_limit_logs', 'SELECT')
          AND has_table_privilege('authenticated', 'public.geo_access_logs', 'SELECT')) THEN
    RAISE EXCEPTION 'authenticated perdeu SELECT nos logs (painel admin)';
  END IF;

  RAISE NOTICE 'ok: assinatura e logs sem escrita livre para authenticated';
END;
$prova$;
