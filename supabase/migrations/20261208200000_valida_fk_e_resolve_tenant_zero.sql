-- ============================================================================
-- Valida as FK que ja estao sem orfao e resolve o tenant zero
-- ============================================================================
-- docs:
--   prova: scan_fk_orfaos_listar() nao devolve nenhuma linha com orfaos > 0 e
--          ninguem fica com convalidated = false.
--   falha: aborta se houver mais de um tenant em public.tenants -- reatribuir
--          orfao para "o unico tenant existente" so faz sentido com um so.
--   avisa: WARNING por constraint que nao pode ser validada agora.
-- nao-e-bug:
--   - reatribui-em-vez-de-apagar: as 28 linhas orfas apontam para o tenant zero
--     (00000000-0000-0000-0000-000000000000), um tenant que nunca existiu.
--     Apagar as linhas jogaria fora catalogo UNSPSC e templates de workflow que
--     estao em uso; repontar para o unico tenant real restaura a garantia e
--     preserva o dado.
--   - so-com-um-tenant: com mais de um tenant nao da para saber de quem e' o
--     dado. Nesse caso a migration para e o dono decide.
--   - validar-de-um-em-um: uma constraint que nao valida (ex.: tabela de outro
--     schema) nao pode impedir as outras. Cada uma vai em bloco protegido.
--
-- Reversao: supabase/rollbacks/20261208200000_revert_valida_fk_e_tenant_zero.sql
-- ============================================================================

-- Trilha da reatribuicao: permite a reversao exata ------------------------------

create table if not exists public.fk_tenant_zero_movidas (
  id             text primary key,
  tabela         text not null,
  tenant_destino uuid not null,
  movido_em      timestamptz not null default now(),
  migration      text not null default '20261208200000'
);

alter table public.fk_tenant_zero_movidas enable row level security;
revoke all on public.fk_tenant_zero_movidas from public;
revoke all on public.fk_tenant_zero_movidas from anon, authenticated;
grant select, insert, delete on public.fk_tenant_zero_movidas to service_role;

comment on table public.fk_tenant_zero_movidas is
  'Trilha das linhas reatribuidas do tenant zero para o unico tenant real em 20261208200000. Leitura so por service_role; existe para permitir a reversao exata.';

do $valida$
declare
  r          record;
  v_ok       integer := 0;
  v_falhou   integer := 0;
begin
  for r in
    select c.conname, cl.relname as tabela
      from pg_constraint c
      join pg_class cl on cl.oid = c.conrelid
      join pg_namespace ns on ns.oid = cl.relnamespace
     where c.contype = 'f'
       and ns.nspname = 'public'
       and not c.convalidated
     order by 1
  loop
    if exists (
      select 1 from public.scan_fk_orfaos_listar() x
       where x.constraint_name = r.conname and x.tabela = r.tabela and x.orfaos > 0
    ) then
      continue;
    end if;
    begin
      execute format('alter table public.%I validate constraint %I', r.tabela, r.conname);
      v_ok := v_ok + 1;
    exception when others then
      v_falhou := v_falhou + 1;
      raise warning 'FK % de % nao validou: %', r.conname, r.tabela, sqlerrm;
    end;
  end loop;
  raise notice 'validacao: % constraint(s) validadas; % nao validadas', v_ok, v_falhou;
end
$valida$;

-- Tenant zero: so existe um tenant real, o dado orfao pertence a ele -------------

do $tenant$
declare
  v_tenant  uuid;
  v_quantos integer;
  v_unspsc  integer := 0;
  v_tmpl    integer := 0;
  v_sod     integer := 0;
  v_zerado  jsonb := '[]'::jsonb;
