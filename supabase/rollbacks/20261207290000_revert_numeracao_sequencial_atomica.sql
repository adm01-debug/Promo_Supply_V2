-- ============================================================================
-- Rollback de 20261207290000_numeracao_sequencial_atomica.sql
--
-- Devolve o estado do snapshot: sem gatilho generico, so solicitacoes com o
-- gatilho antigo (que so preenche numero nulo) e o gerador original, que
-- NAO entende fornecedores.codigo (o RPC de fornecedores volta a falhar com
-- "column numero does not exist"). A corrida RPC -> INSERT volta a produzir
-- 23505 em cotacoes, pagamentos, devolucoes, licitacoes e sourcing_events.
-- ============================================================================

DO $rb$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['solicitacoes','pedidos','cotacoes','pagamentos','devolucoes','licitacoes','sourcing_events','fornecedores'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_assign_numero_sequencial ON public.%I', t);
  END LOOP;
END
$rb$;

DROP FUNCTION IF EXISTS public.assign_numero_sequencial();

CREATE OR REPLACE FUNCTION public.assign_numero_solicitacao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.numero IS NULL OR btrim(NEW.numero) = '' THEN
    NEW.numero := public.generate_sequential_number('SOL', 'solicitacoes');
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_assign_numero_solicitacao ON public.solicitacoes;
CREATE TRIGGER trg_assign_numero_solicitacao
  BEFORE INSERT ON public.solicitacoes
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_numero_solicitacao();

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

  EXECUTE format(
    'SELECT COALESCE(MAX(CAST(SUBSTRING(numero FROM %L) AS INTEGER)), 0) + 1 FROM public.%I',
    prefix || '-(\d+)', table_name
  ) INTO next_num;

  result := prefix || '-' || LPAD(next_num::TEXT, 6, '0');
  RETURN result;
END;
$function$;
