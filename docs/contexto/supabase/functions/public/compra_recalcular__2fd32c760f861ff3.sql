CREATE OR REPLACE FUNCTION public.compra_recalcular(p_pedido_id uuid, p_em_curso uuid DEFAULT NULL::uuid)
 RETURNS numeric
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_papel text := coalesce(current_setting('request.jwt.claim.role', true), '');
  v_ped record;
  v_oc record;
  v_parc record;
  v_desconto numeric;
  v_pago numeric;
  v_bruto numeric;
  v_liquido numeric;
  v_sem_desconto numeric;
  v_valor numeric;
  v_parcelas integer;
  v_aviso text;
  v_texto text;
begin
  perform set_config('request.jwt.claim.role', 'service_role', true);
  select p.tenant_id, p.numero, p.encerrada_em is not null encerrada,
         case when p.encerrada_em is not null then p.valor_encerramento else (public.dados_da_compra(p.id) ->> 'valor_total')::numeric end devido
    into v_ped from public.pedidos p where p.id = p_pedido_id;
  for v_oc in select d.*, o.ocorrencia_id numero, coalesce(o.valor_abatimento, 0) atual, o.desconto_combinado combinado,
                     o.resolvida_em is not null and o.id is distinct from p_em_curso publica
                from public.descontos_da_compra(p_pedido_id) d join public.pedido_ocorrencias o on o.id = d.ocorrencia
               where o.desconto_combinado is not null order by o.id loop
    if v_oc.atual <> v_oc.efetivo then
      update public.pedido_ocorrencias o
         set valor_abatimento = nullif(v_oc.efetivo, 0),
             historico = case when v_oc.publica then o.historico || public.ocorrencia_resolucao_atual(o) else o.historico end,
             resolvida_em = case when v_oc.publica then public.ocorrencia_hora_da_resolucao(o) else o.resolvida_em end
       where o.id = v_oc.ocorrencia;
      if v_oc.publica then
        perform public.ocorrencia_publicar_resolvida(v_oc.ocorrencia, true);
      end if;
    end if;
    v_aviso := case when v_oc.tipo = 'falta' then 'ocorrencia_desconto_da_falta' when not v_oc.certo then 'compra_encerrada_confira_desconto' end;
    update public.system_alerts a set resolved_at = now()
     where a.resolved_at is null and a.alert_type in ('ocorrencia_desconto_da_falta', 'compra_encerrada_confira_desconto')
       and a.metadata ->> 'ocorrencia_id' = v_oc.numero
       and (a.alert_type is distinct from v_aviso or (a.metadata ->> 'desconto')::numeric <> v_oc.combinado);
    if v_aviso is not null and not exists (select 1 from public.system_alerts a where a.alert_type = v_aviso
         and a.metadata ->> 'ocorrencia_id' = v_oc.numero and (a.metadata ->> 'desconto')::numeric = v_oc.combinado) then
      v_texto := replace(to_char(v_oc.combinado, 'FM999999990.00'), '.', ',');
      insert into public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
      values (v_ped.tenant_id, v_aviso, 'HIGH', 'Confira o desconto da OC ' || v_ped.numero,
              case when v_oc.tipo = 'falta' then 'O Estoque informou que as peças da ocorrência ' || v_oc.numero
                     || ' faltaram. Elas já não são pagas, então o desconto de R$ ' || v_texto || ' não foi aplicado.'
                   else 'A ordem foi encerrada com menos peças, e não dá para saber se as da ocorrência ' || v_oc.numero
                     || ' estão entre as pagas. O desconto de R$ ' || v_texto || ' foi mantido. Se elas não foram aprovadas, tire o desconto na ocorrência.' end,
              'desconto conferido', 'supply', jsonb_build_object('pedido_id', p_pedido_id, 'ocorrencia_id', v_oc.numero, 'desconto', v_oc.combinado));
    end if;
  end loop;
  select coalesce(sum(o.valor_abatimento), 0) into v_desconto from public.pedido_ocorrencias o where o.pedido_id = p_pedido_id;
  if v_ped.encerrada then
    update public.pedidos set valor_devido = greatest(v_ped.devido - v_desconto, 0) where id = p_pedido_id;
  end if;
  -- Paga, agendada ou paga em parte: conta o valor da parcela. O que saiu a mais e juro ou multa, nao mercadoria.
  select coalesce(sum(g.valor), 0) into v_pago
    from public.pagamentos g where g.pedido_id = p_pedido_id and g.status in ('agendado', 'pago', 'parcial');
  select count(*) into v_parcelas from public.pagamentos g where g.pedido_id = p_pedido_id;
  v_bruto := v_ped.devido - v_pago;
  v_liquido := greatest(v_ped.devido - v_desconto, 0) - v_pago;
  for v_parc in select g.id, g.valor, coalesce(g.valor_antes_do_encerramento, g.valor) original from public.pagamentos g
                 where g.pedido_id = p_pedido_id and g.status in ('pendente', 'aprovado', 'atrasado')
                 order by g.parcela nulls last, g.created_at for update loop
    v_sem_desconto := least(v_parc.original, greatest(v_bruto, 0));
    v_valor := least(v_parc.original, greatest(v_liquido, 0));
    v_bruto := v_bruto - v_sem_desconto;
    v_liquido := v_liquido - v_valor;
    -- So o encerramento cancela parcela, porque cancelada nao volta; a que zerou por desconto fica com zero.
    if v_valor <> v_parc.valor or (v_ped.encerrada and v_sem_desconto = 0) then
      update public.pagamentos g
         set valor = v_valor, valor_antes_do_encerramento = v_parc.original,
             status = case when v_ped.encerrada and v_sem_desconto = 0 then 'cancelado' else g.status end
       where g.id = v_parc.id;
    end if;
  end loop;
  -- Sobrou ou faltou depois de repartir: uma pessoa acerta. Aviso com outro valor sai de cena.
  v_aviso := case when v_liquido < 0 then 'compra_valor_a_recuperar'
                  when v_liquido > 0 and v_parcelas > 0 then 'compra_falta_pagar' end;
  update public.system_alerts a set resolved_at = now()
   where a.resolved_at is null and a.alert_type in ('compra_valor_a_recuperar', 'compra_falta_pagar') and a.metadata ->> 'pedido_id' = p_pedido_id::text
     and (a.alert_type is distinct from v_aviso or (a.metadata ->> 'valor')::numeric is distinct from abs(v_liquido));
  if v_aviso is not null and not exists (select 1 from public.system_alerts a where a.resolved_at is null
       and a.alert_type = v_aviso and a.metadata ->> 'pedido_id' = p_pedido_id::text) then
    v_texto := replace(to_char(abs(v_liquido), 'FM999999990.00'), '.', ',');
    insert into public.system_alerts (tenant_id, alert_type, severity, title, description, message, source, metadata)
    values (v_ped.tenant_id, v_aviso, 'HIGH',
            case when v_liquido < 0 then 'Fornecedor recebeu a mais: OC ' else 'Falta pagar ao fornecedor: OC ' end || v_ped.numero,
            case when v_liquido < 0 then 'O que já foi pago passa do devido em R$ ' || v_texto || '. Combine a devolução ou o crédito com o fornecedor.'
                 else 'As parcelas já foram pagas ou agendadas, e ainda faltam R$ ' || v_texto || '. Peça ao Financeiro um pagamento complementar, com o motivo.' end,
            'compra recalculada', 'supply', jsonb_build_object('pedido_id', p_pedido_id, 'valor', abs(v_liquido), 'valor_a_recuperar', greatest(-v_liquido, 0)));
  end if;
  perform set_config('request.jwt.claim.role', v_papel, true);
  return greatest(-v_liquido, 0);
end;
$function$
