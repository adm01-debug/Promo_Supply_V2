-- =============================================================================
-- promo-acessos — migration-MODELO (E027 · desenho de acessos §4.5/§4.9)
--
-- DONO de `acesso_usuario`, `acesso_papeis`, `acesso_delegacao` e `acesso_auditoria`.
-- Cada sistema copia este arquivo para
-- `supabase/migrations/<versao sem colisao>_promo_acessos.sql` ANTES do modelo de
-- tarefas: `promo_tarefas_modelo.sql` aborta (`ERRO acesso_usuario_ausente`) sem
-- esta tabela. Ordem completa: acessos -> eventos -> tarefas -> chaves mestras.
--
-- Vocabulario (E027 §1), que aqui e o desenho de TODAS as tabelas:
--   acesso_usuario.user_id         = conta/login (= auth.uid(); id do auth.users)
--   acesso_usuario.colaborador_id  = pessoa no DP V3 (= dp_colaborador_id)
--   acesso_usuario.chefe_id        = pessoa do chefe (references colaborador_id)
--   acesso_usuario.time_id         = time do DP (taxonomia Parte 4.0)
-- `acesso_papeis.colaborador_id` segue o id da PESSOA: papel e do colaborador, nao
-- da conta; a conta pode ser recriada sem perder o papel.
--
-- Divisao: este arquivo e o dono do dado de identidade. O DP V3 alimenta
-- (colaborador.*, acesso.*); os demais sistemas LEEM por `acesso_meu_colaborador_id`
-- / `acesso_pode`, nunca por SELECT direto no app.
--
-- Producao: este repositorio nao tem banco. O DDL nasce como migration na PR de
-- adocao de cada sistema.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tabelas
-- -----------------------------------------------------------------------------
create table if not exists public.acesso_usuario (
  -- 0.19.30: a conta e `auth_user_id` (desenho do E031, que ja esta em producao no
  -- Finance). `user_id` e o nome canonico do E027 e por isso a PK logica, mas fica
  -- SEM default e SEM not null: `user_id` = auth.uid() so e verdade numa sessao
  -- logada; a linha do colaborador (sem login ainda) nasce pelo DP com user_id nulo.
  auth_user_id    uuid unique,                            -- conta/login (auth.users.id)
  user_id         uuid unique,                            -- espelho canonico de auth_user_id
  colaborador_id  uuid unique,                            -- pessoa (DP V3)
  dp_colaborador_id uuid unique,                          -- nome canonico da pessoa no E027
  nome            text,                                   -- o que se mostra: social, ou o de cadastro (DP V3, 0.23.2)
  email           text not null default '',
  ativo           boolean not null default true,
  valido_ate      timestamptz,
  departamento_id text,
  time_id         text,
  chefe_id        uuid,                                   -- pessoa do chefe (DP); sem FK, ver abaixo
  cargo_id        text,
  situacao        text,
  dp_atualizado_em timestamptz,
  atualizado_em   timestamptz not null default now()
);

-- Reaplicacao em banco que ja tem `acesso_usuario` no desenho antigo (só
-- colaborador_id/auth_user_id/email/ativo): acrescenta o que falta em vez de abortar.
do $$
begin
  if to_regclass('public.acesso_usuario') is null then
    return;
  end if;
  execute 'alter table public.acesso_usuario add column if not exists user_id uuid';
  execute 'alter table public.acesso_usuario add column if not exists auth_user_id uuid';
  execute 'alter table public.acesso_usuario add column if not exists dp_colaborador_id uuid';
  execute 'alter table public.acesso_usuario add column if not exists nome text';
  execute 'alter table public.acesso_usuario add column if not exists departamento_id text';
  execute 'alter table public.acesso_usuario add column if not exists time_id text';
  execute 'alter table public.acesso_usuario add column if not exists chefe_id uuid';
  execute 'alter table public.acesso_usuario add column if not exists cargo_id text';
  execute 'alter table public.acesso_usuario add column if not exists situacao text';
  execute 'alter table public.acesso_usuario add column if not exists dp_atualizado_em timestamptz';
  execute 'alter table public.acesso_usuario add column if not exists atualizado_em timestamptz not null default now()';
end
$$;

-- Desenho antigo: a conta estava em `auth_user_id`. Espelha para `user_id`, que e
-- o nome canonico, e preenche a pessoa nos dois nomes.
update public.acesso_usuario
   set user_id = auth_user_id
 where user_id is null and auth_user_id is not null;
update public.acesso_usuario
   set auth_user_id = user_id
 where auth_user_id is null and user_id is not null;
update public.acesso_usuario
   set dp_colaborador_id = colaborador_id
 where dp_colaborador_id is null and colaborador_id is not null;
update public.acesso_usuario
   set colaborador_id = dp_colaborador_id
 where colaborador_id is null and dp_colaborador_id is not null;

