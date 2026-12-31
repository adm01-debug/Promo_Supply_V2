CREATE OR REPLACE FUNCTION public.forcar_papel_fornecedor()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF EXISTS (SELECT 1 FROM public.fornecedor_usuarios f WHERE f.user_id = NEW.id) THEN
    NEW.role := 'supplier';
  ELSIF TG_OP = 'INSERT' AND EXISTS (
    -- Por e-mail SO no nascimento e SO com convite pendente: vinculo revogado ou vencido nao
    -- transforma o usuario interno criado depois (SCIM, painel) em fornecedor.
    SELECT 1 FROM public.fornecedor_usuarios f
     WHERE f.email = lower(btrim(NEW.email))
       AND f.user_id IS NULL AND f.ativo AND f.aceito_em IS NULL
       AND f.convite_hash IS NOT NULL AND f.convite_expira_em > now()
  ) THEN
    NEW.role := 'supplier';
  END IF;
  RETURN NEW;
END;
$function$
