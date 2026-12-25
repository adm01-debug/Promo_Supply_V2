CREATE OR REPLACE FUNCTION public.tarefas_pode_configurar(p_time_id text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
