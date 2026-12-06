-- URGENTE. A migration 20261206030000_organization_id_em_solicitacoes.sql (PR #819)
-- trocou o corpo de public.fill_tenant_id_from_profile() e passou a ler
-- "new.organization_id" sem guarda. Essa funcao e COMPARTILHADA pelo gatilho
-- a_fill_tenant_id em 85 tabelas, e 64 delas nao tem a coluna organization_id
-- (system_alerts, telemetry_logs, notifications, pedido_itens, devolucoes,
-- payment_history, profiles, workflow_*, xbz_pedidos, ...). Resultado medido em
-- producao: todo INSERT nessas 64 tabelas falha com
--   SQLSTATE 42703: record "new" has no field "organization_id"
-- ou seja, criar item de pedido, notificar, registrar telemetria e gravar alerta
-- estavam todos quebrados.
--
-- Correcao minima: so entrar no bloco de organization_id quando a tabela do
-- gatilho tiver a coluna. O acesso ao campo e resolvido em tempo de execucao,
-- entao a guarda por to_jsonb(new) ? 'organization_id' basta. Nada mais do corpo
-- muda: o preenchimento de tenant_id continua igual, e nas 21 tabelas que tem
-- organization_id o comportamento da #819 e preservado.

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
  -- organization_id nunca vinha preenchido no fluxo antigo: sem ele a
  -- solicitacao nao encontra regra de alcada e cai em aprovacao sem aprovador.
  -- So vale para as tabelas que tem a coluna (64 das 85 com este gatilho nao tem).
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

-- Prova: INSERT em tabela SEM organization_id tem de passar; a linha de teste e
-- desfeita pelo proprio bloco (subtransacao com RAISE), sem sobrar nada.
DO $$
DECLARE
  _sem_org int;
BEGIN
  BEGIN
    INSERT INTO public.telemetry_logs (level, message)
      VALUES ('info', 'migration 20261206063000: teste de insert, revertido');
    RAISE EXCEPTION 'ROLLBACK_DO_TESTE';
  EXCEPTION
    WHEN raise_exception THEN
      IF SQLERRM <> 'ROLLBACK_DO_TESTE' THEN
        RAISE;
      END IF;
    WHEN others THEN
      RAISE EXCEPTION 'fill_tenant_id_from_profile ainda quebra INSERT em tabela sem organization_id: % %', SQLSTATE, SQLERRM;
  END;

  SELECT count(*) INTO _sem_org
    FROM pg_trigger tg
    JOIN pg_class c ON c.oid = tg.tgrelid
    JOIN pg_proc p ON p.oid = tg.tgfoid
   WHERE NOT tg.tgisinternal
     AND p.proname = 'fill_tenant_id_from_profile'
     AND NOT EXISTS (
       SELECT 1 FROM pg_attribute a
        WHERE a.attrelid = c.oid AND a.attname = 'organization_id'
          AND a.attnum > 0 AND NOT a.attisdropped);

  RAISE NOTICE 'fill_tenant_id_from_profile corrigida: INSERT volta a funcionar nas % tabelas sem organization_id', _sem_org;
END $$;
