CREATE OR REPLACE FUNCTION public.orcamento_saldo_inicial()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.cost_center_id IS NOT NULL THEN
    SELECT NEW.valor_comprometido + r.reservado, NEW.valor_utilizado + r.consumido
      INTO NEW.valor_comprometido, NEW.valor_utilizado
      FROM public.orcamento_saldo_do_razao(NEW.cost_center_id, NEW.ano, NEW.mes) r;
  END IF;
  RETURN NEW;
END;
$function$
