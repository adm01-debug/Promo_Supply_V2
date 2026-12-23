CREATE OR REPLACE FUNCTION public.get_solicitacoes_compradores(p_ids uuid[])
 RETURNS TABLE(solicitacao_id uuid, comprador_id uuid, comprador_nome text, tenant_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT s.id,
         s.solicitante_id,
         p.full_name,
         s.tenant_id
  FROM public.solicitacoes s
  LEFT JOIN public.profiles p ON p.user_id = s.solicitante_id
  WHERE s.id = ANY(p_ids)
    AND public.tenant_in_my_group(s.tenant_id)
    AND s.organization_id = public.get_user_grupo_id();
$function$
