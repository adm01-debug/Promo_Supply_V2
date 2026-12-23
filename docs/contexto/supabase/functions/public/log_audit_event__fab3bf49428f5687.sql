CREATE OR REPLACE FUNCTION public.log_audit_event(p_module text, p_action text, p_entity_id text DEFAULT NULL::text, p_entity_description text DEFAULT NULL::text, p_old_data jsonb DEFAULT NULL::jsonb, p_new_data jsonb DEFAULT NULL::jsonb, p_metadata jsonb DEFAULT '{}'::jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id UUID;
  v_user_email TEXT;
  v_user_name TEXT;
  v_org UUID;
  v_action public.audit_action_type;
  v_entity public.audit_entity_type;
  v_audit_id UUID;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NOT NULL THEN
    SELECT email INTO v_user_email FROM auth.users WHERE id = v_user_id;
    SELECT full_name, current_organization_id
      INTO v_user_name, v_org
      FROM public.profiles
     WHERE user_id = v_user_id OR id = v_user_id
     ORDER BY (user_id = v_user_id) DESC NULLS LAST
     LIMIT 1;
  END IF;

  IF v_org IS NULL THEN
    v_org := nullif(p_metadata ->> 'organization_id', '')::uuid;
  END IF;

  v_action := CASE lower(coalesce(p_action, ''))
    WHEN 'create' THEN 'create'
    WHEN 'insert' THEN 'create'
    WHEN 'update' THEN 'update'
    WHEN 'edit' THEN 'update'
    WHEN 'delete' THEN 'delete'
    WHEN 'view' THEN 'view'
    WHEN 'read' THEN 'view'
    WHEN 'export' THEN 'export'
    WHEN 'login' THEN 'login'
    WHEN 'logout' THEN 'logout'
    WHEN 'approve' THEN 'approve'
    WHEN 'reject' THEN 'reject'
    WHEN 'cancel' THEN 'cancel'
    WHEN 'block' THEN 'block'
    ELSE 'update'
  END;

  v_entity := CASE lower(coalesce(p_module, ''))
    WHEN 'solicitacao' THEN 'solicitacao'
    WHEN 'solicitacoes' THEN 'solicitacao'
    WHEN 'cotacao' THEN 'cotacao'
    WHEN 'cotacoes' THEN 'cotacao'
    WHEN 'pedido' THEN 'pedido'
    WHEN 'pedidos' THEN 'pedido'
    WHEN 'pagamento' THEN 'pagamento'
    WHEN 'pagamentos' THEN 'pagamento'
    WHEN 'fornecedor' THEN 'fornecedor'
    WHEN 'fornecedores' THEN 'fornecedor'
    WHEN 'usuario' THEN 'usuario'
    WHEN 'usuarios' THEN 'usuario'
    WHEN 'relatorio' THEN 'relatorio'
    WHEN 'relatorios' THEN 'relatorio'
    ELSE 'configuracao'
  END;

  INSERT INTO public.audit_logs (
    user_id,
    user_email,
    user_name,
    organization_id,
    action_type,
    entity_type,
    entity_id,
    entity_description,
    old_values,
    new_values,
    metadata,
    ip_address,
    user_agent
  )
  VALUES (
    v_user_id,
    v_user_email,
    v_user_name,
    v_org,
    v_action,
    v_entity,
    p_entity_id,
    COALESCE(p_entity_description, p_module || ' - ' || p_action),
    public.mask_sensitive_data(p_old_data),
    public.mask_sensitive_data(p_new_data),
    p_metadata || jsonb_build_object('module', p_module, 'original_action', p_action),
    nullif(current_setting('request.headers', true)::jsonb ->> 'x-real-ip', ''),
    nullif(current_setting('request.headers', true)::jsonb ->> 'user-agent', '')
  )
  RETURNING id INTO v_audit_id;

  RETURN v_audit_id;
END;
$function$
