CREATE OR REPLACE FUNCTION public.alcada_destino_por_papel(p_papel text)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select ur.user_id
    from public.user_roles ur
    join public.profiles p on p.id = ur.user_id
   where ur.role::text = p_papel
   order by ur.created_at asc nulls last, ur.user_id asc
   limit 1
$function$