create unique index if not exists acesso_usuario_user_id_uidx
  on public.acesso_usuario (user_id) where user_id is not null;
create unique index if not exists acesso_usuario_auth_user_id_uidx
  on public.acesso_usuario (auth_user_id) where auth_user_id is not null;
create unique index if not exists acesso_usuario_dp_uidx
  on public.acesso_usuario (dp_colaborador_id) where dp_colaborador_id is not null;
create unique index if not exists acesso_usuario_colaborador_uidx
  on public.acesso_usuario (colaborador_id) where colaborador_id is not null;
create index if not exists acesso_usuario_time_idx on public.acesso_usuario (time_id);
create index if not exists acesso_usuario_dp_idx   on public.acesso_usuario (dp_colaborador_id);
create index if not exists acesso_usuario_chefe_idx on public.acesso_usuario (chefe_id);
-- A conta do login tem de ter um unico dono, que e o que o PostgREST/RLS espera: `user_id`
-- e unico e e a conta. `auth_user_id` continua sendo o nome do desenho do E031.
create unique index if not exists acesso_usuario_conta_uidx
  on public.acesso_usuario (coalesce(user_id, auth_user_id))
  where coalesce(user_id, auth_user_id) is not null;
-- Uma pessoa = uma linha. Sem isto, dois UPDATE do DP criam duas linhas da mesma
-- pessoa e a permissao passa a depender da ordem da consulta.

-- `chefe_id` guarda a PESSOA do chefe (`colaborador_id`), nao a conta: e o que o DP entrega
-- e o que `tarefas_pode` / `tarefas_pode_mudar_prazo` comparam. A conta do chefe se resolve
-- por `acesso_usuario.user_id where colaborador_id = chefe_id`.
-- SEM chave estrangeira (0.23.1): os avisos do DP nao vem em ordem de hierarquia. Com ela
-- (mesmo NOT VALID, que confere linha nova), o aviso de quem tem chefe ainda fora do espelho
-- falhava inteiro, e com ele cargo, departamento e situacao. Chefe que ainda nao chegou fica
-- so anotado: `tarefas_disponivel` diz que nao ha a quem entregar e a tarefa vai para a fila.
alter table public.acesso_usuario drop constraint if exists acesso_usuario_chefe_fk;

-- Papel por SISTEMA (colaborador_id = pessoa). Um colaborador pode ter papeis
-- diferentes em sistemas diferentes; `ativo` + `valido_ate` recortam no tempo e
-- `origem_evento_id` deixa rastro de qual evento do DP provisionou/revogou.
create table if not exists public.acesso_papeis (
  id              uuid primary key default gen_random_uuid(),
  colaborador_id  uuid not null,
  sistema         text not null,
  papel           text not null,
  ativo           boolean not null default true,
  desde           timestamptz not null default now(),
  valido_ate      timestamptz,
  origem_evento_id uuid,
  atualizado_em   timestamptz not null default now(),
  unique (colaborador_id, sistema, papel)
);
-- 0.23.3: quando o DP deu ou tirou o papel (hora do fato, não a de chegada). Aviso atrasado não
-- passa por cima do mais novo. Papel '#tudo' (e sistema '#tudo', no desligamento) é só a marca de que
-- tudo foi tirado naquela hora: nunca fica ativo. Não confundir com o papel curinga '*', que é real.
alter table public.acesso_papeis add column if not exists fato_em timestamptz;
create index if not exists acesso_papeis_papel_idx on public.acesso_papeis (papel) where ativo;
create index if not exists acesso_papeis_colaborador_idx on public.acesso_papeis (colaborador_id) where ativo;

-- Delegacao: A empresta os papeis para B numa janela. Usada para ferias e para
-- aprovar tarefa de quem esta fora; `revogada_em` fecha antes do fim da janela.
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
create index if not exists acesso_delegacao_para_idx
  on public.acesso_delegacao (para_colaborador, inicio, fim) where revogada_em is null;

-- Auditoria: append-only. Nao ha UPDATE nem DELETE concedido a ninguem, e a coluna
-- `tenant_id` preserva a empresa de quem mudou (o E031 vive num banco multiempresa).
create table if not exists public.acesso_auditoria (
  id            bigserial primary key,
  tenant_id     uuid,
  entidade      text not null,
  entidade_id   text,
  acao          text not null,
  colaborador_id uuid,
  ator_user_id  uuid,                         -- conta que fez (auth.uid()), pode ser null (evento do DP)
  antes         jsonb,
  depois        jsonb,
  origem        text,                          -- 'app' | 'dp' | 'edge:<nome>' | 'migration'
  criado_em     timestamptz not null default now()
);
create index if not exists acesso_auditoria_entidade_idx on public.acesso_auditoria (entidade, entidade_id, criado_em desc);
create index if not exists acesso_auditoria_colaborador_idx on public.acesso_auditoria (colaborador_id, criado_em desc);

