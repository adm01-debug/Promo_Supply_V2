CREATE OR REPLACE FUNCTION public.expirar_solicitacoes_assinatura()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_n integer;
BEGIN
  UPDATE public.signature_requests
     SET status = 'expired'
   WHERE status = 'pending'
     AND expires_at < now();
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n;
END;
$function$
