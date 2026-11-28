-- NEG-12 / etapa 097: devolucao recebida nao dava entrada no estoque.
--
-- Diagnostico em producao (28/11/2026, psql no banco): `estoque_movimentacoes` com
-- `referencia_tipo = 'devolucao'` = 0 linhas, e `devolucao_itens` = 0 linhas nas 3
-- devolucoes existentes. A devolucao nao guardava nem o produto (o item do pedido
-- carrega `produto_id`, mas o formulario nunca vinculava) nem o CD de retorno — sem
-- os dois nao ha como escolher a linha de `estoque` correta (o saldo e por produto +
-- localizacao). Esta migration cria as duas colunas que o fluxo passou a gravar.
--
-- `produto_id` e denormalizado de `pedido_itens.produto_id`: copiado no insert, para a
-- devolucao sobreviver ao pedido ser editado. FK com ON DELETE SET NULL para nao
-- travar a exclusao de produto.

ALTER TABLE public.devolucoes
  ADD COLUMN IF NOT EXISTS localizacao_estoque text;

ALTER TABLE public.devolucao_itens
  ADD COLUMN IF NOT EXISTS produto_id uuid;

DO $do$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'devolucao_itens_produto_id_fkey'
      AND conrelid = 'public.devolucao_itens'::regclass
  ) THEN
    ALTER TABLE public.devolucao_itens
      ADD CONSTRAINT devolucao_itens_produto_id_fkey
      FOREIGN KEY (produto_id) REFERENCES public.produtos(id) ON DELETE SET NULL;
  END IF;
END;
$do$;

CREATE INDEX IF NOT EXISTS idx_devolucao_itens_produto_id
  ON public.devolucao_itens (produto_id);

COMMENT ON COLUMN public.devolucoes.localizacao_estoque IS
  'CD para onde a mercadoria devolvida volta; a entrada em estoque e lancada nessa localizacao quando o status vira recebida_fornecedor.';
COMMENT ON COLUMN public.devolucao_itens.produto_id IS
  'Produto do item devolvido (copiado de pedido_itens.produto_id); usado para lancar a entrada de estoque.';

-- Backfill: devolucoes antigas ganham o produto a partir do item do pedido.
UPDATE public.devolucao_itens di
SET produto_id = pi.produto_id
FROM public.pedido_itens pi
WHERE di.pedido_item_id = pi.id
  AND di.produto_id IS NULL
  AND pi.produto_id IS NOT NULL;

-- Verificacao
DO $do$
DECLARE
  v_col_dev int;
  v_col_item int;
BEGIN
  SELECT count(*) INTO v_col_dev FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'devolucoes' AND column_name = 'localizacao_estoque';
  SELECT count(*) INTO v_col_item FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'devolucao_itens' AND column_name = 'produto_id';
  IF v_col_dev <> 1 OR v_col_item <> 1 THEN
    RAISE EXCEPTION 'NEG-12: colunas nao criadas (devolucoes.localizacao_estoque=%, devolucao_itens.produto_id=%)', v_col_dev, v_col_item;
  END IF;
  RAISE NOTICE 'NEG-12: colunas criadas e backfill aplicado.';
END;
$do$;