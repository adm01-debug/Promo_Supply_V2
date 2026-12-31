# Relacionamentos (chaves estrangeiras)


| de | colunas | para | colunas | on delete | on update |
|---|---|---|---|---|---|
| public.active_sessions | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.active_sessions | user_id | auth.users | id | CASCADE | CASCADE |
| public.alert_subscriptions | user_id | auth.users | id | CASCADE | CASCADE |
| public.allowed_countries | added_by | auth.users | id | RESTRICT | CASCADE |
| public.approval_delegations | delegado_id | auth.users | id | RESTRICT | CASCADE |
| public.approval_delegations | delegante_id | auth.users | id | RESTRICT | CASCADE |
| public.approval_delegations | organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.approval_delegations | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.approval_history | solicitacao_id | public.solicitacoes | id | SET NULL | CASCADE |
| public.approval_history | step_id | public.approval_steps | id | SET NULL | CASCADE |
| public.approval_history | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.approval_history | usuario_id | auth.users | id | SET NULL | CASCADE |
| public.approval_history | workflow_id | public.approval_workflows | id | SET NULL | CASCADE |
| public.approval_rules | categoria_id | public.categorias | id | RESTRICT | CASCADE |
| public.approval_rules | cost_center_id | public.cost_centers | id | RESTRICT | CASCADE |
| public.approval_rules | escalacao_para | auth.users | id | RESTRICT | CASCADE |
| public.approval_rules | organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.approval_rules | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.approval_steps | aprovador_efetivo_id | auth.users | id | RESTRICT | CASCADE |
| public.approval_steps | aprovador_id | auth.users | id | RESTRICT | CASCADE |
| public.approval_steps | delegacao_id | public.approval_delegations | id | RESTRICT | CASCADE |
| public.approval_steps | organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.approval_steps | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.approval_steps | workflow_id | public.approval_workflows | id | CASCADE | CASCADE |
| public.approval_workflows | categoria_id | public.categorias | id | RESTRICT | CASCADE |
| public.approval_workflows | organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.approval_workflows | rule_id | public.approval_rules | id | RESTRICT | CASCADE |
| public.approval_workflows | solicitacao_id | public.solicitacoes | id | CASCADE | CASCADE |
| public.approval_workflows | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.auction_bids | event_id | public.sourcing_events | id | CASCADE | CASCADE |
| public.auction_bids | fornecedor_id | public.fornecedores | id | RESTRICT | CASCADE |
| public.auction_bids | invitation_id | public.sourcing_invitations | id | RESTRICT | CASCADE |
| public.auction_bids | lot_id | public.sourcing_event_lots | id | RESTRICT | CASCADE |
| public.auction_bids | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.audit_logs | organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.audit_logs | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.audit_logs | user_id | auth.users | id | SET NULL | CASCADE |
| public.blocked_countries | blocked_by | auth.users | id | RESTRICT | CASCADE |
| public.blocked_ips | blocked_by | auth.users | id | RESTRICT | CASCADE |
| public.budget_audit_logs | budget_id | public.department_budgets | id | CASCADE | CASCADE |
| public.budget_audit_logs | user_id | auth.users | id | RESTRICT | CASCADE |
| public.budget_transactions | cost_center_id | public.cost_centers | id | CASCADE | CASCADE |
| public.budget_transactions | created_by | auth.users | id | RESTRICT | CASCADE |
| public.budget_transactions | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.categorias | codigo_unspsc | public.unspsc_codes | code | RESTRICT | CASCADE |
| public.categorias | organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.categorias | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.category_strategies | categoria_id | public.categorias | id | CASCADE | CASCADE |
| public.category_strategies | organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.category_strategies | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.chave_mestra_alvo | entidade | public.chave_mestra_registro | entidade | NO ACTION | NO ACTION |
| public.comprovantes_fornecedor | evento_id | public.evento_inbox | evento_id | RESTRICT | CASCADE |
| public.comprovantes_fornecedor | pagamento_id | public.pagamentos | id | RESTRICT | CASCADE |
| public.comprovantes_fornecedor | pedido_id | public.pedidos | id | RESTRICT | CASCADE |
| public.contact_notes | author_id | auth.users | id | RESTRICT | CASCADE |
| public.contact_notes | fornecedor_id | public.fornecedores | id | CASCADE | CASCADE |
| public.contact_notes | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.contract_documents | contract_id | public.contracts | id | CASCADE | CASCADE |
| public.contract_documents | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.contract_history | contract_id | public.contracts | id | CASCADE | CASCADE |
| public.contract_history | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.contract_items | contract_id | public.contracts | id | CASCADE | CASCADE |
| public.contract_items | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.contract_penalties | contract_id | public.contracts | id | CASCADE | CASCADE |
| public.contract_penalties | pagamento_id | public.pagamentos | id | RESTRICT | CASCADE |
| public.contract_penalties | pedido_id | public.pedidos | id | RESTRICT | CASCADE |
| public.contract_penalties | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.contracts | currency | public.currencies | code | RESTRICT | CASCADE |
| public.contracts | organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.contracts | supplier_id | public.fornecedores | id | RESTRICT | CASCADE |
| public.contracts | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.cost_centers | manager_id | public.profiles | id | SET NULL | CASCADE |
| public.cost_centers | parent_id | public.cost_centers | id | SET NULL | CASCADE |
| public.cost_centers | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.cotacoes | avaliador_id | auth.users | id | RESTRICT | CASCADE |
| public.cotacoes | currency | public.currencies | code | RESTRICT | CASCADE |
| public.cotacoes | fornecedor_id | public.fornecedores | id | RESTRICT | CASCADE |
| public.cotacoes | organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.cotacoes | solicitacao_id | public.solicitacoes | id | RESTRICT | CASCADE |
| public.cotacoes | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.creditos_fornecedor | devolucao_id | public.devolucoes | id | SET NULL | CASCADE |
| public.creditos_fornecedor | fornecedor_id | public.fornecedores | id | RESTRICT | CASCADE |
| public.creditos_fornecedor | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.creditos_fornecedor | utilizado_em_pagamento_id | public.pagamentos | id | SET NULL | CASCADE |
| public.dashboard_filter_favorites | organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.dashboard_layouts | user_id | auth.users | id | CASCADE | CASCADE |
| public.department_budgets | cost_center_id | public.cost_centers | id | RESTRICT | CASCADE |
| public.department_budgets | organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.department_budgets | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.dependency_health | updated_by | auth.users | id | RESTRICT | CASCADE |
| public.dependency_health_history | created_by | auth.users | id | SET NULL | CASCADE |
| public.devolucao_itens | devolucao_id | public.devolucoes | id | CASCADE | CASCADE |
| public.devolucao_itens | pedido_item_id | public.pedido_itens | id | SET NULL | CASCADE |
| public.devolucao_itens | produto_id | public.produtos | id | SET NULL | CASCADE |
| public.devolucao_itens | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.devolucoes | aprovador_id | auth.users | id | RESTRICT | CASCADE |
| public.devolucoes | fornecedor_id | public.fornecedores | id | SET NULL | CASCADE |
| public.devolucoes | pedido_id | public.pedidos | id | SET NULL | CASCADE |
| public.devolucoes | solicitante_id | auth.users | id | RESTRICT | CASCADE |
| public.devolucoes | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.erp_connections | tenant_id | public.tenants | id | CASCADE | CASCADE |
| public.erp_sync_log | connection_id | public.erp_connections | id | CASCADE | CASCADE |
| public.erp_sync_log | tenant_id | public.tenants | id | CASCADE | CASCADE |
| public.estoque | produto_id | public.produtos | id | CASCADE | CASCADE |
| public.estoque_movimentacoes | estoque_id | public.estoque | id | CASCADE | CASCADE |
| public.estoque_movimentacoes | usuario_id | auth.users | id | RESTRICT | CASCADE |
| public.evento_inbox_erros | evento_id | public.evento_inbox | evento_id | RESTRICT | CASCADE |
| public.exchange_rates | base_currency | public.currencies | code | RESTRICT | CASCADE |
| public.exchange_rates | quote_currency | public.currencies | code | RESTRICT | CASCADE |
| public.financial_audit_logs | user_id | auth.users | id | RESTRICT | CASCADE |
| public.fiscal_documents | fornecedor_id | public.fornecedores | id | RESTRICT | CASCADE |
| public.fiscal_documents | organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.fiscal_documents | pedido_id | public.pedidos | id | RESTRICT | CASCADE |
| public.fiscal_documents | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.fiscal_events | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.fornecedor_categorias | categoria_id | public.categorias | id | CASCADE | CASCADE |
| public.fornecedor_categorias | fornecedor_id | public.fornecedores | id | CASCADE | CASCADE |
| public.fornecedor_homologacao | fornecedor_id | public.fornecedores | id | CASCADE | CASCADE |
| public.fornecedor_homologacao | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.fornecedor_homologacao_checklist | fornecedor_id | public.fornecedores | id | CASCADE | CASCADE |
| public.fornecedor_homologacao_checklist | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.fornecedor_usuarios | fornecedor_id | public.fornecedores | id | CASCADE | NO ACTION |
| public.fornecedor_usuarios | tenant_id | public.tenants | id | NO ACTION | NO ACTION |
| public.fornecedor_usuarios | user_id | auth.users | id | CASCADE | NO ACTION |
| public.fornecedores | created_by | auth.users | id | RESTRICT | CASCADE |
| public.fornecedores | organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.fornecedores | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.geo_settings | updated_by | auth.users | id | RESTRICT | CASCADE |
| public.ip_whitelist | created_by | auth.users | id | RESTRICT | CASCADE |
| public.licitacao_lances | fornecedor_id | public.fornecedores | id | CASCADE | CASCADE |
| public.licitacao_lances | licitacao_id | public.licitacoes | id | CASCADE | CASCADE |
| public.licitacao_lances | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.licitacao_propostas | fornecedor_id | public.fornecedores | id | RESTRICT | CASCADE |
| public.licitacao_propostas | licitacao_id | public.licitacoes | id | CASCADE | CASCADE |
| public.licitacao_propostas | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.licitacoes | fornecedor_vencedor_id | public.fornecedores | id | RESTRICT | CASCADE |
| public.licitacoes | organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.licitacoes | responsavel_id | auth.users | id | RESTRICT | CASCADE |
| public.licitacoes | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.mfa_settings | user_id | auth.users | id | CASCADE | CASCADE |
| public.negotiation_analyses | cotacao_id | public.cotacoes | id | RESTRICT | CASCADE |
| public.negotiation_analyses | solicitacao_id | public.solicitacoes | id | RESTRICT | CASCADE |
| public.notifications | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.order_contracts | contract_id | public.contracts | id | CASCADE | CASCADE |
| public.order_contracts | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.outbox_entregas | destino | public.evento_destinos | nome | CASCADE | CASCADE |
| public.outbox_entregas | evento_id | public.outbox | evento_id | CASCADE | CASCADE |
| public.pagamentos | aprovador_id | auth.users | id | RESTRICT | CASCADE |
| public.pagamentos | cost_center_id | public.cost_centers | id | RESTRICT | CASCADE |
| public.pagamentos | created_by | auth.users | id | RESTRICT | CASCADE |
| public.pagamentos | fornecedor_id | public.fornecedores | id | RESTRICT | CASCADE |
| public.pagamentos | organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.pagamentos | pedido_id | public.pedidos | id | RESTRICT | CASCADE |
| public.pagamentos | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.password_reset_requests | reviewed_by | auth.users | id | RESTRICT | CASCADE |
| public.password_reset_requests | user_id | auth.users | id | CASCADE | CASCADE |
| public.payment_history | pagamento_id | public.pagamentos | id | RESTRICT | CASCADE |
| public.payment_history | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.pedido_itens | pedido_id | public.pedidos | id | CASCADE | CASCADE |
| public.pedido_itens | produto_id | public.produtos | id | RESTRICT | CASCADE |
| public.pedido_itens | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.pedido_itens | unspsc_code | public.unspsc_codes | code | RESTRICT | CASCADE |
| public.pedido_ocorrencias | pedido_id | public.pedidos | id | RESTRICT | CASCADE |
| public.pedidos | aprovador_id | auth.users | id | RESTRICT | CASCADE |
| public.pedidos | comprador_id | auth.users | id | RESTRICT | CASCADE |
| public.pedidos | cotacao_id | public.cotacoes | id | RESTRICT | CASCADE |
| public.pedidos | currency | public.currencies | code | RESTRICT | CASCADE |
| public.pedidos | fornecedor_id | public.fornecedores | id | RESTRICT | CASCADE |
| public.pedidos | organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.pedidos | solicitacao_id | public.solicitacoes | id | RESTRICT | CASCADE |
| public.pedidos | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.pedidos_de_cotacao | cotacao_id | public.cotacoes | id | RESTRICT | NO ACTION |
| public.penalty_escalation_config | contract_id | public.contracts | id | CASCADE | CASCADE |
| public.penalty_escalation_config | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.produto_fornecedores | fornecedor_id | public.fornecedores | id | CASCADE | CASCADE |
| public.produto_fornecedores | produto_id | public.produtos | id | CASCADE | CASCADE |
| public.produto_personalizacoes | organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.produto_personalizacoes | produto_id | public.produtos | id | CASCADE | CASCADE |
| public.produtos | categoria_id | public.categorias | id | RESTRICT | CASCADE |
| public.produtos | fornecedor_preferencial_id | public.fornecedores | id | RESTRICT | CASCADE |
| public.produtos | organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.produtos | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.profiles | current_organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.profiles | empresa_default_id | public.tenants | id | SET NULL | CASCADE |
| public.profiles | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.profiles | user_id | auth.users | id | CASCADE | CASCADE |
| public.punchout_catalogs | fornecedor_id | public.fornecedores | id | CASCADE | CASCADE |
| public.punchout_catalogs | tenant_id | public.tenants | id | CASCADE | CASCADE |
| public.punchout_sessions | catalog_id | public.punchout_catalogs | id | CASCADE | CASCADE |
| public.punchout_sessions | created_solicitacao_id | public.solicitacoes | id | RESTRICT | CASCADE |
| public.punchout_sessions | tenant_id | public.tenants | id | CASCADE | CASCADE |
| public.punchout_sessions | user_id | auth.users | id | CASCADE | CASCADE |
| public.qualification_history | fornecedor_id | public.fornecedores | id | RESTRICT | CASCADE |
| public.rate_limit_logs | user_id | auth.users | id | RESTRICT | CASCADE |
| public.receiving_checklists | contract_id | public.contracts | id | RESTRICT | CASCADE |
| public.receiving_checklists | fornecedor_id | public.fornecedores | id | RESTRICT | CASCADE |
| public.receiving_checklists | inspector_id | auth.users | id | RESTRICT | CASCADE |
| public.receiving_checklists | pedido_id | public.pedidos | id | RESTRICT | CASCADE |
| public.receiving_checklists | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.regras_tarefa | coluna_id | public.tarefa_colunas | id | RESTRICT | CASCADE |
| public.regras_tarefa | quadro_id | public.tarefa_quadros | id | RESTRICT | CASCADE |
| public.repurchase_suggestions | fornecedor_id | public.fornecedores | id | RESTRICT | CASCADE |
| public.repurchase_suggestions | produto_id | public.produtos | id | RESTRICT | CASCADE |
| public.repurchase_suggestions | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.repurchase_suggestions | ultimo_pedido_id | public.pedidos | id | RESTRICT | CASCADE |
| public.role_permissions | created_by | auth.users | id | RESTRICT | CASCADE |
| public.role_permissions | permission_id | public.permissions | id | CASCADE | CASCADE |
| public.saved_filters | user_id | auth.users | id | CASCADE | CASCADE |
| public.savings_tracker | project_id | public.sourcing_projects | id | CASCADE | CASCADE |
| public.savings_tracker | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.scim_provisioning_log | tenant_id | public.tenants | id | CASCADE | CASCADE |
| public.secret_rotation_schedule | owner_user_id | auth.users | id | SET NULL | CASCADE |
| public.security_logs | user_id | auth.users | id | RESTRICT | CASCADE |
| public.signature_records | request_id | public.signature_requests | id | CASCADE | CASCADE |
| public.signature_records | signed_by | auth.users | id | SET NULL | CASCADE |
| public.signature_records | tenant_id | public.tenants | id | CASCADE | CASCADE |
| public.signature_requests | contract_id | public.contracts | id | SET NULL | CASCADE |
| public.signature_requests | requested_by | auth.users | id | SET NULL | CASCADE |
| public.signature_requests | tenant_id | public.tenants | id | CASCADE | CASCADE |
| public.sla_config | tenant_id | public.tenants | id | CASCADE | CASCADE |
| public.solicitacoes | aprovador_id | auth.users | id | RESTRICT | CASCADE |
| public.solicitacoes | categoria_id | public.categorias | id | RESTRICT | CASCADE |
| public.solicitacoes | cost_center_id | public.cost_centers | id | RESTRICT | CASCADE |
| public.solicitacoes | fornecedor_id | public.fornecedores | id | RESTRICT | CASCADE |
| public.solicitacoes | organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.solicitacoes | produto_id | public.produtos | id | SET NULL | CASCADE |
| public.solicitacoes | solicitante_id | auth.users | id | RESTRICT | CASCADE |
| public.solicitacoes | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.sourcing_awards | approved_by | auth.users | id | RESTRICT | CASCADE |
| public.sourcing_awards | event_id | public.sourcing_events | id | CASCADE | CASCADE |
| public.sourcing_awards | fornecedor_id | public.fornecedores | id | RESTRICT | CASCADE |
| public.sourcing_awards | lot_id | public.sourcing_event_lots | id | RESTRICT | CASCADE |
| public.sourcing_awards | pedido_id | public.pedidos | id | RESTRICT | CASCADE |
| public.sourcing_awards | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.sourcing_awards | winner_response_id | public.sourcing_responses | id | RESTRICT | CASCADE |
| public.sourcing_event_criteria | event_id | public.sourcing_events | id | CASCADE | CASCADE |
| public.sourcing_event_criteria | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.sourcing_event_lots | event_id | public.sourcing_events | id | CASCADE | CASCADE |
| public.sourcing_event_lots | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.sourcing_event_questions | event_id | public.sourcing_events | id | CASCADE | CASCADE |
| public.sourcing_event_questions | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.sourcing_events | category_id | public.categorias | id | RESTRICT | CASCADE |
| public.sourcing_events | organization_id | public.organizations | id | RESTRICT | CASCADE |
| public.sourcing_events | owner_id | auth.users | id | RESTRICT | CASCADE |
| public.sourcing_events | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.sourcing_invitations | event_id | public.sourcing_events | id | CASCADE | CASCADE |
| public.sourcing_invitations | fornecedor_id | public.fornecedores | id | RESTRICT | CASCADE |
| public.sourcing_invitations | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.sourcing_projects | category_id | public.categorias | id | RESTRICT | CASCADE |
| public.sourcing_projects | owner_id | auth.users | id | RESTRICT | CASCADE |
| public.sourcing_projects | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.sourcing_response_items | lot_id | public.sourcing_event_lots | id | CASCADE | CASCADE |
| public.sourcing_response_items | response_id | public.sourcing_responses | id | CASCADE | CASCADE |
| public.sourcing_response_items | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.sourcing_responses | event_id | public.sourcing_events | id | CASCADE | CASCADE |
| public.sourcing_responses | fornecedor_id | public.fornecedores | id | RESTRICT | CASCADE |
| public.sourcing_responses | invitation_id | public.sourcing_invitations | id | RESTRICT | CASCADE |
| public.sourcing_responses | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.spot_pedidos | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.sso_configurations | tenant_id | public.tenants | id | CASCADE | CASCADE |
| public.supplier_bonifications | contract_id | public.contracts | id | RESTRICT | CASCADE |
| public.supplier_bonifications | fornecedor_id | public.fornecedores | id | RESTRICT | CASCADE |
| public.supplier_bonifications | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.supplier_documents | fornecedor_id | public.fornecedores | id | RESTRICT | CASCADE |
| public.supplier_documents | requirement_id | public.qualification_requirements | id | CASCADE | CASCADE |
| public.supplier_documents | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.supplier_qualification_scores | fornecedor_id | public.fornecedores | id | CASCADE | CASCADE |
| public.supplier_qualification_scores | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.tarefa_anexos | tarefa_id | public.tarefas | id | RESTRICT | CASCADE |
| public.tarefa_checklist | tarefa_id | public.tarefas | id | RESTRICT | CASCADE |
| public.tarefa_colunas | quadro_id | public.tarefa_quadros | id | RESTRICT | CASCADE |
| public.tarefa_comentarios | tarefa_id | public.tarefas | id | RESTRICT | CASCADE |
| public.tarefa_eventos | tarefa_id | public.tarefas | id | RESTRICT | CASCADE |
| public.tarefa_motivos_cancelamento | quadro_id | public.tarefa_quadros | id | RESTRICT | CASCADE |
| public.tarefa_papeis_vagos | tarefa_id | public.tarefas | id | RESTRICT | CASCADE |
| public.tarefa_robo_execucoes | robo_id | public.tarefa_robos | id | RESTRICT | CASCADE |
| public.tarefa_robo_execucoes | tarefa_alerta_id | public.tarefas | id | RESTRICT | CASCADE |
| public.tarefa_robo_execucoes | tarefa_id | public.tarefas | id | RESTRICT | CASCADE |
| public.tarefa_robo_passos | execucao_id | public.tarefa_robo_execucoes | id | CASCADE | CASCADE |
| public.tarefa_robo_versoes | robo_id | public.tarefa_robos | id | CASCADE | CASCADE |
| public.tarefa_robos | coluna_id | public.tarefa_colunas | id | RESTRICT | CASCADE |
| public.tarefa_robos | quadro_id | public.tarefa_quadros | id | RESTRICT | CASCADE |
| public.tarefa_robos | regra_id | public.regras_tarefa | id | RESTRICT | CASCADE |
| public.tarefas | coluna_id | public.tarefa_colunas | id | RESTRICT | CASCADE |
| public.tarefas | coluna_retida_id | public.tarefa_colunas | id | RESTRICT | CASCADE |
| public.tarefas | quadro_id | public.tarefa_quadros | id | RESTRICT | CASCADE |
| public.tarefas | regra_id | public.regras_tarefa | id | RESTRICT | CASCADE |
| public.tenants | default_currency | public.currencies | code | RESTRICT | CASCADE |
| public.tenants | organization_id | public.organizations | id | SET NULL | CASCADE |
| public.unspsc_codes | parent_code | public.unspsc_codes | code | RESTRICT | CASCADE |
| public.unspsc_codes | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.user_filter_preferences | user_id | auth.users | id | CASCADE | CASCADE |
| public.user_organizations | organization_id | public.organizations | id | CASCADE | CASCADE |
| public.user_organizations | user_id | auth.users | id | CASCADE | CASCADE |
| public.user_roles | user_id | auth.users | id | CASCADE | CASCADE |
| public.user_tenants | tenant_id | public.tenants | id | CASCADE | CASCADE |
| public.user_tenants | user_id | auth.users | id | CASCADE | CASCADE |
| public.user_tour_preferences | user_id | auth.users | id | CASCADE | CASCADE |
| public.webauthn_challenges | user_id | auth.users | id | CASCADE | CASCADE |
| public.webauthn_credentials | user_id | auth.users | id | CASCADE | CASCADE |
| public.workflow_approvals | approver_id | auth.users | id | RESTRICT | CASCADE |
| public.workflow_approvals | instance_id | public.workflow_instances | id | CASCADE | CASCADE |
| public.workflow_approvals | node_id | public.workflow_nodes | id | RESTRICT | CASCADE |
| public.workflow_approvals | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.workflow_audit_log | actor_id | auth.users | id | RESTRICT | CASCADE |
| public.workflow_audit_log | instance_id | public.workflow_instances | id | SET NULL | CASCADE |
| public.workflow_audit_log | tenant_id | public.tenants | id | CASCADE | CASCADE |
| public.workflow_edges | source_node_id | public.workflow_nodes | id | CASCADE | CASCADE |
| public.workflow_edges | target_node_id | public.workflow_nodes | id | CASCADE | CASCADE |
| public.workflow_edges | template_id | public.workflow_templates | id | CASCADE | CASCADE |
| public.workflow_edges | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.workflow_instances | current_node_id | public.workflow_nodes | id | RESTRICT | CASCADE |
| public.workflow_instances | template_id | public.workflow_templates | id | RESTRICT | CASCADE |
| public.workflow_instances | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.workflow_logs | instance_id | public.workflow_instances | id | CASCADE | CASCADE |
| public.workflow_logs | node_id | public.workflow_nodes | id | RESTRICT | CASCADE |
| public.workflow_logs | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.workflow_nodes | template_id | public.workflow_templates | id | CASCADE | CASCADE |
| public.workflow_nodes | tenant_id | public.tenants | id | RESTRICT | CASCADE |
| public.workflow_sod_rules | tenant_id | public.tenants | id | CASCADE | CASCADE |
| public.workflow_templates | tenant_id | public.tenants | id | RESTRICT | CASCADE |


_Diagrama omitido: mais de 120 tabelas._
