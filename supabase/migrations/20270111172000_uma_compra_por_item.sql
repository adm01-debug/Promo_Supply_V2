-- UMA COMPRA POR ITEM DO PEDIDO.
--
-- O vendedor (pedido do Champions) e o Design (O.S. fechada) pedem a compra do mesmo item. Cada origem tinha a sua
-- chave, e nada impedia duas solicitacoes. O Design ainda nao envia; a trava entra antes de ele comecar.
--
-- Um item tem no maximo duas compras: a do produto (`principal`) e a da gravacao feita fora (`gravacao`). O indice
-- garante uma de cada, para qualquer caminho. Vale tambem para a cancelada: a origem que reenvia recebe a que existe, e
-- quem compra decide se reabre.
--
-- Dado existente: as solicitacoes de hoje nao tem `champions_item_id`, entao o indice nao as alcanca. Nada muda nelas,
-- alem da coluna nova com o valor `principal`.
--
-- Idempotente. Volta: supabase/rollbacks/20270111172000_revert_uma_compra_por_item.sql
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.solicitacoes ADD COLUMN IF NOT EXISTS papel_compra text NOT NULL DEFAULT 'principal';
ALTER TABLE public.solicitacoes DROP CONSTRAINT IF EXISTS solicitacoes_papel_compra_check;
ALTER TABLE public.solicitacoes ADD CONSTRAINT solicitacoes_papel_compra_check
  CHECK (papel_compra IN ('principal', 'gravacao'));
COMMENT ON COLUMN public.solicitacoes.papel_compra IS
  'O que se compra para o item do pedido: principal (o produto) ou gravacao (so a gravacao feita fora, com o produto liso comprado a parte).';

CREATE UNIQUE INDEX IF NOT EXISTS uq_solicitacoes_item_papel
  ON public.solicitacoes (champions_item_id, papel_compra) WHERE champions_item_id IS NOT NULL;
COMMENT ON INDEX public.uq_solicitacoes_item_papel IS
  'Uma compra por item do pedido e papel, venha do Champions ou do Design (receive-os-sync).';

DO $prova$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indexrelid = to_regclass('public.uq_solicitacoes_item_papel') AND i.indisunique AND i.indisvalid) THEN
    RAISE EXCEPTION 'compra por item: indice unico ausente ou invalido';
  END IF;
  IF EXISTS (SELECT 1 FROM public.solicitacoes WHERE papel_compra IS NULL) THEN
    RAISE EXCEPTION 'compra por item: solicitacao sem papel';
  END IF;
END
$prova$;
