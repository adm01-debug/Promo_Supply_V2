# Métricas (voláteis — mudam sem alteração de schema)

Valores aproximados de propósito, para não gerar commits a cada coleta. Fora de `snapshot.json`; o bruto está em `stats.json`.

## Banco

| métrica | valor |
|---|---|
| tamanho | 83.8 MB |
| schema public | 43.0 MB |


## Tabelas (ordenadas por tamanho)

| tabela | linhas (~) | total | heap | índices | linhas mortas (~) | seq scans (~) | idx scans (~) | último autovacuum |
|---|---|---|---|---|---|---|---|---|
| public.telemetry_logs | ~41k | 24.8 MB | 20.0 MB | 4.8 MB | 2 | ~260 | ~950 | 2026-12-10 |
| public.xbz_pedidos | ~230 | 1.5 MB | 1.3 MB | 152.0 KB | 0 | ~560 | ~36.2k | 2026-12-11 |
| public.login_attempts | ~2.9k | 1.1 MB | 600.0 KB | 536.0 KB | ~40 | ~140 | ~1.1k | 2026-12-07 |
| public.system_alerts | ~580 | 1.1 MB | 312.0 KB | 616.0 KB | ~30 | ~21k | ~267.6k | 2026-12-11 |
| public.solicitacoes | ~300 | 920.0 KB | 472.0 KB | 408.0 KB | 0 | ~11.9k | ~24.2k | 2026-12-06 |
| public.health_scan_runs | ~290 | 872.0 KB | 368.0 KB | 464.0 KB | ~40 | ~350 | ~3.7k | 2026-12-09 |
| public.notifications | ~770 | 840.0 KB | 464.0 KB | 344.0 KB | ~60 | ~360 | ~13.3k |  |
| public.spot_api_sync_log | ~1.6k | 520.0 KB | 192.0 KB | 288.0 KB | ~10 | ~1.2k | ~3.1k | 2026-11-30 |
| public.webhook_events | ~280 | 352.0 KB | 200.0 KB | 120.0 KB | 3 | ~70 | ~660 |  |
| public.xbz_api_cache | 2 | 352.0 KB | 8.0 KB | 32.0 KB | 4 | ~38.6k | ~16.6k | 2026-12-11 |
| public.approval_steps | ~290 | 312.0 KB | 112.0 KB | 160.0 KB | 0 | ~3.6k | ~14.8k | 2026-12-06 |
| public.pedidos | ~30 | 248.0 KB | 16.0 KB | 192.0 KB | ~50 | ~9.2k | ~13k | 2026-11-13 |
| public.audit_logs | ~30 | 232.0 KB | 48.0 KB | 144.0 KB | ~30 | ~160 | ~590 | 2026-11-17 |
| public.fornecedores | ~10 | 232.0 KB | 16.0 KB | 176.0 KB | ~20 | ~20.9k | ~2.5k | 2026-11-13 |
| public.cotacoes | ~60 | 224.0 KB | 40.0 KB | 144.0 KB | ~60 | ~4.3k | ~9.1k | 2026-11-21 |
| public.pagamentos | 3 | 224.0 KB | 8.0 KB | 176.0 KB | ~50 | ~4.1k | ~8.7k | 2026-11-13 |
| public.approval_workflows | ~290 | 216.0 KB | 56.0 KB | 128.0 KB | ~50 | ~760 | ~127k | 2026-11-13 |
| public.deadlock_snapshots | ~110 | 168.0 KB | 16.0 KB | 112.0 KB | 0 | ~340 | ~880 | 2026-12-10 |
| public.fiscal_documents | ~20 | 168.0 KB | 16.0 KB | 112.0 KB | 0 | ~210 | ~20 | 2026-11-12 |
| public.geo_access_logs | ~170 | 168.0 KB | 40.0 KB | 96.0 KB | 0 | ~40 | ~230 |  |
| public.licitacoes | 7 | 168.0 KB | 16.0 KB | 112.0 KB | 0 | ~180 | ~280 | 2026-11-13 |
| public.produtos | ~10 | 168.0 KB | 16.0 KB | 112.0 KB | ~20 | ~240 | ~390 | 2026-11-12 |
| public.rate_limit_logs | 5 | 160.0 KB | 8.0 KB | 112.0 KB | 5 | ~3.1k | ~300 | 2026-12-05 |
| public.security_definer_baseline | ~190 | 160.0 KB | 64.0 KB | 56.0 KB | ~50 | ~900 | ~160 | 2026-12-06 |
| public.profiles | ~10 | 152.0 KB | 8.0 KB | 104.0 KB | ~30 | ~1.5M | ~75.4k | 2026-11-13 |
| public.spot_sessions | ~500 | 152.0 KB | 80.0 KB | 40.0 KB | ~20 | ~2.7k | 4 |  |
| public.tenants | 1 | 152.0 KB | 8.0 KB | 104.0 KB | ~20 | ~1.5M | ~88.2k | 2026-12-08 |
| public.pedido_itens | 7 | 144.0 KB | 8.0 KB | 96.0 KB | ~10 | ~320 | ~220 | 2026-11-13 |
| public.devolucoes | 3 | 128.0 KB | 8.0 KB | 112.0 KB | ~10 | ~140 | ~90 |  |
| public.query_telemetry | ~20 | 128.0 KB | 8.0 KB | 112.0 KB | ~40 | ~250 | ~230 |  |
| public.sourcing_invitations | 0 | 128.0 KB | 16.0 KB | 80.0 KB | ~20 | ~50 | 8 |  |
| public.supplier_documents | ~110 | 128.0 KB | 24.0 KB | 64.0 KB | 5 | ~230 | ~6.7k | 2026-11-12 |
| public.workflow_instances | ~20 | 128.0 KB | 16.0 KB | 80.0 KB | ~30 | ~100 | ~80 |  |
| public.active_sessions | 2 | 120.0 KB | 16.0 KB | 64.0 KB | ~20 | ~1.3k | ~190 | 2026-12-10 |
| public.department_budgets | ~30 | 120.0 KB | 16.0 KB | 64.0 KB | ~20 | ~850 | ~2.1k | 2026-11-13 |
| public.licitacao_propostas | ~10 | 120.0 KB | 16.0 KB | 64.0 KB | ~20 | ~120 | 7 | 2026-11-12 |
| public.account_lockouts | 4 | 112.0 KB | 8.0 KB | 64.0 KB | ~40 | ~7.5k | 1 | 2026-11-12 |
| public.approval_rules | 1 | 112.0 KB | 8.0 KB | 96.0 KB | ~40 | ~115.4k | ~24.7k |  |
| public.budget_audit_logs | ~30 | 112.0 KB | 24.0 KB | 48.0 KB | 0 | ~40 | ~150 | 2026-11-13 |
| public.categorias | 9 | 112.0 KB | 8.0 KB | 64.0 KB | ~10 | ~9k | ~660 | 2026-11-12 |
| public.cost_centers | 7 | 112.0 KB | 8.0 KB | 64.0 KB | ~10 | ~2k | ~260 | 2026-11-13 |
| public.creditos_fornecedor | 0 | 112.0 KB | 8.0 KB | 96.0 KB | ~20 | ~90 | ~90 |  |
| public.estoque_movimentacoes | ~70 | 112.0 KB | 16.0 KB | 64.0 KB | 0 | ~260 | 6 |  |
| public.punchout_sessions | 0 | 112.0 KB | 8.0 KB | 96.0 KB | 3 | ~60 | ~50 |  |
| public.sourcing_events | 0 | 112.0 KB | 8.0 KB | 96.0 KB | 0 | ~100 | ~80 |  |
| public.approval_history | 0 | 104.0 KB | 8.0 KB | 88.0 KB | ~10 | ~100 | ~180 |  |
| public.estoque | ~20 | 104.0 KB | 16.0 KB | 48.0 KB | ~30 | ~140 | ~190 | 2026-11-12 |
| public.receiving_checklists | 0 | 104.0 KB | 8.0 KB | 88.0 KB | 1 | ~70 | ~190 |  |
| public.supplier_qualification_scores | ~10 | 104.0 KB | 16.0 KB | 48.0 KB | ~10 | ~90 | ~2.3k | 2026-11-12 |
| public.contact_notes | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 5 | ~2.9k | ~40 |  |
| public.contract_penalties | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 6 | ~70 | ~180 |  |
| public.contracts | 5 | 96.0 KB | 8.0 KB | 80.0 KB | ~50 | ~340 | ~180 |  |
| public.table_size_snapshots | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 1 | ~50 | ~30 |  |
| public.unspsc_codes | ~20 | 96.0 KB | 8.0 KB | 48.0 KB | ~20 | ~150 | ~30 | 2026-12-08 |
| public.workflow_audit_log | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~60 | 8 |  |
| public.workflow_edges | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~50 | ~40 |  |
| public.devolucao_itens | 0 | 88.0 KB | 8.0 KB | 72.0 KB | 4 | ~60 | ~10 |  |
| public.user_tenants | ~10 | 88.0 KB | 8.0 KB | 48.0 KB | ~10 | ~168.2k | ~50 | 2026-11-13 |
| public.approval_delegations | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 5 | ~80 | ~17.5k |  |
| public.category_strategies | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 4 | ~100 | ~20 |  |
| public.financial_audit_logs | 0 | 80.0 KB | 16.0 KB | 32.0 KB | ~10 | ~160 | 6 | 2026-11-13 |
| public.fiscal_events | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 2 | ~50 | 4 |  |
| public.organizations | 1 | 80.0 KB | 8.0 KB | 32.0 KB | 6 | ~7.5k | 1 | 2026-11-13 |
| public.security_logs | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 6 | ~60 | ~130 |  |
| public.sourcing_projects | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~50 | ~20 |  |
| public.supplier_bonifications | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 3 | ~70 | ~160 |  |
| public.temp_file_snapshots | ~100 | 80.0 KB | 16.0 KB | 32.0 KB | ~20 | ~60 | ~710 | 2026-12-06 |
| public.workflow_logs | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 1 | ~50 | ~10 |  |
| public.xbz_pedido_status_history | ~50 | 80.0 KB | 16.0 KB | 32.0 KB | 0 | ~40 | 0 |  |
| public.licitacao_lances | 0 | 72.0 KB | 8.0 KB | 64.0 KB | 0 | ~40 | ~60 |  |
| public.password_reset_requests | 0 | 72.0 KB | 0 B | 64.0 KB | 0 | ~50 | ~10 |  |
| public.role_permissions | ~90 | 72.0 KB | 8.0 KB | 64.0 KB | 0 | ~480 | ~540 |  |
| public.sourcing_awards | 0 | 72.0 KB | 0 B | 64.0 KB | 0 | ~60 | ~40 |  |
| public.spot_pedidos | 0 | 72.0 KB | 8.0 KB | 56.0 KB | 1 | ~70 | 8 |  |
| public.sso_configurations | 0 | 72.0 KB | 8.0 KB | 56.0 KB | 0 | ~40 | 6 |  |
| public.blocked_ips | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~10 | ~40 | ~230 |  |
| public.contract_documents | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 7 | ~100 | ~20 |  |
| public.contract_history | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~20 | ~60 | ~30 |  |
| public.contract_items | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~30 | ~80 | ~40 |  |
| public.cron_heartbeats | 9 | 64.0 KB | 8.0 KB | 16.0 KB | ~30 | ~50 | ~41.2k | 2026-12-11 |
| public.payment_history | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 5 | ~70 | ~40 |  |
| public.penalty_escalation_config | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 7 | ~70 | ~30 |  |
| public.permissions | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~40 | ~630 |  |
| public.produto_fornecedores | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~30 | ~290 | ~80 |  |
| public.punchout_catalogs | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 1 | ~70 | ~20 |  |
| public.qualification_history | ~30 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~30 | 2 |  |
| public.savings_tracker | 5 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~60 | 6 |  |
| public.sourcing_event_criteria | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~40 | 1 |  |
| public.sourcing_event_lots | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~20 | ~70 | ~20 |  |
| public.wal_rate_snapshots | 0 | 64.0 KB | 8.0 KB | 32.0 KB | 1 | ~90 | ~350 | 2026-08-30 |
| public.workflow_nodes | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 4 | ~60 | ~290 |  |
| public.alert_subscriptions | 0 | 56.0 KB | 8.0 KB | 40.0 KB | 0 | ~40 | ~1.1k |  |
| public.auction_bids | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~50 | 7 |  |
| public.checkpoint_snapshots | 0 | 56.0 KB | 8.0 KB | 32.0 KB | 1 | ~40 | ~310 | 2026-08-30 |
| public.fornecedor_categorias | 2 | 56.0 KB | 8.0 KB | 48.0 KB | 2 | ~60 | 2 |  |
| public.dashboard_layouts | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~20 | ~650 |  |
| public.notification_preferences | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 2 | ~3.3k | 2 |  |
| public.repurchase_suggestions | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~280 | ~20 |  |
| public.sourcing_responses | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~40 | 2 |  |
| public.user_filter_preferences | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~20 | ~460 |  |
| public.user_tour_preferences | 1 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~140 | 2 |  |
| public.workflow_approvals | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~2k | ~20 |  |
| public.workflow_sod_rules | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 7 | ~170 | 2 |  |
| public.workflow_templates | 3 | 48.0 KB | 8.0 KB | 32.0 KB | ~10 | ~280 | 4 |  |
| public.xbz_credentials | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~3.1k | ~340 |  |
| public.budget_transactions | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | 7 |  |
| public.erp_sync_log | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~50 | 2 |  |
| public.integration_outbox | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~160 | ~15.1k |  |
| public.order_contracts | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | ~20 |  |
| public.saved_filters | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~20 | 0 |  |
| public.secret_rotation_schedule | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | ~20 |  |
| public.signature_records | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~20 | 0 |  |
| public.signature_requests | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~30 | 6 |  |
| public.sourcing_response_items | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 0 |  |
| public.user_roles | 0 | 40.0 KB | 8.0 KB | 32.0 KB | ~40 | ~120 | ~156.8k |  |
| public.allowed_countries | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | 8 |  |
| public.blocked_countries | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | 7 |  |
| public.cron_watchdog_seen | ~40 | 32.0 KB | 8.0 KB | 16.0 KB | 7 | ~230 | ~97.5k |  |
| public.currencies | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~30 | ~5.8k |  |
| public.dependency_health_history | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | ~1000 |  |
| public.exchange_rates | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~120 | 1 |  |
| public.fk_tenant_zero_movidas | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | 5 | 0 |  |
| public.ip_whitelist | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | ~230 |  |
| public.negotiation_analyses | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | ~90 |  |
| public.qualification_requirements | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~3k | ~8.3k |  |
| public.sourcing_event_questions | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 2 |  |
| public.user_organizations | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | ~70 |  |
| public.webauthn_credentials | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~30 | ~10 |  |
| public.dashboard_filter_favorites | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~60 | 1 |  |
| public.dependency_health | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | ~1000 |  |
| public.erp_connections | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 2 |  |
| public.geo_settings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 9 |  |
| public.mfa_settings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | ~10 |  |
| public.push_subscriptions | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | ~200 |  |
| public.scim_provisioning_log | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.webauthn_challenges | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 7 |  |
| public.workflow_dlq | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~10 | 0 |  |
| public.xbz_carrinho_log | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.audit_logs_ancora | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~10 | 1 |  |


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
| postgres | ~390 | ~274.4k | 710.91 | `SELECT public.cron_watchdog()` |
| ci_snapshot | ~6.4k | ~135.6k | 21.28 | `SELECT public._invoke_edge_function('?')` |
| postgres | ~100 | ~69.3k | 714.86 | `SELECT public.run_all_health_scans()` |
| authenticator | ~70 | ~60.1k | 823.03 | `SELECT name FROM pg_timezone_names` |
| authenticated | ~150 | ~55k | 359.74 | `WITH pgrst_source AS ( SELECT "public"."solicitacoes"."id" FROM "public"."solicitacoes" WHERE "public"."solicitacoes"."status" = $1 AND "public"."solicitacoes"."organization_id" = $2 LIMIT $3 OFFSET $4 ) , pgrst_source_c` |
| service_role | ~5.8k | ~53.3k | 9.23 | `WITH pgrst_source AS (SELECT "pgrst_call".* FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_batch_size" FROM json_to_record(pgrst_payload.json_data) AS _("p_batch_size" integer) LIMIT $4) pgrst_body , LAT` |
| ci_snapshot | ~350 | ~44.6k | 128.19 | `SELECT json_build_object( $1, ( SELECT coalesce(json_agg(p ORDER BY p.tablename, p.policyname), $2::json) FROM ( SELECT tablename, policyname, permissive, roles::text[] AS roles, cmd, qual, with_check FROM pg_catalog.pg_` |
| authenticated | ~140 | ~41.9k | 303.71 | `WITH pgrst_source AS ( SELECT "public"."approval_workflows"."id" FROM "public"."approval_workflows" WHERE "public"."approval_workflows"."status" = $1 AND "public"."approval_workflows"."organization_id" = $2 LIMIT $3 OFFS` |
| service_role | ~39.2k | ~34.1k | 0.87 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "_req_id" FROM json_to_record(pgrst_payload.json_data) AS _("_req_id" bigint) LIMIT $4) pgrst_body , LATER` |
| service_role | ~13.7k | ~31k | 2.27 | `WITH pgrst_source AS (INSERT INTO "public"."telemetry_logs"("context", "level", "message", "request_id", "url") SELECT "pgrst_body"."context", "pgrst_body"."level", "pgrst_body"."message", "pgrst_body"."request_id", "pgr` |
| authenticator | ~70 | ~22.3k | 305.18 | `WITH -- Recursively get the base types of domains base_types AS ( WITH RECURSIVE recurse AS ( SELECT oid, typbasetype, typnamespace AS base_namespace, COALESCE(NULLIF(typbasetype, $2), oid) AS base_type FROM pg_type UNIO` |
| service_role | ~150 | ~20.3k | 133.58 | `WITH pgrst_source AS (INSERT INTO "public"."xbz_pedidos"("data_emissao", "data_pagamento", "data_status_lote_debito", "entrega_tipo_nome", "expedicao_agendamento_id", "id_lote_debito_status", "id_status", "last_synced_at` |
| service_role | ~6.8k | ~19.3k | 2.85 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_job_name", "p_status", "p_error" FROM json_to_record(pgrst_payload.json_data) AS _("p_job_name" text, "` |
| postgres | ~100 | ~18.9k | 194.62 | `select public.xbz_sync_watchdog()` |
| authenticated | ~380 | ~12.9k | 33.99 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "_email", "_ip_address", "_user_agent", "_success" FROM json_to_record(pgrst_payload.json_data) AS _("_ema` |


## Conexões
| usuário | estado | n |
|---|---|---|
| authenticator | idle | 10 |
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
      "db_connected": false,
      "healthy": true,
      "node": "realtime@2600:1f1c:c90:ad00:3393:f6a4:9350:1d63",
      "region": "us-west-1",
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
