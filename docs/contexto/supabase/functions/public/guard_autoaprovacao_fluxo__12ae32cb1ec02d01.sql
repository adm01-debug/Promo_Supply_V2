CREATE OR REPLACE FUNCTION public.guard_autoaprovacao_fluxo()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    -- Na exclusão da própria solicitação (cascata) ela já saiu, e o EXISTS não acha nada.
    IF EXISTS (SELECT 1 FROM public.solicitacoes s
                WHERE s.id = OLD.solicitacao_id AND s.solicitante_id = auth.uid()) THEN
      RAISE EXCEPTION 'autoaprovacao: quem criou a solicitação não pode apagar o fluxo de aprovação dela' USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'pending' THEN
      RAISE EXCEPTION 'approval_workflows: o fluxo nasce pendente' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.status IS DISTINCT FROM OLD.status
        AND EXISTS (SELECT 1 FROM public.solicitacoes s
                     WHERE s.id = OLD.solicitacao_id AND s.solicitante_id = auth.uid()) THEN
    RAISE EXCEPTION 'autoaprovacao: quem criou a solicitação não pode aprovar, rejeitar nem cancelar o fluxo dela' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$
