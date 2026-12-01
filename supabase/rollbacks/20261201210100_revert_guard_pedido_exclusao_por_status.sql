-- Reverte 20261201210100_guard_pedido_exclusao_por_status.sql: tira o trigger e
-- a funcao, voltando a aceitar DELETE de pedido em qualquer status pela API.
DROP TRIGGER IF EXISTS a1_guard_pedido_exclusao_por_status ON public.pedidos;
DROP FUNCTION IF EXISTS public.guard_pedido_exclusao_por_status();
