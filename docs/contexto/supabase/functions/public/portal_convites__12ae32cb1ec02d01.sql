CREATE OR REPLACE FUNCTION public.portal_convites()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'id', i.id,
           'status', i.status,
           'convidado_em', i.invited_at,
           'empresa', coalesce(t.nome_fantasia, t.razao_social, t.name),
           'fornecedor', coalesce(f.nome_fantasia, f.razao_social),
           'numero', e.numero,
           'titulo', e.title,
           'tipo', e.type,
           'evento_status', e.status,
           'encerra_em', e.closes_at
         ) ORDER BY e.closes_at DESC, i.id), '[]'::jsonb)
    FROM public.sourcing_invitations i
    JOIN public.sourcing_events e ON e.id = i.event_id AND e.tenant_id = i.tenant_id
    JOIN public.fornecedores f ON f.id = i.fornecedor_id
    JOIN public.tenants t ON t.id = i.tenant_id
   WHERE e.status <> 'draft' AND e.type <> 'auction'
     AND EXISTS (SELECT 1 FROM public.fornecedor_usuarios fu
                  WHERE fu.user_id = auth.uid() AND fu.ativo
                    AND fu.fornecedor_id = i.fornecedor_id AND fu.tenant_id = i.tenant_id)
$function$
