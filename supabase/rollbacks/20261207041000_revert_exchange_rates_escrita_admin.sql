-- Reversao de 20261207041000_exchange_rates_escrita_admin.sql.
-- NAO e' aplicada automaticamente: fica fora de supabase/migrations/ de proposito.
-- Volta exchange_rates a so-leitura (so a policy exchange_rates_authenticated_read).

DROP POLICY IF EXISTS exchange_rates_admin_insert ON public.exchange_rates;
DROP POLICY IF EXISTS exchange_rates_admin_update ON public.exchange_rates;
