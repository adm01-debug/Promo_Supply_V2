CREATE OR REPLACE FUNCTION public.aceitas_sem_aprovacao(p_pedido_id uuid)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select trim_scale(coalesce(sum(greatest(g.pecas - g.aprovadas, 0)), 0)) from (
    select sum(d.pecas) pecas, max(d.aprovadas_no_lote) aprovadas
      from public.descontos_da_compra(p_pedido_id) d join public.pedido_ocorrencias o on o.id = d.ocorrencia
     where o.resolvida_em is not null and o.desfecho in ('abatimento', 'conserto_cobrado', 'aceito_sem_ajuste')
     group by case when d.ligada then d.ocorrencia end, d.ligada, d.lote) g;
$function$
