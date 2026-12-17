CREATE OR REPLACE FUNCTION public.admin_fila_eventos_reenfileirar(p_evento_id uuid, p_destino text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_antes text;
BEGIN
  IF v_uid IS NULL OR NOT public.has_role(v_uid, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Só admin reenfileira evento.' USING ERRCODE = '42501';
  END IF;

  SELECT e.status INTO v_antes
    FROM public.outbox_entregas e
   WHERE e.evento_id = p_evento_id AND e.destino = p_destino
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Entrega não encontrada para este evento e destino.' USING ERRCODE = '22023';
  END IF;

  IF v_antes = 'entregue' THEN
    RETURN jsonb_build_object('reenfileirado', false, 'status_anterior', v_antes);
  END IF;

  UPDATE public.outbox_entregas
     SET status = 'pendente',
         tentativas = 0,
         proxima_tentativa_em = now(),
         reservado_em = NULL
   WHERE evento_id = p_evento_id AND destino = p_destino;

  INSERT INTO public.audit_logs (
    user_id, action_type, entity_type, entity_id, entity_description,
    old_values, new_values, metadata, tenant_id
  ) VALUES (
    v_uid, 'update'::public.audit_action_type, 'configuracao'::public.audit_entity_type,
    p_evento_id::text, 'Reenfileirou entrega de evento para ' || p_destino,
    jsonb_build_object('status', v_antes), jsonb_build_object('status', 'pendente'),
    jsonb_build_object('fila', 'outbox_entregas', 'destino', p_destino), public.current_tenant_id()
  );

  RETURN jsonb_build_object('reenfileirado', true, 'status_anterior', v_antes);
END;
$function$
