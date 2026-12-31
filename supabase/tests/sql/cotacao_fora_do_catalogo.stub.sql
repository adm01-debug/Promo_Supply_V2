-- O que a 20270112090000 usa e o esqueleto da E076 nao tem. Nomes e tipos de producao;
-- papel e empresa saem de configuracao de sessao. So para Postgres DESCARTAVEL.
alter table public.fornecedores add column if not exists nome_fantasia text;
alter table public.cotacoes
  add column if not exists numero text, add column if not exists solicitacao_id uuid,
  add column if not exists tipo text, add column if not exists descricao_item text,
  add column if not exists fornecedor_id uuid, add column if not exists valor_total numeric,
  add column if not exists valor_frete numeric, add column if not exists prazo_entrega integer,
  add column if not exists validade_proposta date, add column if not exists observacoes text,
  add column if not exists tenant_id uuid, add column if not exists organization_id uuid;
create table if not exists public.user_tenants (tenant_id uuid, is_default boolean, joined_at timestamptz default now());
alter table public.acesso_usuario add column if not exists dp_colaborador_id uuid; -- kit 0.23
do $$ begin
  if to_regprocedure('public.has_role(uuid,text)') is null then
    execute $f$create function public.has_role(p_user uuid, p_role text) returns boolean language sql stable as
      'select current_setting(''teste.papel'', true) = p_role'$f$;
  end if;
  if to_regprocedure('public.tenant_in_my_group(uuid)') is null then
    execute $f$create function public.tenant_in_my_group(p_tenant uuid) returns boolean language sql stable as
      'select p_tenant::text = current_setting(''teste.empresa'', true)'$f$;
  end if;
  if to_regprocedure('public.get_user_grupo_id()') is null then
    execute 'create function public.get_user_grupo_id() returns uuid language sql stable as ''select null::uuid''';
  end if;
  if to_regprocedure('public.generate_sequential_number(text,text)') is null then
    execute 'create sequence public.teste_numero';
    execute $f$create function public.generate_sequential_number(prefix text, table_name text) returns text language sql as
      'select prefix || ''-'' || nextval(''public.teste_numero'')'$f$;
  end if;
end $$;
insert into public.user_tenants (tenant_id, is_default) values ('a0000000-0000-4000-8000-00000000000a', true);
insert into public.fornecedores (id, tenant_id, razao_social, singu_company_id) values
  ('f0000000-0000-4000-8000-0000000000c1', 'a0000000-0000-4000-8000-00000000000a', 'Marcenaria', '51515151-0000-4000-8000-000000000001'),
  ('f0000000-0000-4000-8000-0000000000c2', 'a0000000-0000-4000-8000-00000000000a', 'Fora do Singu', null);
insert into public.acesso_usuario (colaborador_id, dp_colaborador_id, auth_user_id, email, ativo) values
  ('dddddddd-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000001',
   'aaaaaaaa-0000-4000-8000-000000000001', 'comprador@teste.invalid', true);
