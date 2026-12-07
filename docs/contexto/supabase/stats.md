# Métricas (voláteis — mudam sem alteração de schema)

Valores aproximados de propósito, para não gerar commits a cada coleta. Fora de `snapshot.json`; o bruto está em `stats.json`.

## Banco

| métrica | valor |
|---|---|
| tamanho | 75.7 MB |
| schema public | 37.1 MB |


## Tabelas (ordenadas por tamanho)

| tabela | linhas (~) | total | heap | índices | linhas mortas (~) | seq scans (~) | idx scans (~) | último autovacuum |
|---|---|---|---|---|---|---|---|---|
| public.telemetry_logs | ~31.6k | 19.3 MB | 15.7 MB | 3.5 MB | 2 | ~250 | ~930 | 2026-12-07 |
| public.xbz_pedidos | ~220 | 1.5 MB | 1.2 MB | 152.0 KB | 0 | ~460 | ~4.6k | 2026-12-07 |
| public.login_attempts | ~2.7k | 1.1 MB | 576.0 KB | 512.0 KB | 0 | ~130 | ~690 | 2026-12-07 |
| public.system_alerts | ~530 | 1.1 MB | 312.0 KB | 616.0 KB | ~50 | ~19.6k | ~155.3k | 2026-12-06 |
| public.solicitacoes | ~300 | 936.0 KB | 472.0 KB | 424.0 KB | 0 | ~11.8k | ~23.9k | 2026-12-06 |
| public.notifications | ~650 | 736.0 KB | 376.0 KB | 328.0 KB | ~60 | ~350 | ~11.1k |  |
| public.health_scan_runs | ~80 | 584.0 KB | 80.0 KB | 464.0 KB | ~70 | ~260 | ~3.6k | 2026-12-03 |
| public.spot_api_sync_log | ~1.5k | 480.0 KB | 176.0 KB | 264.0 KB | ~20 | ~1.2k | ~2.7k | 2026-11-30 |
| public.webhook_events | ~280 | 352.0 KB | 200.0 KB | 120.0 KB | 3 | ~60 | ~650 |  |
| public.approval_steps | ~290 | 312.0 KB | 112.0 KB | 160.0 KB | 0 | ~3.2k | ~14.4k | 2026-12-06 |
| public.pedidos | ~30 | 264.0 KB | 16.0 KB | 208.0 KB | ~50 | ~8.8k | ~13k | 2026-11-13 |
| public.fornecedores | ~10 | 248.0 KB | 16.0 KB | 192.0 KB | ~20 | ~19.3k | ~2.5k | 2026-11-13 |
| public.cotacoes | ~60 | 240.0 KB | 40.0 KB | 160.0 KB | ~60 | ~4.3k | ~9k | 2026-11-21 |
| public.audit_logs | ~30 | 232.0 KB | 48.0 KB | 144.0 KB | ~30 | ~150 | ~570 | 2026-11-17 |
| public.pagamentos | 3 | 224.0 KB | 8.0 KB | 176.0 KB | ~50 | ~3.9k | ~8.6k | 2026-11-13 |
| public.approval_workflows | ~290 | 216.0 KB | 56.0 KB | 128.0 KB | ~50 | ~610 | ~19.4k | 2026-11-13 |
| public.active_sessions | ~20 | 184.0 KB | 80.0 KB | 64.0 KB | ~30 | ~1.1k | ~160 | 2026-12-07 |
| public.licitacoes | 7 | 184.0 KB | 16.0 KB | 128.0 KB | 0 | ~160 | ~290 | 2026-11-13 |
| public.produtos | ~10 | 184.0 KB | 16.0 KB | 128.0 KB | ~20 | ~210 | ~400 | 2026-11-12 |
| public.xbz_api_cache | 2 | 184.0 KB | 8.0 KB | 32.0 KB | ~30 | ~760 | ~16.1k |  |
| public.fiscal_documents | ~20 | 168.0 KB | 16.0 KB | 112.0 KB | 0 | ~200 | ~20 | 2026-11-12 |
| public.rate_limit_logs | 5 | 160.0 KB | 8.0 KB | 112.0 KB | 5 | ~3k | ~300 | 2026-12-05 |
| public.profiles | ~10 | 152.0 KB | 8.0 KB | 104.0 KB | ~30 | ~1.3M | ~75k | 2026-11-13 |
| public.security_definer_baseline | ~190 | 152.0 KB | 56.0 KB | 56.0 KB | 0 | ~820 | ~120 | 2026-12-06 |
| public.tenants | 1 | 152.0 KB | 8.0 KB | 104.0 KB | ~40 | ~1.3M | ~88.2k | 2026-11-13 |
| public.devolucoes | 3 | 144.0 KB | 8.0 KB | 128.0 KB | ~10 | ~110 | ~180 |  |
| public.pedido_itens | 7 | 144.0 KB | 8.0 KB | 96.0 KB | ~10 | ~300 | ~220 | 2026-11-13 |
| public.department_budgets | ~30 | 136.0 KB | 16.0 KB | 80.0 KB | ~20 | ~830 | ~2.1k | 2026-11-13 |
| public.licitacao_propostas | ~10 | 136.0 KB | 16.0 KB | 80.0 KB | ~20 | ~100 | 8 | 2026-11-12 |
| public.spot_sessions | ~410 | 136.0 KB | 64.0 KB | 40.0 KB | ~10 | ~2.4k | 4 |  |
| public.contracts | 5 | 128.0 KB | 8.0 KB | 112.0 KB | ~50 | ~310 | ~190 |  |
| public.cost_centers | 7 | 128.0 KB | 8.0 KB | 80.0 KB | ~10 | ~2k | ~260 | 2026-11-13 |
| public.query_telemetry | ~20 | 128.0 KB | 8.0 KB | 112.0 KB | ~40 | ~240 | ~220 |  |
| public.sourcing_invitations | 0 | 128.0 KB | 16.0 KB | 80.0 KB | ~20 | ~30 | 8 |  |
| public.supplier_documents | ~110 | 128.0 KB | 24.0 KB | 64.0 KB | 5 | ~220 | ~6.7k | 2026-11-12 |
| public.workflow_instances | ~20 | 128.0 KB | 16.0 KB | 80.0 KB | ~30 | ~80 | ~80 |  |
| public.deadlock_snapshots | 0 | 120.0 KB | 8.0 KB | 88.0 KB | ~10 | ~230 | ~880 | 2026-08-02 |
| public.estoque | ~20 | 120.0 KB | 16.0 KB | 64.0 KB | ~30 | ~130 | ~200 | 2026-11-12 |
| public.account_lockouts | 4 | 112.0 KB | 8.0 KB | 64.0 KB | ~40 | ~6.6k | 1 | 2026-11-12 |
| public.approval_rules | 1 | 112.0 KB | 8.0 KB | 96.0 KB | ~40 | ~7.8k | ~24.7k |  |
| public.budget_audit_logs | ~30 | 112.0 KB | 24.0 KB | 48.0 KB | 0 | ~40 | ~150 | 2026-11-13 |
| public.categorias | 9 | 112.0 KB | 8.0 KB | 64.0 KB | ~10 | ~8.9k | ~660 | 2026-11-12 |
| public.creditos_fornecedor | 0 | 112.0 KB | 8.0 KB | 96.0 KB | ~20 | ~70 | ~90 |  |
| public.estoque_movimentacoes | ~70 | 112.0 KB | 16.0 KB | 64.0 KB | 0 | ~250 | 6 |  |
| public.geo_access_logs | 0 | 112.0 KB | 8.0 KB | 96.0 KB | 0 | ~30 | ~210 |  |
| public.punchout_sessions | 0 | 112.0 KB | 8.0 KB | 96.0 KB | 3 | ~40 | ~50 |  |
| public.sourcing_events | 0 | 112.0 KB | 8.0 KB | 96.0 KB | 0 | ~70 | ~70 |  |
| public.sourcing_pipeline | 0 | 112.0 KB | 8.0 KB | 96.0 KB | 4 | ~60 | 7 |  |
| public.approval_history | 0 | 104.0 KB | 8.0 KB | 88.0 KB | ~10 | ~80 | ~180 |  |
| public.receiving_checklists | 0 | 104.0 KB | 8.0 KB | 88.0 KB | 1 | ~50 | ~190 |  |
| public.supplier_qualification_scores | ~10 | 104.0 KB | 16.0 KB | 48.0 KB | ~10 | ~80 | ~2.3k | 2026-11-12 |
| public.user_tenants | ~10 | 104.0 KB | 8.0 KB | 64.0 KB | ~10 | ~166.9k | ~50 | 2026-11-13 |
| public.contact_notes | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 5 | ~2.8k | ~40 |  |
| public.contract_penalties | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 6 | ~50 | ~180 |  |
| public.table_size_snapshots | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 1 | ~20 | 2 |  |
| public.workflow_audit_log | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~30 | 8 |  |
| public.workflow_edges | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~30 | ~40 |  |
| public.devolucao_itens | 0 | 88.0 KB | 8.0 KB | 72.0 KB | 4 | ~50 | ~10 |  |
| public.approval_delegations | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 5 | ~60 | ~17.5k |  |
| public.category_strategies | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 4 | ~80 | ~20 |  |
| public.financial_audit_logs | 0 | 80.0 KB | 16.0 KB | 32.0 KB | ~10 | ~150 | 6 | 2026-11-13 |
| public.fiscal_events | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 2 | ~40 | 4 |  |
| public.organizations | 1 | 80.0 KB | 8.0 KB | 32.0 KB | 6 | ~7.4k | 1 | 2026-11-13 |
| public.security_logs | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 4 | ~50 | ~120 |  |
| public.sourcing_projects | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~30 | ~10 |  |
| public.supplier_bonifications | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 3 | ~50 | ~160 |  |
| public.workflow_logs | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 1 | ~40 | ~10 |  |
| public.alert_subscriptions | 0 | 72.0 KB | 8.0 KB | 56.0 KB | 0 | ~30 | ~1.1k |  |
| public.licitacao_lances | 0 | 72.0 KB | 8.0 KB | 64.0 KB | 0 | ~30 | ~60 |  |
| public.password_reset_requests | 0 | 72.0 KB | 0 B | 64.0 KB | 0 | ~30 | ~10 |  |
| public.role_permissions | ~90 | 72.0 KB | 8.0 KB | 64.0 KB | 0 | ~470 | ~540 |  |
| public.sourcing_awards | 0 | 72.0 KB | 0 B | 64.0 KB | 0 | ~30 | ~40 |  |
| public.spot_pedidos | 0 | 72.0 KB | 8.0 KB | 56.0 KB | 1 | ~60 | 8 |  |
| public.sso_configurations | 0 | 72.0 KB | 8.0 KB | 56.0 KB | 0 | ~30 | 6 |  |
| public.blocked_ips | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~10 | ~30 | ~20 |  |
| public.contract_documents | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 7 | ~90 | ~20 |  |
| public.contract_history | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~20 | ~40 | ~30 |  |
| public.contract_items | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~30 | ~70 | ~40 |  |
| public.cron_heartbeats | 9 | 64.0 KB | 8.0 KB | 16.0 KB | 3 | ~40 | ~34.4k | 2026-12-07 |
| public.payment_history | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 5 | ~60 | ~40 |  |
| public.penalty_escalation_config | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 7 | ~60 | ~30 |  |
| public.permissions | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~40 | ~630 |  |
| public.produto_fornecedores | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~30 | ~280 | ~80 |  |
| public.punchout_catalogs | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 1 | ~60 | ~20 |  |
| public.savings_tracker | 5 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~50 | 6 |  |
| public.sourcing_event_criteria | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~30 | 1 |  |
| public.sourcing_event_lots | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~50 | 8 |  |
| public.temp_file_snapshots | 0 | 64.0 KB | 8.0 KB | 32.0 KB | 7 | ~40 | ~290 | 2026-12-06 |
| public.unspsc_codes | ~20 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~50 | ~20 |  |
| public.wal_rate_snapshots | 0 | 64.0 KB | 8.0 KB | 32.0 KB | 1 | ~80 | ~340 | 2026-08-30 |
| public.workflow_nodes | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 4 | ~50 | ~240 |  |
| public.auction_bids | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~30 | 7 |  |
| public.checkpoint_snapshots | 0 | 56.0 KB | 8.0 KB | 32.0 KB | 1 | ~40 | ~310 | 2026-08-30 |
| public.fornecedor_categorias | 2 | 56.0 KB | 8.0 KB | 48.0 KB | 2 | ~50 | 2 |  |
| public.dashboard_layouts | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~10 | ~650 |  |
| public.entity_versions | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~20 | 2 |  |
| public.notification_preferences | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 2 | ~3k | 2 |  |
| public.qualification_history | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~20 | 2 |  |
| public.repurchase_suggestions | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~120 | ~20 |  |
| public.saved_filters | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~10 | 6 |  |
| public.sourcing_responses | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~30 | 2 |  |
| public.spend_forecasts | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~30 | 1 |  |
| public.user_filter_preferences | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~10 | ~460 |  |
| public.user_tour_preferences | 1 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~60 | 2 |  |
| public.workflow_approvals | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~2k | ~20 |  |
| public.workflow_sod_rules | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 5 | ~80 | 2 |  |
| public.workflow_tasks | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~40 | ~10 |  |
| public.workflow_templates | 3 | 48.0 KB | 8.0 KB | 32.0 KB | ~10 | ~180 | 4 |  |
| public.xbz_credentials | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~2.7k | ~150 |  |
| public.xbz_pedido_status_history | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~20 | 0 |  |
| public.approval_hierarchy | 0 | 40.0 KB | 0 B | 40.0 KB | 0 | ~30 | ~20 |  |
| public.budget_transactions | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~50 | 7 |  |
| public.erp_sync_log | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 2 |  |
| public.exchange_rates | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | 1 |  |
| public.order_contracts | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | ~20 |  |
| public.secret_rotation_schedule | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~30 | ~10 |  |
| public.signature_records | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~10 | 0 |  |
| public.signature_requests | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~10 | 1 |  |
| public.sourcing_response_answers | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~20 | 0 |  |
| public.sourcing_response_items | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~30 | 0 |  |
| public.user_roles | 0 | 40.0 KB | 8.0 KB | 32.0 KB | ~40 | ~110 | ~154.9k |  |
| public.allowed_countries | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 8 |  |
| public.blocked_countries | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 7 |  |
| public.cron_watchdog_seen | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 6 | ~20 | ~77.1k |  |
| public.currencies | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~30 | ~3.3k |  |
| public.dependency_health_history | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | ~770 |  |
| public.integration_outbox | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~140 | ~14.8k |  |
| public.ip_whitelist | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | ~20 |  |
| public.negotiation_analyses | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | ~90 |  |
| public.qualification_requirements | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~3k | ~8.3k |  |
| public.sourcing_event_questions | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 2 |  |
| public.user_organizations | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | ~70 |  |
| public.webauthn_credentials | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | ~10 |  |
| public.aliquotas_tributarias | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 7 |  |
| public.dashboard_filter_favorites | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~60 | 1 |  |
| public.dependency_health | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | ~770 |  |
| public.erp_connections | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 2 |  |
| public.erp_field_mappings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 1 |  |
| public.geo_settings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 9 |  |
| public.mfa_settings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | ~10 |  |
| public.push_subscriptions | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | ~70 |  |
| public.scim_provisioning_log | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.webauthn_challenges | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 7 |  |
| public.workflow_dlq | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 3 | 0 |  |
| public.xbz_carrinho_log | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.audit_logs_ancora | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | 7 | 1 |  |


