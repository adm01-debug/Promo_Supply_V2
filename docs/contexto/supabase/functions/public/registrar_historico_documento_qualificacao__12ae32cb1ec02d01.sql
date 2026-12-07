CREATE OR REPLACE FUNCTION public.registrar_historico_documento_qualificacao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.qualification_history
    (fornecedor_id, action_type, description, old_value, new_value, performed_by, created_at)
  VALUES (
    NEW.fornecedor_id,
    CASE NEW.status
      WHEN 'approved' THEN 'document_approved'
      WHEN 'rejected' THEN 'document_rejected'
      ELSE 'review'
    END,
    CASE NEW.status
      WHEN 'approved' THEN 'Documento aprovado: ' || NEW.file_name
      WHEN 'rejected' THEN 'Documento rejeitado: ' || NEW.file_name
                           || COALESCE(' (' || NULLIF(btrim(NEW.rejection_reason), '') || ')', '')
      ELSE 'Documento voltou para ' || NEW.status || ': ' || NEW.file_name
    END,
    OLD.status,
    NEW.status,
    auth.uid(),
    clock_timestamp()
  );

  RETURN NEW;
END;
$function$
