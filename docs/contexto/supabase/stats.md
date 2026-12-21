# Métricas (voláteis — mudam sem alteração de schema)

Valores aproximados de propósito, para não gerar commits a cada coleta. Fora de `snapshot.json`; o bruto está em `stats.json`.

## Banco

| métrica | valor |
|---|---|
| tamanho | 144.1 MB |
| schema public | 94.3 MB |


## Tabelas (ordenadas por tamanho)

| tabela | linhas (~) | total | heap | índices | linhas mortas (~) | seq scans (~) | idx scans (~) | último autovacuum |
|---|---|---|---|---|---|---|---|---|
| public.telemetry_logs | ~64.4k | 37.6 MB | 30.4 MB | 7.1 MB | ~110 | ~270 | ~1k | 2026-12-13 |
| public.produto_personalizacoes | ~16k | 17.5 MB | 14.3 MB | 3.2 MB | 0 | ~10 | ~322.2k | 2026-12-21 |
| public.produtos | ~8.1k | 14.2 MB | 9.1 MB | 5.0 MB | 0 | ~1.7k | ~529.9k | 2026-12-21 |
| public.fornecedores | ~2k | 3.5 MB | 1.4 MB | 2.1 MB | 0 | ~23.7k | ~157k | 2026-12-21 |
| public.xbz_pedidos | ~250 | 1.6 MB | 1.3 MB | 160.0 KB | 0 | ~1.3k | ~147.5k | 2026-12-21 |
| public.login_attempts | ~3.2k | 1.3 MB | 712.0 KB | 608.0 KB | ~50 | ~140 | ~2.3k | 2026-12-07 |
| public.notifications | ~1.4k | 1.2 MB | 720.0 KB | 488.0 KB | 0 | ~360 | ~19.5k | 2026-12-16 |
| public.health_scan_runs | ~390 | 1.2 MB | 680.0 KB | 464.0 KB | ~80 | ~600 | ~4k | 2026-12-20 |
| public.spot_api_sync_log | ~3.8k | 1.1 MB | 496.0 KB | 616.0 KB | ~270 | ~1.2k | ~5.8k | 2026-12-17 |
| public.system_alerts | ~680 | 1.1 MB | 352.0 KB | 616.0 KB | ~20 | ~24.6k | ~666.9k | 2026-12-21 |
| public.solicitacoes | ~300 | 920.0 KB | 472.0 KB | 408.0 KB | 1 | ~12.7k | ~45.8k | 2026-12-06 |
| public.spot_sessions | ~1.3k | 384.0 KB | 272.0 KB | 72.0 KB | ~40 | ~5.6k | 4 | 2026-12-19 |
| public.xbz_api_cache | 3 | 384.0 KB | 8.0 KB | 32.0 KB | ~20 | ~140.1k | ~17.9k | 2026-12-20 |
| public.webhook_events | ~280 | 352.0 KB | 200.0 KB | 120.0 KB | 3 | ~80 | ~680 |  |
| public.geo_access_logs | ~690 | 344.0 KB | 144.0 KB | 168.0 KB | 0 | ~40 | ~270 |  |
| public.approval_steps | ~290 | 312.0 KB | 112.0 KB | 160.0 KB | 0 | ~4.6k | ~15.9k | 2026-12-06 |
| public.table_size_snapshots | ~700 | 296.0 KB | 88.0 KB | 176.0 KB | 4 | ~270 | ~760 |  |
| public.security_logs | ~470 | 264.0 KB | 120.0 KB | 112.0 KB | 6 | ~60 | ~170 |  |
| public.audit_logs | ~30 | 256.0 KB | 72.0 KB | 144.0 KB | ~30 | ~170 | ~740 | 2026-11-17 |
| public.pedidos | ~30 | 248.0 KB | 16.0 KB | 192.0 KB | ~50 | ~10.7k | ~13.3k | 2026-11-13 |
| public.cotacoes | ~60 | 224.0 KB | 40.0 KB | 144.0 KB | ~60 | ~4.4k | ~9.6k | 2026-11-21 |
| public.pagamentos | 3 | 224.0 KB | 8.0 KB | 176.0 KB | ~50 | ~4.7k | ~9.3k | 2026-11-13 |
| public.approval_workflows | ~290 | 216.0 KB | 56.0 KB | 128.0 KB | ~50 | ~1.3k | ~414.8k | 2026-11-13 |
| public.deadlock_snapshots | ~170 | 176.0 KB | 24.0 KB | 112.0 KB | 0 | ~600 | ~880 | 2026-12-21 |
| public.fiscal_documents | ~20 | 168.0 KB | 16.0 KB | 112.0 KB | 0 | ~220 | ~20 | 2026-11-12 |
| public.licitacoes | 7 | 168.0 KB | 16.0 KB | 112.0 KB | 0 | ~190 | ~290 | 2026-11-13 |
| public.security_definer_baseline | ~190 | 168.0 KB | 72.0 KB | 56.0 KB | ~50 | ~940 | ~210 | 2026-12-06 |
| public.profiles | ~10 | 160.0 KB | 8.0 KB | 112.0 KB | ~30 | ~2.7M | ~76.7k | 2026-11-13 |
| public.spot_pedidos | ~30 | 152.0 KB | 48.0 KB | 64.0 KB | ~40 | ~110 | ~6.5k | 2026-12-21 |
| public.tenants | 1 | 152.0 KB | 8.0 KB | 104.0 KB | ~40 | ~2.7M | ~88.2k | 2026-12-08 |
| public.pedido_itens | 7 | 144.0 KB | 8.0 KB | 96.0 KB | ~10 | ~380 | ~380 | 2026-11-13 |
| public.rate_limit_logs | 0 | 136.0 KB | 0 B | 112.0 KB | 0 | ~3.4k | ~370 | 2026-12-17 |
| public.devolucoes | 3 | 128.0 KB | 8.0 KB | 112.0 KB | ~10 | ~150 | ~140 |  |
| public.query_telemetry | ~20 | 128.0 KB | 8.0 KB | 112.0 KB | ~40 | ~280 | ~260 |  |
| public.sourcing_invitations | 0 | 128.0 KB | 16.0 KB | 80.0 KB | ~20 | ~50 | ~10 |  |
| public.supplier_documents | ~110 | 128.0 KB | 24.0 KB | 64.0 KB | 5 | ~240 | ~6.7k | 2026-11-12 |
| public.workflow_instances | ~20 | 128.0 KB | 16.0 KB | 80.0 KB | ~30 | ~100 | ~80 |  |
| public.active_sessions | 2 | 120.0 KB | 16.0 KB | 64.0 KB | ~20 | ~1.8k | ~270 | 2026-12-18 |
| public.department_budgets | ~30 | 120.0 KB | 16.0 KB | 64.0 KB | ~20 | ~850 | ~2.2k | 2026-11-13 |
| public.licitacao_propostas | ~10 | 120.0 KB | 16.0 KB | 64.0 KB | ~20 | ~130 | 7 | 2026-11-12 |
| public.account_lockouts | 4 | 112.0 KB | 8.0 KB | 64.0 KB | ~40 | ~9.7k | 1 | 2026-11-12 |
| public.approval_rules | 1 | 112.0 KB | 8.0 KB | 96.0 KB | ~40 | ~403.3k | ~24.7k |  |
| public.budget_audit_logs | ~30 | 112.0 KB | 24.0 KB | 48.0 KB | 0 | ~40 | ~160 | 2026-11-13 |
| public.categorias | 9 | 112.0 KB | 8.0 KB | 64.0 KB | ~10 | ~9k | ~1.1k | 2026-11-12 |
| public.cost_centers | 7 | 112.0 KB | 8.0 KB | 64.0 KB | ~10 | ~2.1k | ~290 | 2026-11-13 |
| public.creditos_fornecedor | 0 | 112.0 KB | 8.0 KB | 96.0 KB | ~20 | ~100 | ~100 |  |
| public.estoque_movimentacoes | ~70 | 112.0 KB | 16.0 KB | 64.0 KB | 0 | ~260 | 7 |  |
| public.punchout_sessions | 0 | 112.0 KB | 8.0 KB | 96.0 KB | 3 | ~60 | ~50 |  |
| public.sourcing_events | 0 | 112.0 KB | 8.0 KB | 96.0 KB | 0 | ~100 | ~90 |  |
| public.approval_history | 0 | 104.0 KB | 8.0 KB | 88.0 KB | ~10 | ~110 | ~190 |  |
| public.estoque | ~20 | 104.0 KB | 16.0 KB | 48.0 KB | ~30 | ~150 | ~190 | 2026-11-12 |
| public.receiving_checklists | 0 | 104.0 KB | 8.0 KB | 88.0 KB | 1 | ~70 | ~1.2k |  |
| public.supplier_qualification_scores | ~10 | 104.0 KB | 16.0 KB | 48.0 KB | ~10 | ~100 | ~2.3k | 2026-11-12 |
| public.contact_notes | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 5 | ~3.1k | ~50 |  |
| public.contract_penalties | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 6 | ~70 | ~180 |  |
| public.contracts | 5 | 96.0 KB | 8.0 KB | 80.0 KB | ~50 | ~360 | ~1.2k |  |
| public.temp_file_snapshots | ~310 | 96.0 KB | 32.0 KB | 32.0 KB | ~20 | ~60 | ~1.7k | 2026-12-06 |
| public.unspsc_codes | ~20 | 96.0 KB | 8.0 KB | 48.0 KB | ~20 | ~160 | ~30 | 2026-12-08 |
| public.workflow_audit_log | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~60 | 9 |  |
| public.workflow_edges | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~50 | ~40 |  |
| public.xbz_pedido_status_history | ~110 | 96.0 KB | 32.0 KB | 32.0 KB | 0 | ~50 | 0 |  |
| public.approval_delegations | 0 | 88.0 KB | 8.0 KB | 72.0 KB | 5 | ~80 | ~17.5k |  |
| public.devolucao_itens | 0 | 88.0 KB | 8.0 KB | 72.0 KB | 4 | ~70 | ~20 |  |
| public.pedido_ocorrencias | 0 | 88.0 KB | 8.0 KB | 72.0 KB | 3 | ~10 | ~20 |  |
| public.user_tenants | ~10 | 88.0 KB | 8.0 KB | 48.0 KB | ~10 | ~171.6k | ~50 | 2026-11-13 |
| public.category_strategies | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 4 | ~100 | ~20 |  |
| public.financial_audit_logs | 0 | 80.0 KB | 16.0 KB | 32.0 KB | ~10 | ~170 | 7 | 2026-11-13 |
| public.fiscal_events | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 2 | ~60 | 7 |  |
| public.integration_outbox | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 6 | ~230 | ~16.1k |  |
| public.organizations | 1 | 80.0 KB | 8.0 KB | 32.0 KB | 6 | ~33.6k | 1 | 2026-11-13 |
| public.sourcing_projects | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~60 | ~20 |  |
| public.supplier_bonifications | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 3 | ~70 | ~1.2k |  |
| public.workflow_logs | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 1 | ~50 | ~10 |  |
| public.licitacao_lances | 0 | 72.0 KB | 8.0 KB | 64.0 KB | 0 | ~50 | ~60 |  |
| public.password_reset_requests | 0 | 72.0 KB | 0 B | 64.0 KB | 0 | ~60 | ~20 |  |
| public.role_permissions | ~90 | 72.0 KB | 8.0 KB | 64.0 KB | 0 | ~490 | ~540 |  |
| public.sourcing_awards | 0 | 72.0 KB | 0 B | 64.0 KB | 0 | ~60 | ~40 |  |
| public.sso_configurations | 0 | 72.0 KB | 8.0 KB | 56.0 KB | 0 | ~40 | 7 |  |
| public.tarefas | 0 | 72.0 KB | 0 B | 64.0 KB | 0 | ~10 | 0 |  |
| public.blocked_ips | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~10 | ~40 | ~790 |  |
| public.contract_documents | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 7 | ~110 | ~20 |  |
| public.contract_history | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~20 | ~60 | ~30 |  |
| public.contract_items | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~30 | ~90 | ~40 |  |
| public.cron_heartbeats | ~10 | 64.0 KB | 8.0 KB | 16.0 KB | ~10 | ~60 | ~65.4k | 2026-12-21 |
| public.outbox | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 1 | ~60 | 7 |  |
| public.outbox_entregas | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 3 | ~40 | ~17.3k |  |
| public.payment_history | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 5 | ~80 | ~40 |  |
| public.penalty_escalation_config | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 7 | ~80 | ~30 |  |
| public.permissions | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~50 | ~720 |  |
| public.produto_fornecedores | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~30 | ~290 | ~90 |  |
| public.punchout_catalogs | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 1 | ~70 | ~20 |  |
| public.qualification_history | ~30 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~40 | 3 |  |
| public.savings_tracker | 5 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~70 | 7 |  |
| public.sourcing_event_criteria | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~40 | 1 |  |
| public.sourcing_event_lots | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~20 | ~80 | ~20 |  |
| public.tarefa_motivos_cancelamento | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | 3 | 1 |  |
| public.wal_rate_snapshots | 0 | 64.0 KB | 8.0 KB | 32.0 KB | 1 | ~110 | ~370 | 2026-08-30 |
| public.webauthn_credentials | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 3 | ~40 | ~20 |  |
| public.workflow_nodes | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 4 | ~70 | ~290 |  |
| public.alert_subscriptions | 0 | 56.0 KB | 8.0 KB | 40.0 KB | 0 | ~50 | ~1.3k |  |
| public.auction_bids | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~50 | ~10 |  |
| public.checkpoint_snapshots | 0 | 56.0 KB | 8.0 KB | 32.0 KB | 1 | ~40 | ~310 | 2026-08-30 |
| public.comprovantes_fornecedor | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~30 | 1 |  |
| public.fornecedor_categorias | 2 | 56.0 KB | 8.0 KB | 48.0 KB | 2 | ~60 | 2 |  |
| public.tarefa_robo_execucoes | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | 6 | ~30 |  |
| public.tarefa_robos | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | 7 | ~30 |  |
| public.dashboard_layouts | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~20 | ~660 |  |
| public.evento_inbox | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 5 | ~60 | ~10 |  |
| public.evento_publicacao_falha | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~30 | 1 |  |
| public.notification_preferences | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 2 | ~4.3k | 2 |  |
| public.regras_tarefa | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | 5 | 0 |  |
| public.repurchase_suggestions | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~280 | ~30 |  |
| public.sourcing_responses | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~50 | 5 |  |
| public.user_filter_preferences | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~20 | ~480 |  |
| public.user_tour_preferences | 1 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~340 | 3 |  |
| public.webauthn_challenges | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 3 | ~50 | ~10 |  |
| public.workflow_approvals | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~2k | ~30 |  |
| public.workflow_sod_rules | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 7 | ~180 | 2 |  |
| public.workflow_templates | 3 | 48.0 KB | 8.0 KB | 32.0 KB | ~10 | ~290 | 4 |  |
| public.xbz_credentials | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~4.1k | ~820 |  |
| public.acesso_usuario | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | 4 | 0 |  |
| public.budget_transactions | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | 9 |  |
| public.erp_sync_log | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~50 | 2 |  |
| public.order_contracts | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | ~20 |  |
| public.saved_filters | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~20 | 1 |  |
| public.secret_rotation_schedule | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | ~30 |  |
| public.signature_records | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~30 | 1 |  |
| public.signature_requests | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~30 | ~20 |  |
| public.sourcing_response_items | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 0 |  |
| public.tarefa_feriados | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | 7 | 0 |  |
| public.user_roles | 0 | 40.0 KB | 8.0 KB | 32.0 KB | ~40 | ~130 | ~415.2k |  |
| public.acesso_papeis | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | 3 | 0 |  |
| public.allowed_countries | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | 9 |  |
| public.blocked_countries | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | 8 |  |
| public.cron_watchdog_seen | ~40 | 32.0 KB | 8.0 KB | 16.0 KB | ~10 | ~2.2k | ~142.3k |  |
| public.currencies | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~40 | ~5.8k |  |
| public.dependency_health_history | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | ~1.5k |  |
| public.evento_destinos | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 1 | ~40 | ~20 |  |
| public.exchange_rates | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~130 | 1 |  |
| public.fk_tenant_zero_movidas | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | 6 | 0 |  |
| public.ip_whitelist | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | ~780 |  |
| public.negotiation_analyses | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~60 | ~90 |  |
| public.qualification_requirements | 0 | 32.0 KB | 8.0 KB | 16.0 KB | ~20 | ~3k | ~8.3k |  |
| public.sourcing_event_questions | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 2 |  |
| public.stale_alert_tolerancia | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | 2 | ~1.8k |  |
| public.tarefa_config | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | 1 | 4 |  |
| public.tarefa_quadros | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | 9 | 0 |  |
| public.user_organizations | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | ~70 |  |
| public.dashboard_filter_favorites | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~70 | 1 |  |
| public.dependency_health | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | ~1.5k |  |
| public.erp_connections | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 2 |  |
| public.geo_settings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | ~10 |  |
| public.mfa_settings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | ~10 |  |
| public.push_subscriptions | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | ~620 |  |
| public.scim_provisioning_log | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 0 |  |
| public.tarefa_anexos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 2 | 0 |  |
| public.tarefa_checklist | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 2 | 0 |  |
| public.tarefa_colunas | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 2 | 0 |  |
| public.tarefa_comentarios | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 3 | 0 |  |
| public.tarefa_eventos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 2 | 0 |  |
| public.tarefa_papeis_vagos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 2 | 0 |  |
| public.tarefa_robo_passos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 2 | 0 |  |
| public.workflow_dlq | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~10 | ~10 |  |
| public.xbz_carrinho_log | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 0 |  |
| public.audit_logs_ancora | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~10 | 1 |  |
| public.tarefa_carteira | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | 1 | 0 |  |
| public.tarefa_inbox | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | 1 | 0 |  |
| public.tarefa_modelos_aviso | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | 1 | 0 |  |
| public.tarefa_robo_versoes | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | 1 | 0 |  |
| public.tarefa_rodizio_posicao | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | 1 | 0 |  |
| public.tarefa_times_dp | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | 1 | 0 |  |


