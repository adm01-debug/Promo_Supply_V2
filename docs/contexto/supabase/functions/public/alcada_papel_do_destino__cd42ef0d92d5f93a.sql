CREATE OR REPLACE FUNCTION public.alcada_papel_do_destino(p_min numeric, p_max numeric)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case
           when p_min is null or p_max is null then null
           when p_min >= 2500.01 and p_max <= 10000 then 'diretor'
           when p_min > 10000 and p_max <= 50000 then 'finance'
         end
$function$
