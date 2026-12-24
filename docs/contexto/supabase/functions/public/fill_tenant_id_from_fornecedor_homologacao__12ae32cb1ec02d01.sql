CREATE OR REPLACE FUNCTION public.fill_tenant_id_from_fornecedor_homologacao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_tenant uuid;
begin
  if new.tenant_id is not null
     and exists (select 1 from public.tenants t where t.id = new.tenant_id) then
    return new;
  end if;

  select f.tenant_id into v_tenant from public.fornecedores f where f.id = new.fornecedor_id;
  if v_tenant is not null and exists (select 1 from public.tenants t where t.id = v_tenant) then
    new.tenant_id := v_tenant;
  end if;

  return new;
end;
$function$
