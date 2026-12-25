CREATE OR REPLACE FUNCTION public.tarefas_pode(p_acao text, p_responsavel_id uuid, p_criado_por_id uuid, p_time_id text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
