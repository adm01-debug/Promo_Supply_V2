CREATE OR REPLACE FUNCTION public.orcamento_saldo_do_razao(p_cc uuid, p_ano integer, p_mes integer, OUT reservado numeric, OUT consumido numeric)
 RETURNS record
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(SUM(CASE type WHEN 'commitment' THEN amount WHEN 'release' THEN -amount
                                WHEN 'actual' THEN -amount ELSE 0 END), 0),
         COALESCE(SUM(amount) FILTER (WHERE type = 'actual'), 0)
    FROM public.budget_transactions
   WHERE cost_center_id = p_cc
     AND (p_ano IS NULL OR EXTRACT(YEAR FROM competencia) = p_ano)
     AND (p_mes IS NULL OR EXTRACT(MONTH FROM competencia) = p_mes)
$function$
