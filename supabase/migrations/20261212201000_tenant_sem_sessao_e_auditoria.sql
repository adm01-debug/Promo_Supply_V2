-- ------------------- Escrita sem sessao: tenant e auditoria -------------------
--
-- Duas correcoes de funcoes quebradas por refatoracoes que nao chegaram ao fim.
--
-- 1. `fill_tenant_id_from_profile()` devolve a linha intacta quando nao ha
--    `auth.uid()` (service role: edge function, cron, migration). Como
--    `tenant_id` e NOT NULL em 85 tabelas, toda escrita sem sessao abortava com
--    `null value in column "tenant_id"`. Era o que travava o espelho do Gifts.
--    Sem sessao, o tenant passa a sair da empresa da propria linha
--    (`tenants.organization_id`).
--
-- 2. `log_audit_event()` citava `public.entity_type` (nao existe) e gravava
--    `audit_event_type` numa coluna do tipo `audit_action_type`, entao toda
--    chamada estourava `type "public.entity_type" does not exist`. Tambem lia
--    `profiles.nome_completo`, coluna inexistente (hoje e `full_name`).
-- ==================================================================

CREATE OR REPLACE FUNCTION public.fill_tenant_id_from_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_tem_org boolean := to_jsonb(new) ? 'organization_id';
begin
  if v_tem_org then
    if new.organization_id is null then
      if v_uid is not null then
        select p.current_organization_id into new.organization_id
          from public.profiles p
         where p.user_id = v_uid or p.id = v_uid
         order by (p.user_id = v_uid) desc nulls last
         limit 1;
      end if;
      if new.organization_id is null then
        select p.current_organization_id into new.organization_id
          from public.profiles p
         where p.tenant_id = new.tenant_id and p.current_organization_id is not null
         order by p.created_at, p.id
         limit 1;
      end if;
    end if;
  end if;

  if v_uid is null then
    -- Sem sessao (service role). Resolve o dono pela empresa da propria linha em
    -- vez de devolver null e estourar o NOT NULL de tenant_id.
    if new.tenant_id is null and v_tem_org and new.organization_id is not null then
      select t.id into new.tenant_id
        from public.tenants t
       where t.organization_id = new.organization_id
       order by t.created_at
       limit 1;
    end if;
    return new;
  end if;

  if new.tenant_id is not null
     and exists (select 1 from public.tenants t where t.id = new.tenant_id)
     and not exists (select 1 from public.tenants t where t.organization_id = new.tenant_id) then
    return new;
  end if;

  select ut.tenant_id into v_tenant
    from public.user_tenants ut
   where ut.user_id = v_uid and ut.is_default
   order by ut.joined_at
   limit 1;

  if v_tenant is null then
    select p.tenant_id into v_tenant
      from public.profiles p
     where p.user_id = v_uid or p.id = v_uid
     order by (p.user_id = v_uid) desc nulls last
     limit 1;
  end if;

  if v_tenant is not null then
    new.tenant_id := v_tenant;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.log_audit_event(
  p_module text,
  p_action text,
  p_entity_id text DEFAULT NULL::text,
  p_entity_description text DEFAULT NULL::text,
  p_old_data jsonb DEFAULT NULL::jsonb,
  p_new_data jsonb DEFAULT NULL::jsonb,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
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
$function$;

COMMENT ON FUNCTION public.log_audit_event(text, text, text, text, jsonb, jsonb, jsonb) IS
  'Registra evento em audit_logs (cadeia de hash). Sem sessao (service role), a empresa vem de p_metadata->>organization_id.';

REVOKE ALL ON FUNCTION public.log_audit_event(text, text, text, text, jsonb, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_audit_event(text, text, text, text, jsonb, jsonb, jsonb) TO authenticated, service_role;