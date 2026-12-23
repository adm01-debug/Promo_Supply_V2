CREATE OR REPLACE FUNCTION public.xbz_watchdog_resolve_por_tenant_tenant()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.xbz_last_sync_at IS NULL
     OR NEW.xbz_last_sync_at <= coalesce(OLD.xbz_last_sync_at, '-infinity'::timestamptz)
     OR NEW.xbz_last_sync_at < now() - interval '2 hours' THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.system_alerts a
    WHERE a.alert_type = 'xbz_sync_stalled'
      AND a.resolved_at IS NULL
  ) THEN
    PERFORM public.xbz_sync_watchdog();
  END IF;

  RETURN NEW;
END;
$function$
