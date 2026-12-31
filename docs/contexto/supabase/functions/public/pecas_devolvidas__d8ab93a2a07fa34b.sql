CREATE OR REPLACE FUNCTION public.pecas_devolvidas(p_pedido_id uuid)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with ordem as (select q.total, coalesce(p.quantidade_base, least(t.aprovada, q.total)) base
                   from public.pedidos p cross join lateral public.triagem_somada(p.id) t,
                        lateral (select public.quantidade_da_compra(p.id) total) q where p.id = p_pedido_id),
  devolvidas as (select coalesce(sum(o.quantidade_divergente) filter (where not o.ja_reprovadas), 0) aprovadas,
                        coalesce(sum(o.quantidade_divergente) filter (where o.ja_reprovadas), 0) reprovadas
                   from public.pedido_ocorrencias o where o.pedido_id = p_pedido_id and o.desfecho = 'devolucao')
  select trim_scale(least(d.aprovadas + greatest(d.reprovadas - greatest(o.total - o.base, 0), 0), o.base)) from ordem o, devolvidas d;
$function$
