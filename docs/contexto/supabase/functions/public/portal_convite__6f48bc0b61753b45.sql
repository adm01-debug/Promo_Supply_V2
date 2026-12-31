CREATE OR REPLACE FUNCTION public.portal_convite(p_invitation_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_id uuid;
BEGIN
  SELECT i.id INTO v_id
    FROM public.sourcing_invitations i
    JOIN public.sourcing_events e ON e.id = i.event_id AND e.tenant_id = i.tenant_id
   WHERE i.id = p_invitation_id
     AND e.status <> 'draft' AND e.type <> 'auction'
     AND EXISTS (SELECT 1 FROM public.fornecedor_usuarios fu
                  WHERE fu.user_id = auth.uid() AND fu.ativo
                    AND fu.fornecedor_id = i.fornecedor_id AND fu.tenant_id = i.tenant_id);
  IF v_id IS NULL THEN
    RETURN NULL;
  END IF;

  UPDATE public.sourcing_invitations
     SET viewed_at = coalesce(viewed_at, now()),
         status = CASE WHEN status = 'pending' THEN 'viewed'::public.invitation_status ELSE status END
   WHERE id = v_id AND (viewed_at IS NULL OR status = 'pending');

  RETURN (
    SELECT jsonb_build_object(
      'id', i.id,
      'status', i.status,
      'convidado_em', i.invited_at,
      'empresa', coalesce(t.nome_fantasia, t.razao_social, t.name),
      'fornecedor', coalesce(f.nome_fantasia, f.razao_social),
      'evento', jsonb_build_object(
        'numero', e.numero,
        'titulo', e.title,
        'descricao', e.description,
        'tipo', e.type,
        'status', e.status,
        'moeda', e.currency,
        'inicia_em', e.starts_at,
        'encerra_em', e.closes_at
      ),
      'lotes', (
        SELECT coalesce(jsonb_agg(jsonb_build_object(
                 'id', l.id,
                 'ordem', l.ordem,
                 'codigo', l.codigo,
                 'nome', l.nome,
                 'descricao', l.descricao,
                 'quantidade', l.quantidade,
                 'unidade', l.unidade,
                 'especificacoes', l.especificacoes
               ) ORDER BY l.ordem, l.id), '[]'::jsonb)
          FROM public.sourcing_event_lots l
         WHERE l.event_id = e.id
      ),
      'perguntas', (
        SELECT coalesce(jsonb_agg(jsonb_build_object(
                 'id', q.id,
                 'ordem', q.ordem,
                 'tipo', q.type,
                 'pergunta', q.pergunta,
                 'ajuda', q.ajuda,
                 'obrigatoria', q.obrigatoria,
                 'opcoes', q.opcoes
               ) ORDER BY q.ordem, q.id), '[]'::jsonb)
          FROM public.sourcing_event_questions q
         WHERE q.event_id = e.id
      ),
      'proposta', (
        SELECT jsonb_build_object(
                 'enviada_em', coalesce(r.submitted_at, r.created_at),
                 'total', r.total_preco,
                 'itens', (
                   SELECT coalesce(jsonb_agg(jsonb_build_object(
                            'lot_id', ri.lot_id,
                            'preco_unitario', ri.preco_unitario,
                            'preco_total', ri.preco_total,
                            'prazo_dias', ri.prazo_dias,
                            'validade_dias', ri.validade_dias,
                            'marca', ri.marca,
                            'modelo', ri.modelo
                          )), '[]'::jsonb)
                     FROM public.sourcing_response_items ri
                    WHERE ri.response_id = r.id
                 )
               )
          FROM public.sourcing_responses r
         WHERE r.event_id = i.event_id AND r.fornecedor_id = i.fornecedor_id
           AND r.tenant_id = i.tenant_id
         ORDER BY r.created_at DESC
         LIMIT 1
      )
    )
    FROM public.sourcing_invitations i
    JOIN public.sourcing_events e ON e.id = i.event_id
    JOIN public.fornecedores f ON f.id = i.fornecedor_id
    JOIN public.tenants t ON t.id = i.tenant_id
   WHERE i.id = v_id
  );
END;
$function$
