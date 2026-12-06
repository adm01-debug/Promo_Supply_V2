-- Assinatura digital de documentos: persistencia real.
--
-- Antes: `DigitalSignature.tsx` desenhava, pedia confirmacao e avisava "nao
-- implementado". Nada era gravado -- solicitacao, desenho e status viviam so na
-- janela e sumiam ao recarregar. O componente tambem nao estava montado em tela
-- nenhuma.
--
-- Agora: duas tabelas com isolamento por tenant, trilha de auditoria e RLS.
--   signature_requests  -- pedido de assinatura (documento, assinante, prazo)
--   signature_records   -- o ato da assinatura (desenho, hash do conteudo, IP)
--
-- O desenho fica como PNG data URL de baixa resolucao no proprio registro: e um
-- bitmap simples, nao tem validade ICP-Brasil. Para valor juridico pleno o
-- caminho e provedor certificado -- o schema nao fecha essa porta.

CREATE TABLE IF NOT EXISTS public.signature_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  contract_id UUID REFERENCES public.contracts(id) ON DELETE SET NULL,
  document_name TEXT NOT NULL CHECK (length(btrim(document_name)) > 0),
  document_type TEXT NOT NULL DEFAULT 'other'
    CHECK (document_type IN ('contract', 'order', 'quote', 'other')),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'signed', 'rejected', 'expired')),
  signer_name TEXT,
  signer_email TEXT NOT NULL CHECK (position('@' in signer_email) > 1),
  message TEXT,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days'),
  requested_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  signed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_signature_requests_tenant_status
  ON public.signature_requests (tenant_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.signature_records (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  request_id UUID NOT NULL REFERENCES public.signature_requests(id) ON DELETE CASCADE,
  signed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  signer_name TEXT,
  signer_email TEXT,
  signature_png TEXT NOT NULL,
  content_sha256 TEXT NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Uma assinatura por solicitacao: reassinar vira um novo pedido, para o
  -- historico nao ser sobrescrito.
  CONSTRAINT signature_records_um_por_pedido UNIQUE (request_id)
);

CREATE INDEX IF NOT EXISTS idx_signature_records_tenant
  ON public.signature_records (tenant_id, created_at DESC);

-- Sem UPDATE/DELETE por policy: registro de assinatura e imutavel.
ALTER TABLE public.signature_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.signature_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_signature_requests ON public.signature_requests;
CREATE POLICY tenant_isolation_signature_requests ON public.signature_requests AS RESTRICTIVE
  FOR ALL USING (tenant_in_my_group(tenant_id)) WITH CHECK (tenant_in_my_group(tenant_id));

DROP POLICY IF EXISTS tenant_isolation_signature_records ON public.signature_records;
CREATE POLICY tenant_isolation_signature_records ON public.signature_records AS RESTRICTIVE
  FOR ALL USING (tenant_in_my_group(tenant_id)) WITH CHECK (tenant_in_my_group(tenant_id));

DROP POLICY IF EXISTS assinatura_leitura_autenticada_requests ON public.signature_requests;
CREATE POLICY assinatura_leitura_autenticada_requests ON public.signature_requests
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS assinatura_cria_solicitacao ON public.signature_requests;
CREATE POLICY assinatura_cria_solicitacao ON public.signature_requests
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND requested_by = auth.uid());

DROP POLICY IF EXISTS assinatura_atualiza_solicitacao ON public.signature_requests;
CREATE POLICY assinatura_atualiza_solicitacao ON public.signature_requests
  FOR UPDATE USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS assinatura_leitura_registros ON public.signature_records;
CREATE POLICY assinatura_leitura_registros ON public.signature_records
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS assinatura_insere_registro ON public.signature_records;
CREATE POLICY assinatura_insere_registro ON public.signature_records
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND signed_by = auth.uid());

-- Grants explicitos: sem eles a RLS esconde a tabela em vez de a proteger.
GRANT SELECT, INSERT, UPDATE ON public.signature_requests TO authenticated;
GRANT SELECT, INSERT ON public.signature_records TO authenticated;
GRANT ALL ON public.signature_requests TO service_role;
GRANT ALL ON public.signature_records TO service_role;
REVOKE ALL ON public.signature_requests FROM anon;
REVOKE ALL ON public.signature_records FROM anon;

