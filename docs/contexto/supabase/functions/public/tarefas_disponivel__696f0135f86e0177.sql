CREATE OR REPLACE FUNCTION public.tarefas_disponivel(p_colaborador_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce((
    select u.ativo and (u.valido_ate is null or u.valido_ate > now())
           and coalesce(u.situacao, 'ativo') not in ('ferias', 'afastado', 'desligado')
           and not exists (select 1 from public.tarefa_ferias f
                            where f.colaborador_id = p_colaborador_id and f.situacao = 'marcada'
                              and (now() at time zone 'America/Sao_Paulo')::date between f.inicio and f.fim)
      from public.acesso_usuario u
       where coalesce(u.dp_colaborador_id, u.colaborador_id) = p_colaborador_id), false)
$function$
