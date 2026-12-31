CREATE OR REPLACE FUNCTION public.update_budget_on_solicitacao_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN COALESCE(NEW, OLD);
END
$function$