## Índices nunca usados (candidatos a remoção; ignore PK/UNIQUE)

| índice | tabela | tamanho |
|---|---|---|
| idx_fornecedores_tipo | public.fornecedores | 72.0 KB |
| idx_notifications_user_unread_created | public.notifications | 96.0 KB |
| idx_produto_personalizacoes_organization | public.produto_personalizacoes | 296.0 KB |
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
| postgres | ~20 | ~27.8k | 1324.64 | `SELECT public.cron_watchdog()` |
| service_role | ~80 | ~10.7k | 132.14 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_organization_id", "p_lote", "p_tecnicas", "p_inativar_ausentes" FROM json_to_record(pgrst_payload.json_` |
| ci_snapshot | ~350 | ~6.8k | 19.69 | `SELECT public._invoke_edge_function('?')` |
| service_role | ~10 | ~6.2k | 562.63 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_organization_id", "p_tenant_id", "p_lote", "p_inativar_ausentes" FROM json_to_record(pgrst_payload.json` |
| authenticator | 7 | ~6.1k | 868.06 | `SELECT name FROM pg_timezone_names` |
| postgres | 5 | ~4k | 796.05 | `SELECT public.run_all_health_scans()` |
| postgres | ~310 | ~3.9k | 12.36 | `SELECT net.http_post( url := $1, headers := jsonb_build_object( $2, $3, $4, ( SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = $5 LIMIT $6 ) ), body := $7::jsonb, timeout_milliseconds := $8 )` |
| service_role | ~2.4k | ~3.8k | 1.54 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "_req_id" FROM json_to_record(pgrst_payload.json_data) AS _("_req_id" bigint) LIMIT $4) pgrst_body , LATER` |
| service_role | ~310 | ~3.7k | 11.86 | `WITH pgrst_source AS (SELECT "pgrst_call".* FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_batch_size" FROM json_to_record(pgrst_payload.json_data) AS _("p_batch_size" integer) LIMIT $4) pgrst_body , LAT` |
| ci_snapshot | 6 | ~3.2k | 531.64 | `SELECT jobid, runid, status, start_time, end_time, EXTRACT($2 FROM (end_time - start_time))::numeric(10,2) AS seconds, left(return_message, $3) AS return_message FROM (SELECT *, row_number() OVER (PARTITION BY jobid ORDE` |
| service_role | ~310 | ~2.5k | 8.13 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_limite" FROM json_to_record(pgrst_payload.json_data) AS _("p_limite" integer) LIMIT $4) pgrst_body , LA` |
| ci_snapshot | 6 | ~2.1k | 348.75 | `SELECT n.nspname AS schema, c.relname AS "table", a.attnum AS position, a.attname AS name, format_type(a.atttypid, a.atttypmod) AS type, NOT a.attnotnull AS nullable, pg_get_expr(d.adbin, d.adrelid) AS "default", NULLIF(` |
| ci_snapshot | 6 | ~1.9k | 317.66 | `SELECT e.extname AS name, e.extversion AS version, n.nspname AS schema, (SELECT default_version FROM pg_available_extensions a WHERE a.name = e.extname) AS available_version FROM pg_extension e JOIN pg_namespace n ON n.o` |
| service_role | ~690 | ~1.8k | 2.60 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_job_name", "p_status", "p_error" FROM json_to_record(pgrst_payload.json_data) AS _("p_job_name" text, "` |
| service_role | ~310 | ~1.8k | 5.73 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_token" FROM json_to_record(pgrst_payload.json_data) AS _("p_token" text) LIMIT $4) pgrst_body , LATERAL` |


## Conexões
| usuário | estado | n |
|---|---|---|
| authenticator | idle | 11 |
| ci_snapshot | active | 1 |
| pgbouncer | idle | 1 |
| supabase_admin | idle | 3 |
| supabase_admin |  | 1 |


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
      "node": "realtime@2600:1f18:67fc:ac01:13fc:1eae:9dd9:fcfe",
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
