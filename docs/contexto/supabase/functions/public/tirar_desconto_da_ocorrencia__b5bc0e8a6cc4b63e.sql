CREATE OR REPLACE FUNCTION public.tirar_desconto_da_ocorrencia(p_ocorrencia_id uuid, p_motivo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_oc public.pedido_ocorrencias%rowtype;
  v_uid uuid := auth.uid();
  v_motivo text := left(btrim(coalesce(p_motivo, '')), 500);
begin
  perform 1 from public.pedidos p where p.id = (select o.pedido_id from public.pedido_ocorrencias o where o.id = p_ocorrencia_id) for update;
  select * into v_oc from public.pedido_ocorrencias o where o.id = p_ocorrencia_id for update;
  if v_uid is null or not found or not (public.has_role(v_uid, 'admin') or (public.tenant_in_my_group(v_oc.tenant_id)
       and (public.has_role(v_uid, 'buyer') or public.has_role(v_uid, 'coordinator')))) then
    raise exception 'sem_permissao: só Compras tira o desconto combinado com o fornecedor.' using errcode = '42501';
  end if;
  if v_oc.resolvida_em is null or coalesce(v_oc.desconto_combinado, v_oc.valor_abatimento, 0) = 0 then
    raise exception 'sem_desconto: esta ocorrência não tem desconto para tirar.' using errcode = '22023';
  end if;
  if v_oc.desfecho = 'devolucao' then
    raise exception 'desconto_por_quantidade: este desconto vem das peças devolvidas. Quem corrige a quantidade é o Estoque.' using errcode = '22023';
  end if;
  if length(v_motivo) < 5 then
    raise exception 'motivo_obrigatorio: escreva por que o desconto sai.' using errcode = '22023';
  end if;
  update public.pedido_ocorrencias o
     set historico = o.historico || public.ocorrencia_resolucao_atual(o), desconto_combinado = null, valor_abatimento = null, resolvida_em = public.ocorrencia_hora_da_resolucao(o), resolvida_por = v_uid,
         resolucao = v_motivo, desfecho = case when o.desfecho in ('abatimento', 'conserto_cobrado') then 'aceito_sem_ajuste' else o.desfecho end
   where o.id = v_oc.id;
  perform public.compra_recalcular(v_oc.pedido_id);
  perform public.saldo_do_fabricado_atualizar(v_oc.pedido_id, true);
  update public.system_alerts a set resolved_at = now()
   where a.resolved_at is null and a.alert_type in ('ocorrencia_desconto_mantido', 'ocorrencia_desconto_da_falta', 'compra_encerrada_confira_desconto') and a.metadata ->> 'ocorrencia_id' = v_oc.ocorrencia_id;
  perform public.ocorrencia_publicar_resolvida(v_oc.id, true);
  return jsonb_build_object('ocorrencia_id', v_oc.id, 'desconto_tirado', coalesce(v_oc.desconto_combinado, v_oc.valor_abatimento));
end;
$function$
