# Métricas (voláteis — mudam sem alteração de schema)

Valores aproximados de propósito, para não gerar commits a cada coleta. Fora de `snapshot.json`; o bruto está em `stats.json`.

## Banco

| métrica | valor |
|---|---|
| tamanho | 185.6 MB |
| schema public | 121.0 MB |


## Tabelas (ordenadas por tamanho)

| tabela | linhas (~) | total | heap | índices | linhas mortas (~) | seq scans (~) | idx scans (~) | último autovacuum |
|---|---|---|---|---|---|---|---|---|
| public.telemetry_logs | ~89.3k | 56.0 MB | 45.9 MB | 10.1 MB | ~1.6k | ~300 | ~1.1k | 2026-12-27 |
| public.produto_personalizacoes | ~16k | 17.5 MB | 14.3 MB | 3.2 MB | 0 | ~20 | ~541k | 2027-01-01 |
| public.produtos | ~8.2k | 14.4 MB | 9.2 MB | 5.2 MB | 0 | ~1.7k | ~885k | 2027-01-01 |
| public.fornecedores | ~2k | 4.3 MB | 1.4 MB | 2.8 MB | 1 | ~24k | ~255.6k | 2027-01-01 |
| public.edge_function_calls | ~11.8k | 3.0 MB | 1.1 MB | 1.9 MB | ~2k | ~3.1k | ~59.5k | 2027-01-01 |
| public.notifications | ~2.3k | 2.1 MB | 1.3 MB | 800.0 KB | 1 | ~370 | ~26.2k | 2026-12-16 |
| public.spot_api_sync_log | ~6.8k | 2.0 MB | 936.0 KB | 1.0 MB | ~130 | ~1.3k | ~9.8k | 2026-12-25 |
| public.xbz_pedidos | ~260 | 1.7 MB | 1.3 MB | 160.0 KB | 0 | ~2.1k | ~258.4k | 2027-01-01 |
| public.health_scan_runs | ~760 | 1.6 MB | 1.1 MB | 464.0 KB | ~90 | ~890 | ~4.3k | 2026-12-27 |
| public.login_attempts | ~3.9k | 1.5 MB | 840.0 KB | 664.0 KB | ~50 | ~150 | ~3.6k | 2026-12-07 |
| public.system_alerts | ~760 | 1.2 MB | 456.0 KB | 624.0 KB | ~20 | ~31.5k | ~1.1M | 2027-01-01 |
| public.solicitacoes | ~300 | 1008.0 KB | 472.0 KB | 496.0 KB | 2 | ~13.8k | ~71.2k | 2026-12-21 |
| public.geo_access_logs | ~1.3k | 544.0 KB | 264.0 KB | 240.0 KB | 0 | ~50 | ~280 | 2026-12-28 |
| public.table_size_snapshots | ~1.5k | 504.0 KB | 184.0 KB | 280.0 KB | 0 | ~280 | ~1.9k | 2026-12-28 |
| public.security_logs | ~930 | 440.0 KB | 264.0 KB | 144.0 KB | 6 | ~80 | ~190 |  |
| public.spot_sessions | ~1.5k | 400.0 KB | 272.0 KB | 88.0 KB | ~230 | ~9k | 4 | 2026-12-19 |
| public.webhook_events | ~280 | 360.0 KB | 200.0 KB | 128.0 KB | 3 | ~100 | ~700 |  |
| public.xbz_api_cache | 2 | 344.0 KB | 8.0 KB | 32.0 KB | ~30 | ~256.4k | ~19.2k | 2026-12-31 |
| public.approval_steps | ~290 | 312.0 KB | 112.0 KB | 160.0 KB | 0 | ~5.7k | ~17.1k | 2026-12-06 |
| public.audit_logs | ~90 | 280.0 KB | 96.0 KB | 144.0 KB | ~30 | ~190 | ~810 | 2026-11-17 |
| public.pedidos | ~30 | 264.0 KB | 16.0 KB | 208.0 KB | 3 | ~14.2k | ~13.7k | 2026-12-29 |
| public.cotacoes | ~60 | 232.0 KB | 40.0 KB | 152.0 KB | ~60 | ~4.5k | ~10.4k | 2026-11-21 |
| public.pagamentos | 3 | 224.0 KB | 8.0 KB | 176.0 KB | ~50 | ~5.4k | ~10.2k | 2026-11-13 |
| public.approval_workflows | ~290 | 216.0 KB | 56.0 KB | 128.0 KB | ~50 | ~2.1k | ~721.2k | 2026-11-13 |
| public.security_definer_baseline | ~260 | 216.0 KB | 104.0 KB | 72.0 KB | ~50 | ~1k | ~230 | 2026-12-06 |
| public.acesso_usuario | 2 | 208.0 KB | 8.0 KB | 192.0 KB | 4 | ~80 | ~40 |  |
| public.deadlock_snapshots | ~310 | 184.0 KB | 32.0 KB | 112.0 KB | 0 | ~900 | ~880 | 2026-12-25 |
| public.fiscal_documents | ~20 | 168.0 KB | 16.0 KB | 112.0 KB | 0 | ~240 | ~20 | 2026-11-12 |
| public.licitacoes | 7 | 168.0 KB | 16.0 KB | 112.0 KB | 0 | ~200 | ~290 | 2026-11-13 |
| public.profiles | ~10 | 160.0 KB | 8.0 KB | 112.0 KB | ~30 | ~4.5M | ~78.8k | 2026-11-13 |
| public.temp_file_snapshots | ~570 | 160.0 KB | 56.0 KB | 72.0 KB | ~20 | ~70 | ~2.8k | 2026-12-06 |
| public.tenants | 1 | 160.0 KB | 8.0 KB | 112.0 KB | ~30 | ~4.4M | ~88.2k | 2026-12-08 |
| public.spot_pedidos | ~30 | 152.0 KB | 48.0 KB | 64.0 KB | ~50 | ~130 | ~15.1k | 2027-01-01 |
| public.approval_rules | 1 | 144.0 KB | 16.0 KB | 96.0 KB | ~30 | ~709.8k | ~24.7k |  |
| public.pedido_itens | 7 | 144.0 KB | 8.0 KB | 96.0 KB | ~10 | ~870 | ~640 | 2026-11-13 |
| public.rate_limit_logs | 3 | 144.0 KB | 8.0 KB | 112.0 KB | ~40 | ~3.7k | ~430 | 2026-12-17 |
| public.devolucoes | 3 | 128.0 KB | 8.0 KB | 112.0 KB | ~10 | ~160 | ~140 |  |
| public.query_telemetry | ~20 | 128.0 KB | 8.0 KB | 112.0 KB | ~40 | ~300 | ~270 |  |
| public.sourcing_invitations | 0 | 128.0 KB | 16.0 KB | 80.0 KB | ~20 | ~70 | ~30 |  |
| public.supplier_documents | ~110 | 128.0 KB | 24.0 KB | 64.0 KB | 5 | ~240 | ~6.7k | 2026-11-12 |
| public.workflow_instances | ~20 | 128.0 KB | 16.0 KB | 80.0 KB | ~30 | ~130 | ~80 |  |
| public.department_budgets | ~30 | 120.0 KB | 16.0 KB | 64.0 KB | ~20 | ~880 | ~2.2k | 2026-11-13 |
| public.licitacao_propostas | ~10 | 120.0 KB | 16.0 KB | 64.0 KB | ~20 | ~140 | 7 | 2026-11-12 |
| public.xbz_pedido_status_history | ~260 | 120.0 KB | 40.0 KB | 48.0 KB | 0 | ~70 | 0 |  |
| public.account_lockouts | 4 | 112.0 KB | 8.0 KB | 64.0 KB | ~50 | ~12.3k | 1 | 2026-11-12 |
| public.active_sessions | 4 | 112.0 KB | 8.0 KB | 64.0 KB | ~20 | ~2.5k | ~310 | 2026-12-31 |
| public.budget_audit_logs | ~30 | 112.0 KB | 24.0 KB | 48.0 KB | 0 | ~50 | ~160 | 2026-11-13 |
| public.categorias | 9 | 112.0 KB | 8.0 KB | 64.0 KB | ~10 | ~9k | ~1.7k | 2026-11-12 |
| public.cost_centers | 7 | 112.0 KB | 8.0 KB | 64.0 KB | ~10 | ~2.1k | ~290 | 2026-11-13 |
| public.creditos_fornecedor | 0 | 112.0 KB | 8.0 KB | 96.0 KB | ~20 | ~110 | ~100 |  |
| public.estoque_movimentacoes | ~70 | 112.0 KB | 16.0 KB | 64.0 KB | 0 | ~270 | 7 |  |
| public.outbox_entregas | 5 | 112.0 KB | 8.0 KB | 64.0 KB | ~40 | ~12.8k | ~42.6k | 2026-12-25 |
| public.punchout_sessions | 0 | 112.0 KB | 8.0 KB | 96.0 KB | 3 | ~80 | ~50 |  |
| public.sourcing_events | 0 | 112.0 KB | 8.0 KB | 96.0 KB | 0 | ~120 | ~100 |  |
| public.approval_history | 0 | 104.0 KB | 8.0 KB | 88.0 KB | ~10 | ~140 | ~190 |  |
| public.estoque | ~20 | 104.0 KB | 16.0 KB | 48.0 KB | ~30 | ~160 | ~190 | 2026-11-12 |
| public.receiving_checklists | 0 | 104.0 KB | 8.0 KB | 88.0 KB | 1 | ~80 | ~1.2k |  |
| public.regras_tarefa | 4 | 104.0 KB | 8.0 KB | 88.0 KB | 0 | ~90 | ~10 |  |
| public.supplier_qualification_scores | ~10 | 104.0 KB | 16.0 KB | 48.0 KB | ~10 | ~120 | ~2.3k | 2026-11-12 |
| public.contact_notes | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 5 | ~3.4k | ~50 |  |
| public.contract_penalties | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 6 | ~80 | ~180 |  |
| public.contracts | 5 | 96.0 KB | 8.0 KB | 80.0 KB | ~50 | ~400 | ~1.2k |  |
| public.unspsc_codes | ~20 | 96.0 KB | 8.0 KB | 48.0 KB | ~20 | ~170 | ~30 | 2026-12-08 |
| public.workflow_audit_log | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~70 | 9 |  |
| public.workflow_edges | 0 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~60 | ~40 |  |
| public.approval_delegations | 0 | 88.0 KB | 8.0 KB | 72.0 KB | 5 | ~100 | ~17.6k |  |
| public.devolucao_itens | 0 | 88.0 KB | 8.0 KB | 72.0 KB | 4 | ~80 | ~20 |  |
| public.evento_inbox | ~10 | 88.0 KB | 8.0 KB | 72.0 KB | ~10 | ~220 | ~60 |  |
| public.pedido_ocorrencias | 0 | 88.0 KB | 8.0 KB | 72.0 KB | 3 | ~40 | ~20 |  |
| public.user_tenants | ~10 | 88.0 KB | 8.0 KB | 48.0 KB | ~10 | ~175.5k | ~60 | 2026-11-13 |
| public.category_strategies | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 4 | ~110 | ~20 |  |
| public.financial_audit_logs | 0 | 80.0 KB | 16.0 KB | 32.0 KB | ~10 | ~190 | 7 | 2026-11-13 |
| public.fiscal_events | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 3 | ~90 | 8 |  |
| public.integration_outbox | 0 | 80.0 KB | 8.0 KB | 64.0 KB | ~40 | ~400 | ~17.2k |  |
| public.organizations | 1 | 80.0 KB | 8.0 KB | 32.0 KB | 6 | ~33.7k | 1 | 2026-11-13 |
| public.sourcing_projects | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 0 | ~70 | ~20 |  |
| public.supplier_bonifications | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 3 | ~80 | ~1.2k |  |
| public.workflow_logs | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 1 | ~60 | ~10 |  |
| public.licitacao_lances | 0 | 72.0 KB | 8.0 KB | 64.0 KB | 0 | ~60 | ~60 |  |
| public.password_reset_requests | 0 | 72.0 KB | 0 B | 64.0 KB | 0 | ~70 | ~20 |  |
| public.role_permissions | ~90 | 72.0 KB | 8.0 KB | 64.0 KB | 0 | ~500 | ~540 |  |
| public.sourcing_awards | 0 | 72.0 KB | 0 B | 64.0 KB | 0 | ~70 | ~40 |  |
| public.sso_configurations | 0 | 72.0 KB | 8.0 KB | 56.0 KB | 0 | ~70 | 7 |  |
| public.tarefa_feriados | 0 | 72.0 KB | 8.0 KB | 56.0 KB | 0 | ~50 | ~30 |  |
| public.tarefas | 0 | 72.0 KB | 0 B | 64.0 KB | 0 | ~70 | 0 |  |
| public.blocked_ips | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~10 | ~60 | ~1.4k |  |
| public.contract_documents | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 7 | ~120 | ~20 |  |
| public.contract_history | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~20 | ~70 | ~30 |  |
| public.contract_items | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~30 | ~100 | ~40 |  |
| public.cron_heartbeats | ~10 | 64.0 KB | 8.0 KB | 16.0 KB | ~20 | ~80 | ~101.6k | 2027-01-01 |
| public.evento_publicacao_falha | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 1 | ~90 | ~20 |  |
| public.outbox | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~20 | ~160 | ~180 |  |
| public.payment_history | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 5 | ~90 | ~40 |  |
| public.penalty_escalation_config | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 7 | ~90 | ~30 |  |
| public.permissions | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~60 | ~720 |  |
| public.produto_fornecedores | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~30 | ~300 | ~90 |  |
| public.punchout_catalogs | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 1 | ~90 | ~20 |  |
| public.qualification_history | ~30 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~50 | 3 |  |
| public.savings_tracker | 5 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~80 | 7 |  |
| public.sourcing_event_criteria | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~60 | 7 |  |
| public.sourcing_event_lots | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~20 | ~100 | ~30 |  |
| public.tarefa_motivos_cancelamento | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~20 | 3 |  |
| public.tarefa_quadros | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~60 | ~30 |  |
| public.wal_rate_snapshots | 0 | 64.0 KB | 8.0 KB | 32.0 KB | 1 | ~130 | ~380 | 2026-08-30 |
| public.webauthn_credentials | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 3 | ~60 | ~30 |  |
| public.workflow_nodes | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 4 | ~80 | ~290 |  |
| public.alert_subscriptions | 0 | 56.0 KB | 8.0 KB | 40.0 KB | 1 | ~70 | ~1.4k |  |
| public.auction_bids | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~60 | ~20 |  |
| public.checkpoint_snapshots | 0 | 56.0 KB | 8.0 KB | 32.0 KB | 1 | ~50 | ~310 | 2026-08-30 |
| public.comprovantes_fornecedor | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~40 | 1 |  |
| public.fornecedor_categorias | 2 | 56.0 KB | 8.0 KB | 48.0 KB | 2 | ~90 | 2 |  |
| public.fornecedor_usuarios | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | 7 | 0 |  |
| public.tarefa_robo_execucoes | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~20 | ~16.2k |  |
| public.tarefa_robos | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~30 | ~16.2k |  |
| public.budget_transactions | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~80 | ~10 |  |
| public.chave_mestra_alvo | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~10 | 3 |  |
| public.dashboard_layouts | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~30 | ~670 |  |
| public.notification_preferences | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 2 | ~5.9k | 2 |  |
| public.repurchase_suggestions | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~300 | ~30 |  |
| public.sourcing_responses | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~60 | 5 |  |
| public.tarefa_colunas | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~30 | 8 |  |
| public.user_filter_preferences | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~30 | ~490 |  |
| public.user_tour_preferences | 1 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~620 | 3 |  |
| public.webauthn_challenges | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 4 | ~80 | ~10 |  |
| public.workflow_approvals | 0 | 48.0 KB | 0 B | 40.0 KB | 0 | ~2.1k | ~30 |  |
| public.workflow_sod_rules | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 7 | ~200 | 2 |  |
| public.workflow_templates | 3 | 48.0 KB | 8.0 KB | 32.0 KB | ~10 | ~310 | 4 |  |
| public.xbz_credentials | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~5.2k | ~1.4k |  |
| public.acesso_papeis | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~30 | 2 |  |
| public.erp_sync_log | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | 2 |  |
| public.fornecedor_homologacao | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~20 | 3 |  |
| public.order_contracts | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | ~20 |  |
| public.pedidos_de_cotacao | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | 4 | 0 |  |
| public.saved_filters | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~30 | 4 |  |
| public.secret_rotation_schedule | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~50 | ~40 |  |
| public.signature_records | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 1 |  |
| public.signature_requests | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | ~30 |  |
| public.sourcing_response_items | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | 0 |  |
| public.user_roles | 0 | 40.0 KB | 8.0 KB | 32.0 KB | ~40 | ~170 | ~801.2k |  |
| public.acesso_auditoria | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~10 | 0 |  |
| public.acesso_delegacao | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 0 |  |
| public.allowed_countries | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 9 |  |
| public.blocked_countries | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 8 |  |
| public.chave_mestra_registro | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | 8 | ~10 |  |
| public.cron_watchdog_seen | ~40 | 32.0 KB | 8.0 KB | 16.0 KB | ~20 | ~4.4k | ~187.3k |  |
| public.currencies | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~40 | ~5.8k |  |
| public.dependency_health_history | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | ~1.9k |  |
| public.evento_destinos | 0 | 32.0 KB | 8.0 KB | 16.0 KB | ~20 | ~190 | ~240 |  |
| public.exchange_rates | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~140 | 1 |  |
| public.fk_tenant_zero_movidas | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~20 | 0 |  |
| public.fornecedor_homologacao_checklist | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 3 |  |
| public.ip_whitelist | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | ~1.4k |  |
| public.negotiation_analyses | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~70 | ~90 |  |
| public.qualification_requirements | 0 | 32.0 KB | 8.0 KB | 16.0 KB | ~20 | ~3k | ~8.3k |  |
| public.sourcing_event_questions | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~60 | 2 |  |
| public.stale_alert_tolerancia | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~10 | ~7.3k |  |
| public.tarefa_config | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~30 | ~20 |  |
| public.tarefa_inbox | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 1 | ~50 | ~20 |  |
| public.tarefa_times_dp | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~30 | 2 |  |
| public.user_organizations | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | ~80 |  |
| public.alcada_dd135_regras_copia | 0 | 24.0 KB | 8.0 KB | 16.0 KB | 3 | 1 | 7 |  |
| public.dashboard_filter_favorites | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~80 | 1 |  |
| public.dependency_health | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | ~1.9k |  |
| public.erp_connections | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~60 | 3 |  |
| public.evento_inbox_erros | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | ~30 |  |
| public.geo_settings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | ~10 |  |
| public.mfa_settings | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | ~10 |  |
| public.push_subscriptions | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | ~1.5k |  |
| public.scim_provisioning_log | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 0 |  |
| public.tarefa_anexos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.tarefa_checklist | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.tarefa_comentarios | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.tarefa_eventos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.tarefa_ferias | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 6 | 0 |  |
| public.tarefa_papeis_vagos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.tarefa_robo_passos | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | 0 |  |
| public.workflow_dlq | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | ~20 |  |
| public.xbz_carrinho_log | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~50 | 0 |  |
| public.audit_logs_ancora | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~20 | 1 |  |
| public.contratos_produzidos | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~10 | 2 |  |
| public.tarefa_carteira | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~20 | 0 |  |
| public.tarefa_modelos_aviso | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~20 | 0 |  |
| public.tarefa_robo_versoes | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~20 | 0 |  |
| public.tarefa_rodizio_posicao | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~10 | 0 |  |
| public.sla_config | 0 | 8.0 KB | 0 B | 8.0 KB | 0 | 1 | ~30 |  |


