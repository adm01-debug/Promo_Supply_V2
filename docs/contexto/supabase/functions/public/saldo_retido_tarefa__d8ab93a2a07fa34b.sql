CREATE OR REPLACE FUNCTION public.saldo_retido_tarefa(p_pedido_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_retido text := public.saldo_retido_por(p_pedido_id);
  v_regra uuid;
  v_aberta boolean;
  v_rodada integer;
  v_motivo text;
begin
  select r.id into v_regra from public.regras_tarefa r
   where r.sistema = 'supply' and r.nome = 'E354 Resolver saldo retido do fabricante';
  -- Dois avisos da mesma ordem ao mesmo tempo: um espera o outro, e a tarefa nasce uma vez so.
  perform 1 from public.pedidos p where p.id = p_pedido_id for no key update;
  select coalesce(bool_or(t.status not in ('done', 'cancelled')), false),
         count(*) filter (where t.status in ('done', 'cancelled'))
    into v_aberta, v_rodada
    from public.tarefas t where t.regra_id = v_regra and t.pedido_id = p_pedido_id;

  if v_retido is null then
    if v_aberta then
      perform public.supply_processar_evento_tarefas(gen_random_uuid(), 'supply.saldo.liberado', 'supply',
        jsonb_build_object('pedido_id', p_pedido_id, 'rodada', v_rodada));
    end if;
    return;
  end if;

  v_motivo := case v_retido
    when 'peca_reprovada' then 'peça reprovada'
    when 'quantidade_menor' then 'chegou menos do que o comprado'
    when 'conferir_quantidade' then 'conferir a quantidade de cada item'
    when 'triagem_repetida' then 'o mesmo lote foi conferido duas vezes'
    when 'peca_devolvida' then 'peça devolvida'
    when 'aguarda_estoque_aprovar' then 'peça aceita aguardando o estoque aprovar'
    -- Ocorrencia no prazo ja tem a tarefa R-22; vencido o prazo, ela nao nasce.
    when 'ocorrencia_aberta' then case when not exists (
        select 1 from public.pedido_ocorrencias o
         where o.pedido_id = p_pedido_id and o.resolvida_em is null
           and o.situacao_prazo is distinct from 'prazo_vencido')
      then 'ocorrência aberta fora do prazo de reclamação' end
  end;
  -- sem_triagem e ordem_nao_aprovada nao sao divergencia: nada a resolver no recebimento.
  if v_motivo is not null and not v_aberta then
    perform public.supply_processar_evento_tarefas(gen_random_uuid(), 'supply.saldo.retido', 'supply',
      jsonb_build_object('pedido_id', p_pedido_id, 'rodada', v_rodada, 'motivo', v_motivo));
  end if;
end;
$function$
