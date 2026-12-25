-- Reversao de 20270108090000_promo_acessos_gancho_permissao.sql
--
-- Devolve `tarefas_pode` e `tarefas_pode_configurar` ao corpo anterior (sem o
-- gancho do promo-acessos) e remove delegacao, auditoria e funcoes de permissao.
--
-- Os dois corpos abaixo sao os da 20261221100000_promo_tarefas_modelo.sql,
-- copiados sem alteracao. Reverter NAO quebra a tarefa: o criterio por
-- `chefe_id` volta a ser o unico, exatamente como era antes desta migration.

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
  v_eu uuid := public.tarefas_meu_colaborador_id();
  v_meu_dep text;
begin
  if v_eu is null then
    return false;                                   -- sem login, inativo ou vencido
  end if;
  if p_acao not in ('ler', 'editar', 'comentar') then
    return false;                                   -- outras ações nascem com o promo-acessos
  end if;
  if p_responsavel_id = v_eu or p_criado_por_id = v_eu then
    return true;                                    -- nível P
  end if;
  if p_responsavel_id is not null and exists (
       select 1 from public.acesso_usuario r
        where r.colaborador_id = p_responsavel_id and r.chefe_id = v_eu) then
    return true;                                    -- chefe imediato do responsável
  end if;
  if p_responsavel_id is null and p_time_id is not null then
    select u.departamento_id into v_meu_dep from public.acesso_usuario u where u.colaborador_id = v_eu;
    return v_meu_dep is not null and v_meu_dep = p_time_id;  -- fila sem dono do meu time
  end if;
  return false;
end;
$$;

create or replace function public.tarefas_pode_configurar(p_time_id text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_eu uuid := public.tarefas_meu_colaborador_id();
  v_papeis text[];
begin
  if v_eu is null or p_time_id is null then
    return false;                                   -- sem login, inativo, vencido ou sem time
  end if;
  -- Coordenador do time: chefia ao menos uma pessoa lotada nesse departamento.
  if exists (
       select 1
         from public.acesso_usuario u
        where u.chefe_id = v_eu
          and u.departamento_id = p_time_id) then
    return true;
  end if;
  -- Papel administrativo, se o dono tiver ligado algum.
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

drop function if exists public.acesso_auditar(text, text, text, uuid, jsonb, jsonb, text, uuid);
drop function if exists public.acesso_pode(text, text, uuid, text, text, text);
drop function if exists public.acesso_tem_papel(text, text);
drop function if exists public.acesso_meus_papeis(text);
drop function if exists public.acesso_chefe_id(text);
drop function if exists public.acesso_minha_conta_id();
drop function if exists public.acesso_meu_colaborador_id();
drop table if exists public.acesso_auditoria;
drop table if exists public.acesso_delegacao;