-- updated_at automatico na solicitacao.
CREATE OR REPLACE FUNCTION public.signature_requests_touch()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_signature_requests_touch ON public.signature_requests;
CREATE TRIGGER trg_signature_requests_touch
BEFORE UPDATE ON public.signature_requests
FOR EACH ROW
EXECUTE FUNCTION public.signature_requests_touch();

-- Assinatura numa chamada: grava o registro e marca o pedido como assinado.
-- Em transacao unica, para nao existir pedido "assinado" sem registro.
CREATE OR REPLACE FUNCTION public.assinar_documento(
  p_request_id uuid,
  p_signature_png text,
  p_content_sha256 text,
  p_signer_name text DEFAULT NULL,
  p_ip text DEFAULT NULL,
  p_user_agent text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_req public.signature_requests;
  v_uid uuid := auth.uid();
  v_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'assinatura exige usuario autenticado' USING ERRCODE = '28000';
  END IF;
  IF p_signature_png IS NULL OR length(p_signature_png) < 100 THEN
    RAISE EXCEPTION 'desenho da assinatura vazio' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_req FROM public.signature_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'solicitacao de assinatura inexistente' USING ERRCODE = 'P0002';
  END IF;
  IF NOT tenant_in_my_group(v_req.tenant_id) THEN
    RAISE EXCEPTION 'sem acesso a esta empresa' USING ERRCODE = '42501';
  END IF;
  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'solicitacao ja esta %', v_req.status USING ERRCODE = '22023';
  END IF;
  IF v_req.expires_at < now() THEN
    UPDATE public.signature_requests SET status = 'expired' WHERE id = v_req.id;
    RAISE EXCEPTION 'solicitacao expirada' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.signature_records (
    tenant_id, request_id, signed_by, signer_name, signer_email,
    signature_png, content_sha256, ip_address, user_agent
  ) VALUES (
    v_req.tenant_id, v_req.id, v_uid, coalesce(p_signer_name, v_req.signer_name),
    v_req.signer_email, p_signature_png, p_content_sha256, p_ip, p_user_agent
  ) RETURNING id INTO v_id;

  UPDATE public.signature_requests
     SET status = 'signed', signed_at = now()
   WHERE id = v_req.id;

  RETURN v_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.assinar_documento(uuid, text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assinar_documento(uuid, text, text, text, text, text) TO authenticated;

-- Expira pedidos vencidos (chamado pelo cron junto do watchdog de SLA).
CREATE OR REPLACE FUNCTION public.expirar_solicitacoes_assinatura()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_n integer;
BEGIN
  UPDATE public.signature_requests
     SET status = 'expired'
   WHERE status = 'pending'
     AND expires_at < now();
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n;
END;
$function$;

REVOKE ALL ON FUNCTION public.expirar_solicitacoes_assinatura() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expirar_solicitacoes_assinatura() TO service_role;

DO $prova$
DECLARE v_anon boolean; v_rls boolean; v_restr integer;
BEGIN
  SELECT has_function_privilege('anon', 'public.assinar_documento(uuid, text, text, text, text, text)', 'EXECUTE')
    INTO v_anon;
  IF v_anon THEN RAISE EXCEPTION 'anon executa assinar_documento'; END IF;

  SELECT relrowsecurity INTO v_rls FROM pg_class
   WHERE oid = 'public.signature_records'::regclass;
  IF NOT v_rls THEN RAISE EXCEPTION 'signature_records sem RLS'; END IF;

  SELECT count(*) INTO v_restr FROM pg_policies WHERE tablename = 'signature_requests' AND permissive = 'RESTRICTIVE';
  IF v_restr = 0 THEN RAISE EXCEPTION 'signature_requests sem policy RESTRICTIVE de isolamento'; END IF;

  SELECT count(*) INTO v_restr FROM pg_policies WHERE tablename = 'signature_records' AND permissive = 'RESTRICTIVE';
  IF v_restr = 0 THEN RAISE EXCEPTION 'signature_records sem policy RESTRICTIVE de isolamento'; END IF;

  RAISE NOTICE 'ok: assinatura persistida, anon fechado, RLS ativa';
END;
$prova$;
