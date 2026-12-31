CREATE OR REPLACE FUNCTION public.recalculate_department_budgets(p_cost_center_id uuid DEFAULT NULL::uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_afetadas integer := 0;
BEGIN
  UPDATE public.department_budgets b
     SET (valor_comprometido, valor_utilizado, updated_at) =
         (SELECT r.reservado, r.consumido, now()
            FROM public.orcamento_saldo_do_razao(b.cost_center_id, b.ano, b.mes) r)
   WHERE (p_cost_center_id IS NULL OR b.cost_center_id = p_cost_center_id)
     AND EXISTS (SELECT 1 FROM public.budget_transactions t WHERE t.cost_center_id = b.cost_center_id);
  GET DIAGNOSTICS v_afetadas = ROW_COUNT;
  RETURN v_afetadas;
END;
$function$
