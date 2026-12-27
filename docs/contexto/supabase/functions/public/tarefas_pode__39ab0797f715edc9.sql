CREATE OR REPLACE FUNCTION public.tarefas_pode(p_acao text, p_responsavel_id uuid, p_criado_por_id uuid, p_time_id text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_eu uuid := public.tarefas_meu_colaborador_id();
  v_meu_time text;
begin
  if v_eu is null then
    return false;                                   -- sem login, inativo ou vencido
  end if;
  if p_acao not in ('ler', 'editar', 'comentar') then
    return false;
  end if;
  if p_responsavel_id = v_eu or p_criado_por_id = v_eu then
    return true;
  end if;
  if public.acesso_pode('tarefa', p_acao, p_responsavel_id, p_time_id, 'tarefa', 'D') then
    return true;                                    -- administrador, ou delegacao ativa do responsavel
  end if;
  if p_responsavel_id is not null and exists (
       select 1 from public.acesso_usuario r
        where r.colaborador_id = p_responsavel_id and r.chefe_id = v_eu) then
    return true;                                    -- chefe imediato do responsavel
  end if;
  if p_responsavel_id is null and p_time_id is not null then
    select u.time_id into v_meu_time from public.acesso_usuario u where u.colaborador_id = v_eu;
    return v_meu_time is not null and v_meu_time = p_time_id;  -- fila sem dono do meu time
  end if;
  return false;
end;
$function$
