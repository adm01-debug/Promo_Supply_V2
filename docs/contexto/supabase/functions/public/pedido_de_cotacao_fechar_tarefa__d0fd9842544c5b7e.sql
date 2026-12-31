CREATE OR REPLACE FUNCTION public.pedido_de_cotacao_fechar_tarefa(p pedidos_de_cotacao, p_desfecho text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_ret jsonb;
begin
  update public.tarefas t set resultado = p_desfecho
    from public.regras_tarefa r
   where r.sistema = 'supply' and r.tipo = 'cotar_item_fora_catalogo' and t.regra_id = r.id
     and t.chave_idempotencia = r.id::text || ':cotacao:' || p.gifts_orcamento_id || ':' || p.gifts_item_id || ':r' || p.revisao
     and t.status not in ('done', 'cancelled');
  if not found then return; end if;
  v_ret := public.supply_processar_evento_tarefas(gen_random_uuid(), 'cotacao.encerrada', 'supply',
    jsonb_build_object('gifts_orcamento_id', p.gifts_orcamento_id, 'gifts_item_id', p.gifts_item_id, 'revisao', p.revisao));
  if v_ret ? 'erro' then raise exception 'tarefa_nao_fechou: %', v_ret ->> 'erro'; end if;
end;
$function$
