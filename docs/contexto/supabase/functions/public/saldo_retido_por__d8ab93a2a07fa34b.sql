CREATE OR REPLACE FUNCTION public.saldo_retido_por(p_pedido_id uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case
    when public.ocorrencias_abertas_do_pedido(p.id) > 0 then 'ocorrencia_aberta'
    when p.encerrada_em is null and public.pecas_devolvidas(p.id) > 0 then 'peca_devolvida'
    when p.encerrada_em is null and t.avisos = 0 then 'sem_triagem'
    when p.encerrada_em is null
      and p.status not in ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial') then 'ordem_nao_aprovada'
    when p.encerrada_em is null
      and (select count(*) from public.pedido_itens x where x.pedido_id = p.id) > 1 then 'conferir_quantidade'
    when t.repetida then 'triagem_repetida'
    when coalesce(t.aprovada < coalesce(p.quantidade_final, public.quantidade_da_compra(p.id)), true)
      then case when p.encerrada_em is null and public.aceitas_sem_aprovacao(p.id) > 0 then 'aguarda_estoque_aprovar'
                when t.teve_reprovada then 'peca_reprovada' else 'quantidade_menor' end
  end
    from public.pedidos p
    cross join lateral public.triagem_somada(p.id) t
   where p.id = p_pedido_id;
$function$
