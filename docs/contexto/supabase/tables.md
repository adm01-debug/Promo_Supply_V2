# Tabelas

Um arquivo por tabela em `tables/<schema>/<tabela>.md` (colunas, constraints, índices, RLS/policies, triggers, grants). Métricas de volume em `stats.md`.

| tabela | tipo | RLS | policies | colunas | realtime | comentário |
|---|---|---|---|---|---|---|
| [public.account_lockouts](tables/public/account_lockouts.md) | table | sim | 2 | 8 | não |  |
| [public.active_sessions](tables/public/active_sessions.md) | table | sim | 7 | 10 | não |  |
| [public.alert_subscriptions](tables/public/alert_subscriptions.md) | table | sim | 1 | 13 | não |  |
| [public.allowed_countries](tables/public/allowed_countries.md) | table | sim | 2 | 6 | não |  |
| [public.approval_delegations](tables/public/approval_delegations.md) | table | sim | 6 | 13 | não |  |
| [public.approval_history](tables/public/approval_history.md) | table | sim | 3 | 10 | não |  |
| [public.approval_rules](tables/public/approval_rules.md) | table | sim | 5 | 20 | não |  |
| [public.approval_steps](tables/public/approval_steps.md) | table | sim | 8 | 15 | sim |  |
| [public.approval_workflows](tables/public/approval_workflows.md) | table | sim | 8 | 17 | sim |  |
| [public.auction_bids](tables/public/auction_bids.md) | table | sim | 3 | 11 | sim |  |
| [public.audit_logs](tables/public/audit_logs.md) | table | sim | 3 | 19 | não |  |
| [public.audit_logs_ancora](tables/public/audit_logs_ancora.md) | table | sim | 0 | 4 | não | Ancora da cadeia de hash de audit_logs: ultimo registro apagado pela retencao legal de 5 anos. ISO 27001 A.8.15. |
| [public.blocked_countries](tables/public/blocked_countries.md) | table | sim | 2 | 7 | não | Paises bloqueados no acesso. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio. |
| [public.blocked_ips](tables/public/blocked_ips.md) | table | sim | 2 | 8 | não |  |
| [public.budget_audit_logs](tables/public/budget_audit_logs.md) | table | sim | 1 | 7 | não |  |
| [public.budget_transactions](tables/public/budget_transactions.md) | table | sim | 2 | 10 | não |  |
| [public.categorias](tables/public/categorias.md) | table | sim | 5 | 10 | não |  |
| [public.category_strategies](tables/public/category_strategies.md) | table | sim | 4 | 12 | não |  |
| [public.checkpoint_snapshots](tables/public/checkpoint_snapshots.md) | table | sim | 1 | 12 | não |  |
| [public.comprovantes_fornecedor](tables/public/comprovantes_fornecedor.md) | table | sim | 3 | 29 | não |  |
| [public.contact_notes](tables/public/contact_notes.md) | table | sim | 5 | 8 | sim |  |
| [public.contract_documents](tables/public/contract_documents.md) | table | sim | 4 | 9 | não |  |
| [public.contract_history](tables/public/contract_history.md) | table | sim | 3 | 9 | não |  |
| [public.contract_items](tables/public/contract_items.md) | table | sim | 4 | 10 | não |  |
| [public.contract_penalties](tables/public/contract_penalties.md) | table | sim | 3 | 14 | não |  |
| [public.contracts](tables/public/contracts.md) | table | sim | 5 | 31 | sim |  |
| [public.cost_centers](tables/public/cost_centers.md) | table | sim | 4 | 14 | não |  |
| [public.cotacoes](tables/public/cotacoes.md) | table | sim | 3 | 32 | sim |  |
| [public.creditos_fornecedor](tables/public/creditos_fornecedor.md) | table | sim | 2 | 16 | sim |  |
| [public.cron_heartbeats](tables/public/cron_heartbeats.md) | table | sim | 2 | 8 | não | Health monitoring for scheduled cron edge functions. Each job upserts a row after each run. |
| [public.cron_watchdog_seen](tables/public/cron_watchdog_seen.md) | table | sim | 0 | 3 | não | Ancora de primeira observacao de cada job do pg_cron. Permite ao cron_watchdog distinguir job recem-agendado de job quebrado sem historico. |
| [public.currencies](tables/public/currencies.md) | table | sim | 1 | 6 | não |  |
| [public.dashboard_filter_favorites](tables/public/dashboard_filter_favorites.md) | table | sim | 4 | 11 | não |  |
| [public.dashboard_layouts](tables/public/dashboard_layouts.md) | table | sim | 3 | 6 | não |  |
| [public.deadlock_snapshots](tables/public/deadlock_snapshots.md) | table | sim | 1 | 7 | não |  |
| [public.department_budgets](tables/public/department_budgets.md) | table | sim | 5 | 14 | não |  |
| [public.dependency_health](tables/public/dependency_health.md) | table | sim | 2 | 4 | não |  |
| [public.dependency_health_history](tables/public/dependency_health_history.md) | table | sim | 2 | 7 | não |  |
| [public.devolucao_itens](tables/public/devolucao_itens.md) | table | sim | 3 | 14 | não |  |
| [public.devolucoes](tables/public/devolucoes.md) | table | sim | 3 | 24 | sim |  |
| [public.erp_connections](tables/public/erp_connections.md) | table | sim | 1 | 11 | não |  |
| [public.erp_sync_log](tables/public/erp_sync_log.md) | table | sim | 3 | 13 | não |  |
| [public.estoque](tables/public/estoque.md) | table | sim | 4 | 12 | não |  |
| [public.estoque_movimentacoes](tables/public/estoque_movimentacoes.md) | table | sim | 2 | 11 | não |  |
| [public.evento_destinos](tables/public/evento_destinos.md) | table | sim | 0 | 8 | não |  |
| [public.evento_inbox](tables/public/evento_inbox.md) | table | sim | 0 | 8 | não |  |
| [public.evento_publicacao_falha](tables/public/evento_publicacao_falha.md) | table | sim | 0 | 7 | não |  |
| [public.exchange_rates](tables/public/exchange_rates.md) | table | sim | 3 | 7 | não |  |
| [public.financial_audit_logs](tables/public/financial_audit_logs.md) | table | sim | 1 | 9 | não |  |
| [public.fiscal_documents](tables/public/fiscal_documents.md) | table | sim | 3 | 28 | não |  |
| [public.fiscal_events](tables/public/fiscal_events.md) | table | sim | 3 | 16 | não |  |
| [public.fk_tenant_zero_movidas](tables/public/fk_tenant_zero_movidas.md) | table | sim | 0 | 5 | não | Trilha das linhas reatribuidas do tenant zero para o unico tenant real em 20261208200000. Leitura so por service_role; existe para permitir a reversao exata. |
| [public.fornecedor_categorias](tables/public/fornecedor_categorias.md) | table | sim | 3 | 5 | não |  |
| [public.fornecedores](tables/public/fornecedores.md) | table | sim | 3 | 31 | sim |  |
| [public.geo_access_logs](tables/public/geo_access_logs.md) | table | sim | 1 | 8 | não | Log de acesso por IP/pais para a guarda de geolocalizacao. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio. |
| [public.geo_settings](tables/public/geo_settings.md) | table | sim | 2 | 5 | não |  |
| [public.health_scan_runs](tables/public/health_scan_runs.md) | table | sim | 1 | 14 | não |  |
| [public.integration_outbox](tables/public/integration_outbox.md) | table | sim | 3 | 14 | não |  |
| [public.ip_whitelist](tables/public/ip_whitelist.md) | table | sim | 2 | 5 | não |  |
| [public.licitacao_lances](tables/public/licitacao_lances.md) | table | sim | 3 | 6 | sim |  |
| [public.licitacao_propostas](tables/public/licitacao_propostas.md) | table | sim | 2 | 19 | não |  |
| [public.licitacoes](tables/public/licitacoes.md) | table | sim | 3 | 27 | não |  |
| [public.login_attempts](tables/public/login_attempts.md) | table | sim | 2 | 7 | não |  |
| [public.mfa_settings](tables/public/mfa_settings.md) | table | sim | 1 | 8 | não |  |
| [public.negotiation_analyses](tables/public/negotiation_analyses.md) | table | sim | 2 | 10 | não |  |
| [public.notification_preferences](tables/public/notification_preferences.md) | table | sim | 1 | 14 | não |  |
| [public.notifications](tables/public/notifications.md) | table | sim | 6 | 14 | sim |  |
| [public.order_contracts](tables/public/order_contracts.md) | table | sim | 2 | 5 | não |  |
| [public.organizations](tables/public/organizations.md) | table | sim | 1 | 9 | não |  |
| [public.outbox](tables/public/outbox.md) | table | sim | 0 | 8 | não | Fila do barramento promo-tarefas. Supply publica compra.emitida (destino estoki) e pagamento.solicitado (destino finance) desde 20261215120000; a edge eventos-despachante drena pelas entregas de outbox_entregas. |
| [public.outbox_entregas](tables/public/outbox_entregas.md) | table | sim | 0 | 8 | não |  |
| [public.pagamentos](tables/public/pagamentos.md) | table | sim | 4 | 31 | sim |  |
| [public.password_reset_requests](tables/public/password_reset_requests.md) | table | sim | 4 | 14 | não |  |
| [public.payment_history](tables/public/payment_history.md) | table | sim | 2 | 9 | não |  |
| [public.pedido_itens](tables/public/pedido_itens.md) | table | sim | 3 | 19 | não |  |
| [public.pedido_ocorrencias](tables/public/pedido_ocorrencias.md) | table | sim | 2 | 17 | não | Ocorrencia de fornecedor aberta pelo Estoki numa OC do Supply (divergencia/reprovacao). Enquanto houver linha com resolvida_em IS NULL a parcela triagem_aprovada da OC fica retida (RN-34). |
| [public.pedidos](tables/public/pedidos.md) | table | sim | 3 | 30 | sim |  |
| [public.penalty_escalation_config](tables/public/penalty_escalation_config.md) | table | sim | 3 | 13 | não |  |
| [public.permissions](tables/public/permissions.md) | table | sim | 2 | 6 | não |  |
| [public.produto_fornecedores](tables/public/produto_fornecedores.md) | table | sim | 2 | 12 | não |  |
| [public.produto_personalizacoes](tables/public/produto_personalizacoes.md) | table | sim | 1 | 18 | não | Copia das tecnicas de personalizacao disponiveis por produto. Fonte: product_personalization_options do Promo Gifts V4. |
| [public.produtos](tables/public/produtos.md) | table | sim | 3 | 28 | não |  |
| [public.profiles](tables/public/profiles.md) | table | sim | 6 | 14 | não |  |
| [public.punchout_catalogs](tables/public/punchout_catalogs.md) | table | sim | 1 | 12 | não |  |
| [public.punchout_sessions](tables/public/punchout_sessions.md) | table | sim | 3 | 13 | não |  |
| [public.push_subscriptions](tables/public/push_subscriptions.md) | table | sim | 1 | 7 | não |  |
| [public.qualification_history](tables/public/qualification_history.md) | table | sim | 3 | 8 | não | Trilha de mudancas de qualificacao do fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio. |
| [public.qualification_requirements](tables/public/qualification_requirements.md) | table | sim | 2 | 11 | não | Catalogo de requisitos de qualificacao de fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio. |
| [public.query_telemetry](tables/public/query_telemetry.md) | table | sim | 2 | 13 | não |  |
| [public.rate_limit_logs](tables/public/rate_limit_logs.md) | table | sim | 1 | 10 | não |  |
| [public.receiving_checklists](tables/public/receiving_checklists.md) | table | sim | 3 | 19 | não |  |
| [public.repurchase_suggestions](tables/public/repurchase_suggestions.md) | table | sim | 2 | 15 | não |  |
| [public.role_permissions](tables/public/role_permissions.md) | table | sim | 2 | 5 | não |  |
| [public.saved_filters](tables/public/saved_filters.md) | table | sim | 4 | 8 | não | Filtros salvos por usuários para diferentes entidades |
| [public.savings_tracker](tables/public/savings_tracker.md) | table | sim | 3 | 14 | não |  |
| [public.scim_provisioning_log](tables/public/scim_provisioning_log.md) | table | sim | 3 | 8 | não |  |
| [public.secret_rotation_schedule](tables/public/secret_rotation_schedule.md) | table | sim | 1 | 12 | não |  |
| [public.security_definer_baseline](tables/public/security_definer_baseline.md) | table | sim | 1 | 8 | não |  |
| [public.security_logs](tables/public/security_logs.md) | table | sim | 2 | 9 | não |  |
| [public.signature_records](tables/public/signature_records.md) | table | sim | 2 | 11 | não |  |
| [public.signature_requests](tables/public/signature_requests.md) | table | sim | 4 | 14 | não |  |
| [public.solicitacoes](tables/public/solicitacoes.md) | table | sim | 9 | 38 | sim |  |
| [public.sourcing_awards](tables/public/sourcing_awards.md) | table | sim | 3 | 13 | não |  |
| [public.sourcing_event_criteria](tables/public/sourcing_event_criteria.md) | table | sim | 3 | 8 | não |  |
| [public.sourcing_event_lots](tables/public/sourcing_event_lots.md) | table | sim | 3 | 12 | não |  |
| [public.sourcing_event_questions](tables/public/sourcing_event_questions.md) | table | sim | 3 | 12 | não |  |
| [public.sourcing_events](tables/public/sourcing_events.md) | table | sim | 3 | 21 | não |  |
| [public.sourcing_invitations](tables/public/sourcing_invitations.md) | table | sim | 3 | 14 | não |  |
| [public.sourcing_projects](tables/public/sourcing_projects.md) | table | sim | 3 | 13 | não |  |
| [public.sourcing_response_items](tables/public/sourcing_response_items.md) | table | sim | 3 | 11 | não |  |
| [public.sourcing_responses](tables/public/sourcing_responses.md) | table | sim | 3 | 13 | não |  |
| [public.spot_api_sync_log](tables/public/spot_api_sync_log.md) | table | sim | 1 | 10 | não |  |
| [public.spot_pedidos](tables/public/spot_pedidos.md) | table | sim | 3 | 18 | não |  |
| [public.spot_sessions](tables/public/spot_sessions.md) | table | sim | 1 | 6 | não |  |
| [public.sso_configurations](tables/public/sso_configurations.md) | table | sim | 3 | 11 | não |  |
| [public.supplier_bonifications](tables/public/supplier_bonifications.md) | table | sim | 3 | 16 | não |  |
| [public.supplier_documents](tables/public/supplier_documents.md) | table | sim | 3 | 17 | não | Documentos de qualificacao enviados pelo fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio. |
| [public.supplier_qualification_scores](tables/public/supplier_qualification_scores.md) | table | sim | 3 | 19 | não | Nota consolidada de qualificacao do fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio. |
| [public.system_alerts](tables/public/system_alerts.md) | table | sim | 2 | 16 | sim |  |
| [public.table_size_snapshots](tables/public/table_size_snapshots.md) | table | sim | 1 | 9 | não |  |
| [public.telemetry_logs](tables/public/telemetry_logs.md) | table | sim | 3 | 11 | não |  |
| [public.temp_file_snapshots](tables/public/temp_file_snapshots.md) | table | sim | 1 | 6 | não |  |
| [public.tenants](tables/public/tenants.md) | table | sim | 1 | 22 | não |  |
| [public.unspsc_codes](tables/public/unspsc_codes.md) | table | sim | 1 | 7 | não |  |
| [public.user_filter_preferences](tables/public/user_filter_preferences.md) | table | sim | 4 | 6 | não |  |
| [public.user_organizations](tables/public/user_organizations.md) | table | sim | 1 | 6 | não |  |
| [public.user_roles](tables/public/user_roles.md) | table | sim | 2 | 4 | não |  |
| [public.user_tenants](tables/public/user_tenants.md) | table | sim | 4 | 5 | não |  |
| [public.user_tour_preferences](tables/public/user_tour_preferences.md) | table | sim | 4 | 9 | não |  |
| [public.wal_rate_snapshots](tables/public/wal_rate_snapshots.md) | table | sim | 1 | 6 | não |  |
| [public.webauthn_challenges](tables/public/webauthn_challenges.md) | table | sim | 3 | 7 | não |  |
| [public.webauthn_credentials](tables/public/webauthn_credentials.md) | table | sim | 4 | 12 | não |  |
| [public.webhook_events](tables/public/webhook_events.md) | table | sim | 1 | 9 | não |  |
| [public.workflow_approvals](tables/public/workflow_approvals.md) | table | sim | 3 | 10 | não |  |
| [public.workflow_audit_log](tables/public/workflow_audit_log.md) | table | sim | 3 | 9 | não |  |
| [public.workflow_dlq](tables/public/workflow_dlq.md) | table | sim | 3 | 13 | não | Dead-letter queue das operacoes de aprovacao que falharam na API. Substitui o localStorage do hook useWorkflowDLQ para a pendencia sobreviver ao navegador. |
| [public.workflow_edges](tables/public/workflow_edges.md) | table | sim | 3 | 7 | não |  |
| [public.workflow_instances](tables/public/workflow_instances.md) | table | sim | 3 | 11 | não |  |
| [public.workflow_logs](tables/public/workflow_logs.md) | table | sim | 3 | 8 | não |  |
| [public.workflow_nodes](tables/public/workflow_nodes.md) | table | sim | 3 | 9 | não |  |
| [public.workflow_sod_rules](tables/public/workflow_sod_rules.md) | table | sim | 3 | 8 | não |  |
| [public.workflow_templates](tables/public/workflow_templates.md) | table | sim | 3 | 10 | não |  |
| [public.xbz_api_cache](tables/public/xbz_api_cache.md) | table | sim | 0 | 5 | não |  |
| [public.xbz_carrinho_log](tables/public/xbz_carrinho_log.md) | table | sim | 1 | 9 | não |  |
| [public.xbz_credentials](tables/public/xbz_credentials.md) | table | sim | 1 | 18 | não |  |
| [public.xbz_pedido_status_history](tables/public/xbz_pedido_status_history.md) | table | sim | 1 | 8 | não |  |
| [public.xbz_pedidos](tables/public/xbz_pedidos.md) | table | sim | 1 | 34 | não |  |
