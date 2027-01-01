-- Desfaz 20270117090000: tirar a trava de envio e o vinculo do pedido com a compra
-- volta o Supply a depender do n8n/Bitrix e a nao conseguir provar que uma compra ja
-- virou pedido. Nada e' apagado pelo desfazer alem do que a propria migration criou:
-- a coluna e o indice em `xbz_pedidos` saem, mas os pedidos ja espelhados ficam.

DROP INDEX IF EXISTS public.idx_xbz_pedidos_compra;
ALTER TABLE public.xbz_pedidos DROP COLUMN IF EXISTS compra_solicitacao_id;

DROP TABLE IF EXISTS public.xbz_envio_reservas;