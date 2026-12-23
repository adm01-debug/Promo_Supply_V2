CREATE OR REPLACE FUNCTION public.recalculate_saldo_comprometido(p_fornecedor_id uuid)
 RETURNS numeric
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_saldo numeric;
BEGIN
  -- Pedidos nao cancelados, abatidos pelo que foi liquidado em pagamentos do proprio pedido.
  -- Sem filtro por status de pedido: mercadoria recebida e nao paga continua divida.
  SELECT COALESCE(SUM(GREATEST(p.valor_total - COALESCE(liq.liquidado, 0), 0)), 0)
    INTO v_saldo
    FROM public.pedidos p
    LEFT JOIN (
      SELECT pg.pedido_id,
             SUM(CASE WHEN pg.status = 'pago' THEN pg.valor
                      ELSE COALESCE(pg.valor_pago, 0) END) AS liquidado
        FROM public.pagamentos pg
       WHERE pg.pedido_id IS NOT NULL
         AND pg.status <> 'cancelado'
       GROUP BY pg.pedido_id
    ) liq ON liq.pedido_id = p.id
   WHERE p.fornecedor_id = p_fornecedor_id
     AND p.status <> 'cancelado';

  -- Pagamentos avulsos (sem pedido) ainda em aberto. Pagamento COM pedido_id nao entra
  -- aqui: a divida dele ja esta no valor_total do pedido, e somar os dois era o
  -- contado-duas-vezes.
  v_saldo := v_saldo + COALESCE((
    SELECT SUM(GREATEST(pg.valor - COALESCE(pg.valor_pago, 0), 0))
      FROM public.pagamentos pg
     WHERE pg.fornecedor_id = p_fornecedor_id
       AND pg.pedido_id IS NULL
       AND pg.status NOT IN ('pago', 'cancelado')
  ), 0);

  UPDATE public.fornecedores
  SET saldo_comprometido = v_saldo, updated_at = now()
  WHERE id = p_fornecedor_id;

  RETURN v_saldo;
END;
$function$
