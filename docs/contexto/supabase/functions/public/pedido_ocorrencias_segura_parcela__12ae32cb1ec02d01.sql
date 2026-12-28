CREATE OR REPLACE FUNCTION public.pedido_ocorrencias_segura_parcela()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.saldo_do_fabricado_atualizar(coalesce(NEW.pedido_id, OLD.pedido_id), false);
  RETURN NULL;
END;
$function$
