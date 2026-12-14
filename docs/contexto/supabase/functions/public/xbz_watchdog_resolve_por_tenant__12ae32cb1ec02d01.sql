CREATE OR REPLACE FUNCTION public.xbz_watchdog_resolve_por_tenant()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.system_alerts a
    WHERE a.alert_type = 'xbz_sync_stalled'
      AND a.resolved_at IS NULL
  ) THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
      FROM public.xbz_credentials c
     WHERE coalesce(c.is_active, true)
       AND c.tenant_id <> NEW.tenant_id
       AND NOT EXISTS (
         SELECT 1
           FROM public.xbz_pedidos p
           LEFT JOIN public.tenants t ON t.id = c.tenant_id
          WHERE p.tenant_id = c.tenant_id
            AND greatest(p.last_synced_at, t.xbz_last_sync_at) > now() - interval '2 hours'
       )
  ) THEN
    RETURN NEW;
  END IF;

  PERFORM public.xbz_sync_watchdog();
  RETURN NEW;
END;
$function$
