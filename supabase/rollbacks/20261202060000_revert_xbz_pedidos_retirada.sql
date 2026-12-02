-- ============================================================================
-- Rollback de 20261202060000_xbz_pedidos_retirada.sql
--
-- ATENCAO: apaga DADO. As 4 colunas guardam o estado de retirada que veio da
-- XBZ; derrubando-as, o historico ja normalizado se perde e so sobra o que
-- estiver dentro do jsonb `raw` das linhas sincronizadas depois.
-- So rode se as colunas estiverem quebrando o upsert do xbz-sync-pedidos.
-- ============================================================================

DROP INDEX IF EXISTS public.idx_xbz_pedidos_retirada;

ALTER TABLE public.xbz_pedidos
  DROP COLUMN IF EXISTS status_retirada,
  DROP COLUMN IF EXISTS pronto_para_retirada,
  DROP COLUMN IF EXISTS expedicao_agendamento_id,
  DROP COLUMN IF EXISTS status_data;
