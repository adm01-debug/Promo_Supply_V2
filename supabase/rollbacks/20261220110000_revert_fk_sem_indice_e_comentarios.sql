-- Desfaz 20261220110000: tira os 4 indices de FK e os 9 comentarios de tabela.

DROP INDEX IF EXISTS public.idx_approval_delegations_delegante;
DROP INDEX IF EXISTS public.idx_comprovantes_fornecedor_pagamento;
DROP INDEX IF EXISTS public.idx_pedido_ocorrencias_pedido;
DROP INDEX IF EXISTS public.idx_produto_personalizacoes_organization;

COMMENT ON TABLE public.evento_destinos IS NULL;
COMMENT ON TABLE public.evento_inbox IS NULL;
COMMENT ON TABLE public.evento_publicacao_falha IS NULL;
COMMENT ON TABLE public.outbox_entregas IS NULL;
COMMENT ON TABLE public.xbz_api_cache IS NULL;
COMMENT ON TABLE public.audit_logs_ancora IS NULL;
COMMENT ON TABLE public.cron_watchdog_seen IS NULL;
COMMENT ON TABLE public.fk_tenant_zero_movidas IS NULL;
COMMENT ON TABLE public.outbox IS NULL;
