-- Reverte 20261215140000_recebe_prazo_prometido_do_champions.sql.
-- So remove a RPC: `pedidos.data_previsao` e coluna que ja existia e fica (com
-- os valores gravados — dado de negocio nao se apaga em rollback de codigo).
DROP FUNCTION IF EXISTS public.registrar_prazo_prometido(uuid, text, timestamptz, jsonb, jsonb);
