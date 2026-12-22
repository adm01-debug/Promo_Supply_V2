# Métricas (voláteis — mudam sem alteração de schema)

Valores aproximados de propósito, para não gerar commits a cada coleta. Fora de `snapshot.json`; o bruto está em `stats.json`.

## Banco

| métrica | valor |
|---|---|
| tamanho | 147.4 MB |
| schema public | 96.1 MB |


## Tabelas (ordenadas por tamanho)

| tabela | linhas (~) | total | heap | índices | linhas mortas (~) | seq scans (~) | idx scans (~) | último autovacuum |
|---|---|---|---|---|---|---|---|---|
| public.telemetry_logs | ~68.5k | 38.7 MB | 31.0 MB | 7.7 MB | ~140 | ~280 | ~1k | 2026-12-21 |
| public.produto_personalizacoes | ~16k | 17.5 MB | 14.3 MB | 3.2 MB | 0 | ~10 | ~342k | 2026-12-22 |
| public.produtos | ~8.1k | 14.2 MB | 9.1 MB | 5.0 MB | 0 | ~1.7k | ~562.1k | 2026-12-22 |
| public.fornecedores | ~2k | 3.6 MB | 1.4 MB | 2.1 MB | 0 | ~23.8k | ~173.5k | 2026-12-22 |
| public.xbz_pedidos | ~260 | 1.6 MB | 1.3 MB | 160.0 KB | 0 | ~1.4k | ~167.1k | 2026-12-22 |
| public.login_attempts | ~3.5k | 1.3 MB | 728.0 KB | 608.0 KB | ~50 | ~140 | ~2.5k | 2026-12-07 |
| public.notifications | ~1.6k | 1.3 MB | 720.0 KB | 584.0 KB | 1 | ~360 | ~20.6k | 2026-12-16 |
| public.health_scan_runs | ~420 | 1.2 MB | 680.0 KB | 464.0 KB | ~70 | ~640 | ~4k | 2026-12-22 |
| public.spot_api_sync_log | ~4k | 1.1 MB | 496.0 KB | 640.0 KB | ~110 | ~1.2k | ~6.1k | 2026-12-17 |
| public.system_alerts | ~700 | 1.1 MB | 384.0 KB | 616.0 KB | ~50 | ~25.1k | ~729k | 2026-12-22 |
| public.solicitacoes | ~300 | 968.0 KB | 472.0 KB | 456.0 KB | 2 | ~13k | ~70k | 2026-12-21 |
| public.xbz_api_cache | 3 | 400.0 KB | 8.0 KB | 32.0 KB | ~40 | ~153.8k | ~18k | 2026-12-22 |
| public.spot_sessions | ~1.3k | 392.0 KB | 272.0 KB | 80.0 KB | ~60 | ~5.9k | 4 | 2026-12-19 |
| public.geo_access_logs | ~810 | 360.0 KB | 160.0 KB | 168.0 KB | 0 | ~40 | ~270 |  |
| public.webhook_events | ~280 | 352.0 KB | 200.0 KB | 120.0 KB | 3 | ~80 | ~680 |  |
| public.table_size_snapshots | ~820 | 320.0 KB | 96.0 KB | 192.0 KB | 4 | ~270 | ~890 |  |
| public.approval_steps | ~290 | 312.0 KB | 112.0 KB | 160.0 KB | 0 | ~4.7k | ~16.2k | 2026-12-06 |
| public.security_logs | ~470 | 288.0 KB | 144.0 KB | 112.0 KB | 6 | ~60 | ~180 |  |
| public.audit_logs | ~30 | 256.0 KB | 72.0 KB | 144.0 KB | ~30 | ~170 | ~750 | 2026-11-17 |
| public.pedidos | ~30 | 248.0 KB | 16.0 KB | 192.0 KB | ~50 | ~11.9k | ~13.5k | 2026-11-13 |
| public.cotacoes | ~60 | 224.0 KB | 40.0 KB | 144.0 KB | ~60 | ~4.4k | ~9.8k | 2026-11-21 |
| public.pagamentos | 3 | 224.0 KB | 8.0 KB | 176.0 KB | ~50 | ~4.8k | ~9.6k | 2026-11-13 |
| public.approval_workflows | ~290 | 216.0 KB | 56.0 KB | 128.0 KB | ~50 | ~1.6k | ~454.8k | 2026-11-13 |
| public.deadlock_snapshots | ~170 | 176.0 KB | 24.0 KB | 112.0 KB | 0 | ~640 | ~880 | 2026-12-22 |
| public.fiscal_documents | ~20 | 168.0 KB | 16.0 KB | 112.0 KB | 0 | ~220 | ~20 | 2026-11-12 |
| public.licitacoes | 7 | 168.0 KB | 16.0 KB | 112.0 KB | 0 | ~190 | ~290 | 2026-11-13 |
| public.security_definer_baseline | ~190 | 168.0 KB | 72.0 KB | 56.0 KB | ~50 | ~940 | ~210 | 2026-12-06 |
| public.profiles | ~10 | 160.0 KB | 8.0 KB | 112.0 KB | ~30 | ~3.2M | ~77.2k | 2026-11-13 |
| public.tenants | 1 | 160.0 KB | 8.0 KB | 112.0 KB | ~30 | ~3.1M | ~88.2k | 2026-12-08 |
| public.spot_pedidos | ~30 | 152.0 KB | 48.0 KB | 64.0 KB | ~20 | ~120 | ~7.1k | 2026-12-21 |
| public.approval_rules | 1 | 144.0 KB | 16.0 KB | 96.0 KB | ~30 | ~443.3k | ~24.7k |  |
| public.pedido_itens | 7 | 144.0 KB | 8.0 KB | 96.0 KB | ~10 | ~390 | ~600 | 2026-11-13 |
| public.rate_limit_logs | 0 | 136.0 KB | 0 B | 112.0 KB | 0 | ~3.5k | ~370 | 2026-12-17 |
| public.devolucoes | 3 | 128.0 KB | 8.0 KB | 112.0 KB | ~10 | ~150 | ~140 |  |
| public.query_telemetry | ~20 | 128.0 KB | 8.0 KB | 112.0 KB | ~40 | ~280 | ~260 |  |
| public.sourcing_invitations | 0 | 128.0 KB | 16.0 KB | 80.0 KB | ~20 | ~50 | ~10 |  |
| public.supplier_documents | ~110 | 128.0 KB | 24.0 KB | 64.0 KB | 5 | ~240 | ~6.7k | 2026-11-12 |
| public.workflow_instances | ~20 | 128.0 KB | 16.0 KB | 80.0 KB | ~30 | ~100 | ~80 |  |
| public.active_sessions | 7 | 120.0 KB | 16.0 KB | 64.0 KB | ~40 | ~1.9k | ~300 | 2026-12-21 |
| public.department_budgets | ~30 | 120.0 KB | 16.0 KB | 64.0 KB | ~20 | ~860 | ~2.2k | 2026-11-13 |
| public.licitacao_propostas | ~10 | 120.0 KB | 16.0 KB | 64.0 KB | ~20 | ~130 | 7 | 2026-11-12 |
| public.temp_file_snapshots | ~390 | 120.0 KB | 40.0 KB | 48.0 KB | ~20 | ~60 | ~1.9k | 2026-12-06 |
| public.account_lockouts | 4 | 112.0 KB | 8.0 KB | 64.0 KB | ~50 | ~10k | 1 | 2026-11-12 |
| public.budget_audit_logs | ~30 | 112.0 KB | 24.0 KB | 48.0 KB | 0 | ~40 | ~160 | 2026-11-13 |
| public.categorias | 9 | 112.0 KB | 8.0 KB | 64.0 KB | ~10 | ~9k | ~1.6k | 2026-11-12 |
| public.cost_centers | 7 | 112.0 KB | 8.0 KB | 64.0 KB | ~10 | ~2.1k | ~290 | 2026-11-13 |
| public.creditos_fornecedor | 0 | 112.0 KB | 8.0 KB | 96.0 KB | ~20 | ~100 | ~100 |  |
| public.estoque_movimentacoes | ~70 | 112.0 KB | 16.0 KB | 64.0 KB | 0 | ~270 | 7 |  |
| public.punchout_sessions | 0 | 112.0 KB | 8.0 KB | 96.0 KB | 3 | ~60 | ~50 |  |
| public.sourcing_events | 0 | 112.0 KB | 8.0 KB | 96.0 KB | 0 | ~100 | ~90 |  |
| public.xbz_pedido_status_history | ~180 | 112.0 KB | 32.0 KB | 48.0 KB | 0 | ~60 | 0 |  |
| public.approval_history | 0 | 104.0 KB | 8.0 KB | 88.0 KB | ~10 | ~120 | ~190 |  |
| public.estoque | ~20 | 104.0 KB | 16.0 KB | 48.0 KB | ~30 | ~150 | ~190 | 2026-11-12 |
| public.receiving_checklists | 0 | 104.0 KB | 8.0 KB | 88.0 KB | 1 | ~80 | ~1.2k |  |
| public.supplier_qualification_scores | ~10 | 104.0 KB | 16.0 KB | 48.0 KB | ~10 | ~110 | ~2.3k | 2026-11-12 |
| public.contact_notes | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 5 | ~3.1k | ~50 |  |
| public.contract_penalties | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 6 | ~80 | ~180 |  |
| public.contracts | 5 | 96.0 KB | 8.0 KB | 80.0 KB | ~50 | ~370 | ~1.2k |  |
| public.regras_tarefa | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~20 | 0 |  |
| public.unspsc_codes | ~20 | 96.0 KB | 8.0 KB | 48.0 KB | ~20 | ~160 | ~30 | 2026-12-08 |
| public.workflow_audit_log | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~60 | 9 |  |
| public.workflow_edges | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~50 | ~40 |  |
| public.approval_delegations | 0 | 88.0 KB | 8.0 KB | 72.0 KB | 5 | ~90 | ~17.6k |  |
| public.devolucao_itens | 0 | 88.0 KB | 8.0 KB | 72.0 KB | 4 | ~70 | ~20 |  |
| public.pedido_ocorrencias | 0 | 88.0 KB | 8.0 KB | 72.0 KB | 3 | ~20 | ~20 |  |
| public.user_tenants | ~10 | 88.0 KB | 8.0 KB | 48.0 KB | ~10 | ~172.1k | ~50 | 2026-11-13 |
| public.category_strategies | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 4 | ~100 | ~20 |  |
| public.financial_audit_logs | 0 | 80.0 KB | 16.0 KB | 32.0 KB | ~10 | ~180 | 7 | 2026-11-13 |
| public.fiscal_events | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 2 | ~60 | 7 |  |
| public.integration_outbox | 0 | 80.0 KB | 8.0 KB | 64.0 KB | ~10 | ~240 | ~16.3k |  |
| public.organizations | 1 | 80.0 KB | 8.0 KB | 32.0 KB | 6 | ~33.6k | 1 | 2026-11-13 |
| public.sourcing_projects | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~60 | ~20 |  |
| public.supplier_bonifications | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 3 | ~70 | ~1.2k |  |
| public.workflow_logs | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 1 | ~60 | ~10 |  |
| public.licitacao_lances | 0 | 72.0 KB | 8.0 KB | 64.0 KB | 0 | ~50 | ~60 |  |
| public.password_reset_requests | 0 | 72.0 KB | 0 B | 64.0 KB | 0 | ~60 | ~20 |  |
| public.role_permissions | ~90 | 72.0 KB | 8.0 KB | 64.0 KB | 0 | ~490 | ~540 |  |
| public.sourcing_awards | 0 | 72.0 KB | 0 B | 64.0 KB | 0 | ~60 | ~40 |  |
| public.sso_configurations | 0 | 72.0 KB | 8.0 KB | 56.0 KB | 0 | ~50 | 7 |  |
| public.tarefas | 0 | 72.0 KB | 0 B | 64.0 KB | 0 | ~20 | 0 |  |
| public.blocked_ips | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~10 | ~50 | ~870 |  |
| public.contract_documents | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 7 | ~110 | ~20 |  |
| public.contract_history | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~20 | ~60 | ~30 |  |
| public.contract_items | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~30 | ~90 | ~40 |  |
| public.cron_heartbeats | ~10 | 64.0 KB | 8.0 KB | 16.0 KB | ~50 | ~60 | ~70.1k | 2026-12-22 |
| public.outbox | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 1 | ~80 | 7 |  |
| public.outbox_entregas | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 3 | ~60 | ~40 |  |
| public.payment_history | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 5 | ~80 | ~40 |  |
| public.penalty_escalation_config | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 7 | ~80 | ~30 |  |
| public.permissions | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~50 | ~720 |  |
| public.produto_fornecedores | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~30 | ~300 | ~90 |  |
| public.punchout_catalogs | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 1 | ~70 | ~20 |  |
| public.qualification_history | ~30 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~40 | 3 |  |
| public.savings_tracker | 5 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~70 | 7 |  |
| public.sourcing_event_criteria | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~40 | 1 |  |
| public.sourcing_event_lots | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~20 | ~80 | ~20 |  |
| public.tarefa_motivos_cancelamento | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | 7 | 2 |  |
| public.tarefa_quadros | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~30 | ~10 |  |
| public.wal_rate_snapshots | 0 | 64.0 KB | 8.0 KB | 32.0 KB | 1 | ~120 | ~370 | 2026-08-30 |
| public.webauthn_credentials | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 3 | ~40 | ~20 |  |
| public.workflow_nodes | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 4 | ~70 | ~290 |  |
| public.alert_subscriptions | 0 | 56.0 KB | 8.0 KB | 40.0 KB | 0 | ~60 | ~1.3k |  |
| public.auction_bids | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~50 | ~10 |  |
| public.checkpoint_snapshots | 0 | 56.0 KB | 8.0 KB | 32.0 KB | 1 | ~40 | ~310 | 2026-08-30 |
| public.comprovantes_fornecedor | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~30 | 1 |  |
| public.evento_publicacao_falha | 0 | 56.0 KB | 8.0 KB | 40.0 KB | 1 | ~40 | 2 |  |
| public.fornecedor_categorias | 2 | 56.0 KB | 8.0 KB | 48.0 KB | 2 | ~70 | 2 |  |
| public.tarefa_robo_execucoes | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | 8 | ~2.1k |  |
| public.tarefa_robos | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~10 | ~2.1k |  |
| public.acesso_usuario | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~20 | 0 |  |
| public.dashboard_layouts | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~20 | ~660 |  |
| public.evento_inbox | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 5 | ~80 | ~10 |  |
| public.notification_preferences | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 2 | ~4.7k | 2 |  |
| public.repurchase_suggestions | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~280 | ~30 |  |
| public.sourcing_responses | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~50 | 5 |  |
| public.tarefa_colunas | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | 9 | 7 |  |
| public.user_filter_preferences | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~20 | ~490 |  |
| public.user_tour_preferences | 1 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~380 | 3 |  |
| public.webauthn_challenges | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 3 | ~50 | ~10 |  |
| public.workflow_approvals | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~2k | ~30 |  |
| public.workflow_sod_rules | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 7 | ~180 | 2 |  |
| public.workflow_templates | 3 | 48.0 KB | 8.0 KB | 32.0 KB | ~10 | ~290 | 4 |  |
| public.xbz_credentials | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~4.2k | ~890 |  |
| public.budget_transactions | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~70 | 9 |  |
| public.erp_sync_log | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~50 | 2 |  |
| public.order_contracts | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | ~20 |  |
| public.saved_filters | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~20 | 3 |  |
| public.secret_rotation_schedule | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | ~30 |  |
| public.signature_records | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~30 | 1 |  |
| public.signature_requests | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~30 | ~20 |  |
| public.sourcing_response_items | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~50 | 0 |  |
| public.tarefa_feriados | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~10 | 1 |  |
| public.user_roles | 0 | 40.0 KB | 8.0 KB | 32.0 KB | ~40 | ~130 | ~491.4k |  |
| public.acesso_papeis | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | 6 | 0 |  |
| public.allowed_countries | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | 9 |  |
| public.blocked_countries | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | 8 |  |
| public.cron_watchdog_seen | ~40 | 32.0 KB | 8.0 KB | 16.0 KB | ~10 | ~2.5k | ~148.9k |  |
| public.currencies | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~40 | ~5.8k |  |
| public.dependency_health_history | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | ~1.6k |  |
| public.evento_destinos | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 4 | ~60 | ~40 |  |
| public.exchange_rates | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~130 | 1 |  |
| public.fk_tenant_zero_movidas | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | 8 | 0 |  |
| public.ip_whitelist | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | ~860 |  |
| public.negotiation_analyses | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~60 | ~90 |  |
| public.qualification_requirements | 0 | 32.0 KB | 8.0 KB | 16.0 KB | ~20 | ~3k | ~8.3k |  |
| public.sourcing_event_questions | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 2 |  |
| public.stale_alert_tolerancia | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | 4 | ~3.7k |  |
| public.tarefa_config | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | 7 | 9 |  |
| public.tarefa_times_dp | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | 7 | 1 |  |
| public.user_organizations | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | ~70 |  |
| public.dashboard_filter_favorites | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~70 | 1 |  |
| public.dependency_health | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | ~1.6k |  |
| public.erp_connections | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 2 |  |
| public.evento_inbox_erros | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 2 | 0 |  |
| public.geo_settings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | ~10 |  |
| public.mfa_settings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | ~10 |  |
| public.push_subscriptions | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | ~860 |  |
| public.scim_provisioning_log | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 0 |  |
| public.tarefa_anexos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 4 | 0 |  |
| public.tarefa_checklist | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 4 | 0 |  |
| public.tarefa_comentarios | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 5 | 0 |  |
| public.tarefa_eventos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 4 | 0 |  |
| public.tarefa_papeis_vagos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 5 | 0 |  |
| public.tarefa_robo_passos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 4 | 0 |  |
| public.workflow_dlq | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~10 | ~20 |  |
| public.xbz_carrinho_log | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 0 |  |
| public.audit_logs_ancora | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~10 | 1 |  |
| public.contratos_produzidos | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | 1 | 0 |  |
| public.tarefa_carteira | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | 5 | 0 |  |
| public.tarefa_inbox | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | 9 | 0 |  |
| public.tarefa_modelos_aviso | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | 4 | 0 |  |
| public.tarefa_robo_versoes | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | 3 | 0 |  |
| public.tarefa_rodizio_posicao | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | 3 | 0 |  |


