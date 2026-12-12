-- ------------------- fill_tenant_id_from_profile: tabela sem organization_id -------------------
--
-- Regressao da 20261212201000. Aquele trecho fazia:
--
--   if new.tenant_id is null and v_tem_org and new.organization_id is not null then
--
-- O PL/pgSQL nao garante curto-circuito na avaliacao de um AND: o parser resolve
-- `new.organization_id` mesmo quando `v_tem_org` e falso. Em tabela que nao tem a
-- coluna (60 tabelas em public, entre elas `profiles`, `system_alerts`,
-- `xbz_pedidos`, `pedido_itens`), isso estourava
--
--   record "new" has no field "organization_id"
--
-- em toda escrita SEM sessao (service role: edge function, cron, trigger de
-- cadastro). Na pratica: nenhum usuario novo podia ser criado (handle_new_user
-- grava em profiles) e as edges/crons que inserem nessas tabelas abortavam.
-- Dry-run em producao reproduziu o erro.
--
-- Correcao: ler a empresa pelo `to_jsonb(new)` Ã¢â‚¬â€ o mesmo teste que define
-- `v_tem_org` Ã¢â‚¬â€ em vez de tocar a coluna direto. O resto da funcao fica igual.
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
$function$;

-- Prova 1: escrita sem sessao em tabela SEM organization_id volta a passar.
DO $prova1$
DECLARE
  v_id uuid;
BEGIN
  INSERT INTO public.system_alerts (alert_type, severity, message)
  VALUES ('prova_fill_tenant', 'LOW', 'prova da migration 20261213002000')
  RETURNING id INTO v_id;
  DELETE FROM public.system_alerts WHERE id = v_id;
  RAISE NOTICE 'OK | insert sem sessao em tabela sem organization_id passou';
EXCEPTION WHEN OTHERS THEN
  RAISE EXCEPTION 'PROVA 1 FALHOU | % (%)', SQLERRM, SQLSTATE;
END;
$prova1$;

-- Prova 2: o caminho que a 20261212201000 corrigiu continua funcionando — escrita
-- sem sessao em tabela COM organization_id resolve o tenant pela empresa.
DO $prova2$
DECLARE
  v_org uuid;
  v_tenant uuid;
  v_id uuid;
BEGIN
  SELECT organization_id INTO v_org FROM public.tenants WHERE organization_id IS NOT NULL ORDER BY created_at LIMIT 1;
  IF v_org IS NULL THEN
    RAISE NOTICE 'SKIP | nenhum tenant com organization_id';
    RETURN;
  END IF;
  INSERT INTO public.fornecedores (organization_id, codigo, razao_social)
  VALUES (v_org, 'PRV001', 'prova da migration 20261213002000')
  RETURNING id INTO v_id;
  SELECT tenant_id INTO v_tenant FROM public.fornecedores WHERE id = v_id;
  DELETE FROM public.fornecedores WHERE id = v_id;
  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'tenant_id nao resolvido pela empresa';
  END IF;
  RAISE NOTICE 'OK | tenant resolvido pela empresa: %', v_tenant;
EXCEPTION WHEN OTHERS THEN
  RAISE EXCEPTION 'PROVA 2 FALHOU | % (%)', SQLERRM, SQLSTATE;
END;
$prova2$;