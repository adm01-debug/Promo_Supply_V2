CREATE OR REPLACE FUNCTION public.registrar_alerta_pagamento_xbz(p_tenant_id uuid, p_pedido_numero text, p_valor_total numeric DEFAULT NULL::numeric, p_data_pagamento timestamp with time zone DEFAULT NULL::timestamp with time zone, p_id_lote_status integer DEFAULT NULL::integer, p_lote_status_cliente text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
declare
  v_dedupe text;
  v_id     uuid;
begin
  if p_pedido_numero is null or btrim(p_pedido_numero) = '' then
    return null;
  end if;

  v_dedupe := 'xbz_pagamento:' || coalesce(p_tenant_id::text, '-') || ':' || btrim(p_pedido_numero);

  -- Serializa chamadas concorrentes da MESMA chave (scanner por cron e edge
  -- sob demanda podem rodar juntos); evita alerta duplicado por corrida.
  perform pg_advisory_xact_lock(hashtext(v_dedupe));

  select a.id into v_id
    from public.system_alerts a
   where a.alert_type = 'xbz_pagamento_confirmado'
     and a.resolved_at is null
     and coalesce(a.metadata->>'dedupe_key', '') = v_dedupe
   order by a.created_at desc, a.id
   limit 1;

  if v_id is null then
    -- Alertas antigos gravados pela edge nao tem dedupe_key: casar por pedido.
    select a.id into v_id
      from public.system_alerts a
     where a.alert_type = 'xbz_pagamento_confirmado'
       and a.resolved_at is null
       and (a.metadata->>'pedido_numero') = btrim(p_pedido_numero)
       and (p_tenant_id is null or a.tenant_id is null or a.tenant_id = p_tenant_id)
     order by a.created_at desc, a.id
     limit 1;
  end if;

  if v_id is null then
    insert into public.system_alerts(
      tenant_id, alert_type, severity, title, message, description, metadata)
    values (
      p_tenant_id,
      'xbz_pagamento_confirmado',
      'HIGH',
      format('Pagamento confirmado sem debito efetivado: pedido %s', btrim(p_pedido_numero)),
      coalesce(nullif(p_lote_status_cliente, ''),
               'Pagamento confirmado na XBZ, lote de debito ainda nao efetivado'),
      format('Pedido %s esta pago na XBZ (id_lote_debito_status = %s) e o debito nao foi efetivado (status 3). O Supply nao fecha a pendencia enquanto o lote nao efetivar.',
             btrim(p_pedido_numero), coalesce(p_id_lote_status::text, 'desconhecido')),
      jsonb_build_object(
        'dedupe_key',            v_dedupe,
        'pedido_numero',         btrim(p_pedido_numero),
        'valor_total',           p_valor_total,
        'data_pagamento',        p_data_pagamento,
        'id_lote_debito_status', p_id_lote_status,
        'origem',                'estado: pago sem debito efetivado',
        'last_seen_at',          now()
      )
    )
    returning id into v_id;
  else
    update public.system_alerts a
       set tenant_id = coalesce(a.tenant_id, p_tenant_id),
           metadata = coalesce(a.metadata, '{}'::jsonb) || jsonb_build_object(
             'dedupe_key',            v_dedupe,
             'pedido_numero',         btrim(p_pedido_numero),
             'valor_total',           coalesce(p_valor_total,
                                        nullif(a.metadata->>'valor_total', '')::numeric),
             'data_pagamento',        coalesce(p_data_pagamento,
                                        nullif(a.metadata->>'data_pagamento', '')::timestamptz),
             'id_lote_debito_status', p_id_lote_status,
             'last_seen_at',          now()
           )
     where a.id = v_id;
  end if;

  return v_id;
end;
$function$
