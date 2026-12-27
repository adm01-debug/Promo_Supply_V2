CREATE OR REPLACE FUNCTION public.acesso_colegas_do_time()
 RETURNS TABLE(colaborador_id uuid, email text, cargo_id text, departamento_id text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select u.colaborador_id, u.email, u.cargo_id, u.departamento_id
    from public.acesso_usuario u
   where u.ativo
     and u.time_id is not null
     and u.time_id = public.acesso_meu_time_id()
$function$
