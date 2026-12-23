CREATE OR REPLACE FUNCTION public.guard_comprovante_fornecedor_envio()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
DECLARE
  v_papel text := COALESCE(
    NULLIF(current_setting('request.jwt.claim.role', true), ''),
    NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );
BEGIN
  NEW.updated_at := now();

  IF OLD.envio_status = 'enviado'
     AND (NEW.envio_status, NEW.enviado_em, NEW.enviado_por, NEW.envio_canal)
         IS DISTINCT FROM (OLD.envio_status, OLD.enviado_em, OLD.enviado_por, OLD.envio_canal) THEN
    RAISE EXCEPTION 'Comprovante já enviado ao fornecedor: o envio é uma vez só e não se altera.'
      USING ERRCODE = '42501';
  END IF;

  IF v_papel IN ('authenticated', 'anon')
     AND (NEW.envio_status, NEW.enviado_em, NEW.enviado_por, NEW.envio_canal)
         IS DISTINCT FROM (OLD.envio_status, OLD.enviado_em, OLD.enviado_por, OLD.envio_canal) THEN
    IF OLD.envio_status <> 'pendente_envio' OR NEW.envio_status <> 'enviado' THEN
      RAISE EXCEPTION 'Só um comprovante com arquivo (pendente de envio) pode ser marcado como enviado.'
        USING ERRCODE = '42501';
    END IF;
    NEW.enviado_em := now();
    NEW.enviado_por := auth.uid();
    NEW.envio_canal := 'zapp_manual';
  END IF;
  RETURN NEW;
END;
$function$
