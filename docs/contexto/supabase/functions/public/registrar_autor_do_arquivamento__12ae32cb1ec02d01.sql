CREATE OR REPLACE FUNCTION public.registrar_autor_do_arquivamento()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.arquivado_em IS NOT NULL THEN
      NEW.arquivado_por := auth.uid();
    ELSE
      NEW.arquivado_por := NULL;
    END IF;
  ELSIF NEW.arquivado_em IS DISTINCT FROM OLD.arquivado_em AND NEW.arquivado_em IS NOT NULL THEN
    NEW.arquivado_por := auth.uid();
  ELSE
    NEW.arquivado_por := OLD.arquivado_por;
  END IF;
  RETURN NEW;
END;
$function$
