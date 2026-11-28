-- Rollback de 20261128235500_devolucoes_estoque_retorno.sql
-- Remove o que a migration criou. Nenhum dado de negocio e perdido: o backfill apenas
-- copiou produto_id de pedido_itens, que continua intacto.

DROP INDEX IF EXISTS public.idx_devolucao_itens_produto_id;

ALTER TABLE public.devolucao_itens
  DROP CONSTRAINT IF EXISTS devolucao_itens_produto_id_fkey;

ALTER TABLE public.devolucao_itens
  DROP COLUMN IF EXISTS produto_id;

ALTER TABLE public.devolucoes
  DROP COLUMN IF EXISTS localizacao_estoque;