begin
  select count(*) into v_quantos from public.tenants;
  if v_quantos = 0 then
    raise exception 'nenhum tenant em public.tenants: nada a reatribuir';
  end if;
  if v_quantos > 1 then
    raise exception 'ha % tenants: reatribuir orfao do tenant zero exige decisao do dono', v_quantos;
  end if;
  select id into v_tenant from public.tenants;

  with mud as (
    update public.unspsc_codes set tenant_id = v_tenant
     where tenant_id = '00000000-0000-0000-0000-000000000000'
    returning code
  )
  insert into public.fk_tenant_zero_movidas (id, tabela, tenant_destino)
  select code, 'unspsc_codes', v_tenant from mud;
  get diagnostics v_unspsc = row_count;
  v_zerado := v_zerado || jsonb_build_object('tabela', 'unspsc_codes', 'movidas', v_unspsc);

  with mud as (
    update public.workflow_templates set tenant_id = v_tenant
     where tenant_id = '00000000-0000-0000-0000-000000000000'
    returning template_key
  )
  insert into public.fk_tenant_zero_movidas (id, tabela, tenant_destino)
  select template_key, 'workflow_templates', v_tenant from mud;
  get diagnostics v_tmpl = row_count;
  v_zerado := v_zerado || jsonb_build_object('tabela', 'workflow_templates', 'movidas', v_tmpl);

  with mud as (
    update public.workflow_sod_rules set tenant_id = v_tenant
     where tenant_id = '00000000-0000-0000-0000-000000000000'
    returning regra
  )
  insert into public.fk_tenant_zero_movidas (id, tabela, tenant_destino)
  select regra, 'workflow_sod_rules', v_tenant from mud;
  get diagnostics v_sod = row_count;
  v_zerado := v_zerado || jsonb_build_object('tabela', 'workflow_sod_rules', 'movidas', v_sod);

  perform set_config('app.fk_tenant_zero', v_zerado::text, false);
  raise notice 'tenant zero: % -> %', jsonb_pretty(v_zerado), v_tenant;
end
$tenant$;

-- Revalida as que tinham orfao -------------------------------------------------

do $revalida$
declare
  r        record;
  v_ok     integer := 0;
  v_falhou integer := 0;
begin
  for r in
    select c.conname, cl.relname as tabela
      from pg_constraint c
      join pg_class cl on cl.oid = c.conrelid
      join pg_namespace ns on ns.oid = cl.relnamespace
     where c.contype = 'f'
       and ns.nspname = 'public'
       and not c.convalidated
     order by 1
  loop
    begin
      execute format('alter table public.%I validate constraint %I', r.tabela, r.conname);
      v_ok := v_ok + 1;
    exception when others then
      v_falhou := v_falhou + 1;
      raise warning 'FK % de % nao validou: %', r.conname, r.tabela, sqlerrm;
    end;
  end loop;
  raise notice 'revalidacao: % validadas; % nao validadas', v_ok, v_falhou;
end
$revalida$;

-- Prova ------------------------------------------------------------------------

do $prova$
declare
  v_orfaos     bigint;
  v_invalidadas integer;
  v_zero       bigint;
begin
  select coalesce(sum(orfaos), 0) into v_orfaos from public.scan_fk_orfaos_listar();
  if v_orfaos > 0 then
    raise exception 'ainda ha % linha(s) orfa(s) sob FK nao validada', v_orfaos;
  end if;

  select count(*) into v_invalidadas
    from pg_constraint c
    join pg_class cl on cl.oid = c.conrelid
    join pg_namespace ns on ns.oid = cl.relnamespace
   where c.contype = 'f' and ns.nspname = 'public' and not c.convalidated;
  if v_invalidadas > 0 then
    raise exception 'ainda ha % constraint(s) de public nao validada(s)', v_invalidadas;
  end if;

  select count(*) into v_zero from public.unspsc_codes where tenant_id = '00000000-0000-0000-0000-000000000000';
  if v_zero > 0 then
    raise exception 'unspsc_codes ainda tem % linha(s) no tenant zero', v_zero;
  end if;

  raise notice 'prova ok: zero orfao, zero FK de public nao validada, zero linha no tenant zero';
end
$prova$;