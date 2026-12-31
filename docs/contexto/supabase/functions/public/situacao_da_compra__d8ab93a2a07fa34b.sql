CREATE OR REPLACE FUNCTION public.situacao_da_compra(p_pedido_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
           'quantidade_total', public.quantidade_da_compra(p.id), 'quantidade_aprovada', t.aprovada, 'triagens', t.avisos,
           'saldo_retido_por', public.saldo_retido_por(p.id), 'encerrada_em', p.encerrada_em,
           'encerramento_motivo', p.encerramento_motivo, 'quantidade_final', p.quantidade_final, 'valor_devido', p.valor_devido,
           'aguarda_aprovacao_de', public.aceitas_sem_aprovacao(p.id),
           'ha_pecas_nao_aprovadas', coalesce(p.quantidade_base, t.aprovada) < public.quantidade_da_compra(p.id),
           'pode_encerrar', p.encerrada_em is null and p.status in ('aprovado', 'enviado', 'em_transito', 'entregue', 'parcial')
             and public.ocorrencias_abertas_do_pedido(p.id) = 0 and public.saldo_retido_por(p.id) is not null
             and not t.repetida and not (t.avisos = 0 and p.status in ('entregue', 'parcial'))
             and (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'buyer') or public.has_role(auth.uid(), 'coordinator')))
    from public.pedidos p cross join lateral public.triagem_somada(p.id) t
   where p.id = p_pedido_id
     and (public.has_role(auth.uid(), 'admin') or (public.tenant_in_my_group(p.tenant_id)
          and (public.has_role(auth.uid(), 'buyer') or public.has_role(auth.uid(), 'coordinator') or public.has_role(auth.uid(), 'finance'))));
$function$