## Índices nunca usados (candidatos a remoção; ignore PK/UNIQUE)

| índice | tabela | tamanho |
|---|---|---|
| idx_notifications_pending_email | public.notifications | 72.0 KB |
| idx_notifications_pending_push | public.notifications | 72.0 KB |
| idx_notifications_user_unread_created | public.notifications | 176.0 KB |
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
| criados últimos 30d (~) | 2 |

| provider | usuários (~) |
|---|---|
| email | 5 |
| google | 2 |


## Consultas mais custosas (pg_stat_statements, desde o último reset)
| role | chamadas (~) | total ms (~) | média ms | query |
|---|---|---|---|---|
| postgres | ~430 | ~1.1M | 2535.95 | `SELECT public.cron_watchdog()` |
| postgres | ~1.3k | ~463.5k | 360.16 | `select public.edge_sync_check_respostas()` |
| ci_snapshot | ~7.1k | ~218.3k | 30.80 | `SELECT public._invoke_edge_function('?')` |
| postgres | ~6.4k | ~195.3k | 30.36 | `select public.tarefas_robos_rodar()` |
| ci_snapshot | ~100 | ~135.5k | 1302.63 | `SELECT jobid, runid, status, start_time, end_time, EXTRACT($2 FROM (end_time - start_time))::numeric(10,2) AS seconds, left(return_message, $3) AS return_message FROM (SELECT *, row_number() OVER (PARTITION BY jobid ORDE` |
| postgres | ~110 | ~120.3k | 1123.90 | `SELECT public.run_all_health_scans()` |
| postgres | ~6.4k | ~100.3k | 15.59 | `SELECT net.http_post( url := '?', headers := jsonb_build_object( '?', '?', '?', ( SELECT decrypted_secret FROM` |
| service_role | ~6.4k | ~84.1k | 13.07 | `WITH pgrst_source AS (SELECT "pgrst_call".* FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_batch_size" FROM json_to_record(pgrst_payload.json_data) AS _("p_batch_size" integer) LIMIT $4) pgrst_body , LAT` |
| service_role | ~6.4k | ~74k | 11.50 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_limite" FROM json_to_record(pgrst_payload.json_data) AS _("p_limite" integer) LIMIT $4) pgrst_body , LA` |
| authenticated | ~60 | ~69.2k | 1192.98 | `WITH pgrst_source AS ( SELECT "public"."fornecedores"."id", "public"."fornecedores"."codigo", "public"."fornecedores"."razao_social", "public"."fornecedores"."nome_fantasia", "public"."fornecedores"."cnpj", "public"."for` |
| service_role | ~400 | ~46.8k | 115.52 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_organization_id", "p_lote", "p_tecnicas", "p_inativar_ausentes" FROM json_to_record(pgrst_payload.json_` |
| ci_snapshot | ~150 | ~41.8k | 273.12 | `SELECT json_build_object( $1, ( SELECT coalesce(json_agg(p ORDER BY p.tablename, p.policyname), $2::json) FROM ( SELECT tablename, policyname, permissive, roles::text[] AS roles, cmd, qual, with_check FROM pg_catalog.pg_` |
| service_role | ~14.2k | ~40.5k | 2.86 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_job_name", "p_status", "p_error" FROM json_to_record(pgrst_payload.json_data) AS _("p_job_name" text, "` |
| authenticated | ~100 | ~38k | 388.14 | `WITH pgrst_source AS ( SELECT "public"."solicitacoes"."id" FROM "public"."solicitacoes" WHERE "public"."solicitacoes"."status" = $1 AND "public"."solicitacoes"."organization_id" = $2 LIMIT $3 OFFSET $4 ) , pgrst_source_c` |
| ci_snapshot | ~100 | ~36.1k | 347.53 | `SELECT n.nspname AS schema, c.relname AS "table", a.attnum AS position, a.attname AS name, format_type(a.atttypid, a.atttypmod) AS type, NOT a.attnotnull AS nullable, pg_get_expr(d.adbin, d.adrelid) AS "default", NULLIF(` |


## Conexões
| usuário | estado | n |
|---|---|---|
| authenticator | idle | 11 |
| ci_snapshot | active | 1 |
| pgbouncer | idle | 1 |
| supabase_admin | active | 1 |
| supabase_admin | idle | 2 |
| supabase_admin |  | 1 |


## Saúde dos serviços
```json
[
  {
    "healthy": true,
    "info": {
      "description": "GoTrue is a user registration and authentication API",
      "name": "GoTrue",
      "version": "v2.201.0"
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
      "node": "realtime@2600:1f1c:c90:ad00:d72a:244b:7c1b:4f2",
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