## Índices nunca usados (candidatos a remoção; ignore PK/UNIQUE)

| índice | tabela | tamanho |
|---|---|---|
| idx_notifications_user_unread_created | public.notifications | 128.0 KB |
| idx_produtos_categoria | public.produtos | 152.0 KB |
| idx_produtos_cnae | public.produtos | 144.0 KB |
| idx_produtos_org_nome | public.produtos | 888.0 KB |


## Storage

_nenhum_


## Auth (agregados)

| métrica | valor |
|---|---|
| usuários (~) | ~10 |
| confirmados (~) | ~10 |
| criados últimos 30d (~) | 0 |

| provider | usuários (~) |
|---|---|
| email | 3 |
| google | 2 |


## Consultas mais custosas (pg_stat_statements, desde o último reset)
| role | chamadas (~) | total ms (~) | média ms | query |
|---|---|---|---|---|
| postgres | ~160 | ~232.1k | 1478.20 | `SELECT public.cron_watchdog()` |
| ci_snapshot | ~2.6k | ~60.4k | 23.30 | `SELECT public._invoke_edge_function('?')` |
| postgres | ~2.1k | ~56.7k | 27.42 | `select public.tarefas_robos_rodar()` |
| postgres | ~40 | ~39k | 1000.71 | `SELECT public.run_all_health_scans()` |
| postgres | ~2.4k | ~34.6k | 14.72 | `SELECT net.http_post( url := $1, headers := jsonb_build_object( $2, $3, $4, ( SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = $5 LIMIT $6 ) ), body := $7::jsonb, timeout_milliseconds := $8 )` |
| authenticated | ~20 | ~33.4k | 1393.41 | `WITH pgrst_source AS ( SELECT "public"."fornecedores"."id", "public"."fornecedores"."codigo", "public"."fornecedores"."razao_social", "public"."fornecedores"."nome_fantasia", "public"."fornecedores"."cnpj", "public"."for` |
| service_role | ~2.4k | ~28.5k | 12.12 | `WITH pgrst_source AS (SELECT "pgrst_call".* FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_batch_size" FROM json_to_record(pgrst_payload.json_data) AS _("p_batch_size" integer) LIMIT $4) pgrst_body , LAT` |
| authenticated | ~70 | ~25.1k | 358.91 | `WITH pgrst_source AS ( SELECT "public"."solicitacoes"."id" FROM "public"."solicitacoes" WHERE "public"."solicitacoes"."status" = $1 AND "public"."solicitacoes"."organization_id" = $2 LIMIT $3 OFFSET $4 ) , pgrst_source_c` |
| authenticator | ~30 | ~23.3k | 861.59 | `SELECT name FROM pg_timezone_names` |
| service_role | ~15.8k | ~22.5k | 1.42 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "_req_id" FROM json_to_record(pgrst_payload.json_data) AS _("_req_id" bigint) LIMIT $4) pgrst_body , LATER` |
| ci_snapshot | ~40 | ~21.8k | 624.08 | `SELECT jobid, runid, status, start_time, end_time, EXTRACT($2 FROM (end_time - start_time))::numeric(10,2) AS seconds, left(return_message, $3) AS return_message FROM (SELECT *, row_number() OVER (PARTITION BY jobid ORDE` |
| service_role | ~2.4k | ~18.8k | 8.00 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_limite" FROM json_to_record(pgrst_payload.json_data) AS _("p_limite" integer) LIMIT $4) pgrst_body , LA` |
| service_role | ~160 | ~18.6k | 114.75 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_organization_id", "p_lote", "p_tecnicas", "p_inativar_ausentes" FROM json_to_record(pgrst_payload.json_` |
| service_role | ~30 | ~18k | 543.97 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_organization_id", "p_tenant_id", "p_lote", "p_inativar_ausentes" FROM json_to_record(pgrst_payload.json` |
| ci_snapshot | ~80 | ~17.1k | 218.67 | `SELECT json_build_object( $1, ( SELECT coalesce(json_agg(p ORDER BY p.tablename, p.policyname), $2::json) FROM ( SELECT tablename, policyname, permissive, roles::text[] AS roles, cmd, qual, with_check FROM pg_catalog.pg_` |


## Conexões
| usuário | estado | n |
|---|---|---|
| authenticator | idle | 5 |
| ci_snapshot | active | 1 |
| pgbouncer | idle | 2 |
| supabase_admin | idle | 3 |
| supabase_admin |  | 1 |
| supabase_auth_admin | idle | 1 |
| supabase_storage_admin | idle | 1 |


## Saúde dos serviços
```json
[
  {
    "healthy": true,
    "info": {
      "description": "GoTrue is a user registration and authentication API",
      "name": "GoTrue",
      "version": "v2.200.0"
    },
    "name": "auth",
    "status": "ACTIVE_HEALTHY"
  },
  {
    "healthy": true,
    "name": "db",
    "status": "ACTIVE_HEALTHY"
  },
  {
    "healthy": true,
    "name": "pooler",
    "status": "ACTIVE_HEALTHY"
  },
  {
    "healthy": true,
    "info": {
      "connected_cluster": 0,
      "db_connected": false,
      "healthy": true,
      "node": "realtime@2600:1f18:67fc:ac01:7f4:bfe0:1136:79ba",
      "region": "us-east-1",
      "replication_connected": false
    },
    "name": "realtime",
    "status": "ACTIVE_HEALTHY"
  },
  {
    "healthy": true,
    "info": {
      "db_schema": "public,graphql_public"
    },
    "name": "rest",
    "status": "ACTIVE_HEALTHY"
  },
  {
    "healthy": true,
    "name": "storage",
    "status": "ACTIVE_HEALTHY"
  }
]
```
