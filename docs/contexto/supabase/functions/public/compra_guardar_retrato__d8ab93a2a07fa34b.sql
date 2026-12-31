CREATE OR REPLACE FUNCTION public.compra_guardar_retrato(p_pedido_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_papel text := coalesce(current_setting('request.jwt.claim.role', true), '');
begin
  perform set_config('request.jwt.claim.role', 'service_role', true);
  update public.pedidos set compra_retrato = public.dados_da_compra(p_pedido_id)
   where id = p_pedido_id and compra_retrato is null and public.quantidade_da_compra(p_pedido_id) is not null;
  perform public.compra_recalcular(p_pedido_id);
  perform set_config('request.jwt.claim.role', v_papel, true);
end;
$function$
