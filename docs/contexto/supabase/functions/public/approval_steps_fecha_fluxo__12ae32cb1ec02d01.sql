CREATE OR REPLACE FUNCTION public.approval_steps_fecha_fluxo()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.approval_workflows
     SET status = 'approved', updated_at = now()
   WHERE id = NEW.workflow_id
     AND status = 'pending'
     AND NOT EXISTS (SELECT 1 FROM public.approval_steps s
                      WHERE s.workflow_id = NEW.workflow_id
                        AND s.status NOT IN ('approved', 'skipped'));
  RETURN NULL;
END;
$function$
