-- E630: a compra (solicitacao) que autorizou cada pedido ao fornecedor e a reserva
-- do envio, para o Supply pedir e cancelar na XBZ sem depender do n8n/Bitrix e sem
-- comprar duas vezes. `GerarPedidos` da XBZ nao tem chave de idempotencia: a trava
-- e' esta tabela, reservada ANTES da chamada externa.
--
-- `xbz_pedidos.compra_solicitacao_id` fica em TEXT (nao UUID): o vinculo nasce do
-- numero da compra, que tambem existe em orcamentos/requisicoes, e o espelho precisa
-- aceitar os dois formatos sem falhar a sincronizacao do cron.

CREATE TABLE IF NOT EXISTS public.xbz_envio_reservas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id UUID NOT NULL,
  acao TEXT NOT NULL CHECK (acao IN ('gerarPedidos', 'cancelarPedido')),
  chave TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'reservado'
    CHECK (status IN ('reservado', 'enviado', 'a_confirmar', 'falhou', 'liberado')),
  reservado_por UUID,
  reservado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  pedido_numero TEXT,
  erro TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, acao, chave)
);

COMMENT ON TABLE public.xbz_envio_reservas IS
  'Trava de envio/cancelamento ao fornecedor XBZ: uma linha por (tenant, acao, compra). Reservada antes da chamada externa; enviado/a_confirmar nunca reenviam sozinhos.';
COMMENT ON COLUMN public.xbz_envio_reservas.chave IS
  'gerarPedidos: id da solicitacao de compra; cancelarPedido: numero do pedido na XBZ.';

GRANT SELECT ON public.xbz_envio_reservas TO authenticated;
GRANT ALL ON public.xbz_envio_reservas TO service_role;
ALTER TABLE public.xbz_envio_reservas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "xbz_envio_reservas_group_read" ON public.xbz_envio_reservas;
CREATE POLICY "xbz_envio_reservas_group_read" ON public.xbz_envio_reservas
  FOR SELECT TO authenticated
  USING (public.tenant_in_my_group(tenant_id));

CREATE INDEX IF NOT EXISTS idx_xbz_envio_reservas_tenant
  ON public.xbz_envio_reservas (tenant_id, reservado_em DESC);

DROP TRIGGER IF EXISTS trg_xbz_envio_reservas_updated ON public.xbz_envio_reservas;
CREATE TRIGGER trg_xbz_envio_reservas_updated BEFORE UPDATE ON public.xbz_envio_reservas
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.xbz_pedidos ADD COLUMN IF NOT EXISTS compra_solicitacao_id TEXT;

COMMENT ON COLUMN public.xbz_pedidos.compra_solicitacao_id IS
  'Solicitacao de compra que autorizou o pedido ao fornecedor (E630). Nulo nos pedidos antigos, espelhados antes do vinculo existir.';

CREATE INDEX IF NOT EXISTS idx_xbz_pedidos_compra
  ON public.xbz_pedidos (tenant_id, compra_solicitacao_id)
  WHERE compra_solicitacao_id IS NOT NULL;