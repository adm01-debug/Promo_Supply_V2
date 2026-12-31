CREATE OR REPLACE FUNCTION public.compra_fechar(p_pedido_id uuid, p_motivo text, p_motivo_do_aviso text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_papel text := coalesce(current_setting('request.jwt.claim.role', true), '');
  v_ped record;
  v_compra jsonb;
  v_total numeric;
  v_itens jsonb;
  v_preco numeric;
  v_unico boolean;
  v_base numeric;
  v_devolvidas numeric;
  v_final numeric;
  v_devido numeric;
  v_recuperar numeric;
begin
  perform set_config('request.jwt.claim.role', 'service_role', true);
  select p.id, p.numero, p.tenant_id, p.encerrada_em, s.champions_item_id, public.quantidade_da_compra(p.id) total
    into v_ped
    from public.pedidos p left join public.solicitacoes s on s.id = p.solicitacao_id
   where p.id = p_pedido_id for update of p;
  if v_ped.encerrada_em is not null then
    raise exception 'compra_ja_encerrada: a ordem % já foi encerrada.', v_ped.numero using errcode = '22023';
  end if;
  if coalesce(v_ped.total, 0) <= 0 then
    raise exception 'compra_sem_quantidade: a ordem % não tem quantidade informada.', v_ped.numero using errcode = '22023';
  end if;
  select least(t.aprovada, v_ped.total), public.pecas_devolvidas(p_pedido_id) into v_base, v_devolvidas from public.triagem_somada(p_pedido_id) t;
  v_final := greatest(v_base - v_devolvidas, 0);
  v_compra := public.dados_da_compra(p_pedido_id) || jsonb_build_object('linhas', public.linhas_da_compra(p_pedido_id));
  v_total := coalesce((v_compra ->> 'valor_total')::numeric, 0);

  -- Total da ordem menos o preco das pecas que faltaram; sem preco nenhum, o medio. Igual ao Finance.
  select min((l ->> 'preco')::numeric), count(distinct l ->> 'preco') + (count(*) > count(l ->> 'preco') and count(l ->> 'preco') > 0)::int <= 1
    into v_preco, v_unico from jsonb_array_elements(v_compra -> 'linhas') l;
  if v_unico then
    v_devido := v_total - (v_ped.total - v_final) * coalesce(v_preco, v_total / v_ped.total);
  else
    -- Precos diferentes: o Estoki nao diz de que linha faltou. Desconta pelas mais caras, para
    -- nunca pagar acima do aprovado. Linha sem preco leva o que sobra do total.
    v_preco := null;
    with linhas as (
      select n, (l ->> 'quantidade')::numeric q, coalesce((l ->> 'preco')::numeric, greatest(v_total
               - (select coalesce(sum((k ->> 'quantidade')::numeric * (k ->> 'preco')::numeric), 0) from jsonb_array_elements(v_compra -> 'linhas') k), 0)
               / (select sum((k ->> 'quantidade')::numeric) from jsonb_array_elements(v_compra -> 'linhas') k where k ->> 'preco' is null)) preco
        from jsonb_array_elements(v_compra -> 'linhas') with ordinality x(l, n)
    ), faltas as (
      select n, q, preco, least(q, greatest(v_ped.total - v_final - coalesce(sum(q) over (order by preco desc, n rows between unbounded preceding and 1 preceding), 0), 0)) falta
        from linhas
    )
    select v_total - sum(falta * preco), jsonb_agg(jsonb_strip_nulls(jsonb_build_object('champions_item_id', v_ped.champions_item_id::text,
             'quantidade_comprada', q, 'quantidade_aceita', q - falta, 'preco_unitario', round(preco, 4))) order by n)
      into v_devido, v_itens from faltas;
    if v_final not in (0, v_ped.total) then
      insert into public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
      values (v_ped.tenant_id, 'compra_encerrada_precos_diferentes', 'MEDIUM', 'Confira o valor da OC ' || v_ped.numero,
              'A ordem tem itens com preços diferentes e o Estoque não informa de qual faltaram peças. O desconto foi feito pelo item mais caro. Se não foi ele, combine a diferença com o fornecedor.',
              'compra encerrada', 'supply', jsonb_build_object('pedido_id', p_pedido_id));
    end if;
  end if;
  -- Sem nenhuma peca aprovada nada e devido, nem o frete; com parte aprovada, o frete vai inteiro.
  v_devido := case when v_final = 0 then 0 else round(greatest(v_devido, 0), 2) end;

  update public.pedidos
     set encerrada_em = now(), encerrada_por = auth.uid(), encerramento_motivo = p_motivo,
         quantidade_final = v_final, valor_devido = v_devido, valor_encerramento = v_devido, quantidade_base = v_base, devolvidas_descontadas = v_devolvidas,
         encerramento_triagens = (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.triagens_da_compra(p_pedido_id) t)
   where id = p_pedido_id;

  -- Peca que o Estoque nao aprovou ja saiu pela quantidade: o desconto dela cai aqui, antes do aviso do encerramento.
  v_recuperar := public.compra_recalcular(p_pedido_id);

  update public.system_alerts a set resolved_at = now()
   where a.resolved_at is null and a.source = 'supply' and a.metadata ->> 'pedido_id' = p_pedido_id::text
     and a.alert_type in ('triagem_parcial', 'triagem_conferir_quantidade', 'triagem_total_inconsistente');
  perform public.saldo_do_fabricado_atualizar(p_pedido_id, true);

  perform public.eventos_publicar(
    p_tipo => 'compra.encerrada', p_origem => 'supply', p_chave_unica => 'compra:' || p_pedido_id || ':encerrada',
    p_ids => jsonb_build_object('supply_pedido_compra_id', p_pedido_id::text),
    p_dados => jsonb_strip_nulls(jsonb_build_object(
      'quantidade_total', v_ped.total, 'quantidade_final', v_final, 'motivo', p_motivo_do_aviso,
      'compra_numero', nullif(btrim(v_ped.numero), ''), 'preco_unitario', v_preco, 'itens', v_itens)));

  perform set_config('request.jwt.claim.role', v_papel, true);
  return jsonb_build_object('pedido_id', p_pedido_id, 'quantidade_total', v_ped.total, 'quantidade_final', v_final,
                            'valor_devido', (select p.valor_devido from public.pedidos p where p.id = p_pedido_id), 'valor_a_recuperar', v_recuperar);
end;
$function$
