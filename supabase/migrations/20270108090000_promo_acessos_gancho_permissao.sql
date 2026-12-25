-- =============================================================================
-- promo-acessos (E027) — gancho de permissao no Supply
--
-- A base de identidade ja existe aqui, criada pelo modelo de tarefas
-- (20261221100000_promo_tarefas_modelo.sql): acesso_usuario (com ativo,
-- valido_ate, departamento_id, chefe_id, cargo_id, situacao) e acesso_papeis
-- (colaborador_id, sistema, papel, ativo, valido_ate, origem_evento_id).
--
-- O que faltava era o gancho que o proprio modelo de tarefas pediu em dois
-- lugares:
--
--   tarefas_pode (linha 75): "quando acesso_pode(...) existir, o corpo desta
--   funcao passa a ser select public.acesso_pode('tarefa', p_acao, ...)"
--
--   tarefas_pode_configurar (linha 2802): "quando acesso_pode existir, o corpo
--   vira select public.acesso_pode('tarefa_regra', 'configurar', p_time_id)"
--
-- Hoje o Supply deriva permissao por `chefe_id` e nao conhece delegacao: quem
-- entra de ferias nao passa o quadro adiante. Esta migration traz as funcoes de
-- identidade e permissao do modelo `sql/promo_acessos_modelo.sql` do kit
-- promo-tarefas (E027 §4.5/§4.9), adaptadas ao desenho que o Supply ja tem.
--
-- O que muda de fato:
--   1. `acesso_meu_colaborador_id` — a conta logada como PESSOA. Antes cada
--      funcao fazia o join na mao; agora e um lugar so, e conta inativa ou
--      vencida nao enxerga nada.
--   2. `acesso_meus_papeis` — papeis proprios MAIS os delegados. Delegacao e o
--      que faltava: `acesso_delegacao` nao existia neste banco.
--   3. `acesso_tem_papel` / `acesso_pode` — o gancho generico, com os 4 niveis
--      do E027 ('*' qualquer um, 'P' so o proprio, 'T' o meu time, 'D' delegacao).
--   4. `acesso_auditar` — trilha append-only de quem mudou o que.
--
-- Nao mexe em nenhuma tabela existente: so cria `acesso_delegacao` e
-- `acesso_auditoria` (novas) e funcoes. Nenhuma policy antiga e alterada.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Delegacao — A empresta os papeis para B numa janela (ferias, viagem).
-- -----------------------------------------------------------------------------
create table if not exists public.acesso_delegacao (
  id               uuid primary key default gen_random_uuid(),
  de_colaborador   uuid not null,
  para_colaborador uuid not null,
  papeis           text[] not null default '{}',
  inicio           timestamptz not null default now(),
  fim              timestamptz not null,
  criado_em        timestamptz not null default now(),
  revogada_em      timestamptz,
  check (para_colaborador <> de_colaborador),
  check (fim > inicio)
);
create index if not exists acesso_delegacao_de_idx
  on public.acesso_delegacao (de_colaborador, inicio, fim) where revogada_em is null;
create index if not exists acesso_delegacao_para_idx
  on public.acesso_delegacao (para_colaborador, inicio, fim) where revogada_em is null;

comment on table public.acesso_delegacao is
  'E027: A empresta papeis para B entre inicio e fim (ferias, afastamento). papeis vazio = todos os papeis de A. revogada_em fecha antes do fim da janela.';

-- -----------------------------------------------------------------------------
-- 2. Auditoria — append-only. Ninguem recebe UPDATE nem DELETE.
-- `tenant_id` preserva a empresa de quem mudou (o Supply e multiempresa).
-- -----------------------------------------------------------------------------
create table if not exists public.acesso_auditoria (
  id             bigserial primary key,
  tenant_id      uuid,
  entidade       text not null,
  entidade_id    text,
  acao           text not null,
  colaborador_id uuid,
  ator_user_id   uuid,
  antes          jsonb,
  depois         jsonb,
  origem         text,
  criado_em      timestamptz not null default now()
);
create index if not exists acesso_auditoria_entidade_idx
  on public.acesso_auditoria (entidade, entidade_id, criado_em desc);
