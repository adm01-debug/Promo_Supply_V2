# Índices

Uso e tamanho em `stats.md`.

| tabela | índice | método | colunas | único | válido | predicado |
|---|---|---|---|---|---|---|
| public.account_lockouts | account_lockouts_email_key | btree | email | sim | sim |  |
| public.account_lockouts | account_lockouts_pkey | btree | id | sim | sim |  |
| public.account_lockouts | idx_account_lockouts_email_lower | btree |  | não | sim |  |
| public.account_lockouts | idx_account_lockouts_locked_until | btree | locked_until | não | sim | `(locked_until IS NOT NULL)` |
| public.acesso_auditoria | acesso_auditoria_colaborador_idx | btree | colaborador_id, criado_em | não | sim |  |
| public.acesso_auditoria | acesso_auditoria_entidade_idx | btree | entidade, entidade_id, criado_em | não | sim |  |
| public.acesso_auditoria | acesso_auditoria_pkey | btree | id | sim | sim |  |
| public.acesso_delegacao | acesso_delegacao_de_idx | btree | de_colaborador, inicio, fim | não | sim | `(revogada_em IS NULL)` |
| public.acesso_delegacao | acesso_delegacao_para_idx | btree | para_colaborador, inicio, fim | não | sim | `(revogada_em IS NULL)` |
| public.acesso_delegacao | acesso_delegacao_pkey | btree | id | sim | sim |  |
| public.acesso_papeis | acesso_papeis_colaborador_id_sistema_papel_key | btree | colaborador_id, sistema, papel | sim | sim |  |
| public.acesso_papeis | acesso_papeis_colaborador_idx | btree | colaborador_id | não | sim | `ativo` |
| public.acesso_papeis | acesso_papeis_papel_idx | btree | papel | não | sim | `ativo` |
| public.acesso_papeis | acesso_papeis_pkey | btree | id | sim | sim |  |
| public.acesso_usuario | acesso_usuario_auth_user_id_key | btree | auth_user_id | sim | sim |  |
| public.acesso_usuario | acesso_usuario_auth_user_id_uidx | btree | auth_user_id | sim | sim | `(auth_user_id IS NOT NULL)` |
| public.acesso_usuario | acesso_usuario_chefe_idx | btree | chefe_id | não | sim |  |
| public.acesso_usuario | acesso_usuario_colaborador_uidx | btree | colaborador_id | sim | sim | `(colaborador_id IS NOT NULL)` |
| public.acesso_usuario | acesso_usuario_conta_uidx | btree |  | sim | sim | `(COALESCE(user_id, auth_user_id) IS NOT NULL)` |
| public.acesso_usuario | acesso_usuario_departamento_idx | btree | departamento_id | não | sim |  |
| public.acesso_usuario | acesso_usuario_dp_idx | btree | dp_colaborador_id | não | sim |  |
| public.acesso_usuario | acesso_usuario_dp_uidx | btree | dp_colaborador_id | sim | sim | `(dp_colaborador_id IS NOT NULL)` |
| public.acesso_usuario | acesso_usuario_pkey | btree | colaborador_id | sim | sim |  |
| public.acesso_usuario | acesso_usuario_time_id_idx | btree | time_id | não | sim | `(time_id IS NOT NULL)` |
| public.acesso_usuario | acesso_usuario_time_idx | btree | time_id | não | sim |  |
| public.acesso_usuario | acesso_usuario_user_id_uidx | btree | user_id | sim | sim | `(user_id IS NOT NULL)` |
| public.active_sessions | active_sessions_pkey | btree | id | sim | sim |  |
| public.active_sessions | active_sessions_session_token_key | btree | session_token | sim | sim |  |
| public.active_sessions | idx_active_sessions_tenant | btree | tenant_id | não | sim |  |
| public.active_sessions | idx_active_sessions_user | btree | user_id | não | sim |  |
| public.alcada_dd135_regras_copia | alcada_dd135_regras_copia_pkey | btree | id | sim | sim |  |
| public.alert_subscriptions | alert_subscriptions_pkey | btree | id | sim | sim |  |
| public.alert_subscriptions | alert_subscriptions_user_id_alert_type_channel_key | btree | user_id, alert_type, channel | sim | sim |  |
| public.alert_subscriptions | idx_alert_subs_type | btree | alert_type | não | sim | `(alert_type IS NOT NULL)` |
| public.allowed_countries | allowed_countries_country_code_key | btree | country_code | sim | sim |  |
| public.allowed_countries | allowed_countries_pkey | btree | id | sim | sim |  |
| public.allowed_countries | idx_allowed_countries_added_by | btree | added_by | não | sim |  |
| public.approval_delegations | approval_delegations_no_overlap | gist | delegante_id, tenant_id | não | sim | `(ativo = true)` |
| public.approval_delegations | approval_delegations_pkey | btree | id | sim | sim |  |
| public.approval_delegations | idx_approval_delegations_delegado_id | btree | delegado_id | não | sim |  |
| public.approval_delegations | idx_approval_delegations_delegante | btree | delegante_id | não | sim |  |
| public.approval_delegations | idx_approval_delegations_org | btree | organization_id | não | sim |  |
| public.approval_delegations | idx_approval_delegations_tenant_id | btree | tenant_id | não | sim |  |
| public.approval_history | approval_history_pkey | btree | id | sim | sim |  |
| public.approval_history | idx_approval_history_solicitacao_id | btree | solicitacao_id | não | sim |  |
| public.approval_history | idx_approval_history_step_id | btree | step_id | não | sim |  |
| public.approval_history | idx_approval_history_tenant_id | btree | tenant_id | não | sim |  |
| public.approval_history | idx_approval_history_usuario_id | btree | usuario_id | não | sim |  |
| public.approval_history | idx_approval_history_workflow_id | btree | workflow_id | não | sim |  |
| public.approval_rules | approval_rules_pkey | btree | id | sim | sim |  |
| public.approval_rules | idx_approval_rules_categoria_id | btree | categoria_id | não | sim |  |
| public.approval_rules | idx_approval_rules_cost_center | btree | cost_center_id | não | sim |  |
| public.approval_rules | idx_approval_rules_escalacao_para | btree | escalacao_para | não | sim |  |
| public.approval_rules | idx_approval_rules_org | btree | organization_id | não | sim |  |
| public.approval_rules | idx_approval_rules_tenant_id | btree | tenant_id | não | sim |  |
| public.approval_steps | approval_steps_pkey | btree | id | sim | sim |  |
| public.approval_steps | idx_approval_steps_aprovador_efetivo_id | btree | aprovador_efetivo_id | não | sim |  |
| public.approval_steps | idx_approval_steps_aprovador_id | btree | aprovador_id | não | sim |  |
| public.approval_steps | idx_approval_steps_delegacao_id | btree | delegacao_id | não | sim |  |
| public.approval_steps | idx_approval_steps_organization_id | btree | organization_id | não | sim |  |
| public.approval_steps | idx_approval_steps_tenant_id | btree | tenant_id | não | sim |  |
| public.approval_steps | idx_approval_steps_workflow_status_prazo | btree | workflow_id, status, prazo_limite | não | sim |  |
| public.approval_workflows | approval_workflows_pkey | btree | id | sim | sim |  |
| public.approval_workflows | idx_approval_workflows_categoria_id | btree | categoria_id | não | sim |  |
| public.approval_workflows | idx_approval_workflows_org_status | btree | organization_id, status | não | sim |  |
| public.approval_workflows | idx_approval_workflows_rule_id | btree | rule_id | não | sim |  |
| public.approval_workflows | idx_approval_workflows_solicitacao_id | btree | solicitacao_id | não | sim |  |
| public.approval_workflows | idx_approval_workflows_tenant_id | btree | tenant_id | não | sim |  |
| public.auction_bids | auction_bids_pkey | btree | id | sim | sim |  |
| public.auction_bids | idx_auction_bids_event_id | btree | event_id | não | sim |  |
| public.auction_bids | idx_auction_bids_fornecedor_id | btree | fornecedor_id | não | sim |  |
| public.auction_bids | idx_auction_bids_invitation_id | btree | invitation_id | não | sim |  |
| public.auction_bids | idx_auction_bids_lot_id | btree | lot_id | não | sim |  |
| public.auction_bids | idx_auction_bids_tenant_id | btree | tenant_id | não | sim |  |
| public.audit_logs | audit_logs_pkey | btree | id, created_at | sim | sim |  |
| public.audit_logs | audit_logs_sequencia_uidx | btree | sequencia | sim | sim |  |
| public.audit_logs | idx_audit_logs_action_type | btree | action_type | não | sim |  |
| public.audit_logs | idx_audit_logs_created_at | btree | created_at | não | sim |  |
| public.audit_logs | idx_audit_logs_entity_id | btree | entity_id | não | sim |  |
| public.audit_logs | idx_audit_logs_entity_type_id | btree | entity_type, entity_id | não | sim |  |
| public.audit_logs | idx_audit_logs_org_created | btree | organization_id, created_at | não | sim |  |
| public.audit_logs | idx_audit_logs_tenant | btree | tenant_id | não | sim |  |
| public.audit_logs | idx_audit_logs_user_id | btree | user_id | não | sim |  |
| public.audit_logs_ancora | audit_logs_ancora_pkey | btree | id | sim | sim |  |
| public.blocked_countries | blocked_countries_country_code_key | btree | country_code | sim | sim |  |
| public.blocked_countries | blocked_countries_pkey | btree | id | sim | sim |  |
| public.blocked_countries | idx_blocked_countries_blocked_by | btree | blocked_by | não | sim |  |
| public.blocked_ips | blocked_ips_ip_address_key | btree | ip_address | sim | sim |  |
| public.blocked_ips | blocked_ips_pkey | btree | id | sim | sim |  |
| public.blocked_ips | idx_blocked_ips_blocked_by | btree | blocked_by | não | sim |  |
| public.budget_audit_logs | budget_audit_logs_pkey | btree | id | sim | sim |  |
| public.budget_audit_logs | idx_budget_audit_logs_budget_id | btree | budget_id | não | sim |  |
| public.budget_audit_logs | idx_budget_audit_logs_user_id | btree | user_id | não | sim |  |
| public.budget_transactions | budget_transactions_pkey | btree | id | sim | sim |  |
| public.budget_transactions | idx_budget_transactions_cost_center_id | btree | cost_center_id | não | sim |  |
| public.budget_transactions | idx_budget_transactions_created_by | btree | created_by | não | sim |  |
| public.budget_transactions | idx_budget_transactions_ref | btree | reference_type, reference_id | não | sim |  |
| public.budget_transactions | idx_budget_transactions_tenant_id | btree | tenant_id | não | sim |  |
| public.categorias | categorias_pkey | btree | id | sim | sim |  |
| public.categorias | idx_categorias_codigo_unspsc | btree | codigo_unspsc | não | sim |  |
| public.categorias | idx_categorias_org_ativo_nome | btree | organization_id, ativo, nome | não | sim |  |
| public.categorias | idx_categorias_tenant | btree | tenant_id | não | sim |  |
| public.category_strategies | category_strategies_pkey | btree | id | sim | sim |  |
| public.category_strategies | idx_category_strategies_categoria_id | btree | categoria_id | não | sim |  |
| public.category_strategies | idx_category_strategies_organization_id | btree | organization_id | não | sim |  |
| public.category_strategies | idx_category_strategies_tenant_id | btree | tenant_id | não | sim |  |
| public.chave_mestra_alvo | chave_mestra_alvo_entidade_idx | btree | entidade | não | sim |  |
| public.chave_mestra_alvo | chave_mestra_alvo_pkey | btree | tabela | sim | sim |  |
| public.chave_mestra_registro | chave_mestra_registro_pkey | btree | entidade | sim | sim |  |
| public.checkpoint_snapshots | checkpoint_snapshots_pkey | btree | id | sim | sim |  |
| public.checkpoint_snapshots | idx_checkpoint_snapshots_captured_at | btree | captured_at | não | sim |  |
| public.comprovantes_fornecedor | comprovantes_fornecedor_chave_idempotencia_key | btree | chave_idempotencia | sim | sim |  |
| public.comprovantes_fornecedor | comprovantes_fornecedor_evento_id_key | btree | evento_id | sim | sim |  |
| public.comprovantes_fornecedor | comprovantes_fornecedor_pedido_idx | btree | pedido_id | não | sim |  |
| public.comprovantes_fornecedor | comprovantes_fornecedor_pendentes_idx | btree | tenant_id | não | sim | `(envio_status = 'pendente_envio'::text)` |
| public.comprovantes_fornecedor | comprovantes_fornecedor_pkey | btree | id | sim | sim |  |
| public.comprovantes_fornecedor | idx_comprovantes_fornecedor_pagamento | btree | pagamento_id | não | sim |  |
| public.contact_notes | contact_notes_pkey | btree | id | sim | sim |  |
| public.contact_notes | idx_contact_notes_author_id | btree | author_id | não | sim |  |
| public.contact_notes | idx_contact_notes_contact_id | btree | contact_id | não | sim |  |
| public.contact_notes | idx_contact_notes_fornecedor_id | btree | fornecedor_id | não | sim |  |
| public.contact_notes | idx_contact_notes_tenant_id | btree | tenant_id | não | sim |  |
| public.contract_documents | contract_documents_pkey | btree | id | sim | sim |  |
| public.contract_documents | idx_contract_documents_contract_id | btree | contract_id | não | sim |  |
| public.contract_documents | idx_contract_documents_tenant_id | btree | tenant_id | não | sim |  |
| public.contract_history | contract_history_pkey | btree | id | sim | sim |  |
| public.contract_history | idx_contract_history_contract_id | btree | contract_id | não | sim |  |
| public.contract_history | idx_contract_history_tenant_id | btree | tenant_id | não | sim |  |
| public.contract_items | contract_items_pkey | btree | id | sim | sim |  |
| public.contract_items | idx_contract_items_contract_id | btree | contract_id | não | sim |  |
| public.contract_items | idx_contract_items_tenant_id | btree | tenant_id | não | sim |  |
| public.contract_penalties | contract_penalties_pkey | btree | id | sim | sim |  |
| public.contract_penalties | idx_contract_penalties_contract_id | btree | contract_id | não | sim |  |
| public.contract_penalties | idx_contract_penalties_pagamento_id | btree | pagamento_id | não | sim |  |
| public.contract_penalties | idx_contract_penalties_pedido_id | btree | pedido_id | não | sim |  |
| public.contract_penalties | idx_contract_penalties_tenant_id | btree | tenant_id | não | sim |  |
| public.contracts | contracts_pkey | btree | id | sim | sim |  |
| public.contracts | idx_contracts_currency | btree | currency | não | sim |  |
| public.contracts | idx_contracts_organization_id | btree | organization_id | não | sim |  |
| public.contracts | idx_contracts_supplier_created | btree | supplier_id, created_at | não | sim |  |
| public.contracts | uq_contracts_tenant_contract_number | btree | tenant_id, contract_number | sim | sim |  |
| public.contratos_produzidos | contratos_produzidos_pkey | btree | tipo | sim | sim |  |
| public.cost_centers | cost_centers_pkey | btree | id | sim | sim |  |
| public.cost_centers | idx_cost_centers_manager | btree | manager_id | não | sim |  |
| public.cost_centers | idx_cost_centers_parent | btree | parent_id | não | sim |  |
| public.cost_centers | uq_cost_centers_tenant_code | btree | tenant_id, code | sim | sim |  |
| public.cotacoes | cotacoes_pkey | btree | id | sim | sim |  |
| public.cotacoes | idx_cotacoes_avaliador_id | btree | avaliador_id | não | sim |  |
| public.cotacoes | idx_cotacoes_currency | btree | currency | não | sim |  |
| public.cotacoes | idx_cotacoes_dashboard | btree | status, created_at | não | sim |  |
| public.cotacoes | idx_cotacoes_follow_up_status | btree | follow_up_status | não | sim |  |
| public.cotacoes | idx_cotacoes_fornecedor_created | btree | fornecedor_id, created_at | não | sim |  |
| public.cotacoes | idx_cotacoes_org_status | btree | organization_id, status | não | sim |  |
| public.cotacoes | idx_cotacoes_solicitacao_fornecedor | btree | solicitacao_id, fornecedor_id | não | sim |  |
| public.cotacoes | idx_cotacoes_tipo_item | btree | organization_id, tipo | não | sim | `(tipo <> 'material'::text)` |
| public.cotacoes | uq_cotacoes_tenant_numero | btree | tenant_id, numero | sim | sim |  |
| public.creditos_fornecedor | creditos_fornecedor_pkey | btree | id | sim | sim |  |
| public.creditos_fornecedor | idx_creditos_fornecedor | btree | fornecedor_id | não | sim |  |
| public.creditos_fornecedor | idx_creditos_fornecedor_devolucao_id | btree | devolucao_id | não | sim |  |
| public.creditos_fornecedor | idx_creditos_fornecedor_tenant_id | btree | tenant_id | não | sim |  |
| public.creditos_fornecedor | idx_creditos_fornecedor_utilizado_em_pagamento_id | btree | utilizado_em_pagamento_id | não | sim |  |
| public.creditos_fornecedor | idx_creditos_status | btree | status | não | sim |  |
| public.cron_heartbeats | cron_heartbeats_pkey | btree | job_name | sim | sim |  |
| public.cron_watchdog_seen | cron_watchdog_seen_pkey | btree | jobid | sim | sim |  |
| public.currencies | currencies_pkey | btree | code | sim | sim |  |
| public.dashboard_filter_favorites | dashboard_filter_favorites_pkey | btree | id | sim | sim |  |
| public.dashboard_filter_favorites | idx_dashboard_filters_org | btree | organization_id | não | sim |  |
| public.dashboard_layouts | dashboard_layouts_pkey | btree | id | sim | sim |  |
| public.dashboard_layouts | dashboard_layouts_user_id_dashboard_id_key | btree | user_id, dashboard_id | sim | sim |  |
| public.deadlock_snapshots | deadlock_snapshots_pkey | btree | id | sim | sim |  |
| public.deadlock_snapshots | idx_deadlock_snapshots_captured_at_brin | brin | captured_at | não | sim |  |
| public.department_budgets | department_budgets_pkey | btree | id | sim | sim |  |
| public.department_budgets | idx_department_budgets_tenant_id | btree | tenant_id | não | sim |  |
| public.department_budgets | idx_dept_budgets_org | btree | organization_id | não | sim |  |
| public.department_budgets | idx_unique_budget_period | btree | cost_center_id, ano | sim | sim |  |
| public.dependency_health | dependency_health_pkey | btree | id | sim | sim |  |
| public.dependency_health | idx_dependency_health_updated_by | btree | updated_by | não | sim |  |
| public.dependency_health_history | dependency_health_history_generated_at_idx | btree | generated_at | não | sim |  |
| public.dependency_health_history | dependency_health_history_pkey | btree | id | sim | sim |  |
| public.dependency_health_history | idx_dependency_health_history_created_by | btree | created_by | não | sim |  |
| public.devolucao_itens | devolucao_itens_pkey | btree | id | sim | sim |  |
| public.devolucao_itens | idx_devolucao_itens_devolucao | btree | devolucao_id | não | sim |  |
| public.devolucao_itens | idx_devolucao_itens_pedido_item_id | btree | pedido_item_id | não | sim |  |
| public.devolucao_itens | idx_devolucao_itens_produto_id | btree | produto_id | não | sim |  |
| public.devolucao_itens | idx_devolucao_itens_tenant_id | btree | tenant_id | não | sim |  |
| public.devolucoes | devolucoes_pkey | btree | id | sim | sim |  |
| public.devolucoes | idx_devolucoes_aprovador_id | btree | aprovador_id | não | sim |  |
| public.devolucoes | idx_devolucoes_fornecedor | btree | fornecedor_id | não | sim |  |
| public.devolucoes | idx_devolucoes_pedido | btree | pedido_id | não | sim |  |
| public.devolucoes | idx_devolucoes_solicitante_id | btree | solicitante_id | não | sim |  |
| public.devolucoes | idx_devolucoes_status | btree | status | não | sim |  |
| public.devolucoes | uq_devolucoes_tenant_numero | btree | tenant_id, numero | sim | sim |  |
| public.edge_function_calls | edge_function_calls_pkey | btree | request_id | sim | sim |  |
| public.edge_function_calls | idx_edge_function_calls_funcao_fired | btree | function_name, fired_at | não | sim |  |
| public.edge_function_calls | idx_edge_function_calls_pendentes | btree | function_name, fired_at | não | sim | `(checked_at IS NULL)` |
| public.erp_connections | erp_connections_pkey | btree | id | sim | sim |  |
| public.erp_connections | idx_erp_connections_tenant | btree | tenant_id | não | sim |  |
| public.erp_sync_log | erp_sync_log_pkey | btree | id | sim | sim |  |
| public.erp_sync_log | idx_erp_sync_external_id | btree | external_id | não | sim |  |
| public.erp_sync_log | idx_erp_sync_log_tenant_id | btree | tenant_id | não | sim |  |
| public.erp_sync_log | idx_erp_sync_status_date | btree | connection_id, status, created_at | não | sim |  |
| public.estoque | estoque_organization_id_produto_id_localizacao_key | btree | organization_id, produto_id, localizacao | sim | sim |  |
| public.estoque | estoque_pkey | btree | id | sim | sim |  |
| public.estoque | idx_estoque_produto | btree | produto_id | não | sim |  |
| public.estoque_movimentacoes | estoque_movimentacoes_pkey | btree | id | sim | sim |  |
| public.estoque_movimentacoes | idx_estoque_movimentacoes_usuario_id | btree | usuario_id | não | sim |  |
| public.estoque_movimentacoes | idx_movimentacoes_estoque | btree | estoque_id | não | sim |  |
| public.estoque_movimentacoes | idx_movimentacoes_org | btree | organization_id | não | sim |  |
| public.evento_destinos | evento_destinos_pkey | btree | nome | sim | sim |  |
| public.evento_inbox | evento_inbox_motivo_idx | btree | motivo, tipo, recebido_em | não | sim | `(motivo IS NOT NULL)` |
| public.evento_inbox | evento_inbox_ocorrencia_por_pedido | btree |  | não | sim | `(tipo = 'ocorrencia.aberta'::text)` |
| public.evento_inbox | evento_inbox_pkey | btree | evento_id | sim | sim |  |
| public.evento_inbox | evento_inbox_tipo_idx | btree | tipo, recebido_em | não | sim |  |
| public.evento_inbox | evento_inbox_triagem_por_pedido | btree |  | não | sim | `(tipo = 'triagem.ok'::text)` |
| public.evento_inbox_erros | evento_inbox_erros_abertos_idx | btree | ultimo_em | não | sim | `(resolvido_em IS NULL)` |
| public.evento_inbox_erros | evento_inbox_erros_pkey | btree | evento_id | sim | sim |  |
| public.evento_publicacao_falha | evento_publicacao_falha_aberta_idx | btree | tipo, id | não | sim | `(republicado_em IS NULL)` |
| public.evento_publicacao_falha | evento_publicacao_falha_pkey | btree | id | sim | sim |  |
| public.evento_publicacao_falha | evento_publicacao_falha_vez_idx | btree | criado_em | não | sim |  |
| public.exchange_rates | exchange_rates_base_currency_quote_currency_rate_date_sourc_key | btree | base_currency, quote_currency, rate_date, source | sim | sim |  |
| public.exchange_rates | exchange_rates_pkey | btree | id | sim | sim |  |
| public.exchange_rates | idx_exchange_rates_quote_currency | btree | quote_currency | não | sim |  |
| public.financial_audit_logs | financial_audit_logs_pkey | btree | id | sim | sim |  |
| public.financial_audit_logs | idx_financial_audit_logs_user_id | btree | user_id | não | sim |  |
| public.fiscal_documents | fiscal_documents_pkey | btree | id | sim | sim |  |
| public.fiscal_documents | idx_fiscal_documents_fornecedor_id | btree | fornecedor_id | não | sim |  |
| public.fiscal_documents | idx_fiscal_documents_organization_id | btree | organization_id | não | sim |  |
| public.fiscal_documents | idx_fiscal_documents_pedido_id | btree | pedido_id | não | sim |  |
| public.fiscal_documents | idx_fiscal_documents_tenant | btree | tenant_id | não | sim |  |
| public.fiscal_documents | uq_fiscal_documents_chave | btree | chave_acesso | sim | sim | `((chave_acesso IS NOT NULL) AND (chave_acesso <> ''::text))` |
| public.fiscal_documents | uq_fiscal_documents_nf | btree | tenant_id, fornecedor_id, serie, numero_nf | sim | sim | `(fornecedor_id IS NOT NULL)` |
| public.fiscal_events | fiscal_events_pkey | btree | id | sim | sim |  |
| public.fiscal_events | idx_fiscal_events_document | btree | document_id | não | sim |  |
| public.fiscal_events | idx_fiscal_events_status | btree | status | não | sim |  |
| public.fiscal_events | idx_fiscal_events_tenant | btree | tenant_id | não | sim |  |
| public.fk_tenant_zero_movidas | fk_tenant_zero_movidas_pkey | btree | id | sim | sim |  |
| public.fornecedor_categorias | fornecedor_categorias_fornecedor_id_categoria_id_key | btree | fornecedor_id, categoria_id | sim | sim |  |
| public.fornecedor_categorias | fornecedor_categorias_pkey | btree | id | sim | sim |  |
| public.fornecedor_categorias | idx_fornecedor_categorias_categoria_id | btree | categoria_id | não | sim |  |
| public.fornecedor_homologacao | fornecedor_homologacao_pkey | btree | id | sim | sim |  |
| public.fornecedor_homologacao | fornecedor_homologacao_um_por_fornecedor | btree | fornecedor_id | sim | sim |  |
| public.fornecedor_homologacao | idx_fornecedor_homologacao_tenant | btree | tenant_id, desfecho | não | sim |  |
| public.fornecedor_homologacao | ix_public_fornecedor_homologacao_singu_fornecedor_id | btree | singu_fornecedor_id | não | sim |  |
| public.fornecedor_homologacao_checklist | fornecedor_homologacao_checklist_pkey | btree | id | sim | sim |  |
| public.fornecedor_homologacao_checklist | fornecedor_homologacao_checklist_um_por_item | btree | fornecedor_id, item | sim | sim |  |
| public.fornecedor_homologacao_checklist | idx_fornecedor_homologacao_checklist_fornecedor | btree | fornecedor_id | não | sim |  |
| public.fornecedor_usuarios | fornecedor_usuarios_convite_hash_key | btree | convite_hash | sim | sim |  |
| public.fornecedor_usuarios | fornecedor_usuarios_fornecedor_id_email_key | btree | fornecedor_id, email | sim | sim |  |
| public.fornecedor_usuarios | fornecedor_usuarios_pkey | btree | id | sim | sim |  |
| public.fornecedor_usuarios | idx_fornecedor_usuarios_email | btree | email | não | sim |  |
| public.fornecedor_usuarios | idx_fornecedor_usuarios_tenant_id | btree | tenant_id | não | sim |  |
| public.fornecedor_usuarios | idx_fornecedor_usuarios_user_id | btree | user_id | não | sim |  |
| public.fornecedores | fornecedores_pkey | btree | id | sim | sim |  |
| public.fornecedores | idx_fornecedores_created_by | btree | created_by | não | sim |  |
| public.fornecedores | idx_fornecedores_email_lower | btree |  | não | sim | `(email IS NOT NULL)` |
| public.fornecedores | idx_fornecedores_org_razao | btree | organization_id, razao_social | não | sim |  |
| public.fornecedores | idx_fornecedores_org_status_razao | btree | organization_id, status, razao_social | não | sim |  |
| public.fornecedores | idx_fornecedores_razao_lower | btree |  | não | sim | `(status = 'ativo'::text)` |
| public.fornecedores | idx_fornecedores_razao_social | btree | razao_social | não | sim |  |
| public.fornecedores | idx_fornecedores_status | btree | status | não | sim |  |
| public.fornecedores | idx_fornecedores_telefone | btree | telefone | não | sim | `(telefone IS NOT NULL)` |
| public.fornecedores | idx_fornecedores_tipo | btree | tipo | não | sim |  |
| public.fornecedores | ix_public_fornecedores_singu_fornecedor_id | btree | singu_fornecedor_id | não | sim |  |
| public.fornecedores | uq_fornecedores_tenant_cnpj | btree | tenant_id, cnpj | sim | sim | `(cnpj IS NOT NULL)` |
| public.fornecedores | uq_fornecedores_tenant_codigo | btree | tenant_id, codigo | sim | sim |  |
| public.fornecedores | uq_fornecedores_tenant_singu | btree | tenant_id, singu_company_id | sim | sim | `(singu_company_id IS NOT NULL)` |
| public.geo_access_logs | brin_geo_access_logs_created | brin | created_at | não | sim |  |
| public.geo_access_logs | geo_access_logs_pkey | btree | id | sim | sim |  |
| public.geo_access_logs | idx_geo_logs_country | btree | country_code | não | sim |  |
| public.geo_access_logs | idx_geo_logs_created | btree | created_at | não | sim |  |
| public.geo_settings | geo_settings_pkey | btree | id | sim | sim |  |
| public.geo_settings | idx_geo_settings_updated_by | btree | updated_by | não | sim |  |
| public.health_scan_runs | health_scan_runs_pkey | btree | id | sim | sim |  |
| public.health_scan_runs | idx_health_scan_runs_scan_name_started | btree | scan_name, started_at | não | sim | `(scan_name IS NOT NULL)` |
| public.health_scan_runs | idx_health_scan_runs_started_at | btree | started_at | não | sim |  |
| public.integration_outbox | idx_outbox_tenant | btree | tenant_id, created_at | não | sim |  |
| public.integration_outbox | idx_outbox_worker | btree | status, next_attempt_at | não | sim | `(status = ANY (ARRAY['pending'::text, 'retrying'::text]))` |
| public.integration_outbox | integration_outbox_pkey | btree | id | sim | sim |  |
| public.integration_outbox | uq_integration_outbox_idempotency_key | btree |  | sim | sim | `(payload ? 'idempotency_key'::text)` |
| public.ip_whitelist | idx_ip_whitelist_created_by | btree | created_by | não | sim |  |
| public.ip_whitelist | ip_whitelist_ip_address_key | btree | ip_address | sim | sim |  |
| public.ip_whitelist | ip_whitelist_pkey | btree | id | sim | sim |  |
| public.licitacao_lances | idx_licitacao_lances_fornecedor_id | btree | fornecedor_id | não | sim |  |
| public.licitacao_lances | idx_licitacao_lances_licitacao_id | btree | licitacao_id | não | sim |  |
| public.licitacao_lances | idx_licitacao_lances_tenant_id | btree | tenant_id | não | sim |  |
| public.licitacao_lances | licitacao_lances_pkey | btree | id | sim | sim |  |
| public.licitacao_propostas | idx_licitacao_propostas_fornecedor_id | btree | fornecedor_id | não | sim |  |
| public.licitacao_propostas | idx_licitacao_propostas_tenant_id | btree | tenant_id | não | sim |  |
| public.licitacao_propostas | licitacao_propostas_licitacao_id_fornecedor_id_key | btree | licitacao_id, fornecedor_id | sim | sim |  |
| public.licitacao_propostas | licitacao_propostas_pkey | btree | id | sim | sim |  |
| public.licitacoes | idx_licitacoes_fornecedor_vencedor_id | btree | fornecedor_vencedor_id | não | sim |  |
| public.licitacoes | idx_licitacoes_modalidade | btree | modalidade | não | sim |  |
| public.licitacoes | idx_licitacoes_organization_id | btree | organization_id | não | sim |  |
| public.licitacoes | idx_licitacoes_responsavel_id | btree | responsavel_id | não | sim |  |
| public.licitacoes | idx_licitacoes_status | btree | status | não | sim |  |
| public.licitacoes | licitacoes_pkey | btree | id | sim | sim |  |
| public.licitacoes | uq_licitacoes_tenant_numero | btree | tenant_id, numero | sim | sim |  |
| public.login_attempts | brin_login_attempts_created | brin | created_at | não | sim |  |
| public.login_attempts | idx_login_attempts_created | btree | created_at | não | sim |  |
| public.login_attempts | idx_login_attempts_email | btree | email | não | sim |  |
| public.login_attempts | idx_login_attempts_email_lower | btree |  | não | sim |  |
| public.login_attempts | idx_login_attempts_ip | btree | ip_address | não | sim |  |
| public.login_attempts | login_attempts_pkey | btree | id | sim | sim |  |
| public.mfa_settings | mfa_settings_pkey | btree | id | sim | sim |  |
| public.mfa_settings | mfa_settings_user_id_key | btree | user_id | sim | sim |  |
| public.mv_dashboard_kpis | idx_mv_dashboard_kpis_pk | btree | tenant_id, dia | sim | sim |  |
| public.negotiation_analyses | idx_negotiation_analyses_cotacao_id | btree | cotacao_id | não | sim |  |
| public.negotiation_analyses | idx_negotiation_analyses_solicitacao_id | btree | solicitacao_id | não | sim |  |
| public.negotiation_analyses | negotiation_analyses_pkey | btree | id | sim | sim |  |
| public.notification_preferences | notification_preferences_pkey | btree | id | sim | sim |  |
| public.notification_preferences | notification_preferences_user_id_key | btree | user_id | sim | sim |  |
| public.notifications | idx_notifications_pending_email | btree | created_at | não | sim | `(sent_email = false)` |
| public.notifications | idx_notifications_pending_push | btree | created_at | não | sim | `(sent_push = false)` |
| public.notifications | idx_notifications_tenant_created | btree | tenant_id, created_at | não | sim |  |
| public.notifications | idx_notifications_user_created | btree | user_id, created_at | não | sim |  |
| public.notifications | idx_notifications_user_unread_created | btree | user_id, created_at | não | sim | `(read = false)` |
| public.notifications | notifications_pkey | btree | id | sim | sim |  |
| public.order_contracts | idx_order_contracts_contract_id | btree | contract_id | não | sim |  |
| public.order_contracts | idx_order_contracts_tenant_id | btree | tenant_id | não | sim |  |
| public.order_contracts | order_contracts_order_id_contract_id_key | btree | order_id, contract_id | sim | sim |  |
| public.order_contracts | order_contracts_pkey | btree | id | sim | sim |  |
| public.organizations | organizations_pkey | btree | id | sim | sim |  |
| public.organizations | organizations_slug_key | btree | slug | sim | sim |  |
| public.outbox | outbox_pkey | btree | evento_id | sim | sim |  |
| public.outbox | outbox_tipo_chave_idx | btree | tipo, chave_unica | sim | sim | `(chave_unica IS NOT NULL)` |
| public.outbox | outbox_tipo_idx | btree | tipo, ocorrido_em | não | sim |  |
| public.outbox_entregas | idx_outbox_entregas_destino | btree | destino | não | sim |  |
| public.outbox_entregas | outbox_entregas_destino_idx | btree | destino | não | sim |  |
| public.outbox_entregas | outbox_entregas_pkey | btree | evento_id, destino | sim | sim |  |
| public.outbox_entregas | outbox_entregas_vez_idx | btree | proxima_tentativa_em | não | sim | `(status = ANY (ARRAY['pendente'::text, 'enviando'::text, 'erro'::text]))` |
| public.pagamentos | idx_pagamentos_aprovador_id | btree | aprovador_id | não | sim |  |
| public.pagamentos | idx_pagamentos_cost_center_id | btree | cost_center_id | não | sim |  |
| public.pagamentos | idx_pagamentos_created_by | btree | created_by | não | sim |  |
| public.pagamentos | idx_pagamentos_dashboard | btree | status, created_at | não | sim |  |
| public.pagamentos | idx_pagamentos_fornecedor | btree | fornecedor_id | não | sim |  |
| public.pagamentos | idx_pagamentos_org_status_due | btree | organization_id, status, data_vencimento | não | sim |  |
| public.pagamentos | idx_pagamentos_pedido_id | btree | pedido_id | não | sim |  |
| public.pagamentos | idx_pagamentos_vencimento_status | btree | data_vencimento, status | não | sim |  |
| public.pagamentos | pagamentos_pkey | btree | id | sim | sim |  |
| public.pagamentos | uq_pagamentos_idempotency_key | btree | idempotency_key | sim | sim | `(idempotency_key IS NOT NULL)` |
| public.pagamentos | uq_pagamentos_pedido_parcela | btree | pedido_id, parcela | sim | sim | `(parcela IS NOT NULL)` |
| public.pagamentos | uq_pagamentos_tenant_numero | btree | tenant_id, numero | sim | sim |  |
| public.password_reset_requests | idx_password_reset_requests_email | btree | email | não | sim |  |
| public.password_reset_requests | idx_password_reset_requests_email_lower | btree |  | não | sim |  |
| public.password_reset_requests | idx_password_reset_requests_reviewed_by | btree | reviewed_by | não | sim |  |
| public.password_reset_requests | idx_password_reset_requests_status | btree | status | não | sim |  |
| public.password_reset_requests | idx_password_reset_requests_token | btree | reset_token | não | sim | `(reset_token IS NOT NULL)` |
| public.password_reset_requests | idx_password_reset_requests_user_id | btree | user_id | não | sim |  |
| public.password_reset_requests | password_reset_requests_pkey | btree | id | sim | sim |  |
| public.password_reset_requests | password_reset_requests_reset_token_key | btree | reset_token | sim | sim |  |
| public.payment_history | idx_payment_history_pagamento | btree | pagamento_id | não | sim |  |
| public.payment_history | idx_payment_history_tenant_id | btree | tenant_id | não | sim |  |
| public.payment_history | payment_history_pkey | btree | id | sim | sim |  |
| public.pedido_itens | idx_pedido_itens_pedido_id | btree | pedido_id | não | sim |  |
| public.pedido_itens | idx_pedido_itens_pim_product_id | btree | pim_product_id | não | sim |  |
| public.pedido_itens | idx_pedido_itens_produto_id | btree | produto_id | não | sim |  |
| public.pedido_itens | idx_pedido_itens_tenant | btree | tenant_id | não | sim |  |
| public.pedido_itens | idx_pedido_itens_unspsc | btree | unspsc_code | não | sim |  |
| public.pedido_itens | pedido_itens_pkey | btree | id | sim | sim |  |
| public.pedido_ocorrencias | idx_pedido_ocorrencias_abertas | btree | pedido_id | não | sim | `(resolvida_em IS NULL)` |
| public.pedido_ocorrencias | idx_pedido_ocorrencias_pedido | btree | pedido_id | não | sim |  |
| public.pedido_ocorrencias | idx_pedido_ocorrencias_tenant_recentes | btree | tenant_id, aberta_em | não | sim |  |
| public.pedido_ocorrencias | pedido_ocorrencias_idempotente | btree | tenant_id, origem, ocorrencia_id | sim | sim |  |
| public.pedido_ocorrencias | pedido_ocorrencias_pkey | btree | id | sim | sim |  |
| public.pedidos | idx_pedidos_abertos | btree | organization_id, created_at | não | sim | `(arquivado_em IS NULL)` |
| public.pedidos | idx_pedidos_aprovador_id | btree | aprovador_id | não | sim |  |
| public.pedidos | idx_pedidos_comprador_id | btree | comprador_id | não | sim |  |
| public.pedidos | idx_pedidos_cotacao_id | btree | cotacao_id | não | sim |  |
| public.pedidos | idx_pedidos_currency | btree | currency | não | sim |  |
| public.pedidos | idx_pedidos_dashboard | btree | status, data_emissao | não | sim |  |
| public.pedidos | idx_pedidos_data | btree | data_emissao | não | sim |  |
| public.pedidos | idx_pedidos_fornecedor_created | btree | fornecedor_id, created_at | não | sim |  |
| public.pedidos | idx_pedidos_org_status_created | btree | organization_id, status, created_at | não | sim |  |
| public.pedidos | idx_pedidos_solicitacao_id | btree | solicitacao_id | não | sim |  |
| public.pedidos | idx_pedidos_tenant_status | btree | tenant_id, status | não | sim |  |
| public.pedidos | pedidos_pkey | btree | id | sim | sim |  |
| public.pedidos | uq_pedidos_tenant_numero | btree | tenant_id, numero | sim | sim |  |
| public.pedidos_de_cotacao | pedidos_de_cotacao_abertos | btree | tenant_id, criado_em | não | sim | `(status = 'aberto'::text)` |
| public.pedidos_de_cotacao | pedidos_de_cotacao_cotacao | btree | cotacao_id | não | sim | `(cotacao_id IS NOT NULL)` |
| public.pedidos_de_cotacao | pedidos_de_cotacao_gifts_orcamento_id_gifts_item_id_revisao_key | btree | gifts_orcamento_id, gifts_item_id, revisao | sim | sim |  |
| public.pedidos_de_cotacao | pedidos_de_cotacao_pkey | btree | id | sim | sim |  |
| public.penalty_escalation_config | idx_penalty_escalation_config_contract_id | btree | contract_id | não | sim |  |
| public.penalty_escalation_config | idx_penalty_escalation_config_tenant_id | btree | tenant_id | não | sim |  |
| public.penalty_escalation_config | penalty_escalation_config_pkey | btree | id | sim | sim |  |
| public.permissions | permissions_module_action_key | btree | module, action | sim | sim |  |
| public.permissions | permissions_name_key | btree | name | sim | sim |  |
| public.permissions | permissions_pkey | btree | id | sim | sim |  |
| public.produto_fornecedores | idx_produto_fornecedores_fornecedor_id | btree | fornecedor_id | não | sim |  |
| public.produto_fornecedores | produto_fornecedores_pkey | btree | id | sim | sim |  |
| public.produto_fornecedores | produto_fornecedores_produto_id_fornecedor_id_key | btree | produto_id, fornecedor_id | sim | sim |  |
| public.produto_personalizacoes | idx_produto_personalizacoes_organization | btree | organization_id | não | sim |  |
| public.produto_personalizacoes | idx_produto_personalizacoes_produto | btree | produto_id | não | sim |  |
| public.produto_personalizacoes | produto_personalizacoes_pkey | btree | id | sim | sim |  |
| public.produto_personalizacoes | uq_produto_personalizacoes_tecnica | btree | produto_id, gifts_technique_id | sim | sim | `(gifts_technique_id IS NOT NULL)` |
| public.produtos | idx_produtos_categoria | btree | categoria_id | não | sim |  |
| public.produtos | idx_produtos_cnae | btree | codigo_cnae | não | sim |  |
| public.produtos | idx_produtos_fornecedor_preferencial_id | btree | fornecedor_preferencial_id | não | sim |  |
| public.produtos | idx_produtos_org_ativo_nome | btree | organization_id, ativo, nome | não | sim |  |
| public.produtos | idx_produtos_org_nome | btree | organization_id, nome | não | sim |  |
| public.produtos | idx_produtos_unspsc | btree | codigo_unspsc | não | sim |  |
| public.produtos | ix_public_produtos_gifts_produto_id | btree | gifts_produto_id | não | sim |  |
| public.produtos | produtos_pkey | btree | id | sim | sim |  |
| public.produtos | uq_produtos_organization_gifts | btree | organization_id, gifts_product_id | sim | sim | `(gifts_product_id IS NOT NULL)` |
| public.produtos | uq_produtos_tenant_codigo | btree | tenant_id, codigo | sim | sim |  |
| public.profiles | idx_profiles_current_organization_id | btree | current_organization_id | não | sim |  |
| public.profiles | idx_profiles_email_lower | btree |  | não | sim |  |
| public.profiles | idx_profiles_empresa_default_id | btree | empresa_default_id | não | sim |  |
| public.profiles | idx_profiles_phone | btree | phone | não | sim | `(phone IS NOT NULL)` |
| public.profiles | idx_profiles_tenant_id | btree | tenant_id | não | sim |  |
| public.profiles | profiles_pkey | btree | id | sim | sim |  |
| public.profiles | profiles_user_id_key | btree | user_id | sim | sim |  |
| public.punchout_catalogs | idx_punchout_catalogs_fornecedor_id | btree | fornecedor_id | não | sim |  |
| public.punchout_catalogs | idx_punchout_catalogs_tenant | btree | tenant_id | não | sim |  |
| public.punchout_catalogs | punchout_catalogs_pkey | btree | id | sim | sim |  |
| public.punchout_sessions | idx_punchout_sessions_catalog_id | btree | catalog_id | não | sim |  |
| public.punchout_sessions | idx_punchout_sessions_created_solicitacao_id | btree | created_solicitacao_id | não | sim |  |
| public.punchout_sessions | idx_punchout_sessions_tenant | btree | tenant_id | não | sim |  |
| public.punchout_sessions | idx_punchout_sessions_user_id | btree | user_id | não | sim |  |
| public.punchout_sessions | punchout_sessions_buyer_cookie_key | btree | buyer_cookie | sim | sim |  |
| public.punchout_sessions | punchout_sessions_pkey | btree | id | sim | sim |  |
| public.push_subscriptions | push_subscriptions_pkey | btree | id | sim | sim |  |
| public.push_subscriptions | push_subscriptions_user_id_endpoint_key | btree | user_id, endpoint | sim | sim |  |
| public.qualification_history | idx_qualification_history_created_at | btree | created_at | não | sim |  |
| public.qualification_history | idx_qualification_history_fornecedor_id | btree | fornecedor_id | não | sim |  |
| public.qualification_history | qualification_history_pkey | btree | id | sim | sim |  |
| public.qualification_requirements | qualification_requirements_pkey | btree | id | sim | sim |  |
| public.query_telemetry | brin_query_telemetry_created_at | brin | created_at | não | sim |  |
| public.query_telemetry | idx_query_telemetry_created_at | btree | created_at | não | sim |  |
| public.query_telemetry | idx_query_telemetry_severity | btree | severity | não | sim |  |
| public.query_telemetry | idx_query_telemetry_table | btree | table_name | não | sim |  |
| public.query_telemetry | query_telemetry_pkey | btree | id | sim | sim |  |
| public.rate_limit_logs | brin_rate_limit_logs_created | brin | created_at | não | sim |  |
| public.rate_limit_logs | idx_rate_limit_logs_created | btree | created_at | não | sim |  |
| public.rate_limit_logs | idx_rate_limit_logs_ident_endpoint_window | btree | ip_address, endpoint, window_start | não | sim |  |
| public.rate_limit_logs | idx_rate_limit_logs_user_id | btree | user_id | não | sim |  |
| public.rate_limit_logs | rate_limit_logs_pkey | btree | id | sim | sim |  |
| public.receiving_checklists | idx_receiving_checklists_contract_id | btree | contract_id | não | sim |  |
| public.receiving_checklists | idx_receiving_checklists_fornecedor_id | btree | fornecedor_id | não | sim |  |
| public.receiving_checklists | idx_receiving_checklists_inspector_id | btree | inspector_id | não | sim |  |
| public.receiving_checklists | idx_receiving_checklists_pedido_id | btree | pedido_id | não | sim |  |
| public.receiving_checklists | idx_receiving_checklists_tenant_id | btree | tenant_id | não | sim |  |
| public.receiving_checklists | receiving_checklists_pkey | btree | id | sim | sim |  |
| public.regras_tarefa | regras_tarefa_chave_idx | btree | quadro_id, chave_regra | sim | sim | `(chave_regra IS NOT NULL)` |
| public.regras_tarefa | regras_tarefa_coluna_id_idx | btree | coluna_id | não | sim |  |
| public.regras_tarefa | regras_tarefa_conclusao_idx | btree | evento_conclusao | não | sim | `ativa` |
| public.regras_tarefa | regras_tarefa_evento_idx | btree | evento | não | sim | `ativa` |
| public.regras_tarefa | regras_tarefa_pkey | btree | id | sim | sim |  |
| public.regras_tarefa | regras_tarefa_quadro_id_idx | btree | quadro_id | não | sim |  |
| public.repurchase_suggestions | idx_repurchase_suggestions_fornecedor_id | btree | fornecedor_id | não | sim |  |
| public.repurchase_suggestions | idx_repurchase_suggestions_produto_id | btree | produto_id | não | sim |  |
| public.repurchase_suggestions | idx_repurchase_suggestions_tenant_status | btree | tenant_id, status, proxima_compra_estimada | não | sim |  |
| public.repurchase_suggestions | idx_repurchase_suggestions_ultimo_pedido_id | btree | ultimo_pedido_id | não | sim |  |
| public.repurchase_suggestions | repurchase_suggestions_pkey | btree | id | sim | sim |  |
| public.role_permissions | idx_role_permissions_created_by | btree | created_by | não | sim |  |
| public.role_permissions | idx_role_permissions_permission_id | btree | permission_id | não | sim |  |
| public.role_permissions | role_permissions_pkey | btree | id | sim | sim |  |
| public.role_permissions | role_permissions_role_permission_id_key | btree | role, permission_id | sim | sim |  |
| public.saved_filters | idx_saved_filters_default | btree | user_id, entity_type, is_default | não | sim | `(is_default = true)` |
| public.saved_filters | idx_saved_filters_entity_type | btree | entity_type | não | sim |  |
| public.saved_filters | saved_filters_pkey | btree | id | sim | sim |  |
| public.saved_filters | unique_filter_name_per_user_entity | btree | user_id, entity_type, name | sim | sim |  |
| public.savings_tracker | idx_savings_tracker_project_id | btree | project_id | não | sim |  |
| public.savings_tracker | idx_savings_tracker_tenant_id | btree | tenant_id | não | sim |  |
| public.savings_tracker | savings_tracker_pkey | btree | id | sim | sim |  |
| public.scim_provisioning_log | idx_scim_provisioning_log_tenant_id | btree | tenant_id | não | sim |  |
| public.scim_provisioning_log | scim_provisioning_log_pkey | btree | id | sim | sim |  |
| public.secret_rotation_schedule | idx_secret_rotation_next_due | btree | next_due_at | não | sim |  |
| public.secret_rotation_schedule | idx_secret_rotation_schedule_owner_user_id | btree | owner_user_id | não | sim |  |
| public.secret_rotation_schedule | secret_rotation_schedule_pkey | btree | id | sim | sim |  |
| public.secret_rotation_schedule | secret_rotation_schedule_secret_name_key | btree | secret_name | sim | sim |  |
| public.security_definer_baseline | security_definer_baseline_function_signature_key | btree | function_signature | sim | sim |  |
| public.security_definer_baseline | security_definer_baseline_pkey | btree | id | sim | sim |  |
| public.security_logs | idx_security_logs_created | btree | created_at | não | sim |  |
| public.security_logs | idx_security_logs_event | btree | event_type | não | sim |  |
| public.security_logs | idx_security_logs_user | btree | user_id | não | sim |  |
| public.security_logs | security_logs_pkey | btree | id | sim | sim |  |
| public.signature_records | idx_signature_records_signed_by | btree | signed_by | não | sim |  |
| public.signature_records | idx_signature_records_tenant | btree | tenant_id, created_at | não | sim |  |
| public.signature_records | signature_records_pkey | btree | id | sim | sim |  |
| public.signature_records | signature_records_um_por_pedido | btree | request_id | sim | sim |  |
| public.signature_requests | idx_signature_requests_contract_id | btree | contract_id | não | sim |  |
| public.signature_requests | idx_signature_requests_requested_by | btree | requested_by | não | sim |  |
| public.signature_requests | idx_signature_requests_tenant_status | btree | tenant_id, status, created_at | não | sim |  |
| public.signature_requests | signature_requests_pkey | btree | id | sim | sim |  |
| public.sla_config | sla_config_pkey | btree | tenant_id | sim | sim |  |
| public.solicitacoes | idx_solicitacoes_abertas | btree | organization_id, created_at | não | sim | `(arquivado_em IS NULL)` |
| public.solicitacoes | idx_solicitacoes_aprovador | btree | aprovador_id | não | sim |  |
| public.solicitacoes | idx_solicitacoes_categoria_id | btree | categoria_id | não | sim |  |
| public.solicitacoes | idx_solicitacoes_cost_center | btree | cost_center_id | não | sim |  |
| public.solicitacoes | idx_solicitacoes_dashboard | btree | status, created_at | não | sim |  |
| public.solicitacoes | idx_solicitacoes_data | btree | created_at | não | sim |  |
| public.solicitacoes | idx_solicitacoes_external_ref | btree | external_ref | sim | sim | `(external_ref IS NOT NULL)` |
| public.solicitacoes | idx_solicitacoes_fornecedor_id | btree | fornecedor_id | não | sim |  |
| public.solicitacoes | idx_solicitacoes_org_status_created | btree | organization_id, status, created_at | não | sim |  |
| public.solicitacoes | idx_solicitacoes_pim_product_id | btree | pim_product_id | não | sim |  |
| public.solicitacoes | idx_solicitacoes_produto_id | btree | produto_id | não | sim |  |
| public.solicitacoes | idx_solicitacoes_solicitante | btree | solicitante_id | não | sim |  |
| public.solicitacoes | idx_solicitacoes_tenant_priority | btree | tenant_id, prioridade | não | sim |  |
| public.solicitacoes | idx_solicitacoes_vendedor_email | btree | vendedor_email | não | sim | `(vendedor_email IS NOT NULL)` |
| public.solicitacoes | solicitacoes_pkey | btree | id | sim | sim |  |
| public.solicitacoes | uq_solicitacoes_item_papel | btree | champions_item_id, papel_compra | sim | sim | `(champions_item_id IS NOT NULL)` |
| public.solicitacoes | uq_solicitacoes_tenant_numero | btree | tenant_id, numero | sim | sim |  |
| public.sourcing_awards | idx_sourcing_awards_approved_by | btree | approved_by | não | sim |  |
| public.sourcing_awards | idx_sourcing_awards_event_id | btree | event_id | não | sim |  |
| public.sourcing_awards | idx_sourcing_awards_fornecedor_id | btree | fornecedor_id | não | sim |  |
| public.sourcing_awards | idx_sourcing_awards_lot_id | btree | lot_id | não | sim |  |
| public.sourcing_awards | idx_sourcing_awards_pedido_id | btree | pedido_id | não | sim |  |
| public.sourcing_awards | idx_sourcing_awards_tenant_id | btree | tenant_id | não | sim |  |
| public.sourcing_awards | idx_sourcing_awards_winner_response_id | btree | winner_response_id | não | sim |  |
| public.sourcing_awards | sourcing_awards_pkey | btree | id | sim | sim |  |
| public.sourcing_event_criteria | idx_sourcing_event_criteria_event_id | btree | event_id | não | sim |  |
| public.sourcing_event_criteria | idx_sourcing_event_criteria_tenant_id | btree | tenant_id | não | sim |  |
| public.sourcing_event_criteria | sourcing_event_criteria_pkey | btree | id | sim | sim |  |
| public.sourcing_event_lots | idx_sourcing_event_lots_event_id | btree | event_id | não | sim |  |
| public.sourcing_event_lots | idx_sourcing_event_lots_tenant_id | btree | tenant_id | não | sim |  |
| public.sourcing_event_lots | sourcing_event_lots_pkey | btree | id | sim | sim |  |
| public.sourcing_event_questions | idx_sourcing_event_questions_event_id | btree | event_id | não | sim |  |
| public.sourcing_event_questions | idx_sourcing_event_questions_tenant_id | btree | tenant_id | não | sim |  |
| public.sourcing_event_questions | sourcing_event_questions_pkey | btree | id | sim | sim |  |
| public.sourcing_events | idx_sourcing_events_category_id | btree | category_id | não | sim |  |
| public.sourcing_events | idx_sourcing_events_organization_id | btree | organization_id | não | sim |  |
| public.sourcing_events | idx_sourcing_events_owner_id | btree | owner_id | não | sim |  |
| public.sourcing_events | idx_sourcing_events_tenant_id | btree | tenant_id | não | sim |  |
| public.sourcing_events | sourcing_events_numero_key | btree | numero | sim | sim |  |
| public.sourcing_events | sourcing_events_pkey | btree | id | sim | sim |  |
| public.sourcing_invitations | idx_sourcing_invitations_fornecedor_id | btree | fornecedor_id | não | sim |  |
| public.sourcing_invitations | idx_sourcing_invitations_tenant_id | btree | tenant_id | não | sim |  |
| public.sourcing_invitations | sourcing_invitations_event_id_fornecedor_id_key | btree | event_id, fornecedor_id | sim | sim |  |
| public.sourcing_invitations | sourcing_invitations_pkey | btree | id | sim | sim |  |
| public.sourcing_invitations | sourcing_invitations_token_key | btree | token | sim | sim |  |
| public.sourcing_projects | idx_sourcing_projects_category_id | btree | category_id | não | sim |  |
| public.sourcing_projects | idx_sourcing_projects_owner_id | btree | owner_id | não | sim |  |
| public.sourcing_projects | idx_sourcing_projects_tenant_id | btree | tenant_id | não | sim |  |
| public.sourcing_projects | sourcing_projects_pkey | btree | id | sim | sim |  |
| public.sourcing_response_items | idx_sourcing_response_items_lot_id | btree | lot_id | não | sim |  |
| public.sourcing_response_items | idx_sourcing_response_items_tenant_id | btree | tenant_id | não | sim |  |
| public.sourcing_response_items | sourcing_response_items_pkey | btree | id | sim | sim |  |
| public.sourcing_response_items | sourcing_response_items_response_id_lot_id_key | btree | response_id, lot_id | sim | sim |  |
| public.sourcing_responses | idx_sourcing_responses_fornecedor_id | btree | fornecedor_id | não | sim |  |
| public.sourcing_responses | idx_sourcing_responses_invitation_id | btree | invitation_id | não | sim |  |
| public.sourcing_responses | idx_sourcing_responses_tenant_id | btree | tenant_id | não | sim |  |
| public.sourcing_responses | sourcing_responses_event_id_fornecedor_id_key | btree | event_id, fornecedor_id | sim | sim |  |
| public.sourcing_responses | sourcing_responses_pkey | btree | id | sim | sim |  |
| public.spot_api_sync_log | idx_spot_sync_log_created | btree | created_at | não | sim |  |
| public.spot_api_sync_log | idx_spot_sync_log_endpoint_day | btree | endpoint, called_at | não | sim |  |
| public.spot_api_sync_log | spot_api_sync_log_pkey | btree | id | sim | sim |  |
| public.spot_pedidos | idx_spot_pedidos_internal_ref | btree | internal_reference | sim | sim | `(internal_reference IS NOT NULL)` |
| public.spot_pedidos | idx_spot_pedidos_tenant | btree | tenant_id | não | sim |  |
| public.spot_pedidos | spot_pedidos_pkey | btree | id | sim | sim |  |
| public.spot_pedidos | spot_pedidos_spot_order_id_key | btree | spot_order_id | sim | sim |  |
| public.spot_sessions | spot_sessions_pkey | btree | id | sim | sim |  |
| public.sso_configurations | idx_sso_email_domains | gin | email_domains | não | sim |  |
| public.sso_configurations | sso_configurations_pkey | btree | id | sim | sim |  |
| public.sso_configurations | sso_configurations_tenant_id_protocol_key | btree | tenant_id, protocol | sim | sim |  |
| public.stale_alert_tolerancia | stale_alert_tolerancia_pkey | btree | alert_type | sim | sim |  |
| public.supplier_bonifications | idx_supplier_bonifications_contract_id | btree | contract_id | não | sim |  |
| public.supplier_bonifications | idx_supplier_bonifications_fornecedor_id | btree | fornecedor_id | não | sim |  |
| public.supplier_bonifications | idx_supplier_bonifications_tenant_id | btree | tenant_id | não | sim |  |
| public.supplier_bonifications | supplier_bonifications_pkey | btree | id | sim | sim |  |
| public.supplier_documents | idx_supplier_documents_requirement_id | btree | requirement_id | não | sim |  |
| public.supplier_documents | idx_supplier_documents_tenant_id | btree | tenant_id | não | sim |  |
| public.supplier_documents | supplier_documents_fornecedor_id_requirement_id_key | btree | fornecedor_id, requirement_id | sim | sim |  |
| public.supplier_documents | supplier_documents_pkey | btree | id | sim | sim |  |
| public.supplier_qualification_scores | idx_supplier_qualification_scores_tenant_id | btree | tenant_id | não | sim |  |
| public.supplier_qualification_scores | supplier_qualification_scores_fornecedor_id_key | btree | fornecedor_id | sim | sim |  |
| public.supplier_qualification_scores | supplier_qualification_scores_pkey | btree | id | sim | sim |  |
| public.system_alerts | idx_system_alerts_created_desc | btree | created_at | não | sim |  |
| public.system_alerts | idx_system_alerts_fila_dispatch | btree | created_at | não | sim | `(dispatched_at IS NULL)` |
| public.system_alerts | idx_system_alerts_pending_dispatch | btree | created_at | não | sim | `((dispatched_at IS NULL) AND (severity = ANY (ARRAY['HIGH'::text, 'CRITICAL'::text, 'EMERGENCY'::text, 'high'::text, 'critical'::text, 'emergency'::text])))` |
| public.system_alerts | idx_system_alerts_type_created | btree | alert_type, created_at | não | sim |  |
| public.system_alerts | system_alerts_pkey | btree | id | sim | sim |  |
| public.system_alerts | uq_system_alerts_open_scan_sla | btree | alert_type | sim | sim | `((resolved_at IS NULL) AND (alert_type = ANY (ARRAY['scan_sla_late'::text, 'scan_sla_critical'::text])) AND (metadata ? 'scan_name'::text))` |
| public.table_size_snapshots | brin_table_size_snapshots_captured | brin | captured_at | não | sim |  |
| public.table_size_snapshots | idx_table_size_snapshots_captured | btree | schema_name, table_name, captured_at | não | sim |  |
| public.table_size_snapshots | table_size_snapshots_pkey | btree | id | sim | sim |  |
| public.tarefa_anexos | tarefa_anexos_pkey | btree | id | sim | sim |  |
| public.tarefa_anexos | tarefa_anexos_tarefa_idx | btree | tarefa_id | não | sim |  |
| public.tarefa_carteira | tarefa_carteira_pkey | btree | singu_empresa_id | sim | sim |  |
| public.tarefa_checklist | tarefa_checklist_pkey | btree | id | sim | sim |  |
| public.tarefa_checklist | tarefa_checklist_tarefa_idx | btree | tarefa_id, posicao | não | sim |  |
| public.tarefa_colunas | tarefa_colunas_pkey | btree | id | sim | sim |  |
| public.tarefa_colunas | tarefa_colunas_quadro_idx | btree | quadro_id, posicao | não | sim |  |
| public.tarefa_comentarios | tarefa_comentarios_pkey | btree | id | sim | sim |  |
| public.tarefa_comentarios | tarefa_comentarios_tarefa_idx | btree | tarefa_id, criado_em | não | sim |  |
| public.tarefa_config | tarefa_config_pkey | btree | chave | sim | sim |  |
| public.tarefa_eventos | tarefa_eventos_pkey | btree | seq | sim | sim |  |
| public.tarefa_eventos | tarefa_eventos_tarefa_idx | btree | tarefa_id, seq | não | sim |  |
| public.tarefa_feriados | tarefa_feriados_data_ativos_idx | btree | data | não | sim | `(removido_em IS NULL)` |
| public.tarefa_feriados | tarefa_feriados_dp_feriado_id_uk | btree | dp_feriado_id | sim | sim | `(dp_feriado_id IS NOT NULL)` |
| public.tarefa_feriados | tarefa_feriados_pkey | btree | id | sim | sim |  |
| public.tarefa_feriados | tarefa_feriados_sem_id_uk | btree | data | sim | sim | `(dp_feriado_id IS NULL)` |
| public.tarefa_ferias | tarefa_ferias_colaborador_idx | btree | colaborador_id, inicio, fim | não | sim | `(situacao = 'marcada'::text)` |
| public.tarefa_ferias | tarefa_ferias_pkey | btree | dp_ferias_id | sim | sim |  |
| public.tarefa_inbox | tarefa_inbox_pkey | btree | evento_id | sim | sim |  |
| public.tarefa_modelos_aviso | tarefa_modelos_aviso_pkey | btree | id | sim | sim |  |
| public.tarefa_motivos_cancelamento | tarefa_motivos_cancelamento_pkey | btree | id | sim | sim |  |
| public.tarefa_motivos_cancelamento | tarefa_motivos_cancelamento_quadro_id_idx | btree | quadro_id | não | sim |  |
| public.tarefa_motivos_cancelamento | tarefa_motivos_cancelamento_uidx | btree |  | sim | sim |  |
| public.tarefa_papeis_vagos | tarefa_papeis_vagos_aberta_uidx | btree | papel, escopo | sim | sim | `(fechada_em IS NULL)` |
| public.tarefa_papeis_vagos | tarefa_papeis_vagos_pkey | btree | tarefa_id | sim | sim |  |
| public.tarefa_quadros | tarefa_quadros_pkey | btree | id | sim | sim |  |
| public.tarefa_quadros | tarefa_quadros_sistema_idx | btree | sistema, posicao | não | sim | `ativo` |
| public.tarefa_quadros | tarefa_quadros_slug_uidx | btree | sistema, slug | sim | sim | `(slug IS NOT NULL)` |
| public.tarefa_robo_execucoes | tarefa_robo_execucoes_chave_unica_key | btree | chave_unica | sim | sim |  |
| public.tarefa_robo_execucoes | tarefa_robo_execucoes_fila_idx | btree | proxima_em | não | sim | `(status = ANY (ARRAY['pendente'::text, 'erro'::text]))` |
| public.tarefa_robo_execucoes | tarefa_robo_execucoes_pkey | btree | id | sim | sim |  |
| public.tarefa_robo_execucoes | tarefa_robo_execucoes_robo_id_idx | btree | robo_id | não | sim |  |
| public.tarefa_robo_execucoes | tarefa_robo_execucoes_tarefa_alerta_id_idx | btree | tarefa_alerta_id | não | sim |  |
| public.tarefa_robo_execucoes | tarefa_robo_execucoes_tarefa_idx | btree | tarefa_id, criado_em | não | sim |  |
| public.tarefa_robo_passos | tarefa_robo_passos_execucao_idx | btree | execucao_id, tentativa, ordem | não | sim |  |
| public.tarefa_robo_passos | tarefa_robo_passos_pkey | btree | id | sim | sim |  |
| public.tarefa_robo_versoes | tarefa_robo_versoes_pkey | btree | robo_id, versao | sim | sim |  |
| public.tarefa_robos | tarefa_robos_coluna_id_idx | btree | coluna_id | não | sim |  |
| public.tarefa_robos | tarefa_robos_evento_idx | btree | evento | não | sim | `(ativo AND (gatilho = 'evento'::text))` |
| public.tarefa_robos | tarefa_robos_pkey | btree | id | sim | sim |  |
| public.tarefa_robos | tarefa_robos_quadro_id_idx | btree | quadro_id | não | sim |  |
| public.tarefa_robos | tarefa_robos_quadro_idx | btree | quadro_id, gatilho | não | sim | `ativo` |
| public.tarefa_robos | tarefa_robos_regra_id_idx | btree | regra_id | não | sim |  |
| public.tarefa_rodizio_posicao | tarefa_rodizio_posicao_pkey | btree | chave | sim | sim |  |
| public.tarefa_times_dp | tarefa_times_dp_pkey | btree | dp_departamento | sim | sim |  |
| public.tarefas | tarefas_chave_idempotencia_uidx | btree | chave_idempotencia | sim | sim | `(chave_idempotencia IS NOT NULL)` |
| public.tarefas | tarefas_coluna_id_idx | btree | coluna_id | não | sim |  |
| public.tarefas | tarefas_coluna_retida_id_idx | btree | coluna_retida_id | não | sim |  |
| public.tarefas | tarefas_pkey | btree | id | sim | sim |  |
| public.tarefas | tarefas_quadro_idx | btree | quadro_id, coluna_id, posicao | não | sim |  |
| public.tarefas | tarefas_regra_idx | btree | regra_id | não | sim |  |
| public.tarefas | tarefas_responsavel_idx | btree | responsavel_id, status | não | sim |  |
| public.tarefas | tarefas_time_fila_idx | btree | time_id, status | não | sim | `(responsavel_id IS NULL)` |
| public.telemetry_logs | brin_telemetry_logs_created | brin | created_at | não | sim |  |
| public.telemetry_logs | idx_telemetry_logs_created_at | btree | created_at | não | sim |  |
| public.telemetry_logs | idx_telemetry_logs_level | btree | level | não | sim |  |
| public.telemetry_logs | idx_telemetry_logs_user_id | btree | user_id | não | sim |  |
| public.telemetry_logs | telemetry_logs_pkey | btree | id, created_at | sim | sim |  |
| public.temp_file_snapshots | idx_temp_file_snapshots_captured_at | btree | captured_at | não | sim |  |
| public.temp_file_snapshots | temp_file_snapshots_pkey | btree | id | sim | sim |  |
| public.tenants | idx_tenants_default_currency | btree | default_currency | não | sim |  |
| public.tenants | idx_tenants_organization_id | btree | organization_id | não | sim |  |
| public.tenants | idx_tenants_regime | btree | regime_tributario | não | sim |  |
| public.tenants | idx_tenants_status | btree | status | não | sim | `(status = 'active'::tenant_status)` |
| public.tenants | tenants_pkey | btree | id | sim | sim |  |
| public.tenants | tenants_slug_key | btree | slug | sim | sim |  |
| public.tenants | uq_tenants_cnpj | btree | cnpj | sim | sim | `(cnpj IS NOT NULL)` |
| public.unspsc_codes | idx_unspsc_codes_parent_code | btree | parent_code | não | sim |  |
| public.unspsc_codes | idx_unspsc_codes_tenant_id | btree | tenant_id | não | sim |  |
| public.unspsc_codes | unspsc_codes_pkey | btree | code | sim | sim |  |
| public.user_filter_preferences | user_filter_preferences_pkey | btree | id | sim | sim |  |
| public.user_filter_preferences | user_filter_preferences_user_id_scope_key | btree | user_id, scope | sim | sim |  |
| public.user_organizations | idx_user_organizations_organization_id | btree | organization_id | não | sim |  |
| public.user_organizations | user_organizations_pkey | btree | id | sim | sim |  |
| public.user_organizations | user_organizations_user_id_organization_id_key | btree | user_id, organization_id | sim | sim |  |
| public.user_roles | user_roles_pkey | btree | id | sim | sim |  |
| public.user_roles | user_roles_user_id_role_key | btree | user_id, role | sim | sim |  |
| public.user_tenants | idx_user_tenants_one_default | btree | user_id | sim | sim | `(is_default = true)` |
| public.user_tenants | idx_user_tenants_tenant_id | btree | tenant_id | não | sim |  |
| public.user_tenants | user_tenants_pkey | btree | user_id, tenant_id | sim | sim |  |
| public.user_tour_preferences | user_tour_preferences_pkey | btree | id | sim | sim |  |
| public.user_tour_preferences | user_tour_preferences_user_id_tour_key_key | btree | user_id, tour_key | sim | sim |  |
| public.wal_rate_snapshots | idx_wal_rate_snapshots_captured_at | btree | captured_at | não | sim |  |
| public.wal_rate_snapshots | wal_rate_snapshots_pkey | btree | id | sim | sim |  |
| public.webauthn_challenges | idx_webauthn_challenges_user_id | btree | user_id | não | sim |  |
| public.webauthn_challenges | webauthn_challenges_pkey | btree | id | sim | sim |  |
| public.webauthn_credentials | idx_webauthn_credentials_user_id | btree | user_id | não | sim |  |
| public.webauthn_credentials | webauthn_credentials_credential_id_key | btree | credential_id | sim | sim |  |
| public.webauthn_credentials | webauthn_credentials_pkey | btree | id | sim | sim |  |
| public.webhook_events | idx_webhook_events_source_created | btree | source, created_at | não | sim |  |
| public.webhook_events | webhook_events_pkey | btree | id | sim | sim |  |
| public.webhook_events | webhook_events_source_idempotency_key_key | btree | source, idempotency_key | sim | sim |  |
| public.workflow_approvals | idx_workflow_approvals_approver_id | btree | approver_id | não | sim |  |
| public.workflow_approvals | idx_workflow_approvals_instance_node_approver | btree | instance_id, node_id, approver_id | não | sim |  |
| public.workflow_approvals | idx_workflow_approvals_node_id | btree | node_id | não | sim |  |
| public.workflow_approvals | idx_workflow_approvals_tenant_id | btree | tenant_id | não | sim |  |
| public.workflow_approvals | workflow_approvals_pkey | btree | id | sim | sim |  |
| public.workflow_audit_log | idx_workflow_audit_log_actor_id | btree | actor_id | não | sim |  |
| public.workflow_audit_log | idx_workflow_audit_log_instance_id | btree | instance_id | não | sim |  |
| public.workflow_audit_log | idx_workflow_audit_log_task_id | btree | task_id | não | sim |  |
| public.workflow_audit_log | idx_workflow_audit_log_tenant_id | btree | tenant_id | não | sim |  |
| public.workflow_audit_log | workflow_audit_log_pkey | btree | id | sim | sim |  |
| public.workflow_dlq | idx_workflow_dlq_pendentes | btree | tenant_id, next_retry_at | não | sim | `(status = 'pendente'::text)` |
| public.workflow_dlq | workflow_dlq_pkey | btree | id | sim | sim |  |
| public.workflow_edges | idx_workflow_edges_source_target | btree | source_node_id, target_node_id | não | sim |  |
| public.workflow_edges | idx_workflow_edges_target_node_id | btree | target_node_id | não | sim |  |
| public.workflow_edges | idx_workflow_edges_template_id | btree | template_id | não | sim |  |
| public.workflow_edges | idx_workflow_edges_tenant_id | btree | tenant_id | não | sim |  |
| public.workflow_edges | workflow_edges_pkey | btree | id | sim | sim |  |
| public.workflow_instances | idx_workflow_instances_current_node_id | btree | current_node_id | não | sim |  |
| public.workflow_instances | idx_workflow_instances_entity | btree | entity_type, entity_id | não | sim |  |
| public.workflow_instances | idx_workflow_instances_template_id | btree | template_id | não | sim |  |
| public.workflow_instances | idx_workflow_instances_tenant_id | btree | tenant_id | não | sim |  |
| public.workflow_instances | workflow_instances_pkey | btree | id | sim | sim |  |
| public.workflow_logs | idx_workflow_logs_instance_node | btree | instance_id, node_id | não | sim |  |
| public.workflow_logs | idx_workflow_logs_node_id | btree | node_id | não | sim |  |
| public.workflow_logs | idx_workflow_logs_tenant_id | btree | tenant_id | não | sim |  |
| public.workflow_logs | workflow_logs_pkey | btree | id | sim | sim |  |
| public.workflow_nodes | idx_workflow_nodes_template_id | btree | template_id | não | sim |  |
| public.workflow_nodes | idx_workflow_nodes_tenant_id | btree | tenant_id | não | sim |  |
| public.workflow_nodes | workflow_nodes_pkey | btree | id | sim | sim |  |
| public.workflow_sod_rules | idx_workflow_sod_rules_tenant_id | btree | tenant_id | não | sim |  |
| public.workflow_sod_rules | workflow_sod_rules_pkey | btree | id | sim | sim |  |
| public.workflow_templates | idx_workflow_templates_tenant_id | btree | tenant_id | não | sim |  |
| public.workflow_templates | workflow_templates_pkey | btree | id | sim | sim |  |
| public.xbz_api_cache | idx_xbz_api_cache_created | btree | created_at | não | sim |  |
| public.xbz_api_cache | xbz_api_cache_pkey | btree | req_id | sim | sim |  |
| public.xbz_carrinho_log | idx_xbz_carrinho_log_tenant | btree | tenant_id, created_at | não | sim |  |
| public.xbz_carrinho_log | xbz_carrinho_log_pkey | btree | id | sim | sim |  |
| public.xbz_credentials | xbz_credentials_pkey | btree | id | sim | sim |  |
| public.xbz_credentials | xbz_credentials_tenant_id_key | btree | tenant_id | sim | sim |  |
| public.xbz_pedido_status_history | idx_xbz_status_history_pedido | btree | tenant_id, pedido_numero, detectado_em | não | sim |  |
| public.xbz_pedido_status_history | xbz_pedido_status_history_pkey | btree | id | sim | sim |  |
| public.xbz_pedidos | idx_xbz_pedidos_emissao | btree | tenant_id, data_emissao | não | sim |  |
| public.xbz_pedidos | idx_xbz_pedidos_pagamento | btree | tenant_id, id_lote_debito_status | não | sim |  |
| public.xbz_pedidos | idx_xbz_pedidos_retirada | btree | tenant_id, status_retirada | não | sim | `(status_retirada IS NOT NULL)` |
| public.xbz_pedidos | xbz_pedidos_pkey | btree | id | sim | sim |  |
| public.xbz_pedidos | xbz_pedidos_tenant_id_pedido_numero_key | btree | tenant_id, pedido_numero | sim | sim |  |
