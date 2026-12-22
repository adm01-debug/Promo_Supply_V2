-- ============================================================================
-- Reversao de 20261221224500_compra_coleta_autorizada.sql
-- Remove a RPC e tira o tipo dos destinos. NAO apaga eventos, destinos nem as
-- colunas de `pedidos`: elas guardam quem liberou cada coleta.
-- ============================================================================
DROP FUNCTION IF EXISTS public.autorizar_coleta_pedido(uuid, text, text, integer, numeric, date);
UPDATE public.evento_destinos
   SET tipos = array_remove(tipos, 'compra.coleta_autorizada')
 WHERE 'compra.coleta_autorizada' = ANY (tipos);
