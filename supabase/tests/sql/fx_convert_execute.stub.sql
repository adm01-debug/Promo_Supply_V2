-- Reproduz o minimo de producao para provar a 20261220180000: as roles do
-- Supabase, a tabela exchange_rates com a policy de leitura para authenticated,
-- a funcao fx_convert como esta em producao hoje e o REVOKE que a
-- 20261112171300_secdef_revoga_anon.sql aplicou nela.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
END
$$;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.exchange_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  base_currency character(3) NOT NULL,
  quote_currency character(3) NOT NULL,
  rate numeric(18,8) NOT NULL,
  rate_date date NOT NULL DEFAULT CURRENT_DATE
);
ALTER TABLE public.exchange_rates ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.exchange_rates TO authenticated;
DROP POLICY IF EXISTS exchange_rates_authenticated_read ON public.exchange_rates;
CREATE POLICY exchange_rates_authenticated_read ON public.exchange_rates
  FOR SELECT TO authenticated USING (true);

INSERT INTO public.exchange_rates (base_currency, quote_currency, rate, rate_date) VALUES
  ('USD', 'BRL', 5.80000000, DATE '2026-12-01'),
  ('USD', 'BRL', 6.00000000, DATE '2026-12-15')
ON CONFLICT DO NOTHING;

-- A funcao como esta em producao (docs/contexto/supabase/functions/public/fx_convert__*.sql).
CREATE OR REPLACE FUNCTION public.fx_convert(_amount numeric, _from character, _to character, _date date DEFAULT CURRENT_DATE)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT CASE
    WHEN _from = _to THEN _amount
    ELSE _amount * (
      SELECT rate FROM public.exchange_rates
      WHERE base_currency = _from AND quote_currency = _to AND rate_date <= _date
      ORDER BY rate_date DESC LIMIT 1
    )
  END;
$function$;

-- Estado de producao hoje: a 20261112171300 tirou anon E authenticated.
REVOKE EXECUTE ON FUNCTION public.fx_convert(numeric, character, character, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fx_convert(numeric, character, character, date) TO service_role;
