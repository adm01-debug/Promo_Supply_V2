CREATE OR REPLACE FUNCTION public.fornecedores_recusa_cadastro_manual()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.singu_company_id IS NULL
     AND coalesce(NEW.origem, 'manual') = 'manual'
     AND public.somente_digitos(NEW.cnpj) IS NOT NULL
     AND coalesce(auth.jwt() ->> 'role', '') <> 'service_role'
  THEN
    RAISE EXCEPTION
      'Fornecedor com CNPJ e cadastrado no Singu. Selecione o fornecedor existente em vez de criar um novo.'
      USING ERRCODE = '23514',
            HINT = 'Fornecedor eventual, sem CNPJ, continua podendo ser criado aqui.';
  END IF;
  RETURN NEW;
END;
$function$
