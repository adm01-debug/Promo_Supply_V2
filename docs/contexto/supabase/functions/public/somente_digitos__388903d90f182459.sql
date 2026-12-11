CREATE OR REPLACE FUNCTION public.somente_digitos(p_valor text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT nullif(regexp_replace(coalesce(p_valor, ''), '[^0-9]', '', 'g'), '')
$function$
