-- 20261209180000_alerta_xbz_pago_sem_debito_por_estado
--
-- PROBLEMA (medido em 09/12/2026): 11 pedidos XBZ com `pago = true` e
-- `id_lote_debito_status = 2` (pago, debito NAO efetivado), R$ 38.990,39.
-- Apenas 9 tinham alerta `xbz_pagamento_confirmado` aberto. Os 2 restantes
-- (P0247737 R$ 168,30 e P9950570 R$ 906,88) nunca apareciam no painel.
--
-- CAUSA: a edge `xbz-sync-pedidos` so' olhava a TRANSICAO `pago: false -> true`
-- (`if (!prev.pago && row.pago)`). Pedido que entra no espelho ja' pago, ou que
-- teve o espelho semeado ja' com `pago = true`, nunca dispara o alerta -- e o
-- `scan_pagamento_xbz_pendente()` so' sabe FECHAR alerta existente, nunca criar
-- o que falta. O painel ficava cego justamente para o caso que ele deveria vigiar.
--
-- CORRECAO: a regra passa a ser de ESTADO, no banco (SSOT), idempotente por
-- (tenant, pedido) e serializada por advisory lock: `pago = true` E lote de
-- debito nao efetivado (`lote_debito_status3_data` nulo e status < 3) =>
-- existe UM alerta aberto. A edge deixa de inserir alerta na mao e passa a
-- chamar a mesma funcao.

-- 1) Registro idempotente do alerta.
create or replace function public.registrar_alerta_pagamento_xbz(
  p_tenant_id          uuid,
  p_pedido_numero      text,
  p_valor_total        numeric     default null,
  p_data_pagamento     timestamptz default null,
  p_id_lote_status     int         default null,
  p_lote_status_cliente text       default null
) returns uuid
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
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
$function$;

comment on function public.registrar_alerta_pagamento_xbz(uuid, text, numeric, timestamptz, int, text) is
  'Cria ou atualiza no lugar o alerta xbz_pagamento_confirmado de um pedido pago sem debito efetivado. Idempotente por (tenant, pedido).';

-- 2) O scanner passa a CRIAR o que falta antes de fechar o que resolveu.
create or replace function public.scan_pagamento_xbz_pendente()
returns table(pedido_numero text, pago_em timestamptz, dias_pendente numeric)
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
BEGIN
  -- 0) Cobertura: pedido pago sem debito efetivado precisa de UM alerta aberto,
  --    mesmo que tenha entrado no espelho ja' pago (o gate de transicao da edge
  --    antiga nao pegava esse caso). Idempotente: atualiza no lugar.
  PERFORM public.registrar_alerta_pagamento_xbz(
            p.tenant_id, p.pedido_numero, p.valor_total, p.data_pagamento,
            COALESCE(p.id_lote_debito_status, 0), p.lote_debito_status_cliente)
    FROM public.xbz_pedidos p
   WHERE p.pago IS TRUE
     AND p.lote_debito_status3_data IS NULL
     AND COALESCE(p.id_lote_debito_status, 0) < 3;

  -- 1) Saiu da pendencia, com o motivo real em metadata.auto_resolved_reason.
  --    Os tres UPDATEs sao mutuamente exclusivos pela ordem: o primeiro que
  --    casa fecha, e os seguintes so pegam o que continua aberto.

  -- 1a) pedido sumiu do espelho da XBZ
  UPDATE public.system_alerts a
     SET resolved_at = now(),
         metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
           'auto_resolved_at', now(),
           'auto_resolved_reason', 'pedido ausente do espelho da XBZ')
   WHERE a.alert_type = 'xbz_pagamento_confirmado'
     AND a.resolved_at IS NULL
     AND (a.metadata ? 'pedido_numero')
     AND NOT EXISTS (
       SELECT 1 FROM public.xbz_pedidos p
        WHERE p.pedido_numero = a.metadata->>'pedido_numero'
          AND (a.tenant_id IS NULL OR p.tenant_id = a.tenant_id));

  -- 1b) pedido deixou de estar pago
  UPDATE public.system_alerts a
     SET resolved_at = now(),
         metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
           'auto_resolved_at', now(),
           'auto_resolved_reason', 'pedido deixou de estar pago na XBZ')
   WHERE a.alert_type = 'xbz_pagamento_confirmado'
     AND a.resolved_at IS NULL
     AND (a.metadata ? 'pedido_numero')
     AND NOT EXISTS (
       SELECT 1 FROM public.xbz_pedidos p
        WHERE p.pedido_numero = a.metadata->>'pedido_numero'
          AND (a.tenant_id IS NULL OR p.tenant_id = a.tenant_id)
          AND p.pago IS TRUE);

  -- 1c) lote de debito efetivado: a pendencia 2 -> 3 terminou
  UPDATE public.system_alerts a
     SET resolved_at = now(),
         metadata = COALESCE(a.metadata, '{}'::jsonb) || jsonb_build_object(
           'auto_resolved_at', now(),
           'auto_resolved_reason', 'lote de debito efetivado na XBZ (status 3): a pendencia 2 -> 3 terminou')
   WHERE a.alert_type = 'xbz_pagamento_confirmado'
     AND a.resolved_at IS NULL
     AND (a.metadata ? 'pedido_numero')
     AND EXISTS (
       SELECT 1 FROM public.xbz_pedidos p
        WHERE p.pedido_numero = a.metadata->>'pedido_numero'
          AND (a.tenant_id IS NULL OR p.tenant_id = a.tenant_id)
          AND p.pago IS TRUE
          AND (p.lote_debito_status3_data IS NOT NULL OR COALESCE(p.id_lote_debito_status, 0) >= 3));

  -- 2) Continua pendente: pagamento confirmado e debito ainda nao efetivado.
  RETURN QUERY
  SELECT DISTINCT
         p.pedido_numero::text,
         COALESCE(p.data_pagamento, p.lote_debito_status2_data),
         round(extract(epoch FROM (now() - COALESCE(p.data_pagamento, p.lote_debito_status2_data))) / 86400, 1)
    FROM public.system_alerts a
    JOIN public.xbz_pedidos p
      ON p.pedido_numero = a.metadata->>'pedido_numero'
     AND (a.tenant_id IS NULL OR p.tenant_id = a.tenant_id)
   WHERE a.alert_type = 'xbz_pagamento_confirmado'
     AND a.resolved_at IS NULL
     AND p.pago IS TRUE
     AND p.lote_debito_status3_data IS NULL
     AND COALESCE(p.id_lote_debito_status, 0) < 3
   ORDER BY 3 DESC;
