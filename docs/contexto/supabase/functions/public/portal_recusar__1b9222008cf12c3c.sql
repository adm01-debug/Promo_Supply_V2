CREATE OR REPLACE FUNCTION public.portal_recusar(p_invitation_id uuid, p_motivo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_convite record;
  v_motivo  text := nullif(btrim(p_motivo), '');
BEGIN
  SELECT i.id, i.event_id, i.fornecedor_id, i.status, e.status AS evento_status, e.closes_at
    INTO v_convite
    FROM public.sourcing_invitations i
    JOIN public.sourcing_events e ON e.id = i.event_id AND e.tenant_id = i.tenant_id
   WHERE i.id = p_invitation_id
     AND e.status <> 'draft' AND e.type <> 'auction'
     AND EXISTS (SELECT 1 FROM public.fornecedor_usuarios fu
                  WHERE fu.user_id = auth.uid() AND fu.ativo
                    AND fu.fornecedor_id = i.fornecedor_id AND fu.tenant_id = i.tenant_id)
     FOR UPDATE OF i FOR SHARE OF e;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Convite não encontrado ou não está mais disponível.';
  END IF;

  -- Repetir a recusa nao muda o motivo nem a data.
  IF v_convite.status = 'declined' THEN
    RETURN jsonb_build_object('status', 'declined');
  END IF;
  IF v_convite.status = 'submitted' OR EXISTS (
    SELECT 1 FROM public.sourcing_responses r
     WHERE r.event_id = v_convite.event_id AND r.fornecedor_id = v_convite.fornecedor_id
  ) THEN
    RAISE EXCEPTION 'Já existe uma proposta registrada para este processo. Para desistir, fale com o comprador.';
  END IF;
  IF v_convite.status = 'expired'
     OR v_convite.evento_status NOT IN ('published', 'in_progress') OR v_convite.closes_at <= now() THEN
    RAISE EXCEPTION 'Este processo não está mais recebendo respostas.';
  END IF;
  IF length(v_motivo) > 1000 THEN
    RAISE EXCEPTION 'O motivo passa de 1000 caracteres.';
  END IF;

  UPDATE public.sourcing_invitations
     SET status = 'declined', declined_at = now(), declined_reason = v_motivo,
         viewed_at = coalesce(viewed_at, now())
   WHERE id = v_convite.id;

  RETURN jsonb_build_object('status', 'declined');
END;
$function$
