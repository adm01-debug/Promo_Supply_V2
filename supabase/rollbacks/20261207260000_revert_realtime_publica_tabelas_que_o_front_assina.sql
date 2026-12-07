-- Reverte 20261207260000: tira da publication supabase_realtime as cinco tabelas
-- que o snapshot de 2026-12-07 mostrava FORA dela (estado anterior). Idempotente.
DO $rollback$
DECLARE
  v_tabela TEXT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    RETURN;
  END IF;

  FOREACH v_tabela IN ARRAY ARRAY[
    'auction_bids', 'notifications', 'devolucoes', 'creditos_fornecedor', 'contact_notes'
  ] LOOP
    IF EXISTS (
      SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = v_tabela
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime DROP TABLE public.%I', v_tabela);
    END IF;
  END LOOP;
END
$rollback$;
