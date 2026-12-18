-- feat(banco): regras de SLA por fornecedor configuraveis (etapa 116)
--
-- Causa raiz: o painel "Configuracoes de SLA" guarda as regras por fornecedor no
-- localStorage do navegador (zusand/store slaSettingsStore com persist) e usa ids
-- inventados ('xbz', 'tech', 'stricker', 'premium', 'asia', 'eco') que nunca casam
-- com fornecedores.id (uuid). Resultado em producao: nenhum fornecedor real jamais
-- recebeu regra, e quem configura em um computador nao ve a regra em outro.
--
-- Correcao: as regras passam a ser gravadas por usuario em notification_preferences
-- (tabela que ja tem RLS por user_id e ja e usada pelas preferencias de notificacao),
-- no campo jsonb supplier_sla_config. Formato:
--   { "<fornecedores.id>": { "enabled": true, "customThreshold": 90 }, ... }
-- e o toggle global de alertas em supplier_alerts (booleano ja existente).
--
-- Idempotente: ADD COLUMN IF NOT EXISTS, sem backfill e sem alterar dados.
ALTER TABLE public.notification_preferences
  ADD COLUMN IF NOT EXISTS supplier_sla_config jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.notification_preferences.supplier_sla_config IS
  'Regras de SLA por fornecedor: chave = fornecedores.id, valor = { enabled, customThreshold }';