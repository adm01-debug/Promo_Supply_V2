-- ============================================================================
-- RB-020 (PLANO-REPLICACAO-BITRIX, Supply): checklist de homologacao de
-- fornecedor.
--
-- Causa: a qualificacao hoje (`supplier_documents` + `qualification_requirements`
-- + `supplier_qualification_scores`) mede documento em dia, mas o Bitrix tinha
-- a homologacao como TAREFA com checklist de fontes externas (Receita,
-- Escavador, consulta financeira, Street View, Google, Reclame Aqui, visita) e
-- desfecho explicito (validado / risco de fraude). Sem esse registro, o
-- fornecedor era "qualificado" sem ninguem ter olhado processo judicial nem
-- situacao cadastral, e nao havia onde provar a checagem.
--
-- O que muda (fonte de dados; a tela vem no mesmo PR):
--   1. `fornecedor_homologacao_checklist`: uma linha por item conferido, com
--      resultado, evidencia (link do que foi visto) e quem conferiu. Guarda o
--      retorno estruturado do Escavador (no maximo 3 processos, como no legado).
--   2. `fornecedor_homologacao`: o desfecho -- `homologado`, `nao_homologado` ou
--      `provisorio` -- com aprovador (coordenador de compras ou diretor
--      comercial), faixa da compra provisoria (RN-22: ate R$ 5.000, 1 compra,
--      pagamento so na entrega, 15 dias) e validade.
--   3. Regra no banco: nao se aprova homologacao com item obrigatorio pendente,
--      e provisorio acima de R$ 5.000 e recusado pela propria RPC.
--
-- Nada existente e alterado: `supplier_*` e `qualification_*` ficam como estao.
-- Idempotente. Reversao em
-- `supabase/rollbacks/20261231160000_revert_rb020_homologacao_checklist.sql`.
-- ============================================================================

create table if not exists public.fornecedor_homologacao_checklist (
  id uuid primary key default gen_random_uuid(),
  fornecedor_id uuid not null references public.fornecedores(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id),
  item text not null,
  resultado text not null default 'pendente',
  evidencia text,
  observacao text,
  -- Escavador: processos devolvidos pela consulta, estruturados e limitados a 3
  -- (o legado "Fluxo - Escavador - Fornecedor", N2-139, mostrava so 3).
  processos jsonb,
  conferido_por uuid,
  conferido_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fornecedor_homologacao_checklist_item_check check (item in (
    'receita', 'escavador', 'financeiro', 'street_view', 'google', 'reclame_aqui', 'visita'
  )),
  constraint fornecedor_homologacao_checklist_resultado_check check (resultado in (
    'pendente', 'aprovado', 'reprovado', 'nao_se_aplica'
  )),
  constraint fornecedor_homologacao_checklist_processos_check check (
    processos is null or jsonb_typeof(processos) = 'array'
  ),
  constraint fornecedor_homologacao_checklist_um_por_item unique (fornecedor_id, item)
);

comment on table public.fornecedor_homologacao_checklist is
  'RB-020: um item do checklist de homologacao de fornecedor (Receita, Escavador, financeiro, Street View, Google, Reclame Aqui, visita) com resultado e evidencia.';

create table if not exists public.fornecedor_homologacao (
  id uuid primary key default gen_random_uuid(),
  fornecedor_id uuid not null references public.fornecedores(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id),
  desfecho text not null,
  observacao text,
  -- RN-22: provisorio so ate R$ 5.000, uma compra, pagamento na entrega, 15 dias.
  provisorio_limite numeric,
  provisorio_expira_em date,
  aprovado_por uuid,
  aprovado_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fornecedor_homologacao_desfecho_check check (desfecho in (
    'homologado', 'nao_homologado', 'provisorio'
  )),
  constraint fornecedor_homologacao_provisorio_check check (
    desfecho <> 'provisorio'
    or (provisorio_limite is not null and provisorio_limite > 0 and provisorio_limite <= 5000
        and provisorio_expira_em is not null)
  ),
  constraint fornecedor_homologacao_um_por_fornecedor unique (fornecedor_id)
);

comment on table public.fornecedor_homologacao is
  'RB-020: desfecho da homologacao do fornecedor (homologado, nao homologado ou provisorio RN-22), com aprovador e validade.';

create index if not exists idx_fornecedor_homologacao_checklist_fornecedor
  on public.fornecedor_homologacao_checklist (fornecedor_id);
create index if not exists idx_fornecedor_homologacao_tenant
  on public.fornecedor_homologacao (tenant_id, desfecho);

-- Tenant: o da propria linha quando valido; senao herda o do fornecedor. Mesmo
-- desenho de `fill_tenant_id_from_supplier` (20261128194000), que cobre o
-- caminho em que o insert nao vem com JWT (service_role).
create or replace function public.fill_tenant_id_from_fornecedor_homologacao()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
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
$fn$;

