CREATE OR REPLACE FUNCTION public.auto_create_pagamento_on_delivery()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status = 'entregue' AND OLD.status IS DISTINCT FROM 'entregue'
     AND NEW.fornecedor_id IS NOT NULL AND COALESCE(NEW.valor_total, 0) > 0
     AND NOT EXISTS (SELECT 1 FROM public.pagamentos WHERE pedido_id = NEW.id)
     AND NOT EXISTS (SELECT 1 FROM public.outbox o
                      WHERE o.tipo = 'pagamento.solicitado'
                        AND o.chave_unica = 'pagamento.solicitado:' || NEW.id::text) THEN
    -- Liso sem pedido anterior: parcela unica liberada pelo recebimento.
    -- Solicitante NULL = sistema.
    PERFORM public.registrar_pedido_pagamento(
      NEW.id,
      '[{"percentual": 100, "gatilho": "recebimento_conferido"}]'::jsonb,
      'diaria', NULL, NULL, NULL, NULL
    );
  END IF;
  RETURN NEW;
END;
$function$
