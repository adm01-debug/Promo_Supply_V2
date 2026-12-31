CREATE OR REPLACE FUNCTION public.guard_fornecedor_usuario_conta()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_conta uuid;
BEGIN
  NEW.email := lower(btrim(NEW.email));

  IF EXISTS (
    SELECT 1 FROM auth.users u
     WHERE ((NEW.ativo AND lower(u.email) = NEW.email) OR u.id = NEW.user_id)
       AND u.role IS DISTINCT FROM 'supplier'
  ) THEN
    RAISE EXCEPTION 'portal: % pertence a um usuario interno', NEW.email USING ERRCODE = '42501';
  END IF;

  IF NEW.ativo AND NEW.user_id IS NULL THEN
    SELECT u.id INTO v_conta
      FROM auth.users u
     WHERE lower(u.email) = NEW.email AND u.role = 'supplier' AND u.deleted_at IS NULL
     ORDER BY u.created_at
     LIMIT 1;
    IF v_conta IS NOT NULL THEN
      NEW.user_id := v_conta;
      NEW.convite_hash := NULL;
      NEW.convite_expira_em := NULL;
    END IF;
  ELSIF TG_OP = 'INSERT' AND NEW.user_id IS NOT NULL THEN
    NEW.convite_hash := NULL;
    NEW.convite_expira_em := NULL;
  END IF;

  RETURN NEW;
END;
$function$
