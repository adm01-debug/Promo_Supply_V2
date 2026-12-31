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
-- cadastro original e a main ja o dropa/recria como `postgres` em 20261117150000. Quem
-- devolve o comportamento de antes e' o `handle_new_user` restaurado no fim do arquivo.
-- O gatilho novo (`forcar_papel_fornecedor`) fica neutro; ver abaixo.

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

-- `forcar_papel_fornecedor` fica neutro em vez de ser derrubado. Derrubar gatilho de
-- `auth.users` exige ser dono da tabela (do `supabase_auth_admin`, nao do papel que roda
-- o desfazer), e o defeito de seguranca era o corpo da funcao recusar/corrigir conta de
-- fornecedor. Corpo neutro deixa o gatilho inofensivo e o desfazer inteiro de uma vez,
-- igual ao desfazer de `handle_new_user` (20261126122905), que tambem nao mexe no gatilho.
CREATE OR REPLACE FUNCTION public.forcar_papel_fornecedor()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $corpo$
BEGIN
  RETURN NEW;
END;
$corpo$;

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
