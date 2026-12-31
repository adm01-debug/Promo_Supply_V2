CREATE OR REPLACE FUNCTION public.dados_da_compra(p_pedido_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(p.compra_retrato, jsonb_build_object('valor_total', p.valor_total, 'linhas', coalesce(
           (select jsonb_agg(jsonb_build_object('quantidade', i.quantidade, 'preco', i.valor_unitario) order by i.created_at, i.id)
              from public.pedido_itens i where i.pedido_id = p.id),
           jsonb_build_array(jsonb_build_object('quantidade', coalesce(c.quantidade, s.quantidade), 'preco', c.valor_unitario)))))
    from public.pedidos p
    left join public.cotacoes c on c.id = p.cotacao_id
    left join public.solicitacoes s on s.id = p.solicitacao_id
   where p.id = p_pedido_id;
$function$
