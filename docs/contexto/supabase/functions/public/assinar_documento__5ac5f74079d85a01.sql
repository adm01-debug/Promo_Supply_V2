CREATE OR REPLACE FUNCTION public.assinar_documento(p_request_id uuid, p_signature_png text, p_content_sha256 text, p_signer_name text DEFAULT NULL::text, p_ip text DEFAULT NULL::text, p_user_agent text DEFAULT NULL::text)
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
$function$
