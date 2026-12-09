CREATE OR REPLACE FUNCTION public.scan_pagamento_xbz_pendente()
 RETURNS TABLE(pedido_numero text, pago_em timestamp with time zone, dias_pendente numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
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
$function$
