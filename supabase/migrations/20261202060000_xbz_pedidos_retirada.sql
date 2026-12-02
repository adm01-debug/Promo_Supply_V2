-- Persiste em coluna própria os campos de RETIRADA que o `/ruiz/consultaPedidos`
-- devolve (DOCS/INTEGRACOES/XBZ.md:158,216) e que hoje só ficam dentro do jsonb
-- `raw`, sem índice nem filtro possível:
--   statusRetirada          -> status_retirada          (int; visto 1 em 19/11/2026)
--   prontoParaRetirada      -> pronto_para_retirada     (bool)
--   expedicaoAgendamentoId  -> expedicao_agendamento_id (int; 0 = sem agendamento -> NULL)
--   statusData              -> status_data              (timestamptz, par de id_status)
-- Acompanhamento de liberação/retirada é transação do pedido, não catálogo
-- (AGENTS.md, "A API do fornecedor, aqui, serve só para transação ...
-- portador/retirada e status do pedido").
-- Idempotente: pode reexecutar.

ALTER TABLE public.xbz_pedidos
  ADD COLUMN IF NOT EXISTS status_retirada integer,
  ADD COLUMN IF NOT EXISTS pronto_para_retirada boolean,
  ADD COLUMN IF NOT EXISTS expedicao_agendamento_id integer,
  ADD COLUMN IF NOT EXISTS status_data timestamptz;

COMMENT ON COLUMN public.xbz_pedidos.status_retirada IS
  'consultaPedidos.statusRetirada — estado da retirada no portal XBZ.';
COMMENT ON COLUMN public.xbz_pedidos.pronto_para_retirada IS
  'consultaPedidos.prontoParaRetirada — NULL quando a XBZ não envia o campo.';
COMMENT ON COLUMN public.xbz_pedidos.expedicao_agendamento_id IS
  'consultaPedidos.expedicaoAgendamentoId — 0 da XBZ é gravado como NULL (sem agendamento).';
COMMENT ON COLUMN public.xbz_pedidos.status_data IS
  'consultaPedidos.statusData — data do id_status/status_logistico.';

-- Fila de retirada: pedidos liberados ou com agendamento, por tenant.
CREATE INDEX IF NOT EXISTS idx_xbz_pedidos_retirada
  ON public.xbz_pedidos (tenant_id, status_retirada)
  WHERE status_retirada IS NOT NULL;

-- Prova: as 4 colunas e o índice existem.
DO $prova$
DECLARE
  v_cols int;
  v_idx int;
BEGIN
  SELECT count(*) INTO v_cols FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'xbz_pedidos'
     AND column_name IN ('status_retirada', 'pronto_para_retirada',
                         'expedicao_agendamento_id', 'status_data');
  IF v_cols <> 4 THEN
    RAISE EXCEPTION 'esperava 4 colunas de retirada em xbz_pedidos, achei %', v_cols;
  END IF;

  SELECT count(*) INTO v_idx FROM pg_indexes
   WHERE schemaname = 'public' AND indexname = 'idx_xbz_pedidos_retirada';
  IF v_idx <> 1 THEN
    RAISE EXCEPTION 'indice idx_xbz_pedidos_retirada nao criado';
  END IF;
END
$prova$;