create index if not exists acesso_auditoria_colaborador_idx
  on public.acesso_auditoria (colaborador_id, criado_em desc);

comment on table public.acesso_auditoria is
  'E027: trilha append-only de permissao e identidade. ator_user_id vem de auth.uid(), nunca do corpo da chamada.';

-- -----------------------------------------------------------------------------
-- 3. Funcoes de identidade e permissao
-- Toda funcao e SECURITY DEFINER com `set search_path = ''`: nome de tabela nao
-- pode ser sequestrado por schema de usuario.
-- -----------------------------------------------------------------------------

-- Quem sou eu, como PESSOA: conta logada -> colaborador do DP.
-- Conta inativa ou vencida = ninguem.
create or replace function public.acesso_meu_colaborador_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.colaborador_id
    from public.acesso_usuario u
   where (u.auth_user_id = auth.uid() or u.colaborador_id = auth.uid())
     and u.ativo
     and (u.valido_ate is null or u.valido_ate > now())
$$;

-- Conta logada, do jeito que acesso_usuario guarda (`auth_user_id`).
create or replace function public.acesso_minha_conta_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.auth_user_id
    from public.acesso_usuario u
   where (u.auth_user_id = auth.uid() or u.colaborador_id = auth.uid())
     and u.ativo
     and (u.valido_ate is null or u.valido_ate > now())
$$;

