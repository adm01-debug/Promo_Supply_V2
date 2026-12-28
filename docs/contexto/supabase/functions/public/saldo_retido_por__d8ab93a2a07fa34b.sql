CREATE OR REPLACE FUNCTION public.saldo_retido_por(p_pedido_id uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case
    when public.ocorrencias_abertas_do_pedido(p.id) > 0 then 'ocorrencia_aberta'
    when t.avisos = 0 then 'sem_triagem'
    when p.status not in ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial') then 'ordem_nao_aprovada'
    when i.itens > 1 then 'conferir_quantidade'
    when t.repetida then 'triagem_repetida'
    when i.itens = 0 or t.aprovada < i.total then case when t.teve_reprovada then 'peca_reprovada' else 'quantidade_menor' end
  end
    from public.pedidos p
    cross join lateral public.triagem_somada(p.id) t
    cross join lateral (select count(*) itens, coalesce(sum(x.quantidade), 0) total
                          from public.pedido_itens x where x.pedido_id = p.id) i
   where p.id = p_pedido_id;
$function$
