CREATE OR REPLACE FUNCTION public.numero_do_aviso(p_texto text)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select case when btrim(p_texto) ~ '^[0-9]+(\.[0-9]+)?$' then btrim(p_texto)::numeric end;
$function$
