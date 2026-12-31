-- Rollback de 20270111120000_portal_fornecedor_isolamento.sql
--
-- Retira o isolamento do fornecedor externo: os 2 gatilhos e as 2 funcoes que
-- protegem fornecedor_usuarios saem, e handle_new_user volta ao corpo de
-- 20261126122905 (sem o ramo 'supplier'). Esse ramo so liga conta nova aos
-- convites pendentes; sem ele nenhuma conta de portal nasce, que e exatamente
-- o efeito desejado ao desfazer.
--
-- fornecedor_usuarios NAO e apagada: as linhas sao convites ja enviados e
-- aceitos, dado de negocio. Se houver linha aceita, o rollback aborta.
begin;

-- `on_auth_user_created` NAO e' tocado por este desfazer: ele existe em producao desde o
-- cadastro original, dono `supabase_auth_admin`, e nenhuma migration o recria. Derrubá-lo
-- como `postgres` para em "must be owner of relation users" e o desfazer fica pela metade.
-- Quem devolve o comportamento de antes e' o `handle_new_user` restaurado no fim do arquivo.
-- O gatilho novo (`forcar_papel_fornecedor`, dono `postgres`) e' quem sai.

do $guarda$
declare
  v_linhas bigint;
begin
  if to_regclass('public.fornecedor_usuarios') is not null then
    execute 'select count(*) from public.fornecedor_usuarios' into v_linhas;
    if v_linhas > 0 then
      raise exception 'fornecedor_usuarios tem % convite(s): desfazer deixaria acesso de fornecedor ativo sem o isolamento. Decida antes.', v_linhas;
    end if;
  end if;
end
$guarda$;

-- `forcar_papel_fornecedor` fica na tabela mas DESLIGADO: derrubar o gatilho ou a funcao exige
-- ser dono de `auth.users` (do `supabase_auth_admin`, nao do `postgres` que roda o desfazer) ou
-- deixa o gatilho apontando para funcao inexistente. Desligado nao roda em cadastro nenhum,
-- que e' o efeito esperado; o desfazer pode ser aplicado de novo sem erro.
do $desliga$
begin
  if exists (select 1 from pg_catalog.pg_trigger
              where tgname = 'forcar_papel_fornecedor' and not tgisinternal) then
    alter table auth.users disable trigger forcar_papel_fornecedor;
  end if;
end
$desliga$;
drop trigger if exists guard_fornecedor_usuario_conta on public.fornecedor_usuarios;
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_tenant uuid;
  v_org    uuid;
BEGIN
  SELECT id INTO v_tenant FROM public.tenants LIMIT 2;
  IF (SELECT count(*) FROM public.tenants) <> 1 THEN
    v_tenant := NULL;
  END IF;

  SELECT id INTO v_org FROM public.organizations LIMIT 2;
  IF (SELECT count(*) FROM public.organizations) <> 1 THEN
    v_org := NULL;
  END IF;

  INSERT INTO public.profiles (user_id, full_name, email, tenant_id, current_organization_id)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.email),
    NEW.email,
    v_tenant,
    v_org
  )
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'viewer')
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$fn$;

drop function if exists public.guard_fornecedor_usuario_conta();

drop policy if exists fornecedor_usuarios_select_compras on public.fornecedor_usuarios;
drop policy if exists fornecedor_usuarios_select_grupo on public.fornecedor_usuarios;

commit;
