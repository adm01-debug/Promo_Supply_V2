CREATE OR REPLACE FUNCTION public.saldo_do_fabricado_atualizar(p_pedido_id uuid, p_aprovar boolean)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_n integer := 0;
  v_papel text := coalesce(current_setting('request.jwt.claim.role', true), '');
begin
  perform set_config('request.jwt.claim.role', 'service_role', true);
  if public.saldo_retido_por(p_pedido_id) is not null then
    update public.pagamentos set parcela_retida_em = now()
     where pedido_id = p_pedido_id and gatilho = 'triagem_aprovada' and parcela_retida_em is null;
  else
    update public.pagamentos set parcela_retida_em = null
     where pedido_id = p_pedido_id and parcela_retida_em is not null;
    if p_aprovar then
      update public.pagamentos set status = 'aprovado'
       where pedido_id = p_pedido_id and gatilho = 'triagem_aprovada' and status in ('pendente', 'atrasado');
      get diagnostics v_n = row_count;
    end if;
  end if;
  perform set_config('request.jwt.claim.role', v_papel, true);
  perform public.saldo_retido_tarefa(p_pedido_id);
  return v_n;
end;
$function$