-- -----------------------------------------------------------------------------
-- 2. Funcoes de identidade e permissao
--
-- Toda funcao aqui e SECURITY DEFINER com `set search_path = ''` (aceite E027:
-- `select count(*) from pg_proc where prosecdef and proconfig is null` = 0). Sem
-- isso, tabela/view criada num schema do usuario sequestra a resolucao de nome.
-- -----------------------------------------------------------------------------

-- Quem sou eu, como PESSOA: a conta logada -> colaborador do DP.
-- Conta inativa ou vencida = ninguem (corrige K5: login que continua valendo
-- depois do desligamento nao enxerga nada).
create or replace function public.acesso_meu_colaborador_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.colaborador_id
    from public.acesso_usuario u
   where (u.user_id = auth.uid() or u.auth_user_id = auth.uid())
     and u.ativo
     and (u.valido_ate is null or u.valido_ate > now())
$$;

-- Conta logada. `chefe_id` guarda PESSOA; para comparar com ele use
-- `acesso_meu_colaborador_id()`.
create or replace function public.acesso_minha_conta_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.user_id
    from public.acesso_usuario u
   where (u.user_id = auth.uid() or u.auth_user_id = auth.uid())
     and u.ativo
     and (u.valido_ate is null or u.valido_ate > now())
$$;

