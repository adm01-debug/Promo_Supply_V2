CREATE OR REPLACE FUNCTION public.alcada_papel_da_faixa(p_min numeric, p_max numeric)
 RETURNS app_role
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case
           when p_min is null or p_max is null then null
           when p_min >= 0 and p_max <= 2500 then null -- passa sozinha
           when p_min >= 2500.01 and p_max <= 10000 then 'coordinator'::public.app_role
           when p_min > 10000 and p_max <= 50000 then 'coordinator'::public.app_role
           when p_min > 50000 then 'finance'::public.app_role
         end
$function$
