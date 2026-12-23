-- security(db): quatro travas de privilegio medidas em producao em 23/12/2026.
-- (a) TRUNCATE concedido a authenticated em 133 objetos de public (128 tabelas + 5 views):
--     TRUNCATE nao passa por RLS.
-- (b) schema net (pg_net) com USAGE para PUBLIC/anon/authenticated: SSRF com a credencial do navegador.
-- (c) workflow_audit_log aceita UPDATE/DELETE de admin/coordenador: trilha de auditoria adulteravel.
-- (d) tenant_isolation_produtos e a unica PERMISSIVE entre 72 policies tenant_isolation*.
-- Idempotente: pode ser reexecutada.

-- (a) revoga SO TRUNCATE, preservando SELECT/INSERT/UPDATE/DELETE/REFERENCES/TRIGGER.
-- Sem filtro de relkind: o conjunto do loop tem de ser exatamente o que a prova no fim
-- conta em information_schema.role_table_grants, que inclui as 5 views. TRUNCATE em view
-- nao e executavel, mas a concessao existe e tem de sair junto, senao a prova levanta
-- exception e a transacao inteira volta atras.
do $$
declare
  r record;
begin
  for r in
    select distinct c.oid::regclass as tabela, g.grantee
    from information_schema.role_table_grants g
    join pg_namespace n on n.nspname = g.table_schema
    join pg_class c on c.relnamespace = n.oid and c.relname = g.table_name
    where g.table_schema = 'public'
      and g.privilege_type = 'TRUNCATE'
      and g.grantee in ('anon', 'authenticated')
  loop
    execute format('revoke truncate on table %s from %I', r.tabela, r.grantee);
  end loop;
end $$;

-- (b) fecha o pg_net para o navegador. As 6 funcoes de public que chamam net.http_*
-- (_invoke_edge_function, _invoke_sincronizar_produtos_gifts, _invoke_sincronizar_singu,
-- _invoke_spot_sync, _invoke_xbz_sync, xbz_api_enqueue) sao SECURITY DEFINER com dono
-- postgres, que mantem USAGE explicito em net: continuam funcionando.
-- O schema net pertence a supabase_admin; se o papel que aplica a migration nao for dono
-- nem tiver grant option, o revoke e recusado e fica o aviso no fim.
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'net') then
    revoke usage on schema net from public;
    revoke usage on schema net from anon, authenticated;
  end if;
exception
  when insufficient_privilege then
    raise warning '[b] revoke em schema net recusado (%): exige o dono supabase_admin', sqlerrm;
end $$;

-- (c) trilha de auditoria so aceita INSERT/SELECT, igual a audit_logs.
revoke update, delete on table public.workflow_audit_log from authenticated;

drop policy if exists workflow_audit_log_escrita_gestao on public.workflow_audit_log;
create policy workflow_audit_log_escrita_gestao
  on public.workflow_audit_log
  as permissive for insert to authenticated
  with check (
    tenant_in_my_group(tenant_id)
    and (
      has_role((select auth.uid()), 'admin'::app_role)
      or has_role((select auth.uid()), 'coordinator'::app_role)
    )
  );

-- (d) isolamento de tenant em produtos vira RESTRICTIVE, como as outras 71.
-- A PERMISSIVE de leitura precisa continuar existindo, senao quem nao e
-- admin/coordenador/comprador deixa de enxergar produto: o conjunto efetivo
-- de linhas visiveis (tenant_in_my_group) nao muda.
drop policy if exists tenant_isolation_produtos on public.produtos;
create policy tenant_isolation_produtos
  on public.produtos
  as restrictive for select to authenticated
  using (tenant_in_my_group(tenant_id));

drop policy if exists produtos_select_grupo on public.produtos;
create policy produtos_select_grupo
  on public.produtos
  as permissive for select to authenticated
  using (tenant_in_my_group(tenant_id));

-- prova
do $$
declare
  v_truncate int;
  v_wal_privs text;
  v_wal_cmd "char";
  v_permissivas int;
  v_produtos_restritiva int;
  v_produtos_permissiva int;
  v_net_anon boolean;
  v_net_auth boolean;
begin
  select count(*) into v_truncate
  from information_schema.role_table_grants
  where table_schema = 'public' and privilege_type = 'TRUNCATE'
    and grantee in ('anon', 'authenticated');
  if v_truncate <> 0 then
    raise exception '[a] ainda ha % grants de TRUNCATE para anon/authenticated', v_truncate;
  end if;

  select coalesce(string_agg(privilege_type, ',' order by privilege_type), '') into v_wal_privs
  from information_schema.role_table_grants
  where table_schema = 'public' and table_name = 'workflow_audit_log' and grantee = 'authenticated';
  if v_wal_privs like '%UPDATE%' or v_wal_privs like '%DELETE%' or v_wal_privs like '%TRUNCATE%' then
    raise exception '[c] workflow_audit_log ainda da % para authenticated', v_wal_privs;
  end if;

  select polcmd into v_wal_cmd from pg_policy
  where polrelid = 'public.workflow_audit_log'::regclass
    and polname = 'workflow_audit_log_escrita_gestao';
  if v_wal_cmd is distinct from 'a' then
    raise exception '[c] workflow_audit_log_escrita_gestao nao ficou FOR INSERT (polcmd=%)', v_wal_cmd;
  end if;

  select count(*) into v_permissivas from pg_policy
  where polname like 'tenant_isolation%' and polpermissive;
  if v_permissivas <> 0 then
    raise exception '[d] ainda ha % policy tenant_isolation* permissiva', v_permissivas;
  end if;

  select count(*) into v_produtos_restritiva from pg_policy
  where polrelid = 'public.produtos'::regclass
    and polname = 'tenant_isolation_produtos' and not polpermissive and polcmd = 'r';
  select count(*) into v_produtos_permissiva from pg_policy
  where polrelid = 'public.produtos'::regclass
    and polname = 'produtos_select_grupo' and polpermissive and polcmd = 'r';
  if v_produtos_restritiva <> 1 or v_produtos_permissiva <> 1 then
    raise exception '[d] produtos ficou sem o par restritiva/permissiva (% e %)',
      v_produtos_restritiva, v_produtos_permissiva;
  end if;

  if exists (select 1 from pg_namespace where nspname = 'net') then
    v_net_anon := has_schema_privilege('anon', 'net', 'USAGE');
    v_net_auth := has_schema_privilege('authenticated', 'net', 'USAGE');
    if v_net_anon or v_net_auth then
      raise warning '[b] NAO FECHADO: net USAGE anon=% authenticated=%. O schema net pertence a supabase_admin e o revoke exige esse papel.',
        v_net_anon, v_net_auth;
    end if;
  end if;
end $$;