-- Chefe de um time, como pessoa. `chefe_id` ja guarda a pessoa; a funcao existe
-- para nao espalhar join de time pelo app. Nulo quando o time nao tem chefe.
create or replace function public.acesso_chefe_id(p_time_id text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.chefe_id
    from public.acesso_usuario u
   where u.time_id = p_time_id
     and u.chefe_id is not null
     and u.ativo
   limit 1
$$;

-- Papeis ativos do colaborador, com a delegacao somada (quem esta de ferias
-- empresta os papeis). `p_sistema` nulo = todos. Quem emprestou tem de continuar ativo e no
-- prazo (0.23.2): com a pessoa desligada, o que ela delegou cai junto, na hora.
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
      join public.acesso_usuario dono on dono.colaborador_id = d.de_colaborador
                                     and dono.ativo
                                     and (dono.valido_ate is null or dono.valido_ate > now())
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

-- Tem o papel (no sistema, se informado)?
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

-- Gancho generico de permissao (E027 §4.9). `p_escopo` declara o recorte da acao:
--   '*'      nivel N — qualquer um (papel `*` ou admin do sistema)
--   'P'      nivel P — so o proprio (`p_alvo` = colaborador dono do objeto)
--   'T'      nivel T — o meu time (`p_time` = time do objeto)
--   'D'      nivel D — delegacao ativa cobrindo `p_alvo`
-- Ordem: `*` > 'P' > 'T' > 'D'. O papel exigido e o nome do sistema + '*' (papel
-- curinga do sistema) quando o escopo pede alem do proprio.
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
  v_sistema text := coalesce(nullif(btrim(coalesce(p_sistema, '')), ''), nullif(btrim(coalesce(p_entidade, '')), ''));
  v_eu      uuid := public.acesso_meu_colaborador_id();
  v_time    text;
begin
  if p_entidade is null or btrim(p_entidade) = '' or p_acao is null or btrim(p_acao) = '' then
    raise exception 'acesso_pode_sem_entidade_ou_acao' using errcode = '22023';
  end if;
  if public.acesso_tem_papel('*', v_sistema) or public.acesso_tem_papel('admin', v_sistema) then
    return true;
  end if;
  if v_eu is null then
    return false;                                   -- sem conta valida: negado
  end if;
  if p_escopo = 'P' then
    return p_alvo is not null and p_alvo = v_eu;
  end if;
  if p_escopo = 'T' then
    select u.time_id into v_time from public.acesso_usuario u where u.colaborador_id = v_eu;
    return v_time is not null and (p_time is null or p_time = v_time);
  end if;
  if p_escopo = 'D' then
    return exists (
      select 1 from public.acesso_delegacao d
        join public.acesso_usuario dono on dono.colaborador_id = d.de_colaborador
                                       and dono.ativo
                                       and (dono.valido_ate is null or dono.valido_ate > now())
       where d.para_colaborador = v_eu
         and d.de_colaborador = p_alvo
         and d.revogada_em is null
         and now() between d.inicio and d.fim);
  end if;
  raise exception 'acesso_pode_escopo_invalido: %', p_escopo using errcode = '22023';
end;
$$;

-- Auditoria a partir do app/edge. Devolve o id gravado. `antes`/`depois` vao como
-- jsonb. Quem fez sai do login, nunca do corpo da chamada (0.23.3): para quem esta logado,
-- `p_colaborador_id` e `p_origem` sao ignorados. So o sistema (service_role ou rotina do
-- banco, sem login) grava em nome de alguem ou de um robo.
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
  v_logado boolean := auth.uid() is not null;
begin
  if nullif(btrim(coalesce(p_entidade, '')), '') is null
     or nullif(btrim(coalesce(p_acao, '')), '') is null then
    raise exception 'auditoria_sem_entidade_ou_acao' using errcode = '22023';
  end if;
  insert into public.acesso_auditoria
    (tenant_id, entidade, entidade_id, acao, colaborador_id, ator_user_id, antes, depois, origem)
  values
    (p_tenant_id, btrim(p_entidade), p_entidade_id, btrim(p_acao),
     case when v_logado then public.acesso_meu_colaborador_id() else p_colaborador_id end, auth.uid(),
     p_antes, p_depois, case when v_logado then 'app' else coalesce(p_origem, 'app') end)
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.acesso_auditar(text, text, text, uuid, jsonb, jsonb, text, uuid) from public, anon;
grant execute on function public.acesso_auditar(text, text, text, uuid, jsonb, jsonb, text, uuid) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 3. GRANT + RLS + policy
--
-- Regra: o app LE a propria linha e os proprios papeis; nunca a tabela inteira.
-- Escrita de identidade e do DP V3 (service_role, via edge) — o app do usuario
-- nao cria nem muda papel, senao qualquer sessao vira admin.
-- -----------------------------------------------------------------------------
alter table public.acesso_usuario    enable row level security;
alter table public.acesso_papeis     enable row level security;
alter table public.acesso_delegacao  enable row level security;
alter table public.acesso_auditoria  enable row level security;

revoke all on public.acesso_usuario, public.acesso_papeis, public.acesso_delegacao,
  public.acesso_auditoria from anon, authenticated;
revoke all on sequence public.acesso_auditoria_id_seq from anon, authenticated;
grant select on public.acesso_usuario, public.acesso_papeis, public.acesso_delegacao
  to authenticated;
grant all on public.acesso_usuario, public.acesso_papeis, public.acesso_delegacao,
  public.acesso_auditoria to service_role;
grant usage on sequence public.acesso_auditoria_id_seq to service_role;

-- Time de quem esta logado, para a policy abaixo. A policy lia a propria tabela e o
-- Postgres recusa ("infinite recursion detected in policy"): nenhum usuario logado
-- conseguia ler acesso_usuario, nem a propria linha (0.23.0).
create or replace function public.acesso_meu_time_id()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select u.time_id
    from public.acesso_usuario u
   where (u.user_id = auth.uid() or u.auth_user_id = auth.uid())
     and u.ativo
     and (u.valido_ate is null or u.valido_ate > now())
   limit 1
$$;
revoke all on function public.acesso_meu_time_id() from public, anon;
grant execute on function public.acesso_meu_time_id() to authenticated, service_role;

-- acesso_usuario: vejo a minha linha; vejo tambem as linhas dos meus colegas de
-- time (a fila sem dono precisa saber quem e quem), mas so leitura.
drop policy if exists acesso_usuario_ler_proprio on public.acesso_usuario;
create policy acesso_usuario_ler_proprio on public.acesso_usuario
  for select to authenticated
  using (user_id = auth.uid() or auth_user_id = auth.uid());

drop policy if exists acesso_usuario_ler_time on public.acesso_usuario;
create policy acesso_usuario_ler_time on public.acesso_usuario
  for select to authenticated
  using (
    time_id is not null and time_id = public.acesso_meu_time_id()
  );

-- Colegas do meu time, com nome, para a tela citar e mostrar quem e quem (0.23.2). Vale
-- tambem para o sistema que fecha a leitura da tabela a so a propria linha. O drop e porque
-- `create or replace` nao muda as colunas devolvidas (o Supply ja tinha uma, sem o nome).
drop function if exists public.acesso_colegas_do_time();
create function public.acesso_colegas_do_time()
returns table (colaborador_id uuid, nome text, email text, cargo_id text, departamento_id text)
language sql
stable
security definer
set search_path = ''
as $$
  select u.colaborador_id, u.nome, u.email, u.cargo_id, u.departamento_id
    from public.acesso_usuario u
   where u.ativo
     and u.time_id is not null
     and u.time_id = public.acesso_meu_time_id()
$$;
revoke all on function public.acesso_colegas_do_time() from public, anon;
grant execute on function public.acesso_colegas_do_time() to authenticated, service_role;

-- Ninguem muda o proprio cadastro: tudo aqui e do DP. Ate a 0.23.3 o e-mail podia; ele virou a
-- chave que liga o login a pessoa (secao 3.5).
drop policy if exists acesso_usuario_atualizar_proprio on public.acesso_usuario;
revoke update on public.acesso_usuario from authenticated;
revoke update (email) on public.acesso_usuario from authenticated;

drop policy if exists acesso_papeis_ler_proprio on public.acesso_papeis;
create policy acesso_papeis_ler_proprio on public.acesso_papeis
  for select to authenticated
  using (colaborador_id = public.acesso_meu_colaborador_id());

drop policy if exists acesso_delegacao_ler_minhas on public.acesso_delegacao;
create policy acesso_delegacao_ler_minhas on public.acesso_delegacao
  for select to authenticated
  using (para_colaborador = public.acesso_meu_colaborador_id()
      or de_colaborador = public.acesso_meu_colaborador_id());

-- Auditoria: nenhum grant de SELECT para authenticated (ler auditoria nao e tela de
-- usuario); a policy existe para o caso de o painel do DP liberar depois.
drop policy if exists acesso_auditoria_sem_app on public.acesso_auditoria;
create policy acesso_auditoria_sem_app on public.acesso_auditoria
  for select to authenticated
  using (false);

-- -----------------------------------------------------------------------------
-- 3.5 Login e pessoa (0.23.4)
--
-- A pessoa nasce no Departamento Pessoal; o login nasce em cada sistema. Sem ligar os dois, a
-- pessoa entra e nenhum papel vale. Liga sozinho so quando nao ha duvida nenhuma, e so no sistema
-- que ligou isso (nasce desligado). Todo o resto e lista para o administrador de acessos (papel
-- `admin` do sistema `acesso`). Quem pediu, quem ligou e quem desligou ficam em acesso_auditoria.
-- -----------------------------------------------------------------------------
create table if not exists public.acesso_login_config (
  unica      boolean primary key default true check (unica),
  automatico boolean not null default false,
  dominios   text[] not null default '{}',                -- o que e "e-mail da empresa"
  cadastro_fechado_visto_por text,                        -- quem conferiu que ninguem cria login sozinho aqui
  mudou_em   timestamptz not null default now(),
  mudou_por  text,
  constraint acesso_login_config_trava check (
    not automatico or (cardinality(dominios) > 0 and btrim(coalesce(cadastro_fechado_visto_por, '')) <> ''))
);
insert into public.acesso_login_config (unica) values (true) on conflict (unica) do nothing;

-- Quem entrou e nao foi reconhecido pede a ligacao. Uma linha por login.
create table if not exists public.acesso_login_pedidos (
  conta        uuid primary key,
  recado       text,
  pedido_em    timestamptz not null default now(),
  atendido_em  timestamptz,
  atendido_por uuid                                        -- pessoa que ligou; nulo = sistema
);
alter table public.acesso_login_config  enable row level security;
alter table public.acesso_login_pedidos enable row level security;
revoke all on public.acesso_login_config, public.acesso_login_pedidos from public, anon, authenticated;
grant all on public.acesso_login_config, public.acesso_login_pedidos to service_role;

-- O que falta para esta pessoa ter login aqui, e com qual conta. `pode_ligar` = nenhuma duvida.
create or replace function public.acesso_login_situacao(p_colaborador uuid, out motivo text, out conta uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  n public.acesso_usuario%rowtype;
  c public.acesso_login_config%rowtype;
  d public.acesso_usuario%rowtype;
  v_email text;
  v_contas uuid[];
begin
  select * into n from public.acesso_usuario u where u.colaborador_id = p_colaborador;
  if not found or not n.ativo or n.valido_ate <= now() then
    motivo := 'pessoa_inativa'; return;
  end if;
  conta := coalesce(n.auth_user_id, n.user_id);
  if conta is not null then
    motivo := 'ja_ligada'; return;
  end if;
  v_email := lower(btrim(n.email));
  if v_email = '' then
    motivo := 'sem_email'; return;
  end if;
  select coalesce(array_agg(a.id), '{}') into v_contas from auth.users a where lower(btrim(a.email)) = v_email;
  if cardinality(v_contas) <> 1 then
    motivo := case when cardinality(v_contas) = 0 then 'sem_login_com_este_email' else 'mais_de_um_login' end; return;
  end if;
  conta := v_contas[1];
  -- Ficha antiga de desligado nao conta: e o caso de quem foi recontratado.
  if (select count(*) from public.acesso_usuario u
       where lower(btrim(u.email)) = v_email and (u.ativo or u.situacao is distinct from 'desligado')) > 1 then
    motivo := 'email_de_mais_de_uma_pessoa'; return;
  end if;
  select * into d from public.acesso_usuario u where coalesce(u.auth_user_id, u.user_id) = conta;
  if found and (d.ativo or d.situacao is distinct from 'desligado') then
    motivo := 'login_de_outra_pessoa'; return;
  end if;
  -- A caixa de e-mail pode ter sido de outra pessoa, que saiu: a senha e a sessao seriam dela. So passa
  -- sozinho para ficha com o mesmo nome (recontratado); o resto quem liga e gente.
  if exists (select 1 from public.acesso_usuario u
              where u.colaborador_id is distinct from p_colaborador
                and (lower(btrim(u.email)) = v_email or coalesce(u.auth_user_id, u.user_id) = conta)
                and (btrim(coalesce(n.nome, '')) = ''
                     or lower(regexp_replace(btrim(coalesce(u.nome, '')), '\s+', ' ', 'g'))
                        <> lower(regexp_replace(btrim(n.nome), '\s+', ' ', 'g')))) then
    motivo := 'login_de_quem_saiu'; return;
  end if;
  select * into c from public.acesso_login_config where unica;
  if not split_part(v_email, '@', 2) = any (c.dominios) then
    motivo := 'email_fora_da_empresa'; return;
  end if;
  if not public.acesso_login_vale(conta) then
    motivo := 'login_nao_confirmado'; return;
  end if;
  if exists (select 1 from public.acesso_papeis p
              where p.colaborador_id = p_colaborador and p.ativo and p.papel in ('admin', '*')
                and (p.valido_ate is null or p.valido_ate > now())) then
    motivo := 'papel_de_administrador'; return;           -- administrador quem liga e gente
  end if;
  motivo := case when c.automatico then 'pode_ligar' else 'automatico_desligado' end;
end;
$$;

-- Login que existe, com e-mail confirmado e sem bloqueio.
create or replace function public.acesso_login_vale(p_conta uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from auth.users a
                  where a.id = p_conta and a.email_confirmed_at is not null and a.deleted_at is null
                    and (a.banned_until is null or a.banned_until <= now()))
$$;

-- Grava a ligacao e a auditoria. Interna: quem chama ja conferiu.
create or replace function public.acesso_login_gravar(p_colaborador uuid, p_conta uuid, p_pedido_por text, p_motivo text, p_origem text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_antes uuid;
begin
  update public.acesso_usuario set auth_user_id = null, user_id = null, atualizado_em = now()
   where coalesce(auth_user_id, user_id) = p_conta and colaborador_id is distinct from p_colaborador
  returning colaborador_id into v_antes;
  update public.acesso_usuario set auth_user_id = p_conta, user_id = p_conta, atualizado_em = now()
   where colaborador_id = p_colaborador;
  update public.acesso_login_pedidos set atendido_em = now(), atendido_por = public.acesso_meu_colaborador_id()
   where conta = p_conta and atendido_em is null;
  perform public.acesso_auditar('acesso_login', p_colaborador::text, 'ligou', null,
    case when v_antes is not null then jsonb_build_object('colaborador_id', v_antes) end,
    jsonb_build_object('colaborador_id', p_colaborador, 'conta', p_conta, 'pedido_por', p_pedido_por, 'motivo', p_motivo), p_origem);
end;
$$;

-- Liga sozinho, se nao houver duvida. Devolve o que aconteceu ('ligado') ou o que falta.
create or replace function public.acesso_ligar_login(p_colaborador uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  s record;
begin
  perform 1 from public.acesso_usuario where colaborador_id = p_colaborador for update;
  select * into s from public.acesso_login_situacao(p_colaborador);
  if s.motivo <> 'pode_ligar' then
    return s.motivo;
  end if;
  perform public.acesso_login_gravar(p_colaborador, s.conta, 'Departamento Pessoal', 'e-mail da empresa igual ao do login', 'automatico');
  return 'ligado';
end;
$$;

-- O login pode nascer depois da pessoa: a rotina passa de novo por quem esta sem.
create or replace function public.acesso_ligar_logins(p_limite int default 200)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_n int := 0;
begin
  if not exists (select 1 from public.acesso_login_config where automatico) then
    return 0;
  end if;
  for v_id in select u.colaborador_id from public.acesso_usuario u
               join auth.users a on lower(btrim(a.email)) = lower(btrim(u.email))
              where u.ativo and u.colaborador_id is not null and coalesce(u.auth_user_id, u.user_id) is null
              order by u.atualizado_em limit p_limite loop
    if public.acesso_ligar_login(v_id) = 'ligado' then
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end;
$$;

-- Virou administrador depois de o login ter sido ligado sozinho: a ligacao se solta e vai para a lista ate
-- uma pessoa confirmar. Vale para qualquer caminho que de o papel. Ligacao feita por gente nao muda.
create or replace function public.acesso_login_virou_administrador()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conta uuid;
begin
  if not new.ativo or new.papel not in ('admin', '*') or new.valido_ate <= now() then
    return null;
  end if;
  select coalesce(u.auth_user_id, u.user_id) into v_conta
    from public.acesso_usuario u where u.colaborador_id = new.colaborador_id for update;
  if v_conta is null
     or (select a.origem from public.acesso_auditoria a
          where a.entidade = 'acesso_login' and a.entidade_id = new.colaborador_id::text and a.acao = 'ligou'
          order by a.id desc limit 1) is distinct from 'automatico' then
    return null;
  end if;
  update public.acesso_usuario set auth_user_id = null, user_id = null, atualizado_em = now()
   where colaborador_id = new.colaborador_id;
  perform public.acesso_auditar('acesso_login', new.colaborador_id::text, 'desligou', null,
    jsonb_build_object('colaborador_id', new.colaborador_id, 'conta', v_conta),
    jsonb_build_object('motivo', 'recebeu papel de administrador: uma pessoa precisa confirmar o login'), 'automatico');
  return null;
end;
$$;
drop trigger if exists acesso_papeis_administrador on public.acesso_papeis;
create trigger acesso_papeis_administrador
  after insert or update of ativo, papel, valido_ate, colaborador_id on public.acesso_papeis
  for each row execute function public.acesso_login_virou_administrador();

-- Administrador de acessos, ou o proprio sistema (sem login).
create or replace function public.acesso_login_exigir_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and not public.acesso_tem_papel('admin', 'acesso') then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
end;
$$;

-- A lista do administrador: pessoa sem login, com o motivo, e login que pediu e ninguem reconhece.
-- `p_ligadas` = as que ja tem login, para poder desligar.
create or replace function public.acesso_login_pendencias(p_ligadas boolean default false)
returns table (colaborador_id uuid, nome text, email text, motivo text, conta uuid, conta_email text,
               login_esta_com uuid, recado text, pedido_em timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.acesso_login_exigir_admin();
  return query
  select u.colaborador_id, u.nome, u.email, s.motivo, s.conta, a.email::text, d.colaborador_id, p.recado, p.pedido_em
    from public.acesso_usuario u
    cross join lateral public.acesso_login_situacao(u.colaborador_id) s
    left join auth.users a on a.id = s.conta
    left join public.acesso_usuario d on coalesce(d.auth_user_id, d.user_id) = s.conta
    left join public.acesso_login_pedidos p on p.conta = s.conta and p.atendido_em is null
   where u.colaborador_id is not null and s.motivo <> 'pessoa_inativa' and (s.motivo = 'ja_ligada') = p_ligadas
  union all
  select null, null, null, 'login_sem_pessoa', p.conta, a.email::text, null, p.recado, p.pedido_em
    from public.acesso_login_pedidos p
    join auth.users a on a.id = p.conta
   where not p_ligadas and p.atendido_em is null
     and not exists (select 1 from public.acesso_usuario u where coalesce(u.auth_user_id, u.user_id) = p.conta)
     and not exists (select 1 from public.acesso_usuario u where u.ativo and coalesce(u.auth_user_id, u.user_id) is null
                       and lower(btrim(u.email)) = lower(btrim(a.email)));
end;
$$;

-- Quem entrou e nao foi reconhecido pede. Pedir de novo so atualiza o recado.
create or replace function public.acesso_login_pedir(p_recado text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'sem_login' using errcode = '42501';
  end if;
  if exists (select 1 from public.acesso_usuario u where coalesce(u.auth_user_id, u.user_id) = auth.uid()) then
    return 'ja_ligada';
  end if;
  insert into public.acesso_login_pedidos (conta, recado) values (auth.uid(), left(nullif(btrim(p_recado), ''), 500))
  on conflict (conta) do update set recado = excluded.recado, pedido_em = now(), atendido_em = null, atendido_por = null;
  return 'pedido';
end;
$$;

-- O administrador liga: pode ser com e-mail diferente, por isso diz quem pediu. Nunca a si mesmo.
create or replace function public.acesso_login_ligar(p_colaborador uuid, p_conta uuid, p_pedido_por text, p_motivo text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  n public.acesso_usuario%rowtype;
  d public.acesso_usuario%rowtype;
begin
  perform public.acesso_login_exigir_admin();
  if p_conta = auth.uid() or p_colaborador = public.acesso_meu_colaborador_id() then
    raise exception 'nao_ligue_a_si_mesmo' using errcode = '42501';
  end if;
  if nullif(btrim(coalesce(p_pedido_por, '')), '') is null then
    raise exception 'diga_quem_pediu' using errcode = '22023';
  end if;
  select * into n from public.acesso_usuario where colaborador_id = p_colaborador for update;
  if not found or not n.ativo then
    raise exception 'pessoa_inativa' using errcode = '22023';
  end if;
  if coalesce(n.auth_user_id, n.user_id) is not null then
    raise exception 'pessoa_ja_tem_login' using errcode = '22023';
  end if;
  if not public.acesso_login_vale(p_conta) then
    raise exception 'login_nao_confirmado' using errcode = '22023';
  end if;
  select * into d from public.acesso_usuario where coalesce(auth_user_id, user_id) = p_conta for update;
  if found and (d.ativo or d.situacao is distinct from 'desligado') then
    raise exception 'login_de_outra_pessoa' using errcode = '22023';
  end if;
  perform public.acesso_login_gravar(p_colaborador, p_conta, left(btrim(p_pedido_por), 200), left(p_motivo, 500), 'app');
end;
$$;

create or replace function public.acesso_login_desligar(p_colaborador uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conta uuid;
begin
  perform public.acesso_login_exigir_admin();
  if p_colaborador = public.acesso_meu_colaborador_id() then
    raise exception 'nao_desligue_a_si_mesmo' using errcode = '42501';
  end if;
  if nullif(btrim(coalesce(p_motivo, '')), '') is null then
    raise exception 'diga_o_motivo' using errcode = '22023';
  end if;
  select coalesce(auth_user_id, user_id) into v_conta from public.acesso_usuario where colaborador_id = p_colaborador for update;
  if v_conta is null then
    raise exception 'pessoa_sem_login' using errcode = '22023';
  end if;
  update public.acesso_usuario set auth_user_id = null, user_id = null, atualizado_em = now() where colaborador_id = p_colaborador;
  perform public.acesso_auditar('acesso_login', p_colaborador::text, 'desligou', null,
    jsonb_build_object('colaborador_id', p_colaborador, 'conta', v_conta), jsonb_build_object('motivo', left(btrim(p_motivo), 500)), 'app');
end;
$$;

-- Ligar o automatico neste sistema: so o sistema (service_role), dizendo quem conferiu que o
-- cadastro de login e fechado. Com cadastro aberto, quem criasse um login com o e-mail de outra
-- pessoa herdaria os papeis dela.
create or replace function public.acesso_login_configurar(p_automatico boolean, p_dominios text[], p_cadastro_fechado_visto_por text, p_por text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_antes jsonb;
begin
  if nullif(btrim(coalesce(p_por, '')), '') is null then
    raise exception 'diga_quem_mudou' using errcode = '22023';
  end if;
  select to_jsonb(c) into v_antes from public.acesso_login_config c where unica for update;
  update public.acesso_login_config
     set automatico = p_automatico, mudou_em = now(), mudou_por = btrim(p_por),
         dominios = (select coalesce(array_agg(distinct lower(btrim(d))), '{}') from unnest(p_dominios) d where btrim(d) <> ''),
         cadastro_fechado_visto_por = nullif(btrim(p_cadastro_fechado_visto_por), '')
   where unica;
  perform public.acesso_auditar('acesso_login', 'config', 'configurou', null, v_antes,
    (select to_jsonb(c) from public.acesso_login_config c where unica), 'sistema');
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array['acesso_login_situacao(uuid)', 'acesso_login_vale(uuid)', 'acesso_login_gravar(uuid,uuid,text,text,text)',
                           'acesso_ligar_login(uuid)', 'acesso_ligar_logins(int)', 'acesso_login_virou_administrador()', 'acesso_login_configurar(boolean,text[],text,text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['acesso_login_exigir_admin()', 'acesso_login_pendencias(boolean)', 'acesso_login_pedir(text)',
                           'acesso_login_ligar(uuid,uuid,text,text)', 'acesso_login_desligar(uuid,text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end
$$;
grant execute on function public.acesso_ligar_logins(int) to service_role;
grant execute on function public.acesso_login_configurar(boolean, text[], text, text) to service_role;

-- -----------------------------------------------------------------------------
-- 4. Verificacao (o teste do kit roda estas linhas; falha = migration quebrada)
-- -----------------------------------------------------------------------------
do $$
declare
  v_definidoras int;
begin
  select count(*) into v_definidoras
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.prosecdef
     and p.proname like 'acesso\_%'
     and (p.proconfig is null or not exists (
           select 1 from unnest(p.proconfig) c where c like 'search_path=%'));
  if v_definidoras > 0 then
    raise exception 'ERRO acesso_funcoes_sem_search_path: % funcao(oes) SECURITY DEFINER sem search_path', v_definidoras;
  end if;
end
$$;

-- -----------------------------------------------------------------------------
-- Ajustes do proprio sistema (0.23.4). Quem muda uma funcao, visao ou regra do kit guarda a mudanca em
-- `public.promo_kit_ajustes_do_sistema()`; cada modelo a chama no fim, e subir de versao nao a desfaz.
-- O kit nunca cria essa funcao. Ela roda com quem aplica a migration, nunca com o app.
-- -----------------------------------------------------------------------------
do $$ begin
  if to_regprocedure('public.promo_kit_ajustes_do_sistema()') is not null then
    revoke all on function public.promo_kit_ajustes_do_sistema() from public, anon, authenticated, service_role;
    perform public.promo_kit_ajustes_do_sistema();
  end if;
end $$;
