CREATE OR REPLACE FUNCTION public.quantidade_da_compra(p_pedido_id uuid)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select nullif(sum((l ->> 'quantidade')::numeric), 0) from jsonb_array_elements(public.dados_da_compra(p_pedido_id) -> 'linhas') l;
$function$
