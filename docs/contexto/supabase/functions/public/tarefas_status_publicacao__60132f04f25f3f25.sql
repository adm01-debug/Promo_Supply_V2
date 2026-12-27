CREATE OR REPLACE FUNCTION public.tarefas_status_publicacao(p_retorno text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select case
    when p_retorno is null then 'sem_destino'
    when p_retorno = 'sem_destino_ativo' then 'sem_destino'
    else 'ok'
  end
$function$