END;
$function$;

-- 3) Prova.
do $prova$
declare
  v_sev   text;
  v_cfg   text;
  v_def   text;
  v_a     uuid;
  v_b     uuid;
  v_n     int;
  v_ped   int;
  v_al    int;
begin
  -- 3.1) a funcao nova existe, e' SECURITY DEFINER e tem search_path fixo
  select p.prosecdef::text,
         array_to_string(p.proconfig, ',')
    into v_sev, v_cfg
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'registrar_alerta_pagamento_xbz';

  if v_sev is distinct from 'true' then
    raise exception 'PROVA FALHOU | registrar_alerta_pagamento_xbz nao e SECURITY DEFINER';
  end if;
  if coalesce(v_cfg, '') not like '%search_path=public, pg_catalog%' then
    raise exception 'PROVA FALHOU | registrar_alerta_pagamento_xbz sem search_path fixo (%)', coalesce(v_cfg, 'NULL');
  end if;

  -- 3.2) o scanner chama a funcao nova
  select pg_get_functiondef(p.oid) into v_def
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'scan_pagamento_xbz_pendente';
  if v_def not like '%registrar_alerta_pagamento_xbz%' then
    raise exception 'PROVA FALHOU | scan_pagamento_xbz_pendente nao cria o alerta que falta';
  end if;

  -- 3.3) idempotencia: duas chamadas, UM alerta; o criterio e' a dedupe_key
  --      (unica tambem quando tenant_id e' nulo). Tudo revertido no fim do bloco.
  begin
    v_a := public.registrar_alerta_pagamento_xbz(null, 'PROVA-IDEMPOTENCIA-0918', 1.00, now(), 2, 'prova');
    v_b := public.registrar_alerta_pagamento_xbz(null, 'PROVA-IDEMPOTENCIA-0918', 1.00, now(), 2, 'prova');
    if v_a is null then
      raise exception 'PROVA FALHOU | registrar_alerta_pagamento_xbz devolveu NULL para pedido valido';
    end if;
    if v_a is distinct from v_b then
      raise exception 'PROVA FALHOU | duas chamadas criaram alertas diferentes (% x %)', v_a, v_b;
    end if;

    select count(*) into v_n from public.system_alerts
     where alert_type = 'xbz_pagamento_confirmado'
       and resolved_at is null
       and metadata->>'dedupe_key' = 'xbz_pagamento:-:PROVA-IDEMPOTENCIA-0918';
    if v_n <> 1 then
      raise exception 'PROVA FALHOU | idempotencia por dedupe_key quebrada: % alertas abertos', v_n;
    end if;

    select count(*) into v_n from public.system_alerts
     where alert_type = 'xbz_pagamento_confirmado'
       and resolved_at is null
       and metadata->>'pedido_numero' = 'PROVA-IDEMPOTENCIA-0918';
    if v_n <> 1 then
      raise exception 'PROVA FALHOU | idempotencia por pedido_numero quebrada: % alertas abertos', v_n;
    end if;

    raise exception 'prova-reverter';
  exception when others then
    if sqlerrm <> 'prova-reverter' then raise; end if;
  end;

  -- 3.4) cobertura real: todo pedido pago sem debito efetivado passa a ter alerta
  perform public.scan_pagamento_xbz_pendente();

  select count(*) into v_ped from public.xbz_pedidos p
   where p.pago is true
     and p.lote_debito_status3_data is null
     and coalesce(p.id_lote_debito_status, 0) < 3;

  select count(distinct p.pedido_numero) into v_al
    from public.system_alerts a
    join public.xbz_pedidos p
      on p.pedido_numero = a.metadata->>'pedido_numero'
     and (a.tenant_id is null or p.tenant_id = a.tenant_id)
   where a.alert_type = 'xbz_pagamento_confirmado'
     and a.resolved_at is null
     and p.pago is true
     and p.lote_debito_status3_data is null
     and coalesce(p.id_lote_debito_status, 0) < 3;

  if v_al < v_ped then
    raise exception 'PROVA FALHOU | % pedidos pagos sem debito, apenas % com alerta aberto', v_ped, v_al;
  end if;

  raise notice 'OK | % pedidos pagos sem debito efetivado, % com alerta aberto (cobertura completa)', v_ped, v_al;
end
$prova$;