drop trigger if exists trg_fill_tenant_id_from_fornecedor_homologacao_checklist
  on public.fornecedor_homologacao_checklist;
create trigger trg_fill_tenant_id_from_fornecedor_homologacao_checklist
  before insert on public.fornecedor_homologacao_checklist
  for each row execute function public.fill_tenant_id_from_fornecedor_homologacao();

drop trigger if exists trg_fill_tenant_id_from_fornecedor_homologacao
  on public.fornecedor_homologacao;
create trigger trg_fill_tenant_id_from_fornecedor_homologacao
  before insert on public.fornecedor_homologacao
  for each row execute function public.fill_tenant_id_from_fornecedor_homologacao();

alter table public.fornecedor_homologacao_checklist enable row level security;
alter table public.fornecedor_homologacao enable row level security;

grant select, insert, update, delete on public.fornecedor_homologacao_checklist to authenticated;
grant select, insert, update, delete on public.fornecedor_homologacao to authenticated;
grant all on public.fornecedor_homologacao_checklist to service_role;
grant all on public.fornecedor_homologacao to service_role;

-- Isolamento de empresa: igual ao das demais tabelas de qualificacao.
drop policy if exists tenant_isolation_fornecedor_homologacao_checklist
  on public.fornecedor_homologacao_checklist;
create policy tenant_isolation_fornecedor_homologacao_checklist
  on public.fornecedor_homologacao_checklist as restrictive for all to authenticated
  using (public.tenant_in_my_group(tenant_id))
  with check (public.tenant_in_my_group(tenant_id));

drop policy if exists tenant_isolation_fornecedor_homologacao on public.fornecedor_homologacao;
create policy tenant_isolation_fornecedor_homologacao
  on public.fornecedor_homologacao as restrictive for all to authenticated
  using (public.tenant_in_my_group(tenant_id))
  with check (public.tenant_in_my_group(tenant_id));

-- Quem confere: compras (comprador, coordenador, admin). Mesmo elenco de
-- `supplier_documents` ("Admin coordinator buyer can manage supplier documents").
drop policy if exists fornecedor_homologacao_checklist_compras
  on public.fornecedor_homologacao_checklist;
create policy fornecedor_homologacao_checklist_compras
  on public.fornecedor_homologacao_checklist for all to authenticated
  using (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    or public.has_role(auth.uid(), 'coordinator'::public.app_role)
    or public.has_role(auth.uid(), 'buyer'::public.app_role)
  )
  with check (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    or public.has_role(auth.uid(), 'coordinator'::public.app_role)
    or public.has_role(auth.uid(), 'buyer'::public.app_role)
  );

-- Quem aprova: coordenador de compras ou diretor comercial (RB-020). No Supply
-- os dois papeis que representam essa alcada sao `coordinator` e `admin`.
drop policy if exists fornecedor_homologacao_aprovador on public.fornecedor_homologacao;
create policy fornecedor_homologacao_aprovador
  on public.fornecedor_homologacao for all to authenticated
  using (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    or public.has_role(auth.uid(), 'coordinator'::public.app_role)
  )
  with check (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    or public.has_role(auth.uid(), 'coordinator'::public.app_role)
  );

-- Leitura: qualquer um do grupo da empresa ve a homologacao (a tela de
-- cotacao precisa saber se o fornecedor esta liberado).
drop policy if exists fornecedor_homologacao_leitura on public.fornecedor_homologacao;
create policy fornecedor_homologacao_leitura
  on public.fornecedor_homologacao for select to authenticated
  using (public.tenant_in_my_group(tenant_id));

drop policy if exists fornecedor_homologacao_checklist_leitura
  on public.fornecedor_homologacao_checklist;
create policy fornecedor_homologacao_checklist_leitura
  on public.fornecedor_homologacao_checklist for select to authenticated
  using (public.tenant_in_my_group(tenant_id));

