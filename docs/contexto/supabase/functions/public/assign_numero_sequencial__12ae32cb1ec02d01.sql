CREATE OR REPLACE FUNCTION public.assign_numero_sequencial()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_prefixo text := TG_ARGV[0];
  v_coluna  text := COALESCE(TG_ARGV[1], 'numero');
  v_atual   text := to_jsonb(NEW) ->> COALESCE(TG_ARGV[1], 'numero');
  v_proximo text;
  v_ocupado boolean := false;
BEGIN
  -- Gera primeiro: o advisory lock da funcao fica retido ate o COMMIT deste INSERT.
  v_proximo := public.generate_sequential_number(v_prefixo, TG_TABLE_NAME);

  IF v_atual IS NOT NULL AND btrim(v_atual) <> '' THEN
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I.%I WHERE %I = $1)',
                   TG_TABLE_SCHEMA, TG_TABLE_NAME, v_coluna)
      INTO v_ocupado USING v_atual;
  END IF;

  IF v_atual IS NULL OR btrim(v_atual) = '' OR v_ocupado THEN
    NEW := jsonb_populate_record(NEW, jsonb_build_object(v_coluna, v_proximo));
  END IF;

  RETURN NEW;
END;
$function$
