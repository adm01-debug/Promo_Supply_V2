CREATE OR REPLACE FUNCTION public.ocorrencias_abertas_do_pedido(p_pedido_id uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT count(*)::integer
    FROM public.pedido_ocorrencias o
   WHERE o.pedido_id = p_pedido_id
     AND o.resolvida_em IS NULL;
$function$
