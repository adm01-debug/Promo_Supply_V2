CREATE OR REPLACE FUNCTION public.update_cost_center_budget_totals()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_res numeric := CASE NEW.type WHEN 'commitment' THEN NEW.amount WHEN 'release' THEN -NEW.amount
                                 WHEN 'actual' THEN -NEW.amount ELSE 0 END;
  v_con numeric := CASE WHEN NEW.type = 'actual' THEN NEW.amount ELSE 0 END;
BEGIN
  IF NEW.type = 'adjustment' THEN
    UPDATE public.cost_centers SET total_budget = COALESCE(total_budget, 0) + NEW.amount
     WHERE id = NEW.cost_center_id;
    RETURN NEW;
  END IF;

  UPDATE public.cost_centers
     SET committed_amount = COALESCE(committed_amount, 0) + v_res,
         used_amount = COALESCE(used_amount, 0) + v_con
   WHERE id = NEW.cost_center_id;

  UPDATE public.department_budgets
     SET valor_comprometido = valor_comprometido + v_res,
         valor_utilizado = valor_utilizado + v_con,
         updated_at = now()
   WHERE cost_center_id = NEW.cost_center_id
     AND ano = EXTRACT(YEAR FROM NEW.competencia)
     AND (mes IS NULL OR mes = EXTRACT(MONTH FROM NEW.competencia));
  RETURN NEW;
END;
$function$
