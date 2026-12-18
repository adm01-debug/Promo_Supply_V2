-- Causa raiz encontrada ao aplicar o backfill de alcada (20261205140000) em
-- producao: 288 de 296 solicitacoes estavam com organization_id nulo. O trigger
-- fill_tenant_id_from_profile so preenchia tenant_id, entao a solicitacao nunca
-- encontrava regra de alcada da organizacao, caia em "sem regra" e ficava sem
-- aprovador designado (workflow sem etapa). O backfill so conseguiu criar etapa
-- para 6 das 294 solicitacoes abertas.
--
-- Esta migration:
--   1) preenche organization_id das solicitacoes antigas pelo tenant do perfil;
--   2) passa a preencher organization_id no trigger, antes do tenant_id, para
--      que toda solicitacao nova ja nasça vinculada a uma organizacao.
-- Idempotente: o UPDATE so toca linhas com organization_id nulo.

UPDATE public.solicitacoes s
   SET organization_id = p.current_organization_id
  FROM public.profiles p
 WHERE s.organization_id IS NULL
   AND p.current_organization_id IS NOT NULL
   AND p.tenant_id = s.tenant_id;

CREATE OR REPLACE FUNCTION public.fill_tenant_id_from_profile()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid;
begin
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

  if v_uid is null then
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

DO $prova$
DECLARE
  v_orfas integer;
BEGIN
  SELECT count(*) INTO v_orfas FROM public.solicitacoes WHERE organization_id IS NULL;
  IF v_orfas > 0 THEN
    RAISE WARNING 'organization_id: % solicitacao(oes) seguem sem organizacao (tenant sem perfil vinculado)', v_orfas;
  END IF;
  RAISE NOTICE 'organization_id: solicitacoes orfas = %', v_orfas;
END
$prova$;