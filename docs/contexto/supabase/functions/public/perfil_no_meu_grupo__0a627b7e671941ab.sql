CREATE OR REPLACE FUNCTION public.perfil_no_meu_grupo(_tenant_id uuid, _org_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT public.tenant_in_my_group(_tenant_id)
      OR (_org_id IS NOT NULL AND _org_id = public.get_user_grupo_id())
      OR (_tenant_id IS NULL AND _org_id IS NULL);
$function$
