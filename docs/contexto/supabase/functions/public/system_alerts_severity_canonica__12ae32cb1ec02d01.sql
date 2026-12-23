CREATE OR REPLACE FUNCTION public.system_alerts_severity_canonica()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NEW.severity IS NOT NULL THEN
    NEW.severity := upper(btrim(NEW.severity));
  END IF;
  RETURN NEW;
END;
$function$
