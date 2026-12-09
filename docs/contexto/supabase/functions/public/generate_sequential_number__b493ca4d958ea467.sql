CREATE OR REPLACE FUNCTION public.generate_sequential_number(prefix text, table_name text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  next_num INTEGER;
  result   TEXT;
  lock_key BIGINT;
  v_col    TEXT;
  v_pat    TEXT;
BEGIN
  -- Sanitiza table_name: apenas identificadores válidos (letra/digito/_)
  IF table_name !~ '^[a-zA-Z_][a-zA-Z0-9_]*$' THEN
    RAISE EXCEPTION 'invalid table_name: %', table_name;
  END IF;
  IF prefix IS NULL OR length(prefix) = 0 OR length(prefix) > 16 THEN
    RAISE EXCEPTION 'invalid prefix';
  END IF;

  -- Advisory lock por tabela+prefix — serializa somente geradores concorrentes
  -- da MESMA sequência lógica. Liberado no COMMIT/ROLLBACK.
  lock_key := hashtextextended(table_name || '|' || prefix, 42);
  PERFORM pg_advisory_xact_lock(lock_key);

  -- fornecedores guarda o codigo em `codigo` (nao tem `numero`) e ja tem codigos
  -- carimbados FOR-yyyyMMddHHmmss: so contam os de ate 9 digitos, ancorados.
  IF table_name = 'fornecedores' THEN
    v_col := 'codigo';
    v_pat := '^' || prefix || '-(\d{1,9})$';
  ELSE
    v_col := 'numero';
    v_pat := prefix || '-(\d+)';
  END IF;

  EXECUTE format(
    'SELECT COALESCE(MAX(CAST(SUBSTRING(%I FROM %L) AS INTEGER)), 0) + 1 FROM public.%I',
    v_col, v_pat, table_name
  ) INTO next_num;

  result := prefix || '-' || LPAD(next_num::TEXT, 6, '0');
  RETURN result;
END;
$function$
