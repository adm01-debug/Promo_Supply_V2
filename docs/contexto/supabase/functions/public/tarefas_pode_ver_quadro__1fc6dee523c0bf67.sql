CREATE OR REPLACE FUNCTION public.tarefas_pode_ver_quadro(p_quadro_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select public.tarefas_meu_colaborador_id() is not null and exists (
    select 1
      from public.tarefa_quadros q
     where q.id = p_quadro_id
       and (public.acesso_tem_papel('*', 'tarefa') or public.acesso_tem_papel('admin', 'tarefa')
            or exists (
              select 1
                from public.acesso_usuario u
               where (u.colaborador_id = public.tarefas_meu_colaborador_id()
                      or exists (select 1 from public.acesso_delegacao d
                                  where d.para_colaborador = public.tarefas_meu_colaborador_id()
                                    and d.de_colaborador = u.colaborador_id
                                    and d.revogada_em is null
                                    and now() between d.inicio and d.fim))
                 and case q.tipo
                       when 'cargo'        then u.cargo_id is not null and u.cargo_id = q.cargo_id
                       when 'departamento' then u.departamento_id is not null and u.departamento_id = q.departamento_id
                       else u.departamento_id is not null and u.departamento_id = q.time_id
                     end)))
$function$
