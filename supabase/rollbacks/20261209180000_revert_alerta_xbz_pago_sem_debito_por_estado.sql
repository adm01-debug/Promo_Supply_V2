-- revert de 20261209180000_alerta_xbz_pago_sem_debito_por_estado
-- Volta o scanner exatamente ao corpo da 20261209140000 (sem o passo 0) e
-- remove a funcao de registro idempotente.
drop function if exists public.registrar_alerta_pagamento_xbz(uuid, text, numeric, timestamptz, int, text);

create or replace function public.scan_pagamento_xbz_pendente()
returns table(pedido_numero text, pago_em timestamptz, dias_pendente numeric)
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
BEGIN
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