-- ----------------------------------------------------------------------------
-- Desfecho com regra: nao aprova com item obrigatorio pendente, e provisorio
-- respeita a RN-22.
-- ----------------------------------------------------------------------------
create or replace function public.homologar_fornecedor(
  p_fornecedor_id uuid,
  p_desfecho text,
  p_observacao text default null,
  p_provisorio_limite numeric default null,
  p_provisorio_expira_em date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid       uuid := auth.uid();
  v_tenant    uuid;
  v_pendentes text[];
  v_linha     public.fornecedor_homologacao%rowtype;
begin
  if v_uid is null then
    raise exception 'Sessao obrigatoria para homologar fornecedor.' using errcode = '42501';
  end if;

  if not (public.has_role(v_uid, 'admin'::public.app_role)
          or public.has_role(v_uid, 'coordinator'::public.app_role)) then
    raise exception 'So o coordenador de compras ou a direcao homologa fornecedor.' using errcode = '42501';
  end if;

  select f.tenant_id into v_tenant from public.fornecedores f where f.id = p_fornecedor_id;
  if v_tenant is null or not public.tenant_in_my_group(v_tenant) then
    raise exception 'Fornecedor nao encontrado.' using errcode = '42501';
  end if;

  if coalesce(p_desfecho, '') not in ('homologado', 'nao_homologado', 'provisorio') then
    raise exception 'Desfecho deve ser homologado, nao_homologado ou provisorio.' using errcode = '22023';
  end if;

  if p_desfecho in ('homologado', 'provisorio') then
    select array_agg(c.item order by c.item) into v_pendentes
      from public.fornecedor_homologacao_checklist c
     where c.fornecedor_id = p_fornecedor_id
       and c.resultado = 'pendente';

    if coalesce(array_length(v_pendentes, 1), 0) > 0 then
      raise exception 'Checklist incompleto: ainda falta conferir %.', array_to_string(v_pendentes, ', ')
        using errcode = '22023';
    end if;

    if not exists (
      select 1 from public.fornecedor_homologacao_checklist c
       where c.fornecedor_id = p_fornecedor_id
         and c.resultado in ('aprovado', 'reprovado', 'nao_se_aplica')
    ) then
      raise exception 'Sem checklist conferido nao ha homologacao.' using errcode = '22023';
    end if;

    if exists (
      select 1 from public.fornecedor_homologacao_checklist c
       where c.fornecedor_id = p_fornecedor_id and c.resultado = 'reprovado'
    ) then
      raise exception 'Ha item reprovado no checklist: o desfecho so pode ser nao_homologado.'
        using errcode = '22023';
    end if;
  end if;

  if p_desfecho = 'provisorio' then
    if coalesce(p_provisorio_limite, 5000) > 5000 then
      raise exception 'Provisorio (RN-22) vale ate R$ 5.000, uma compra, pagamento na entrega.' using errcode = '22023';
    end if;
    if p_provisorio_expira_em is null then
      raise exception 'Provisorio exige a data de validade (RN-22: 15 dias).' using errcode = '22023';
    end if;
  end if;

  insert into public.fornecedor_homologacao as h (
    fornecedor_id, tenant_id, desfecho, observacao,
    provisorio_limite, provisorio_expira_em, aprovado_por, aprovado_em
  ) values (
    p_fornecedor_id, v_tenant, p_desfecho, nullif(btrim(coalesce(p_observacao, '')), ''),
    case when p_desfecho = 'provisorio' then coalesce(p_provisorio_limite, 5000) end,
    case when p_desfecho = 'provisorio' then coalesce(p_provisorio_expira_em, current_date + 15) end,
    v_uid, now()
  )
  on conflict (fornecedor_id) do update set
    desfecho = excluded.desfecho,
    observacao = excluded.observacao,
    provisorio_limite = excluded.provisorio_limite,
    provisorio_expira_em = excluded.provisorio_expira_em,
    aprovado_por = excluded.aprovado_por,
    aprovado_em = excluded.aprovado_em,
    updated_at = now()
  returning * into v_linha;

  return jsonb_build_object(
    'fornecedor_id', v_linha.fornecedor_id,
    'desfecho', v_linha.desfecho,
    'aprovado_em', v_linha.aprovado_em,
    'provisorio_limite', v_linha.provisorio_limite,
    'provisorio_expira_em', v_linha.provisorio_expira_em
  );
end;
$fn$;

revoke all on function public.homologar_fornecedor(uuid, text, text, numeric, date) from public, anon;
grant execute on function public.homologar_fornecedor(uuid, text, text, numeric, date) to authenticated, service_role;

do $prova$
begin
  if not exists (select 1 from information_schema.tables
                  where table_schema = 'public' and table_name = 'fornecedor_homologacao') then
    raise exception 'rb020: fornecedor_homologacao ausente';
  end if;
  if not exists (select 1 from information_schema.tables
                  where table_schema = 'public' and table_name = 'fornecedor_homologacao_checklist') then
    raise exception 'rb020: fornecedor_homologacao_checklist ausente';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'public.fornecedor_homologacao'::regclass) then
    raise exception 'rb020: RLS desligado em fornecedor_homologacao';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'public.fornecedor_homologacao_checklist'::regclass) then
    raise exception 'rb020: RLS desligado em fornecedor_homologacao_checklist';
  end if;
  if has_function_privilege('anon', 'public.homologar_fornecedor(uuid, text, text, numeric, date)', 'execute') then
    raise exception 'rb020: homologar_fornecedor aberta para anon';
  end if;
  if position('Checklist incompleto' in pg_get_functiondef('public.homologar_fornecedor(uuid, text, text, numeric, date)'::regprocedure)) = 0 then
    raise exception 'rb020: trava de checklist incompleto ausente';
  end if;
end $prova$;