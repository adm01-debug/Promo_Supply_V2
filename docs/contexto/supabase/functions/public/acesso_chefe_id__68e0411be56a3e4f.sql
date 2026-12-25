CREATE OR REPLACE FUNCTION public.acesso_chefe_id(p_time_id text)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select u.chefe_id
    from public.acesso_usuario u
   where u.departamento_id = p_time_id
     and u.chefe_id is not null
     and u.ativo
   limit 1
$function$
