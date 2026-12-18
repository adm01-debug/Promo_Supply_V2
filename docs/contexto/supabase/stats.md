# Métricas (voláteis — mudam sem alteração de schema)

Valores aproximados de propósito, para não gerar commits a cada coleta. Fora de `snapshot.json`; o bruto está em `stats.json`.

## Banco

| métrica | valor |
|---|---|
| tamanho | 137.5 MB |
| schema public | 90.8 MB |


## Tabelas (ordenadas por tamanho)

| tabela | linhas (~) | total | heap | índices | linhas mortas (~) | seq scans (~) | idx scans (~) | último autovacuum |
|---|---|---|---|---|---|---|---|---|
| public.telemetry_logs | ~63.5k | 35.7 MB | 28.8 MB | 6.9 MB | ~10 | ~270 | ~980 | 2026-12-13 |
| public.produto_personalizacoes | ~16k | 17.5 MB | 14.3 MB | 3.2 MB | 0 | ~10 | ~242.9k | 2026-12-17 |
| public.produtos | ~8.1k | 13.8 MB | 9.1 MB | 4.6 MB | 0 | ~1.7k | ~401.1k | 2026-12-17 |
| public.fornecedores | ~2k | 3.5 MB | 1.4 MB | 2.1 MB | 0 | ~23.7k | ~124.1k | 2026-12-17 |
| public.xbz_pedidos | ~250 | 1.6 MB | 1.3 MB | 160.0 KB | 0 | ~1.1k | ~105.9k | 2026-12-18 |
| public.login_attempts | ~3.2k | 1.3 MB | 704.0 KB | 608.0 KB | ~40 | ~140 | ~2.2k | 2026-12-07 |
| public.notifications | ~1.2k | 1.2 MB | 720.0 KB | 440.0 KB | 0 | ~360 | ~17.4k | 2026-12-16 |
| public.health_scan_runs | ~430 | 1.2 MB | 680.0 KB | 464.0 KB | ~80 | ~520 | ~3.9k | 2026-12-17 |
| public.system_alerts | ~640 | 1.1 MB | 312.0 KB | 616.0 KB | ~30 | ~23.8k | ~527.3k | 2026-12-18 |
| public.spot_api_sync_log | ~2.8k | 1016.0 KB | 496.0 KB | 480.0 KB | ~50 | ~1.2k | ~4.5k | 2026-12-17 |
| public.solicitacoes | ~300 | 920.0 KB | 472.0 KB | 408.0 KB | 1 | ~12.7k | ~45.6k | 2026-12-06 |
| public.xbz_api_cache | 2 | 376.0 KB | 8.0 KB | 32.0 KB | ~20 | ~105.6k | ~17.4k | 2026-12-17 |
| public.spot_sessions | ~1.2k | 352.0 KB | 264.0 KB | 56.0 KB | ~40 | ~4.4k | 4 |  |
| public.webhook_events | ~280 | 352.0 KB | 200.0 KB | 120.0 KB | 3 | ~80 | ~670 |  |
| public.geo_access_logs | ~690 | 344.0 KB | 144.0 KB | 168.0 KB | 0 | ~40 | ~250 |  |
| public.approval_steps | ~290 | 312.0 KB | 112.0 KB | 160.0 KB | 0 | ~4.3k | ~15.6k | 2026-12-06 |
| public.security_logs | ~380 | 264.0 KB | 120.0 KB | 112.0 KB | 6 | ~60 | ~160 |  |
| public.audit_logs | ~30 | 248.0 KB | 64.0 KB | 144.0 KB | ~30 | ~170 | ~720 | 2026-11-17 |
| public.pedidos | ~30 | 248.0 KB | 16.0 KB | 192.0 KB | ~50 | ~10.2k | ~13.3k | 2026-11-13 |
| public.cotacoes | ~60 | 224.0 KB | 40.0 KB | 144.0 KB | ~60 | ~4.4k | ~9.6k | 2026-11-21 |
| public.pagamentos | 3 | 224.0 KB | 8.0 KB | 176.0 KB | ~50 | ~4.5k | ~9.3k | 2026-11-13 |
| public.table_size_snapshots | ~400 | 224.0 KB | 56.0 KB | 136.0 KB | 4 | ~270 | ~430 |  |
| public.approval_workflows | ~290 | 216.0 KB | 56.0 KB | 128.0 KB | ~50 | ~1.3k | ~319.9k | 2026-11-13 |
| public.deadlock_snapshots | ~190 | 176.0 KB | 24.0 KB | 112.0 KB | 0 | ~520 | ~880 | 2026-12-17 |
| public.fiscal_documents | ~20 | 168.0 KB | 16.0 KB | 112.0 KB | 0 | ~220 | ~20 | 2026-11-12 |
| public.licitacoes | 7 | 168.0 KB | 16.0 KB | 112.0 KB | 0 | ~190 | ~290 | 2026-11-13 |
| public.security_definer_baseline | ~190 | 168.0 KB | 72.0 KB | 56.0 KB | ~50 | ~930 | ~210 | 2026-12-06 |
| public.profiles | ~10 | 160.0 KB | 8.0 KB | 112.0 KB | ~30 | ~2.7M | ~76.6k | 2026-11-13 |
| public.spot_pedidos | ~30 | 152.0 KB | 48.0 KB | 64.0 KB | ~40 | ~110 | ~2.8k | 2026-12-17 |
| public.tenants | 1 | 152.0 KB | 8.0 KB | 104.0 KB | ~20 | ~2.6M | ~88.2k | 2026-12-08 |
| public.pedido_itens | 7 | 144.0 KB | 8.0 KB | 96.0 KB | ~10 | ~380 | ~380 | 2026-11-13 |
| public.rate_limit_logs | 0 | 136.0 KB | 0 B | 112.0 KB | 0 | ~3.3k | ~360 | 2026-12-17 |
| public.devolucoes | 3 | 128.0 KB | 8.0 KB | 112.0 KB | ~10 | ~150 | ~140 |  |
| public.query_telemetry | ~20 | 128.0 KB | 8.0 KB | 112.0 KB | ~40 | ~270 | ~250 |  |
| public.sourcing_invitations | 0 | 128.0 KB | 16.0 KB | 80.0 KB | ~20 | ~50 | ~10 |  |
| public.supplier_documents | ~110 | 128.0 KB | 24.0 KB | 64.0 KB | 5 | ~240 | ~6.7k | 2026-11-12 |
| public.workflow_instances | ~20 | 128.0 KB | 16.0 KB | 80.0 KB | ~30 | ~100 | ~80 |  |
| public.active_sessions | ~10 | 120.0 KB | 16.0 KB | 64.0 KB | ~40 | ~1.8k | ~270 | 2026-12-17 |
| public.department_budgets | ~30 | 120.0 KB | 16.0 KB | 64.0 KB | ~20 | ~850 | ~2.2k | 2026-11-13 |
| public.licitacao_propostas | ~10 | 120.0 KB | 16.0 KB | 64.0 KB | ~20 | ~130 | 7 | 2026-11-12 |
| public.account_lockouts | 4 | 112.0 KB | 8.0 KB | 64.0 KB | ~40 | ~9.6k | 1 | 2026-11-12 |
| public.approval_rules | 1 | 112.0 KB | 8.0 KB | 96.0 KB | ~40 | ~308.3k | ~24.7k |  |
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
| public.unspsc_codes | ~20 | 96.0 KB | 8.0 KB | 48.0 KB | ~20 | ~160 | ~30 | 2026-12-08 |
| public.workflow_audit_log | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~60 | 9 |  |
| public.workflow_edges | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~50 | ~40 |  |
| public.approval_delegations | 0 | 88.0 KB | 8.0 KB | 72.0 KB | 5 | ~80 | ~17.5k |  |
| public.devolucao_itens | 0 | 88.0 KB | 8.0 KB | 72.0 KB | 4 | ~70 | ~20 |  |
| public.pedido_ocorrencias | 0 | 88.0 KB | 8.0 KB | 72.0 KB | 3 | ~10 | ~20 |  |
| public.temp_file_snapshots | ~230 | 88.0 KB | 24.0 KB | 32.0 KB | ~20 | ~60 | ~1.4k | 2026-12-06 |
| public.user_tenants | ~10 | 88.0 KB | 8.0 KB | 48.0 KB | ~10 | ~171.4k | ~50 | 2026-11-13 |
| public.xbz_pedido_status_history | ~110 | 88.0 KB | 24.0 KB | 32.0 KB | 0 | ~40 | 0 |  |
| public.category_strategies | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 4 | ~100 | ~20 |  |
| public.financial_audit_logs | 0 | 80.0 KB | 16.0 KB | 32.0 KB | ~10 | ~170 | 7 | 2026-11-13 |
| public.fiscal_events | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 2 | ~60 | 7 |  |
| public.organizations | 1 | 80.0 KB | 8.0 KB | 32.0 KB | 6 | ~33.6k | 1 | 2026-11-13 |
| public.sourcing_projects | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~60 | ~20 |  |
| public.supplier_bonifications | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 3 | ~70 | ~1.2k |  |
| public.workflow_logs | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 1 | ~50 | ~10 |  |
| public.licitacao_lances | 0 | 72.0 KB | 8.0 KB | 64.0 KB | 0 | ~50 | ~60 |  |
| public.password_reset_requests | 0 | 72.0 KB | 0 B | 64.0 KB | 0 | ~50 | ~20 |  |
| public.role_permissions | ~90 | 72.0 KB | 8.0 KB | 64.0 KB | 0 | ~490 | ~540 |  |
| public.sourcing_awards | 0 | 72.0 KB | 0 B | 64.0 KB | 0 | ~60 | ~40 |  |
| public.sso_configurations | 0 | 72.0 KB | 8.0 KB | 56.0 KB | 0 | ~40 | 7 |  |
| public.blocked_ips | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~10 | ~40 | ~760 |  |
| public.contract_documents | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 7 | ~110 | ~20 |  |
| public.contract_history | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~20 | ~60 | ~30 |  |
| public.contract_items | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~30 | ~90 | ~40 |  |
| public.cron_heartbeats | ~10 | 64.0 KB | 8.0 KB | 16.0 KB | ~10 | ~60 | ~54.4k | 2026-12-18 |
| public.payment_history | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 5 | ~80 | ~40 |  |
| public.penalty_escalation_config | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 7 | ~80 | ~30 |  |
| public.permissions | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~50 | ~720 |  |
| public.produto_fornecedores | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~30 | ~290 | ~90 |  |
| public.punchout_catalogs | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 1 | ~70 | ~20 |  |
| public.qualification_history | ~30 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~40 | 3 |  |
| public.savings_tracker | 5 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~70 | 7 |  |
| public.sourcing_event_criteria | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~40 | 1 |  |
| public.sourcing_event_lots | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~20 | ~80 | ~20 |  |
| public.wal_rate_snapshots | 0 | 64.0 KB | 8.0 KB | 32.0 KB | 1 | ~100 | ~360 | 2026-08-30 |
| public.webauthn_credentials | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 3 | ~40 | ~20 |  |
| public.workflow_nodes | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 4 | ~70 | ~290 |  |
| public.alert_subscriptions | 0 | 56.0 KB | 8.0 KB | 40.0 KB | 0 | ~50 | ~1.2k |  |
| public.auction_bids | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~50 | ~10 |  |
| public.checkpoint_snapshots | 0 | 56.0 KB | 8.0 KB | 32.0 KB | 1 | ~40 | ~310 | 2026-08-30 |
| public.comprovantes_fornecedor | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~20 | 1 |  |
| public.fornecedor_categorias | 2 | 56.0 KB | 8.0 KB | 48.0 KB | 2 | ~60 | 2 |  |
| public.dashboard_layouts | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~20 | ~660 |  |
| public.evento_inbox | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 5 | ~50 | ~10 |  |
| public.evento_publicacao_falha | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~20 | 1 |  |
| public.notification_preferences | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 2 | ~4.1k | 2 |  |
| public.repurchase_suggestions | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~280 | ~30 |  |
| public.sourcing_responses | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~50 | 5 |  |
| public.user_filter_preferences | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~20 | ~480 |  |
| public.user_tour_preferences | 1 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~330 | 3 |  |
| public.webauthn_challenges | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 3 | ~40 | ~10 |  |
| public.workflow_approvals | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~2k | ~30 |  |
| public.workflow_sod_rules | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 7 | ~180 | 2 |  |
| public.workflow_templates | 3 | 48.0 KB | 8.0 KB | 32.0 KB | ~10 | ~290 | 4 |  |
| public.xbz_credentials | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~3.8k | ~660 |  |
| public.budget_transactions | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | 9 |  |
| public.erp_sync_log | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~50 | 2 |  |
| public.integration_outbox | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~210 | ~15.8k |  |
| public.order_contracts | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | ~20 |  |
| public.saved_filters | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~20 | 1 |  |
| public.secret_rotation_schedule | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | ~20 |  |
| public.signature_records | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~30 | 1 |  |
| public.signature_requests | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~30 | ~10 |  |
| public.sourcing_response_items | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 0 |  |
| public.user_roles | 0 | 40.0 KB | 8.0 KB | 32.0 KB | ~40 | ~130 | ~397.2k |  |
| public.allowed_countries | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | 9 |  |
| public.blocked_countries | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | 8 |  |
| public.cron_watchdog_seen | ~40 | 32.0 KB | 8.0 KB | 16.0 KB | ~10 | ~1.6k | ~127.5k |  |
| public.currencies | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~40 | ~5.8k |  |
| public.dependency_health_history | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | ~1.5k |  |
| public.evento_destinos | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 1 | ~30 | 8 |  |
| public.exchange_rates | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~130 | 1 |  |
| public.fk_tenant_zero_movidas | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | 6 | 0 |  |
| public.ip_whitelist | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | ~760 |  |
| public.negotiation_analyses | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~60 | ~90 |  |
| public.outbox | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 0 |  |
| public.outbox_entregas | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | ~7.6k |  |
| public.qualification_requirements | 0 | 32.0 KB | 8.0 KB | 16.0 KB | ~20 | ~3k | ~8.3k |  |
| public.sourcing_event_questions | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 2 |  |
| public.stale_alert_tolerancia | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | 2 | 2 |  |
| public.user_organizations | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | ~70 |  |
| public.dashboard_filter_favorites | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~70 | 1 |  |
| public.dependency_health | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | ~1.5k |  |
| public.erp_connections | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 2 |  |
| public.geo_settings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | ~10 |  |
| public.mfa_settings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | ~10 |  |
| public.push_subscriptions | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | ~430 |  |
| public.scim_provisioning_log | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 0 |  |
| public.workflow_dlq | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~10 | ~10 |  |
| public.xbz_carrinho_log | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 0 |  |
| public.audit_logs_ancora | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~10 | 1 |  |


