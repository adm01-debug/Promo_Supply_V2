-- ============================================================================
-- Reversao de 20270111200000_aviso_recusado_pelo_financeiro.sql
-- O Supply deixa de registrar o aviso. NAO apaga a tabela nem o que ja chegou.
-- Antes, tire `compra.aviso_recusado` do destino `supply` no Finance.
-- ============================================================================
DROP FUNCTION IF EXISTS public.registrar_aviso_recusado(uuid, text, timestamptz, jsonb, jsonb);
