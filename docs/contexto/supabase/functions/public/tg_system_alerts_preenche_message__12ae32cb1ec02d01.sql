CREATE OR REPLACE FUNCTION public.tg_system_alerts_preenche_message()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.message IS NULL OR btrim(NEW.message) = '' THEN
    NEW.message := coalesce(
      nullif(btrim(coalesce(NEW.description, '')), ''),
      nullif(btrim(coalesce(NEW.title, '')), ''),
      NEW.alert_type
    );
  END IF;
  RETURN NEW;
END;
$function$
