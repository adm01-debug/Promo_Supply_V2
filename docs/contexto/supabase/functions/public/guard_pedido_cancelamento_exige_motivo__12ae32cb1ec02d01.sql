CREATE OR REPLACE FUNCTION public.guard_pedido_cancelamento_exige_motivo()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status = 'cancelado' AND (NEW.motivo_cancelamento IS NULL OR btrim(NEW.motivo_cancelamento) = '') THEN
    RAISE EXCEPTION 'Pedido % nao pode ser cancelado sem motivo', NEW.numero
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$
