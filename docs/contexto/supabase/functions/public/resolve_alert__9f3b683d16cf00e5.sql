CREATE OR REPLACE FUNCTION public.resolve_alert(_alert_id uuid, _note text DEFAULT NULL::text)
 RETURNS system_alerts
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _row public.system_alerts;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'auth required';
  END IF;

  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'admin role required';
  END IF;

  -- Mesmo escopo da policy "Admins update system alerts": alerta do proprio grupo
  -- ou alerta global (tenant_id IS NULL). De outro grupo cai em "not found", sem
  -- confirmar que o alerta existe.
  UPDATE public.system_alerts
     SET resolved_at = now(),
         resolved_by = auth.uid(),
         metadata = COALESCE(metadata, '{}'::jsonb)
                    || jsonb_build_object(
                         'resolution_note', _note,
                         'resolved_by_email',
                           (SELECT email FROM auth.users WHERE id = auth.uid())
                       )
   WHERE id = _alert_id
     AND resolved_at IS NULL
     AND (tenant_id IS NULL OR public.tenant_in_my_group(tenant_id))
  RETURNING * INTO _row;

  IF _row.id IS NULL THEN
    RAISE EXCEPTION 'alert not found or already resolved';
  END IF;

  -- Trilha em public.security_logs. Best-effort: falha aqui nao desfaz a resolucao.
  BEGIN
    PERFORM public.log_security_event(
      auth.uid(),
      'alert_resolved',
      'Alerta ' || COALESCE(_row.alert_type, '(sem tipo)') || ' resolvido manualmente',
      NULL,
      NULL,
      jsonb_build_object(
        'alert_id',   _alert_id,
        'alert_type', _row.alert_type,
        'severity',   _row.severity,
        'tenant_id',  _row.tenant_id,
        'note',       _note
      ),
      'info'
    );
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN _row;
END;
$function$
