CREATE OR REPLACE FUNCTION public.xbz_watchdog_resolve_por_tenant()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.last_synced_at IS NULL
     OR NEW.last_synced_at <= coalesce(OLD.last_synced_at, '-infinity'::timestamptz)
     OR NEW.last_synced_at < now() - interval '2 hours' THEN
    RETURN NEW;
  END IF;

  UPDATE public.system_alerts a
  SET resolved_at = now(),
      metadata = coalesce(a.metadata, '{}'::jsonb)
        || jsonb_build_object('auto_resolved_at', now(), 'tenant_sincronizada', NEW.tenant_id)
  WHERE a.alert_type = 'xbz_sync_stalled'
    AND a.resolved_at IS NULL
    AND NOT EXISTS (
      SELECT 1
      FROM public.xbz_credentials c
      WHERE c.deleted_at IS NULL
        AND coalesce(c.is_active, true)
        AND c.tenant_id <> NEW.tenant_id
        AND NOT EXISTS (
          SELECT 1 FROM public.xbz_pedidos p
          WHERE p.tenant_id = c.tenant_id
            AND p.last_synced_at > now() - interval '2 hours'
        )
    );

  RETURN NEW;
END;
$function$
