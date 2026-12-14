CREATE OR REPLACE FUNCTION public.solicitar_pagamento_pedido(p_pedido_id uuid, p_parcelas jsonb, p_prioridade text DEFAULT 'diaria'::text, p_cost_center_id uuid DEFAULT NULL::uuid, p_banco_pagador text DEFAULT NULL::text, p_forma_pagamento text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_tenant uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória para pedir pagamento.' USING ERRCODE = '42501';
  END IF;

  SELECT p.tenant_id INTO v_tenant FROM public.pedidos p WHERE p.id = p_pedido_id;
  IF NOT FOUND OR NOT public.tenant_in_my_group(v_tenant) THEN
    RAISE EXCEPTION 'Pedido de compra não encontrado.' USING ERRCODE = '42501';
  END IF;

  IF NOT (public.has_role(v_uid, 'buyer'::app_role)
          OR public.has_role(v_uid, 'coordinator'::app_role)
          OR public.has_role(v_uid, 'admin'::app_role)) THEN
    RAISE EXCEPTION 'Só Compras (comprador, coordenador ou admin) pede pagamento ao Financeiro.' USING ERRCODE = '42501';
  END IF;

  RETURN public.registrar_pedido_pagamento(
    p_pedido_id, p_parcelas, p_prioridade, p_cost_center_id, p_banco_pagador, p_forma_pagamento, v_uid
  );
END;
$function$