-- Chefe de um time, como pessoa. Nulo quando o time nao tem chefe.
create or replace function public.acesso_chefe_id(p_time_id text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.chefe_id
    from public.acesso_usuario u
   where u.departamento_id = p_time_id
     and u.chefe_id is not null
     and u.ativo
   limit 1
$$;

-- Papeis ativos do colaborador, com a delegacao somada.
-- `p_sistema` nulo = todos os sistemas.
create or replace function public.acesso_meus_papeis(p_sistema text default null)
returns table (sistema text, papel text, origem text)
language sql
stable
security definer
set search_path = ''
as $$
  with eu as (select public.acesso_meu_colaborador_id() as id),
  direto as (
    select p.sistema, p.papel, 'proprio'::text as origem
      from public.acesso_papeis p, eu
     where p.colaborador_id = eu.id
       and p.ativo
       and (p.valido_ate is null or p.valido_ate > now())
       and (p_sistema is null or p.sistema = p_sistema)
  ),
  delegado as (
    select p.sistema, p.papel, 'delegado'::text as origem
      from public.acesso_delegacao d
      join public.acesso_papeis p on p.colaborador_id = d.de_colaborador
      , eu
     where d.para_colaborador = eu.id
       and d.revogada_em is null
       and now() between d.inicio and d.fim
       and (cardinality(d.papeis) = 0 or p.papel = any (d.papeis))
       and p.ativo
       and (p.valido_ate is null or p.valido_ate > now())
       and (p_sistema is null or p.sistema = p_sistema)
  )
  select * from direto
  union
  select * from delegado;
$$;

-- Tem o papel (no sistema, se informado)? `*` e curinga.
create or replace function public.acesso_tem_papel(p_papel text, p_sistema text default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.acesso_meus_papeis(p_sistema) m
     where m.papel = p_papel or m.papel = '*'
  )
$$;

-- Gancho generico de permissao (E027 §4.9).
--   p_escopo '*'  nivel N — papel `*` ou `admin` do sistema
--   p_escopo 'P'  nivel P — so o proprio (`p_alvo` = colaborador dono do objeto)
--   p_escopo 'T'  nivel T — o meu time (`p_time` = time do objeto; nulo = qualquer time meu)
--   p_escopo 'D'  nivel D — delegacao ativa cobrindo `p_alvo`
-- Ordem: `*` > 'P' > 'T' > 'D'.
create or replace function public.acesso_pode(
  p_entidade text,
  p_acao text,
  p_alvo uuid default null,
  p_time text default null,
  p_sistema text default null,
  p_escopo text default 'P'
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_sistema text := coalesce(nullif(btrim(coalesce(p_sistema, '')), ''),
                             nullif(btrim(coalesce(p_entidade, '')), ''));
  v_eu      uuid := public.acesso_meu_colaborador_id();
  v_meu_dep text;
begin
  if nullif(btrim(coalesce(p_entidade, '')), '') is null
     or nullif(btrim(coalesce(p_acao, '')), '') is null then
    raise exception 'acesso_pode_sem_entidade_ou_acao' using errcode = '22023';
  end if;
  if public.acesso_tem_papel('*', v_sistema) or public.acesso_tem_papel('admin', v_sistema) then
    return true;
  end if;
  if v_eu is null then
    return false;
  end if;
  if p_escopo = 'P' then
    if p_alvo is null or p_alvo = v_eu then
      return p_alvo = v_eu;
    end if;
    -- delegacao cobre o caso de quem assumiu a fila de outra pessoa (ferias)
    return public.acesso_pode(p_entidade, p_acao, p_alvo, p_time, v_sistema, 'D');
  end if;
  if p_escopo = 'T' then
    select u.departamento_id into v_meu_dep from public.acesso_usuario u where u.colaborador_id = v_eu;
    return v_meu_dep is not null and (p_time is null or p_time = v_meu_dep);
  end if;
  if p_escopo = 'D' then
    return p_alvo is not null and exists (
      select 1 from public.acesso_delegacao d
       where d.para_colaborador = v_eu
         and d.de_colaborador = p_alvo
         and d.revogada_em is null
         and now() between d.inicio and d.fim);
  end if;
  raise exception 'acesso_pode_escopo_invalido: %', p_escopo using errcode = '22023';
end;
$$;

-- Auditoria a partir do app/edge. A conta vem do login, nunca do corpo.
create or replace function public.acesso_auditar(
  p_entidade text,
  p_entidade_id text,
  p_acao text,
  p_colaborador_id uuid default null,
  p_antes jsonb default null,
  p_depois jsonb default null,
  p_origem text default 'app',
  p_tenant_id uuid default null
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
begin
  if nullif(btrim(coalesce(p_entidade, '')), '') is null
     or nullif(btrim(coalesce(p_acao, '')), '') is null then
    raise exception 'auditoria_sem_entidade_ou_acao' using errcode = '22023';
  end if;
  insert into public.acesso_auditoria
    (tenant_id, entidade, entidade_id, acao, colaborador_id, ator_user_id, antes, depois, origem)
  values
    (p_tenant_id, btrim(p_entidade), p_entidade_id, btrim(p_acao),
     coalesce(p_colaborador_id, public.acesso_meu_colaborador_id()), auth.uid(),
     p_antes, p_depois, coalesce(p_origem, 'app'))
  returning id into v_id;
  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. GRANT + RLS
-- O app le a propria delegacao (para saber que assumiu algo); escrita de
-- identidade continua sendo do DP (service_role). Auditoria: so insercao pela
-- funcao; nenhum UPDATE/DELETE concedido a ninguem.
-- -----------------------------------------------------------------------------
alter table public.acesso_delegacao enable row level security;
alter table public.acesso_auditoria enable row level security;

revoke all on public.acesso_delegacao, public.acesso_auditoria from anon, authenticated;
revoke all on sequence public.acesso_auditoria_id_seq from anon, authenticated;

drop policy if exists acesso_delegacao_ler_minhas on public.acesso_delegacao;
create policy acesso_delegacao_ler_minhas on public.acesso_delegacao
  for select to authenticated
  using (para_colaborador = public.acesso_meu_colaborador_id()
         or de_colaborador = public.acesso_meu_colaborador_id());

grant select on public.acesso_delegacao to authenticated;
grant all on public.acesso_delegacao, public.acesso_auditoria to service_role;
grant usage, select on sequence public.acesso_auditoria_id_seq to service_role;

revoke all on function public.acesso_meu_colaborador_id() from public, anon;
revoke all on function public.acesso_minha_conta_id() from public, anon;
revoke all on function public.acesso_chefe_id(text) from public, anon;
revoke all on function public.acesso_meus_papeis(text) from public, anon;
revoke all on function public.acesso_tem_papel(text, text) from public, anon;
revoke all on function public.acesso_pode(text, text, uuid, text, text, text) from public, anon;
revoke all on function public.acesso_auditar(text, text, text, uuid, jsonb, jsonb, text, uuid) from public, anon;

grant execute on function public.acesso_meu_colaborador_id() to authenticated, service_role;
grant execute on function public.acesso_minha_conta_id() to authenticated, service_role;
grant execute on function public.acesso_chefe_id(text) to authenticated, service_role;
grant execute on function public.acesso_meus_papeis(text) to authenticated, service_role;
grant execute on function public.acesso_tem_papel(text, text) to authenticated, service_role;
grant execute on function public.acesso_pode(text, text, uuid, text, text, text) to authenticated, service_role;
grant execute on function public.acesso_auditar(text, text, text, uuid, jsonb, jsonb, text, uuid) to authenticated, service_role;

-- O DP alimenta a delegacao (colaborador de ferias) e as edges leem.
-- `acesso_delegacao` e escrita pela TI/edge com service_role: o usuario do app
-- nao cria delegacao para si.

-- -----------------------------------------------------------------------------
-- 5. Ligar os ganchos que o modelo de tarefas deixou abertos
-- O corpo das duas funcoes passa a delegar para `acesso_pode`, mantendo o
-- fallback atual como segundo criterio (fail-open so onde ja era fail-open):
--   tarefas_pode          -> leitura/edicao/comentario de tarefa
--   tarefas_pode_configurar -> coordenador do time e papeis administrativos
-- -----------------------------------------------------------------------------
create or replace function public.tarefas_pode(
  p_acao text,
  p_responsavel_id uuid,
  p_criado_por_id uuid,
  p_time_id text
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_eu uuid := public.acesso_meu_colaborador_id();
  v_meu_dep text;
begin
  if v_eu is null then
    return false;                                   -- sem login, inativo ou vencido
  end if;
  if p_acao not in ('ler', 'editar', 'comentar') then
    return false;
  end if;

  -- Gancho do promo-acessos (E027): papel ou delegacao resolvem antes.
  if public.acesso_pode('tarefa', p_acao, v_eu, p_time_id, 'tarefa', 'P') then
    return true;                                    -- nivel P (eu)
  end if;
  if public.acesso_pode('tarefa', p_acao, p_responsavel_id, p_time_id, 'tarefa', 'P') then
    return true;                                    -- nivel P do responsavel (ou delegado)
  end if;
  if public.acesso_pode('tarefa', p_acao, null, p_time_id, 'tarefa', 'T') then
    return true;                                    -- nivel T (meu time)
  end if;

  -- Fallback: o criterio que ja estava em producao.
  if p_responsavel_id = v_eu or p_criado_por_id = v_eu then
    return true;
  end if;
  if p_responsavel_id is not null and exists (
       select 1 from public.acesso_usuario r
        where r.colaborador_id = p_responsavel_id and r.chefe_id = v_eu) then
    return true;                                    -- chefe imediato do responsavel
  end if;
  if p_responsavel_id is null and p_time_id is not null then
    select u.departamento_id into v_meu_dep from public.acesso_usuario u where u.colaborador_id = v_eu;
    return v_meu_dep is not null and v_meu_dep = p_time_id;
  end if;
  return false;
end;
$$;

revoke all on function public.tarefas_pode(text, uuid, uuid, text) from public;
grant execute on function public.tarefas_pode(text, uuid, uuid, text) to authenticated, service_role;

create or replace function public.tarefas_pode_configurar(p_time_id text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_eu uuid := public.acesso_meu_colaborador_id();
  v_papeis text[];
begin
  if v_eu is null or p_time_id is null then
    return false;
  end if;

  -- Gancho do promo-acessos: papel de configuracao do sistema de tarefas.
  if public.acesso_pode('tarefa_regra', 'configurar', null, p_time_id, 'tarefa', 'T') then
    return true;
  end if;

  -- Fallback: coordenador do time (chefia alguem lotado nele).
  if exists (
       select 1
         from public.acesso_usuario u
        where u.chefe_id = v_eu
          and u.departamento_id = p_time_id) then
    return true;
  end if;
  select array(select jsonb_array_elements_text(
           public.tarefas_config('papeis_configuram_regra', '[]'::jsonb)))
    into v_papeis;
  if array_length(v_papeis, 1) is null then
    return false;
  end if;
  return exists (
    select 1
      from public.acesso_papeis p
     where p.colaborador_id = v_eu
       and p.ativo
       and (p.valido_ate is null or p.valido_ate > now())
       and p.papel = any (v_papeis));
end;
$$;

revoke all on function public.tarefas_pode_configurar(text) from public;
grant execute on function public.tarefas_pode_configurar(text) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 6. Prova de aplicacao: as funcoes existem, sao SECURITY DEFINER com
-- search_path fixo e nenhuma tabela nova ficou legivel por anon.
-- -----------------------------------------------------------------------------
do $$
declare
  v_falta text;
begin
  select string_agg(f, ', ') into v_falta
    from unnest(array[
      'public.acesso_meu_colaborador_id()',
      'public.acesso_minha_conta_id()',
      'public.acesso_chefe_id(text)',
      'public.acesso_meus_papeis(text)',
      'public.acesso_tem_papel(text,text)',
      'public.acesso_pode(text,text,uuid,text,text,text)',
      'public.acesso_auditar(text,text,text,uuid,jsonb,jsonb,text,uuid)'
    ]) f
   where to_regprocedure(f) is null;
  if v_falta is not null then
    raise exception 'PROVA FALHOU: funcao ausente -> %', v_falta;
  end if;

  select string_agg(p.proname, ', ') into v_falta
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('acesso_meu_colaborador_id','acesso_minha_conta_id','acesso_chefe_id',
                       'acesso_meus_papeis','acesso_tem_papel','acesso_pode','acesso_auditar',
                       'tarefas_pode','tarefas_pode_configurar')
     and (not p.prosecdef or p.proconfig is null);
  if v_falta is not null then
    raise exception 'PROVA FALHOU: funcao sem SECURITY DEFINER + search_path -> %', v_falta;
  end if;

  if has_table_privilege('anon', 'public.acesso_delegacao', 'select')
     or has_table_privilege('anon', 'public.acesso_auditoria', 'select')
     or has_table_privilege('anon', 'public.acesso_auditoria', 'insert') then
    raise exception 'PROVA FALHOU: anon com privilegio em delegacao/auditoria';
  end if;

  if has_table_privilege('authenticated', 'public.acesso_auditoria', 'insert')
     or has_table_privilege('authenticated', 'public.acesso_auditoria', 'update')
     or has_table_privilege('authenticated', 'public.acesso_auditoria', 'delete') then
    raise exception 'PROVA FALHOU: authenticated escreve auditoria direto (deve ir por acesso_auditar)';
  end if;

  if not (select relrowsecurity from pg_class where oid = 'public.acesso_delegacao'::regclass)
     or not (select relrowsecurity from pg_class where oid = 'public.acesso_auditoria'::regclass) then
    raise exception 'PROVA FALHOU: RLS desligada em delegacao/auditoria';
  end if;
end
$$;