## Índices nunca usados (candidatos a remoção; ignore PK/UNIQUE)

_nenhum_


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
| authenticated | ~80 | ~30.2k | 368.08 | `WITH pgrst_source AS ( SELECT "public"."solicitacoes"."id" FROM "public"."solicitacoes" WHERE "public"."solicitacoes"."status" = $1 AND "public"."solicitacoes"."organization_id" = $2 LIMIT $3 OFFSET $4 ) , pgrst_source_c` |
| authenticated | ~70 | ~24.4k | 339.36 | `WITH pgrst_source AS ( SELECT "public"."approval_workflows"."id" FROM "public"."approval_workflows" WHERE "public"."approval_workflows"."status" = $1 AND "public"."approval_workflows"."organization_id" = $2 LIMIT $3 OFFS` |
| postgres | ~20 | ~12.8k | 641.22 | `SELECT public.cron_watchdog()` |
| ci_snapshot | ~140 | ~12.2k | 89.70 | `SELECT json_build_object( $1, ( SELECT coalesce(json_agg(p ORDER BY p.tablename, p.policyname), $2::json) FROM ( SELECT tablename, policyname, permissive, roles::text[] AS roles, cmd, qual, with_check FROM pg_catalog.pg_` |
| service_role | ~5.1k | ~10.2k | 1.99 | `WITH pgrst_source AS (INSERT INTO "public"."telemetry_logs"("context", "level", "message", "request_id", "url") SELECT "pgrst_body"."context", "pgrst_body"."level", "pgrst_body"."message", "pgrst_body"."request_id", "pgr` |
| ci_snapshot | ~320 | ~8.8k | 27.08 | `SELECT public._invoke_edge_function('?')` |
| authenticated | ~170 | ~7.8k | 46.57 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "_email", "_ip_address", "_user_agent", "_success" FROM json_to_record(pgrst_payload.json_data) AS _("_ema` |
| authenticated | ~20 | ~6.6k | 389.38 | `WITH pgrst_source AS ( SELECT "public"."solicitacoes"."id" FROM "public"."solicitacoes" WHERE "public"."solicitacoes"."status" = $1 LIMIT $2 OFFSET $3 ) , pgrst_source_count AS (SELECT $5 FROM "public"."solicitacoes" WHE` |
| service_role | ~290 | ~4.7k | 15.96 | `WITH pgrst_source AS (SELECT "pgrst_call".* FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_batch_size" FROM json_to_record(pgrst_payload.json_data) AS _("p_batch_size" integer) LIMIT $4) pgrst_body , LAT` |
| anon | ~320 | ~4.4k | 13.52 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "_email" FROM json_to_record(pgrst_payload.json_data) AS _("_email" text) LIMIT $4) pgrst_body , LATERAL (` |
| authenticated | ~170 | ~4.1k | 24.50 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "_email" FROM json_to_record(pgrst_payload.json_data) AS _("_email" text) LIMIT $4) pgrst_body , LATERAL (` |
| authenticated | ~3k | ~3.5k | 1.15 | `select set_config('?', $1, true), set_config($2, $3, true), set_config('?', $4, true), set_config('?', $5, true), set_config('?', $6, true), set_config('?', $7, true)` |
| service_role | ~400 | ~3.4k | 8.49 | `WITH pgrst_source AS (INSERT INTO "public"."telemetry_logs"("client_ip", "context", "level", "message", "request_id", "tenant_id", "url", "user_agent", "user_id") SELECT "pgrst_body"."client_ip", "pgrst_body"."context", ` |
| authenticator | 5 | ~3.4k | 687.39 | `SELECT name FROM pg_timezone_names` |
| authenticated | ~170 | ~3.3k | 19.89 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT "public"."current_tenant_id"() pgrst_scalar) pgrst_call) SELECT $3::bigint AS total_result_set, $4 AS page_total, coalesce(json_agg(_postgrest_t.pgrst_sca` |


## Conexões
| usuário | estado | n |
|---|---|---|
| authenticator | idle | 7 |
| ci_snapshot | active | 1 |
| pgbouncer | idle | 2 |
| supabase_admin | active | 1 |
| supabase_admin | idle | 9 |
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
      "version": "v2.199.0"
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
      "node": "realtime@2600:1f1c:c90:ad00:e5ba:365f:7d72:dfea",
      "region": "us-west-1",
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