## Índices nunca usados (candidatos a remoção; ignore PK/UNIQUE)

| índice | tabela | tamanho |
|---|---|---|
| idx_fornecedores_tipo | public.fornecedores | 72.0 KB |
| idx_notifications_user_unread_created | public.notifications | 88.0 KB |
| idx_produto_personalizacoes_organization | public.produto_personalizacoes | 296.0 KB |
| idx_produtos_categoria | public.produtos | 152.0 KB |
| idx_produtos_cnae | public.produtos | 144.0 KB |
| idx_produtos_org_nome | public.produtos | 456.0 KB |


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
| postgres | ~370 | ~285.8k | 770.44 | `SELECT public.cron_watchdog()` |
| ci_snapshot | ~6.1k | ~137.5k | 22.54 | `SELECT public._invoke_edge_function('?')` |
| postgres | ~90 | ~83.1k | 893.31 | `SELECT public.run_all_health_scans()` |
| service_role | ~5.5k | ~74.4k | 13.45 | `WITH pgrst_source AS (SELECT "pgrst_call".* FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_batch_size" FROM json_to_record(pgrst_payload.json_data) AS _("p_batch_size" integer) LIMIT $4) pgrst_body , LAT` |
| authenticated | ~50 | ~63.3k | 1172.54 | `WITH pgrst_source AS ( SELECT "public"."fornecedores"."id", "public"."fornecedores"."codigo", "public"."fornecedores"."razao_social", "public"."fornecedores"."nome_fantasia", "public"."fornecedores"."cnpj", "public"."for` |
| postgres | ~3.8k | ~51.8k | 13.72 | `SELECT net.http_post( url := $1, headers := jsonb_build_object( $2, $3, $4, ( SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = $5 LIMIT $6 ) ), body := $7::jsonb, timeout_milliseconds := $8 )` |
| service_role | ~320 | ~50.1k | 155.62 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_organization_id", "p_lote", "p_tecnicas", "p_inativar_ausentes" FROM json_to_record(pgrst_payload.json_` |
| authenticator | ~60 | ~49.2k | 793.00 | `SELECT name FROM pg_timezone_names` |
| service_role | ~37.5k | ~46.9k | 1.25 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "_req_id" FROM json_to_record(pgrst_payload.json_data) AS _("_req_id" bigint) LIMIT $4) pgrst_body , LATER` |
| ci_snapshot | ~230 | ~42.2k | 182.79 | `SELECT json_build_object( $1, ( SELECT coalesce(json_agg(p ORDER BY p.tablename, p.policyname), $2::json) FROM ( SELECT tablename, policyname, permissive, roles::text[] AS roles, cmd, qual, with_check FROM pg_catalog.pg_` |
| authenticated | ~100 | ~37.8k | 367.47 | `WITH pgrst_source AS ( SELECT "public"."solicitacoes"."id" FROM "public"."solicitacoes" WHERE "public"."solicitacoes"."status" = $1 AND "public"."solicitacoes"."organization_id" = $2 LIMIT $3 OFFSET $4 ) , pgrst_source_c` |
| service_role | ~3.8k | ~34.2k | 9.05 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_limite" FROM json_to_record(pgrst_payload.json_data) AS _("p_limite" integer) LIMIT $4) pgrst_body , LA` |
| service_role | ~9.3k | ~31.8k | 3.44 | `WITH pgrst_source AS (INSERT INTO "public"."telemetry_logs"("context", "level", "message", "request_id", "url") SELECT "pgrst_body"."context", "pgrst_body"."level", "pgrst_body"."message", "pgrst_body"."request_id", "pgr` |
| ci_snapshot | ~90 | ~28.7k | 330.15 | `SELECT jobid, runid, status, start_time, end_time, EXTRACT($2 FROM (end_time - start_time))::numeric(10,2) AS seconds, left(return_message, $3) AS return_message FROM (SELECT *, row_number() OVER (PARTITION BY jobid ORDE` |
| ci_snapshot | ~90 | ~26.3k | 302.68 | `SELECT e.extname AS name, e.extversion AS version, n.nspname AS schema, (SELECT default_version FROM pg_available_extensions a WHERE a.name = e.extname) AS available_version FROM pg_extension e JOIN pg_namespace n ON n.o` |


## Conexões
| usuário | estado | n |
|---|---|---|
| authenticator | idle | 11 |
| ci_snapshot | active | 1 |
| pgbouncer | idle | 2 |
| supabase_admin | active | 1 |
| supabase_admin | idle | 9 |
| supabase_admin |  | 1 |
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
      "db_connected": true,
      "healthy": true,
      "node": "realtime@2600:1f18:67fc:ac01:4f9c:4ac:a71f:cfcd",
      "region": "us-east-1",
      "replication_connected": true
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
