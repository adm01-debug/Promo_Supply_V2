CREATE OR REPLACE FUNCTION public.admin_outbox_reenfileirar(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_linha public.integration_outbox%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT public.has_role(v_uid, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Só admin reenfileira evento.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_linha FROM public.integration_outbox WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Evento não encontrado na outbox.' USING ERRCODE = '22023';
  END IF;

  -- Admin so enxerga o proprio grupo na policy de leitura; a RPC respeita o mesmo recorte.
  IF v_linha.tenant_id IS NOT NULL AND NOT public.tenant_in_my_group(v_linha.tenant_id) THEN
    RAISE EXCEPTION 'Evento de outro grupo.' USING ERRCODE = '42501';
  END IF;

  IF v_linha.status = 'delivered' THEN
    RETURN jsonb_build_object('reenfileirado', false, 'status_anterior', v_linha.status);
  END IF;

  UPDATE public.integration_outbox
     SET status = 'pending', retries = 0, next_attempt_at = now()
   WHERE id = p_id;

  INSERT INTO public.audit_logs (
    user_id, action_type, entity_type, entity_id, entity_description,
    old_values, new_values, metadata, tenant_id
  ) VALUES (
    v_uid, 'update'::public.audit_action_type, 'configuracao'::public.audit_entity_type,
    p_id::text, 'Reenfileirou evento da outbox para ' || v_linha.target,
    jsonb_build_object('status', v_linha.status, 'retries', v_linha.retries),
    jsonb_build_object('status', 'pending', 'retries', 0),
    jsonb_build_object('fila', 'integration_outbox', 'target', v_linha.target),
    coalesce(v_linha.tenant_id, public.current_tenant_id())
  );

  RETURN jsonb_build_object('reenfileirado', true, 'status_anterior', v_linha.status);
END;
$function$
