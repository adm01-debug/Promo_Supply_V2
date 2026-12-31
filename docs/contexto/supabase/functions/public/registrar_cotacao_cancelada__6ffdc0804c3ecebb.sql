CREATE OR REPLACE FUNCTION public.registrar_cotacao_cancelada(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_orc text := p_ids ->> 'gifts_orcamento_id';
  v_item text := p_ids ->> 'gifts_item_id';
  v_ultimo public.pedidos_de_cotacao;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('cotacao:' || v_orc || ':' || v_item, 0));
  select * into v_ultimo from public.pedidos_de_cotacao
   where gifts_orcamento_id = v_orc and gifts_item_id = v_item order by revisao desc limit 1;
  -- O cancelamento chegou antes do pedido, ou de uma revisao que ainda nao chegou: o
  -- emissor tenta de novo.
  if v_ultimo.id is null or (p_dados ->> 'revisao')::integer > v_ultimo.revisao then
    raise exception 'pedido_desconhecido: o pedido de cotacao ainda nao chegou' using errcode = 'P0002';
  end if;

  insert into public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados, processado_em)
  values (p_evento_id, 'cotacao.cancelada', p_origem, p_ocorrido_em, p_ids, p_dados, now())
  on conflict (evento_id) do nothing;

  -- Ja respondido, ja cancelado, ou cancelamento de revisao antiga: nada a fechar.
  if v_ultimo.status <> 'aberto' or (p_dados ->> 'revisao')::integer < v_ultimo.revisao then
    return jsonb_build_object('repetido', true, 'status', v_ultimo.status, 'revisao_atual', v_ultimo.revisao);
  end if;
  update public.pedidos_de_cotacao set status = 'cancelado', motivo = p_dados ->> 'motivo' where id = v_ultimo.id;
  perform public.pedido_de_cotacao_fechar_tarefa(v_ultimo, 'O Gifts cancelou o pedido: ' ||
    case p_dados ->> 'motivo' when 'item_removido' then 'item removido do orçamento'
      when 'orcamento_perdido' then 'orçamento perdido' when 'orcamento_vencido' then 'orçamento vencido'
      else p_dados ->> 'motivo' end || '.');
  return jsonb_build_object('repetido', false, 'status', 'cancelado', 'revisao_atual', v_ultimo.revisao);
end;
$function$
