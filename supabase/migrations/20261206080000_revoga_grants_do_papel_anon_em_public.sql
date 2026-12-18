-- Revoga do papel `anon` (visitante sem login) todo privilegio de tabela no schema `public`.
--
-- Medido em producao em 06/12/2026: 140 das 145 tabelas de `public` tinham
-- SELECT/INSERT/UPDATE/DELETE para `anon`, herdados do default privilege do Supabase
-- (pg_default_acl de postgres e de supabase_admin, tipo `r`, com `anon=arwdDxtm`).
--
-- Nenhuma politica de RLS libera `anon`:
--   * as 48 politicas que alcancam o papel tem roles `{public}` e exigem
--     `auth.uid()` / `auth.email()`, que sao NULL sem login;
--   * `tenant_in_my_group()` depende de `get_user_grupo_id()`, tambem NULL sem login;
--   * as duas politicas de `user_tenants` com roles `{anon,authenticated}` sao de negacao (`false`);
--   * nenhuma relacao de `public` tem grant para PUBLIC (0 em `relacl`).
-- O unico view com grant para `anon` (`supplier_compliance_summary`) e `security_invoker = true`,
-- logo ja cai na mesma RLS.
--
-- Nada no app usa o papel sem login contra tabela: as rotas publicas sao /auth, /auth/nova-senha,
-- /termos e /privacidade (src/routes/AppRoutes.tsx:96-117), a tela de login so chama RPC
-- SECURITY DEFINER (src/pages/auth/Auth.tsx:148,181,187) e as paginas legais nao falam com o banco.
--
-- Efeito: tira a permissao que a RLS ja barrava, para que uma politica futura escrita por engano
-- (ou RLS desligada por acidente numa tabela) nao exponha dado ao visitante sem login.
-- `authenticated` e `service_role` ficam intactos.

revoke all privileges on all tables in schema public from anon;

-- Sem isto, toda tabela nova volta a nascer com `anon=arwdDxtm`.
-- Best-effort: alterar o default privilege de outro papel exige ser membro dele.
do $$
begin
  execute 'alter default privileges for role postgres in schema public revoke all on tables from anon';
  raise notice 'default privileges de postgres: anon removido de TABLES em public';
exception when others then
  raise notice 'default privileges de postgres nao alterado: %', sqlerrm;
end $$;

do $$
begin
  execute 'alter default privileges for role supabase_admin in schema public revoke all on tables from anon';
  raise notice 'default privileges de supabase_admin: anon removido de TABLES em public';
exception when others then
  raise notice 'default privileges de supabase_admin nao alterado: %', sqlerrm;
end $$;

-- Prova: reprova o apply se sobrar privilegio para `anon` ou se `authenticated` tiver sido afetado.
do $$
declare
  v_tabelas int;
  v_views int;
  v_authenticated int;
begin
  select count(*) into v_tabelas
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind in ('r','p')
    and (has_table_privilege('anon', c.oid, 'SELECT')
      or has_table_privilege('anon', c.oid, 'INSERT')
      or has_table_privilege('anon', c.oid, 'UPDATE')
      or has_table_privilege('anon', c.oid, 'DELETE'));

  select count(*) into v_views
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind in ('v','m')
    and has_table_privilege('anon', c.oid, 'SELECT');

  select count(*) into v_authenticated
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind in ('r','p')
    and has_table_privilege('authenticated', c.oid, 'SELECT');

  if v_tabelas > 0 or v_views > 0 then
    raise exception 'anon ainda tem privilegio em public: % tabela(s), % view(s)', v_tabelas, v_views;
  end if;

  if v_authenticated < 100 then
    raise exception 'authenticated perdeu SELECT: so % tabela(s) restaram', v_authenticated;
  end if;

  raise notice 'anon sem privilegio de tabela em public (0 tabelas, 0 views); authenticated com SELECT em % tabelas', v_authenticated;
end $$;
