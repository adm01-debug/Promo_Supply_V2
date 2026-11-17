CREATE OR REPLACE FUNCTION public.cleanup_old_audit_logs()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_deleted INTEGER;
BEGIN
  -- Retém 365 dias; audit crítico é backup separado (retenção legal 5 anos).
  WITH deleted AS (
    DELETE FROM public.audit_logs
     WHERE created_at < NOW() - INTERVAL '365 days'
       AND action_type NOT IN ('delete','role_change','permission_grant','permission_revoke')
    RETURNING 1
  )
  SELECT COUNT(*) INTO v_deleted FROM deleted;
  RETURN v_deleted;
END;
$function$
