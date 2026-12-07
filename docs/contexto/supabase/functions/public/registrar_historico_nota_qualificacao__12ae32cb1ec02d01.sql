CREATE OR REPLACE FUNCTION public.registrar_historico_nota_qualificacao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_acao text;
BEGIN
  IF TG_OP = 'INSERT'
     OR OLD.qualification_status IS DISTINCT FROM NEW.qualification_status THEN
    v_acao := CASE NEW.qualification_status
      WHEN 'qualified' THEN 'qualified'
      WHEN 'disqualified' THEN 'disqualified'
      ELSE 'score_updated'
    END;

    INSERT INTO public.qualification_history
      (fornecedor_id, action_type, description, old_value, new_value, performed_by, created_at)
    VALUES (
      NEW.fornecedor_id,
      v_acao,
      CASE WHEN TG_OP = 'INSERT'
        THEN 'Qualificacao calculada pela primeira vez (nota ' || round(NEW.overall_score, 1) || ')'
        ELSE 'Status de qualificacao alterado (nota ' || round(NEW.overall_score, 1) || ')'
      END,
      CASE WHEN TG_OP = 'UPDATE' THEN OLD.qualification_status END,
      NEW.qualification_status,
      auth.uid(),
      clock_timestamp()
    );
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.blocked_at IS DISTINCT FROM NEW.blocked_at THEN
    IF NEW.blocked_at IS NOT NULL THEN
      INSERT INTO public.qualification_history
        (fornecedor_id, action_type, description, old_value, new_value, performed_by, created_at)
      VALUES (
        NEW.fornecedor_id,
        'disqualified',
        'Fornecedor bloqueado: ' || COALESCE(NEW.blocked_reason, 'sem motivo informado'),
        OLD.qualification_status,
        'blocked',
        COALESCE(NEW.blocked_by, auth.uid()),
        clock_timestamp()
      );
    ELSE
      INSERT INTO public.qualification_history
        (fornecedor_id, action_type, description, old_value, new_value, performed_by, created_at)
      VALUES (
        NEW.fornecedor_id,
        'review',
        'Bloqueio removido' || COALESCE(' (motivo anterior: ' || OLD.blocked_reason || ')', ''),
        'blocked',
        NEW.qualification_status,
        auth.uid(),
        clock_timestamp()
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$function$
