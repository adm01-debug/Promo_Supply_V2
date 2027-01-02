-- Desfaz 20270117090000: tirar a trava de envio e o vinculo do pedido com a compra
-- volta o Supply a depender do n8n/Bitrix e a nao conseguir provar que uma compra ja
-- virou pedido. Nada e' apagado pelo desfazer alem do que a propria migration criou:
-- a coluna e o indice em `xbz_pedidos` saem, mas os pedidos ja espelhados ficam.
--
-- Recusa o desfazer quando ha reserva de envio ou vinculo pedido-compra gravado:
-- esses dados sao a trava contra comprar duas vezes na XBZ (o UNIQUE
-- (tenant_id, acao, chave) de xbz_envio_reservas e o compra_solicitacao_id). Sem
-- eles nao ha como provar que uma compra ja virou pedido, e reaplicar a migration
-- abriria a porta para pedir a mesma compra de novo. O bloco e repetivel: se nao
-- ha dado, desfaz; se ja desfez, sai sem erro.

DO $$
DECLARE v_tem boolean;
BEGIN
  IF to_regclass('public.xbz_envio_reservas') IS NOT NULL THEN
    LOCK TABLE public.xbz_envio_reservas IN ACCESS EXCLUSIVE MODE;
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.xbz_envio_reservas)' INTO v_tem;
    IF v_tem THEN RAISE EXCEPTION 'Desfazer recusado: xbz_envio_reservas tem registros'; END IF;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='xbz_pedidos' AND column_name='compra_solicitacao_id') THEN
    LOCK TABLE public.xbz_pedidos IN ACCESS EXCLUSIVE MODE;
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.xbz_pedidos WHERE compra_solicitacao_id IS NOT NULL)' INTO v_tem;
    IF v_tem THEN RAISE EXCEPTION 'Desfazer recusado: xbz_pedidos.compra_solicitacao_id tem dados'; END IF;
  END IF;
  DROP INDEX IF EXISTS public.idx_xbz_pedidos_compra;
  ALTER TABLE public.xbz_pedidos DROP COLUMN IF EXISTS compra_solicitacao_id;
  DROP TABLE IF EXISTS public.xbz_envio_reservas;
END $$;