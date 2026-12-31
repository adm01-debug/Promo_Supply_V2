CREATE OR REPLACE FUNCTION public.ocorrencia_publicar_resolvida(p_ocorrencia_id uuid, p_sempre_com_valor boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_oc record;
begin
  select * into v_oc from public.pedido_ocorrencias o where o.id = p_ocorrencia_id;
  perform public.eventos_publicar(
    p_tipo => 'ocorrencia.resolvida', p_origem => 'supply',
    p_chave_unica => 'ocorrencia:' || v_oc.ocorrencia_id || ':resolvida'
      || case jsonb_array_length(v_oc.historico) when 0 then '' else ':r' || (jsonb_array_length(v_oc.historico) + 1) end,
    p_ids => jsonb_strip_nulls(jsonb_build_object('supply_pedido_compra_id', v_oc.pedido_id::text, 'champions_item_id', v_oc.champions_item_id,
      'champions_pedido_id', v_oc.champions_pedido_id, 'singu_fornecedor_id', v_oc.singu_fornecedor_id)),
    p_dados => jsonb_strip_nulls(jsonb_build_object('ocorrencia_id', v_oc.ocorrencia_id, 'resolvida_em', v_oc.resolvida_em, 'desfecho', v_oc.desfecho,
      'valor_abatimento', case when p_sempre_com_valor then coalesce(v_oc.valor_abatimento, 0) else v_oc.valor_abatimento end))
      -- A quantidade que o Estoki tinha informado ate aqui, nula se ele nao sabe: se a mais nova dele for outra, o Finance espera.
      || jsonb_build_object('quantidade_considerada', trim_scale(v_oc.quantidade_divergente)));
end;
$function$
