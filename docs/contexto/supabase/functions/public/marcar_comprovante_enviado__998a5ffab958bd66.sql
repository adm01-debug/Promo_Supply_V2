CREATE OR REPLACE FUNCTION public.marcar_comprovante_enviado(p_comprovante_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_c public.comprovantes_fornecedor%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória.' USING ERRCODE = '42501';
  END IF;
  IF NOT (public.has_role(v_uid, 'buyer'::public.app_role)
          OR public.has_role(v_uid, 'coordinator'::public.app_role)
          OR public.has_role(v_uid, 'admin'::public.app_role)) THEN
    RAISE EXCEPTION 'Só Compras (comprador, coordenador ou admin) envia o comprovante ao fornecedor.' USING ERRCODE = '42501';
  END IF;

  -- Invoker: a RLS esconde o que nao e do grupo do usuario; o trigger carimba quem/quando.
  UPDATE public.comprovantes_fornecedor
     SET envio_status = 'enviado', enviado_em = now(), enviado_por = v_uid, envio_canal = 'zapp_manual'
   WHERE id = p_comprovante_id AND envio_status = 'pendente_envio'
  RETURNING * INTO v_c;
  IF FOUND THEN
    RETURN jsonb_build_object('ja_enviado', false, 'enviado_em', v_c.enviado_em);
  END IF;

  SELECT c.* INTO v_c FROM public.comprovantes_fornecedor c WHERE c.id = p_comprovante_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Comprovante não encontrado.' USING ERRCODE = '42501';
  END IF;
  IF v_c.envio_status = 'enviado' THEN
    RETURN jsonb_build_object('ja_enviado', true, 'enviado_em', v_c.enviado_em);
  END IF;
  RAISE EXCEPTION 'O arquivo do comprovante ainda não chegou do Financeiro.' USING ERRCODE = '22023';
END;
$function$
