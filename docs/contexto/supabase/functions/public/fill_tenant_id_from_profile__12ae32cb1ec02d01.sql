CREATE OR REPLACE FUNCTION public.fill_tenant_id_from_profile()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
  v_org uuid;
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
    -- vez de devolver null e estourar o NOT NULL de tenant_id. A empresa sai do
    -- jsonb da linha: tabela sem a coluna nunca referencia o campo direto.
    if new.tenant_id is null and v_tem_org then
      v_org := (to_jsonb(new) ->> 'organization_id')::uuid;
      if v_org is not null then
        select t.id into new.tenant_id
          from public.tenants t
         where t.organization_id = v_org
         order by t.created_at
         limit 1;
      end if;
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
$function$
