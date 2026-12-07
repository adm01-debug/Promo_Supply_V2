-- ============================================================================
-- Rollback de 20261207370000_indices_redundantes.sql
--
-- Recria os 20 indices com o MESMO nome e a MESMA definicao do snapshot de
-- producao (pg_get_indexdef). So' faca isso se uma consulta real regrediu sem o
-- indice dedicado; o indice maior ja' cobre o mesmo prefixo. CREATE INDEX comum
-- pede lock de escrita na tabela enquanto constroi (tabelas pequenas: milisegundos);
-- lock_timeout curto aborta em vez de enfileirar. Idempotente (IF NOT EXISTS).
-- ============================================================================

SET LOCAL lock_timeout = '10s';

CREATE INDEX IF NOT EXISTS idx_alert_subs_user ON public.alert_subscriptions USING btree (user_id);
CREATE INDEX IF NOT EXISTS idx_contracts_supplier_id ON public.contracts USING btree (supplier_id);
CREATE INDEX IF NOT EXISTS idx_contracts_tenant_id ON public.contracts USING btree (tenant_id);
CREATE INDEX IF NOT EXISTS idx_cost_centers_tenant_id ON public.cost_centers USING btree (tenant_id);
CREATE INDEX IF NOT EXISTS idx_cotacoes_tenant ON public.cotacoes USING btree (tenant_id);
CREATE INDEX IF NOT EXISTS idx_department_budgets_cost_center ON public.department_budgets USING btree (cost_center_id);
CREATE INDEX IF NOT EXISTS idx_devolucoes_tenant_id ON public.devolucoes USING btree (tenant_id);
CREATE INDEX IF NOT EXISTS idx_versions_entity ON public.entity_versions USING btree (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_estoque_org ON public.estoque USING btree (organization_id);
CREATE INDEX IF NOT EXISTS idx_fx_lookup ON public.exchange_rates USING btree (base_currency, quote_currency, rate_date DESC);
CREATE INDEX IF NOT EXISTS idx_fornecedores_tenant ON public.fornecedores USING btree (tenant_id);
CREATE INDEX IF NOT EXISTS idx_licitacao_propostas_licitacao ON public.licitacao_propostas USING btree (licitacao_id);
CREATE INDEX IF NOT EXISTS idx_licitacoes_tenant_id ON public.licitacoes USING btree (tenant_id);
CREATE INDEX IF NOT EXISTS idx_notifications_tenant ON public.notifications USING btree (tenant_id);
CREATE INDEX IF NOT EXISTS idx_pagamentos_tenant ON public.pagamentos USING btree (tenant_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_tenant ON public.pedidos USING btree (tenant_id);
CREATE INDEX IF NOT EXISTS idx_produtos_tenant ON public.produtos USING btree (tenant_id);
CREATE INDEX IF NOT EXISTS idx_saved_filters_user_entity ON public.saved_filters USING btree (user_id, entity_type);
CREATE INDEX IF NOT EXISTS idx_solicitacoes_tenant ON public.solicitacoes USING btree (tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_tenants_user ON public.user_tenants USING btree (user_id);

DO $prova$
DECLARE
  r record;
  v_atual text;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('idx_alert_subs_user', 'CREATE INDEX idx_alert_subs_user ON public.alert_subscriptions USING btree (user_id)'),
    ('idx_contracts_supplier_id', 'CREATE INDEX idx_contracts_supplier_id ON public.contracts USING btree (supplier_id)'),
    ('idx_contracts_tenant_id', 'CREATE INDEX idx_contracts_tenant_id ON public.contracts USING btree (tenant_id)'),
    ('idx_cost_centers_tenant_id', 'CREATE INDEX idx_cost_centers_tenant_id ON public.cost_centers USING btree (tenant_id)'),
    ('idx_cotacoes_tenant', 'CREATE INDEX idx_cotacoes_tenant ON public.cotacoes USING btree (tenant_id)'),
    ('idx_department_budgets_cost_center', 'CREATE INDEX idx_department_budgets_cost_center ON public.department_budgets USING btree (cost_center_id)'),
    ('idx_devolucoes_tenant_id', 'CREATE INDEX idx_devolucoes_tenant_id ON public.devolucoes USING btree (tenant_id)'),
    ('idx_versions_entity', 'CREATE INDEX idx_versions_entity ON public.entity_versions USING btree (entity_type, entity_id)'),
    ('idx_estoque_org', 'CREATE INDEX idx_estoque_org ON public.estoque USING btree (organization_id)'),
    ('idx_fx_lookup', 'CREATE INDEX idx_fx_lookup ON public.exchange_rates USING btree (base_currency, quote_currency, rate_date DESC)'),
    ('idx_fornecedores_tenant', 'CREATE INDEX idx_fornecedores_tenant ON public.fornecedores USING btree (tenant_id)'),
    ('idx_licitacao_propostas_licitacao', 'CREATE INDEX idx_licitacao_propostas_licitacao ON public.licitacao_propostas USING btree (licitacao_id)'),
    ('idx_licitacoes_tenant_id', 'CREATE INDEX idx_licitacoes_tenant_id ON public.licitacoes USING btree (tenant_id)'),
    ('idx_notifications_tenant', 'CREATE INDEX idx_notifications_tenant ON public.notifications USING btree (tenant_id)'),
    ('idx_pagamentos_tenant', 'CREATE INDEX idx_pagamentos_tenant ON public.pagamentos USING btree (tenant_id)'),
    ('idx_pedidos_tenant', 'CREATE INDEX idx_pedidos_tenant ON public.pedidos USING btree (tenant_id)'),
    ('idx_produtos_tenant', 'CREATE INDEX idx_produtos_tenant ON public.produtos USING btree (tenant_id)'),
    ('idx_saved_filters_user_entity', 'CREATE INDEX idx_saved_filters_user_entity ON public.saved_filters USING btree (user_id, entity_type)'),
    ('idx_solicitacoes_tenant', 'CREATE INDEX idx_solicitacoes_tenant ON public.solicitacoes USING btree (tenant_id)'),
    ('idx_user_tenants_user', 'CREATE INDEX idx_user_tenants_user ON public.user_tenants USING btree (user_id)')
  ) AS t(nome, definicao)
  LOOP
    SELECT pg_get_indexdef(to_regclass('public.' || r.nome)) INTO v_atual;
    IF v_atual IS DISTINCT FROM r.definicao THEN
      RAISE EXCEPTION 'rollback IDX-07: % esta como [%], esperado [%]', r.nome, v_atual, r.definicao;
    END IF;
  END LOOP;
  RAISE NOTICE 'rollback IDX-07: 20 indices recriados com a definicao do snapshot';
END
$prova$;
