CREATE OR REPLACE FUNCTION public.registrar_cotacao_solicitada(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_orc text := p_ids ->> 'gifts_orcamento_id';
  v_item text := p_ids ->> 'gifts_item_id';
  v_rev integer := (p_dados ->> 'revisao')::integer;
  v_grav jsonb := case when jsonb_typeof(p_dados -> 'gravacao') = 'object' then p_dados -> 'gravacao' end;
  v_como text;
  v_tenant uuid;
  v_atual integer;
  v_antigo public.pedidos_de_cotacao;
  v_novo public.pedidos_de_cotacao;
  v_ret jsonb;
begin
  -- Dois avisos do mesmo item nao se atropelam.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('cotacao:' || v_orc || ':' || v_item, 0));

  -- Ja carimbado: o gatilho da evento_inbox entrega ao motor toda linha sem carimbo.
  insert into public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados, processado_em)
  values (p_evento_id, 'cotacao.solicitada', p_origem, p_ocorrido_em, p_ids, p_dados, now())
  on conflict (evento_id) do nothing;

  select max(revisao) into v_atual from public.pedidos_de_cotacao
   where gifts_orcamento_id = v_orc and gifts_item_id = v_item;
  if v_atual >= v_rev then
    return jsonb_build_object('repetido', true, 'revisao_atual', v_atual);
  end if;

  select ut.tenant_id into v_tenant from public.user_tenants ut
   where ut.is_default order by ut.joined_at limit 1;
  if v_tenant is null then
    raise exception 'sem_empresa: nenhuma empresa padrao no Supply' using errcode = 'P0002';
  end if;

  for v_antigo in
    update public.pedidos_de_cotacao set status = 'substituido', motivo = 'revisao ' || v_rev
     where gifts_orcamento_id = v_orc and gifts_item_id = v_item and status = 'aberto' returning *
  loop
    perform public.pedido_de_cotacao_fechar_tarefa(v_antigo, 'O vendedor mudou o pedido: vale a revisão ' || v_rev || '.');
  end loop;

  insert into public.pedidos_de_cotacao (
    tenant_id, gifts_orcamento_id, gifts_item_id, revisao, orcamento_numero, descricao, quantidade,
    gravacao, observacao, foto_ref, responder_ate, vendedor_dp_colaborador_id, singu_fornecedor_sugerido_id
  ) values (
    v_tenant, v_orc, v_item, v_rev, p_dados ->> 'orcamento_numero', btrim(p_dados ->> 'descricao'),
    (p_dados ->> 'quantidade')::numeric, v_grav, nullif(btrim(p_dados ->> 'observacao'), ''),
    nullif(btrim(p_dados ->> 'foto_ref'), ''), (p_dados ->> 'responder_ate')::timestamptz,
    p_ids ->> 'dp_colaborador_id', p_ids ->> 'singu_fornecedor_id'
  ) returning * into v_novo;

  v_como := case when v_grav is null then 'Peça lisa.'
                 else 'Peça gravada: ' || coalesce(nullif(concat_ws(', ', v_grav ->> 'tecnica', v_grav ->> 'local',
                        case when v_grav ? 'cores' then (v_grav ->> 'cores') || ' cor(es)' end), ''), 'ver o orçamento') || '.' end;
  v_ret := public.supply_processar_evento_tarefas(p_evento_id, 'cotacao.solicitada', p_origem,
    p_dados || jsonb_build_object('gifts_orcamento_id', v_orc, 'gifts_item_id', v_item, 'revisao', v_rev,
                                  'descricao', v_novo.descricao, 'como_vem', v_como));
  -- Sem tarefa ninguem em Compras saberia: desfaz tudo e o Gifts manda de novo.
  if v_ret ? 'erro' or coalesce(jsonb_array_length(v_ret -> 'criadas'), 0) = 0 then
    raise exception 'tarefa_nao_criada: %', coalesce(v_ret ->> 'erro', 'a regra de Compras está desligada');
  end if;

  -- O cliente espera antes das 8 horas uteis: vale o que vencer primeiro.
  if v_novo.responder_ate > now() then
    update public.tarefas set prazo = v_novo.responder_ate
     where origem_evento_id = p_evento_id and prazo > v_novo.responder_ate;
  end if;

  return jsonb_build_object('repetido', false, 'pedido_id', v_novo.id, 'revisao_atual', v_rev,
                            'tarefas_criadas', coalesce(jsonb_array_length(v_ret -> 'criadas'), 0));
end;
$function$
