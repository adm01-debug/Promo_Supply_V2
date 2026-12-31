CREATE OR REPLACE FUNCTION public.responder_pedido_de_cotacao(p_pedido_id uuid, p_resposta jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_ped public.pedidos_de_cotacao;
  v_dp text;
  v_forn record;
  v_cot_id uuid;
  v_cot_numero text;
  v_desfecho text;
  v_custo numeric := (p_resposta ->> 'custo_unitario')::numeric;
  v_qtd numeric := (p_resposta ->> 'quantidade_cotada')::numeric;
  v_prazo integer := (p_resposta ->> 'prazo_entrega_dias_uteis')::integer;
  v_validade date := (p_resposta ->> 'validade_ate')::date;
  v_motivo text := nullif(btrim(p_resposta ->> 'motivo'), '');
  v_ids jsonb;
  v_dados jsonb;
  v_envio text;
begin
  select * into v_ped from public.pedidos_de_cotacao where id = p_pedido_id for update;
  if v_uid is null or v_ped.id is null or not (
    public.tenant_in_my_group(v_ped.tenant_id)
    and (public.has_role(v_uid, 'admin') or public.has_role(v_uid, 'coordinator') or public.has_role(v_uid, 'buyer'))
  ) then
    raise exception 'sem_permissao: só Compras responde pedido de cotação' using errcode = '42501';
  end if;
  if v_ped.status <> 'aberto' then
    raise exception 'pedido_fechado: %', case v_ped.status
      when 'substituido' then 'o vendedor mudou o pedido; responda a revisão nova'
      when 'cancelado' then 'o pedido foi cancelado no orçamento'
      else 'este pedido já foi respondido' end using errcode = 'P0001';
  end if;
  select coalesce(a.dp_colaborador_id, a.colaborador_id)::text into v_dp
    from public.acesso_usuario a where a.auth_user_id = v_uid and a.ativo limit 1;
  if v_dp is null then
    raise exception 'sem_colaborador: seu acesso ainda não está ligado ao Departamento Pessoal' using errcode = 'P0001';
  end if;

  v_ids := jsonb_build_object('gifts_orcamento_id', v_ped.gifts_orcamento_id, 'gifts_item_id', v_ped.gifts_item_id,
                              'dp_colaborador_id', v_dp);
  if p_resposta ->> 'resultado' = 'sem_fornecedor' then
    if v_motivo is null then
      raise exception 'falta_motivo: diga por que não há fornecedor' using errcode = 'P0001';
    end if;
    v_desfecho := 'Sem fornecedor: ' || v_motivo;
    v_dados := jsonb_build_object('resultado', 'sem_fornecedor', 'motivo', v_motivo, 'revisao', v_ped.revisao);
    update public.pedidos_de_cotacao
       set status = 'sem_fornecedor', motivo = v_motivo, resposta = v_dados, respondido_por = v_uid, respondido_em = now()
     where id = v_ped.id;
  elsif p_resposta ->> 'resultado' = 'cotado' then
    select f.id, f.singu_company_id, coalesce(nullif(btrim(f.nome_fantasia), ''), f.razao_social) nome into v_forn
      from public.fornecedores f
     where f.id = (p_resposta ->> 'fornecedor_id')::uuid and public.tenant_in_my_group(f.tenant_id);
    if v_forn.id is null then
      raise exception 'falta_fornecedor: escolha quem passou o preço' using errcode = 'P0001';
    elsif v_forn.singu_company_id is null then
      raise exception 'fornecedor_sem_singu: % ainda não tem cadastro no Singu', v_forn.nome using errcode = 'P0001';
    -- Teto junto do piso: `NaN` e infinito sao maiores que qualquer numero e passariam.
    elsif not coalesce(v_custo > 0 and v_custo < 1e9 and v_qtd > 0 and v_qtd < 1e9 and v_prazo > 0, false) then
      raise exception 'valor_invalido: confira o custo, a quantidade e o prazo; precisam ser maiores que zero' using errcode = 'P0001';
    elsif v_validade is null or v_validade < (now() at time zone 'America/Sao_Paulo')::date then
      raise exception 'validade_invalida: a proposta precisa valer até hoje ou depois' using errcode = 'P0001';
    elsif jsonb_typeof(p_resposta -> 'frete_incluso') is distinct from 'boolean'
       or jsonb_typeof(p_resposta -> 'ipi_incluso') is distinct from 'boolean'
       or jsonb_typeof(p_resposta -> 'gravacao_inclusa') is distinct from 'boolean' then
      raise exception 'falta_detalhe: diga se o custo já inclui frete, IPI e gravação' using errcode = 'P0001';
    end if;
    insert into public.cotacoes (
      numero, solicitacao_id, tipo, descricao_item, fornecedor_id, valor_unitario, quantidade, valor_total,
      valor_frete, prazo_entrega, validade_proposta, observacoes, tenant_id, organization_id
    ) values (
      public.generate_sequential_number('COT', 'cotacoes'), null, 'comercial', v_ped.descricao, v_forn.id, v_custo,
      ceil(v_qtd)::integer, round(v_custo * v_qtd, 2), 0, v_prazo, v_validade,
      'Orçamento ' || v_ped.orcamento_numero || ' do Gifts, revisão ' || v_ped.revisao || '.',
      v_ped.tenant_id, public.get_user_grupo_id()
    ) returning id, numero into v_cot_id, v_cot_numero;
    v_ids := v_ids || jsonb_build_object('supply_cotacao_id', v_cot_id::text, 'singu_fornecedor_id', v_forn.singu_company_id::text);
    v_desfecho := 'Cotado em ' || v_cot_numero || ', com ' || v_forn.nome || '.';
    v_dados := jsonb_build_object(
      'resultado', 'cotado', 'revisao', v_ped.revisao, 'custo_unitario', v_custo, 'quantidade_cotada', v_qtd,
      'validade_ate', v_validade, 'prazo_entrega_dias_uteis', v_prazo, 'frete_incluso', p_resposta -> 'frete_incluso',
      'ipi_incluso', p_resposta -> 'ipi_incluso', 'gravacao_inclusa', p_resposta -> 'gravacao_inclusa');
    update public.pedidos_de_cotacao
       set status = 'cotado', cotacao_id = v_cot_id, resposta = v_dados, respondido_por = v_uid, respondido_em = now()
     where id = v_ped.id;
  else
    raise exception 'resultado_invalido: cotado ou sem_fornecedor' using errcode = '22023';
  end if;

  perform public.pedido_de_cotacao_fechar_tarefa(v_ped, v_desfecho);
  v_envio := public.eventos_publicar(
    p_tipo => 'cotacao.respondida', p_origem => 'supply', p_dados => v_dados, p_ids => v_ids,
    p_chave_unica => 'cotacao:' || v_ped.gifts_orcamento_id || ':' || v_ped.gifts_item_id || ':r' || v_ped.revisao,
    p_versao => 1);
  return jsonb_build_object('status', v_dados ->> 'resultado', 'cotacao_id', v_cot_id, 'cotacao_numero', v_cot_numero,
                            'enviado', v_envio <> 'sem_destino_ativo');
end;
$function$
