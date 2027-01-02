# 11 · GLOSSÁRIO, DADOS DE REFERÊNCIA E LACUNAS

> Gerado automaticamente por AI Context Sync v1.4.0 · commit `92632fd133` · branch `main` · 2027-01-02 02:24 UTC
> Não edite à mão — regras humanas vão em `manual/`.

## Glossário do domínio (entidades do sistema)

| Termo | Significado / valores | Tamanho | Origem |
|---|---|---|---|
| `_fx` | _(sem COMMENT ON TABLE — significado não documentado)_ | 2 colunas | migration |
| `account_lockouts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `acesso_auditoria` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | types.ts |
| `acesso_delegacao` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | types.ts |
| `acesso_papeis` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `acesso_usuario` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `active_sessions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `alert_subscriptions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `aliquotas_tributarias` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `allowed_countries` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `approval_delegations` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `approval_hierarchy` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `approval_history` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `approval_rules` | _(sem COMMENT ON TABLE — significado não documentado)_ | 20 colunas | migration |
| `approval_steps` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `approval_workflows` | _(sem COMMENT ON TABLE — significado não documentado)_ | 17 colunas | migration |
| `auction_bids` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `audit_log` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `audit_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 21 colunas | migration |
| `audit_logs_202605` | _(sem COMMENT ON TABLE — significado não documentado)_ | 0 colunas | migration |
| `audit_logs_202606` | _(sem COMMENT ON TABLE — significado não documentado)_ | 0 colunas | migration |
| `audit_logs_202607` | _(sem COMMENT ON TABLE — significado não documentado)_ | 0 colunas | migration |
| `audit_logs_202608` | _(sem COMMENT ON TABLE — significado não documentado)_ | 0 colunas | migration |
| `audit_logs_202609` | _(sem COMMENT ON TABLE — significado não documentado)_ | 0 colunas | migration |
| `audit_logs_ancora` | Linha unica (id = true) com a ponta da cadeia de hash de public.audit_logs: ultima sequencia e seu registro_hash (migration 20261126170000). RLS sem policy de proposito: so o trigger audit_logs_encadear_hash(), que e SECURITY DEFINER, a mantem; nenhum papel da API escreve aqui. | 4 colunas | migration |
| `audit_logs_legacy_20260712` | _(sem COMMENT ON TABLE — significado não documentado)_ | 0 colunas | migration |
| `auth.users` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `blocked_countries` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | types.ts |
| `blocked_ips` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `budget_audit_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `budget_transactions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `categorias` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `category_strategies` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `cenario` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `chave_mestra_alvo` | _(sem COMMENT ON TABLE — significado não documentado)_ | 3 colunas | types.ts |
| `chave_mestra_registro` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | types.ts |
| `checkpoint_snapshots` | SEM PRODUTOR desde 10/12/2026: scan_checkpoint_health() foi dropada na migration 20261210020500 (abria alerta a cada chamada, sem dedupe). Tabela em 0 linhas; o cron cleanup-checkpoint-snapshots roda sobre tabela vazia. Nao recrie o scanner sem guarda de repeticao. | 12 colunas | migration |
| `comprovantes_fornecedor` | _(sem COMMENT ON TABLE — significado não documentado)_ | 29 colunas | migration |
| `contact_notes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `contract_documents` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `contract_history` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `contract_items` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `contract_penalties` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `contracts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 31 colunas | migration |
| `contratos_produzidos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `cost_centers` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `cotacoes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 35 colunas | migration |
| `creditos_fornecedor` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `cron.job` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `cron_heartbeats` | Health monitoring for scheduled cron edge functions. Each job upserts a row after each run. | 8 colunas | migration |
| `cron_watchdog_seen` | Primeira vez que cron_watchdog() viu cada job do pg_cron (jobid, jobname, first_seen), para nao acusar de atrasado um job recem-criado. RLS sem policy de proposito: so service_role; o que o watchdog conclui aparece no painel Rotinas (cron_heartbeats + system_alerts). | 3 colunas | migration |
| `currencies` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `dashboard_filter_favorites` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `dashboard_layouts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `deadlock_snapshots` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `delegacoes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `department_budgets` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `dependency_health` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `dependency_health_history` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `devolucao_itens` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `devolucoes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 24 colunas | migration |
| `edge_function_calls` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | types.ts |
| `entity_versions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `erp_connections` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `erp_field_mappings` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `erp_sync_log` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `estoque` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `estoque_movimentacoes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `etapas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 3 colunas | migration |
| `evento_destinos` | Destinos do barramento promo-tarefas (nome, url, segredo_env). RLS sem policy de proposito: so service_role (edge eventos-despachante) le e escreve; a tela do admin ve pela RPC admin_fila_eventos_saude. | 8 colunas | migration |
| `evento_inbox` | Eventos recebidos de outros sistemas, por evento_id, para o consumo ser idempotente. RLS sem policy de proposito: so service_role (edge eventos-inbox) escreve. | 9 colunas | migration |
| `evento_inbox_erros` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `evento_publicacao_falha` | Evento publicado que nao achou destino ativo (motivo sem_destino) ou falhou ao ser enfileirado. RLS sem policy de proposito: so service_role; a contagem aparece na coluna sem_destino de evento_fila_saude e no painel Fila de eventos. | 11 colunas | migration |
| `exchange_rates` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `financial_audit_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `fiscal_documents` | _(sem COMMENT ON TABLE — significado não documentado)_ | 28 colunas | migration |
| `fiscal_events` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `fk_tenant_zero_movidas` | Registro de auditoria das linhas tiradas do tenant zero por migration (tabela, id, tenant_destino, migration). RLS sem policy de proposito: so service_role; e historico de migration, nao dado de uso. | 5 colunas | migration |
| `fornecedor_categorias` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `fornecedor_homologacao` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `fornecedor_homologacao_checklist` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | types.ts |
| `fornecedor_usuarios` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `fornecedores` | _(sem COMMENT ON TABLE — significado não documentado)_ | 35 colunas | migration |
| `geo_access_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | types.ts |
| `geo_settings` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `health_scan_runs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `historico_compras` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `integration_outbox` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `ip_whitelist` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `licitacao_lances` | Real-time bidding for reverse auctions. | 6 colunas | migration |
| `licitacao_propostas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 19 colunas | migration |
| `licitacoes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 27 colunas | migration |
| `login_attempts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `mfa_settings` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `mistas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 3 colunas | migration |
| `negotiation_analyses` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `net.http_post_enviados` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `notification_preferences` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `notifications` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `order_contracts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `organizations` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `outbox` | Evento publicado pelo barramento promo-tarefas, por evento_id, com chave_unica para a publicacao ser idempotente. RLS sem policy de proposito: so service_role (edge eventos-publicador e eventos-despachante); o admin ve a fila pelas RPCs admin_fila_eventos_*. | 8 colunas | migration |
| `outbox_entregas` | Uma linha por (evento, destino) com status, tentativas e ultimo erro: e a fila que a edge eventos-despachante drena. RLS sem policy de proposito: so service_role; admin ve e reenfileira pelas RPCs admin_fila_eventos_*. | 8 colunas | migration |
| `pagamentos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 31 colunas | migration |
| `password_reset_requests` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `payment_history` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `pedido_itens` | _(sem COMMENT ON TABLE — significado não documentado)_ | 19 colunas | migration |
| `pedido_ocorrencias` | Ocorrencia de fornecedor aberta pelo Estoki numa OC do Supply (divergencia/reprovacao). Enquanto houver linha com resolvida_em IS NULL a parcela triagem_aprovada da OC fica retida (RN-34). | 20 colunas | migration |
| `pedidos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 34 colunas | migration |
| `pedidos_de_cotacao` | Pedido de custo de item fora do catalogo, vindo do Gifts. Uma linha por revisao (E709). | 21 colunas | migration |
| `penalty_escalation_config` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `permissions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `produto_fornecedores` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `produto_personalizacoes` | Copia das tecnicas de personalizacao disponiveis por produto. Fonte: print_area_techniques + tabela_preco_gravacao_oficial do Promo Gifts V4. | 18 colunas | migration |
| `produtos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 29 colunas | migration |
| `profiles` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `punchout_catalogs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `punchout_sessions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `push_subscriptions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `qualification_history` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | types.ts |
| `qualification_requirements` | Catalogo de requisitos de qualificacao de fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio. | 11 colunas | migration |
| `query_telemetry` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `rate_limit_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `receiving_checklists` | _(sem COMMENT ON TABLE — significado não documentado)_ | 19 colunas | migration |
| `regras` | _(sem COMMENT ON TABLE — significado não documentado)_ | 2 colunas | migration |
| `regras_tarefa` | _(sem COMMENT ON TABLE — significado não documentado)_ | 28 colunas | migration |
| `repurchase_suggestions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `role_permissions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `saved_filters` | Filtros salvos por usuários para diferentes entidades | 8 colunas | migration |
| `savings_tracker` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `scim_provisioning_log` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `secret_rotation_schedule` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `security_definer_baseline` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `security_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `sessoes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 2 colunas | migration |
| `signature_records` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `signature_requests` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `sla_config` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | types.ts |
| `solicitacoes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 45 colunas | migration |
| `sourcing_awards` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `sourcing_event_criteria` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `sourcing_event_lots` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `sourcing_event_questions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `sourcing_events` | _(sem COMMENT ON TABLE — significado não documentado)_ | 21 colunas | migration |
| `sourcing_invitations` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `sourcing_pipeline` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `sourcing_projects` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `sourcing_response_answers` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `sourcing_response_items` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `sourcing_responses` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | migration |
| `spend_forecasts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `spot_api_sync_log` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `spot_customization_options` | _(sem COMMENT ON TABLE — significado não documentado)_ | 18 colunas | migration |
| `spot_estoque` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `spot_pedidos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 18 colunas | migration |
| `spot_produtos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `spot_sessions` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `spot_skus` | _(sem COMMENT ON TABLE — significado não documentado)_ | 19 colunas | migration |
| `sso_configurations` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `stale_alert_tolerancia` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | types.ts |
| `storage.objects` | _(sem COMMENT ON TABLE — significado não documentado)_ | 2 colunas | migration |
| `stub_curlopts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 2 colunas | migration |
| `stub_http_chamadas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `supabase_migrations.schema_migrations` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `supplier_bonifications` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `supplier_documents` | Documentos de qualificacao enviados pelo fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio. | 17 colunas | migration |
| `supplier_qualification_scores` | Nota consolidada de qualificacao do fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio. | 19 colunas | migration |
| `system_alerts` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `table_size_snapshots` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `tarefa_anexos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `tarefa_carteira` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `tarefa_checklist` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `tarefa_colunas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `tarefa_comentarios` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `tarefa_config` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `tarefa_eventos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `tarefa_feriados` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `tarefa_ferias` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `tarefa_inbox` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `tarefa_modelos_aviso` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `tarefa_motivos_cancelamento` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `tarefa_papeis_vagos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `tarefa_quadros` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `tarefa_robo_execucoes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `tarefa_robo_passos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `tarefa_robo_versoes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `tarefa_robos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `tarefa_rodizio_posicao` | _(sem COMMENT ON TABLE — significado não documentado)_ | 3 colunas | migration |
| `tarefa_times_dp` | _(sem COMMENT ON TABLE — significado não documentado)_ | 3 colunas | migration |
| `tarefas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 50 colunas | migration |
| `telemetry_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `telemetry_logs_202605` | _(sem COMMENT ON TABLE — significado não documentado)_ | 0 colunas | migration |
| `telemetry_logs_202606` | _(sem COMMENT ON TABLE — significado não documentado)_ | 0 colunas | migration |
| `telemetry_logs_202607` | _(sem COMMENT ON TABLE — significado não documentado)_ | 0 colunas | migration |
| `telemetry_logs_202608` | _(sem COMMENT ON TABLE — significado não documentado)_ | 0 colunas | migration |
| `telemetry_logs_202609` | _(sem COMMENT ON TABLE — significado não documentado)_ | 0 colunas | migration |
| `telemetry_logs_legacy_20260712` | _(sem COMMENT ON TABLE — significado não documentado)_ | 0 colunas | migration |
| `temp_file_snapshots` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `tenants` | _(sem COMMENT ON TABLE — significado não documentado)_ | 21 colunas | migration |
| `travas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 3 colunas | migration |
| `unspsc_codes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `user_filter_preferences` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `user_organizations` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `user_roles` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `user_tenants` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `user_tour_preferences` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `vault.secrets` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `vinculo_usuario_tenant` | _(sem COMMENT ON TABLE — significado não documentado)_ | 2 colunas | migration |
| `wal_rate_snapshots` | SEM PRODUTOR desde 10/12/2026: scan_wal_generation_rate() foi dropada na migration 20261210020500 (abria alerta a cada chamada, sem dedupe). Tabela em 0 linhas; o cron cleanup-wal-rate-snapshots-daily roda sobre tabela vazia. Nao recrie o scanner sem guarda de repeticao. | 6 colunas | migration |
| `webauthn_challenges` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `webauthn_credentials` | _(sem COMMENT ON TABLE — significado não documentado)_ | 12 colunas | migration |
| `webhook_events` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `workflow_approvals` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `workflow_audit_log` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `workflow_dlq` | _(sem COMMENT ON TABLE — significado não documentado)_ | 13 colunas | types.ts |
| `workflow_edges` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `workflow_instances` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `workflow_logs` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `workflow_nodes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `workflow_sod_rules` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `workflow_tasks` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `workflow_templates` | _(sem COMMENT ON TABLE — significado não documentado)_ | 10 colunas | migration |
| `workflows` | _(sem COMMENT ON TABLE — significado não documentado)_ | 2 colunas | migration |
| `xbz_api_cache` | Cache de resposta da API da XBZ por chave, para nao repetir chamada dentro da janela. RLS sem policy de proposito: so service_role (edge xbz). | 6 colunas | migration |
| `xbz_carrinho_log` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `xbz_cores` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `xbz_credentials` | _(sem COMMENT ON TABLE — significado não documentado)_ | 18 colunas | migration |
| `xbz_pedido_status_history` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `xbz_pedidos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 34 colunas | migration |
| `xbz_produto_fiscal` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `xbz_produtos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 20 colunas | migration |
| `zz_prova_sem_pk_20261206` | _(sem COMMENT ON TABLE — significado não documentado)_ | 1 colunas | migration |
| `audit_action_type` (enum) | create, update, delete |  | banco |
| `audit_entity_type` (enum) | solicitacao, cotacao, pedido, pagamento, fornecedor, usuario, configuracao, relatorio |  | banco |
| `app_role` (enum) | admin, coordinator, buyer, finance, viewer |  | banco |
| `sourcing_type` (enum) | rfi, rfp, rfq, auction |  | banco |
| `sourcing_status` (enum) | draft, published, in_progress, evaluation, awarded, cancelled |  | banco |
| `invitation_status` (enum) | pending, viewed, declined, submitted, expired |  | banco |
| `question_type` (enum) | text, number, single_choice, multi_choice, file, date |  | banco |
| `bid_status` (enum) | valid, rejected, withdrawn, winning |  | banco |
| `audit_event_type` (enum) | create, update, delete, approve, reject, auth, security, export |  | banco |
| `tenant_status` (enum) | active, suspended, trial, churned |  | banco |
| `sourcing_project_status` (enum) | backlog, planning, execution, negotiation, implementation, completed, cancelled |  | banco |
| `saving_type` (enum) | negotiated, avoidance, process, specification |  | banco |
| `workflow_node_type` (enum) | start, end, approval, condition, action, delay |  | banco |
| `workflow_status` (enum) | pending, running, completed, failed, cancelled |  | banco |
| `tipo_produto_enum` (enum) | importado, fabricado, personalizado |  | banco |
| `status_producao_enum` (enum) | pendente, primeira_peca, em_producao, personalizando, concluido |  | banco |
| `log_level` (enum) | info, warn, error, debug |  | banco |
| `regime_tributario` (enum) | simples_nacional, lucro_presumido, lucro_real, mei |  | banco |
| `GravidadeDrift` (TS) | ok \| medio \| alto |  | `src/components/auditoria/securityDefinerDrift.ts` |
| `Nivel` (TS) | ok \| atencao \| critico |  | `src/components/compras/prazoAceiteFornecedor.ts` |
| `KpiColor` (TS) | emerald \| orange \| blue \| purple \| green \| cyan \| red \| indigo \| teal \| violet \| fuchsia |  | `src/components/compras/enhanced-kpi/EnhancedKpiHelpers.tsx` |
| `SortOption` (TS) | prazo \| valor \| data |  | `src/components/compras/pending-approvals/pendingApprovalsData.ts` |
| `FilterStatus` (TS) | all \| urgente \| escalado \| normal |  | `src/components/compras/pending-approvals/pendingApprovalsData.ts` |
| `SlaPeriod` (TS) | 3m \| 6m \| 12m |  | `src/components/compras/sla-analysis/useSupplierSlaData.ts` |
| `SituacaoDoValor` (TS) | igual \| a_menor \| a_maior |  | `src/components/pedidos/diferencaDoComprovante.ts` |
| `RolePermissionRole` (TS) | admin \| buyer \| coordinator \| finance \| viewer |  | `src/components/security/permissionChanges.ts` |
| `BucketVencimento` (TS) | vencido \| vence_1d \| vence_7d \| vence_30d \| ok \| sem_prazo |  | `src/components/security/secretRotation.ts` |
| `CelebrationType` (TS) | success \| achievement \| milestone \| streak \| level-up \| purchase \| savings \| record \| first-time |  | `src/components/ui/celebration-particles.tsx` |
| `StatusType` (TS) | pending \| processing \| approved \| completed \| cancelled \| error \| warning \| info \| draft \| active \| inactive \| success \| neutral |  | `src/components/ui/indicators/StatusIndicator.tsx` |
| `PapelAprovadorCompra` (TS) | assistente \| coordenador_compras \| diretor |  | `src/features/aprovacoes/alcadaSolicitacao.ts` |
| `MotivoDaAlcada` (TS) | ate_limite_auto_aprovacao \| evento_ate_limite \| pedido_repetido_preco_estavel \| faixa_assistente_e_coordenador \| faixa_coordenador \| faixa_coordenador_e_diretor \| acima_do_limite_do_diretor |  | `src/features/aprovacoes/alcadaSolicitacao.ts` |
| `DecisaoSolicitacao` (TS) | aprovada \| rejeitada |  | `src/features/aprovacoes/decidirSolicitacao.ts` |
| `AppRole` (TS) | admin \| diretor \| coordinator \| assistente \| buyer \| finance \| viewer \| supplier |  | `src/features/auth/types/authRoles.ts` |
| `TIPOS_COMERCIAIS_DB` (TS) | 'comercial', 'servico_gravacao' |  | `src/features/cotacoes/hooks/useCotacoesComerciais.ts` |
| `SearchCategory` (TS) | all \| pages \| solicitacoes \| pedidos \| fornecedores \| pagamentos \| contratos |  | `src/features/layout/components/search/searchConfig.ts` |
| `TransitionName` (TS) | fade \| slide-left \| slide-right \| slide-up \| slide-down \| zoom-in \| zoom-out \| flip-x \| flip-y \| parallax \| blur-scale \| none |  | `src/features/layout/transitions/presets.ts` |
| `StatusEtapaAprovacao` (TS) | concluida \| atual \| pendente \| rejeitada \| pulada |  | `src/features/solicitacoes/fluxoAprovacao.ts` |
| `GrupoProducao` (TS) | pronta_entrega_liso \| fabricado_liso \| fabricado_personalizado \| gravacao_externa |  | `src/features/solicitacoes/hooks/useSolicitacoes.ts` |
| `TipoDePergunta` (TS) | text \| number \| single_choice \| multi_choice \| file \| date |  | `src/features/sourcing/questionario.ts` |
| `SEVERIDADES_QUE_EXIGEM_ACAO` (TS) | 'EMERGENCY', 'CRITICAL', 'HIGH' |  | `src/hooks/criticalAlertsSeverity.ts` |
| `KRALJIC_QUERY_KEY` (TS) | 'kraljic-matrix-data' |  | `src/hooks/useCategoryStrategies.ts` |
| `CATEGORIAS_ATIVAS_QUERY_KEY` (TS) | 'categorias-ativas' |  | `src/hooks/useCategoryStrategies.ts` |
| `EnvioComprovante` (TS) | aguardando_arquivo \| pendente_envio \| enviado |  | `src/hooks/useComprovantesFornecedor.ts` |
| `FeedbackType` (TS) | success \| error \| warning \| info \| notification \| click \| approval \| rejection |  | `src/hooks/useFeedback.ts` |
| `TipoColeta` (TS) | interna \| externa |  | `src/hooks/useLiberarColeta.ts` |
| `DESFECHOS` (TS) | { valor: 'reposicao', rotulo: 'Fornecedor vai repor' }, { valor: 'abatimento', rotulo: 'Ficamos com desconto', desconta: true }, { valor: 'conserto_cobrado', rotulo: 'Consertamos e cobramos', desconta: true }, { valor: 'devolucao', rotulo: 'Peça devolvida' }, { valor: 'aceito_sem_ajuste', rotulo: 'A … |  | `src/hooks/usePedidoOcorrencias.ts` |
| `STATUS_COTACAO_PENDENTE` (TS) | 'pendente', 'analisando' |  | `src/hooks/useSidebarBadges.ts` |
| `SOURCING_PROJECTS_KEY` (TS) | 'sourcing-projects' |  | `src/hooks/useSourcingPipeline.ts` |
| `SAVINGS_TRACKER_KEY` (TS) | 'savings-tracker' |  | `src/hooks/useSourcingPipeline.ts` |
| `WorkflowDLQOperationType` (TS) | create_workflow \| approve_step \| reject_step \| escalate |  | `src/hooks/useWorkflowDLQ.ts` |
| `DeliveryEventType` (TS) | delivery \| pickup \| partial |  | `src/lib/deliveryType.ts` |
| `ESTADOS_ACEITE` (TS) | "aceito", "parcial", "recusado", "avariado" |  | `src/lib/devolucaoAceite.ts` |
| `EventoSeguranca` (TS) | login \| logout |  | `src/lib/eventosSeguranca.ts` |
| `KanbanSlaStatus` (TS) | ok \| warning \| critical |  | `src/lib/kanbanSla.ts` |
| `KraljicQuadrant` (TS) | strategic \| leverage \| bottleneck \| routine |  | `src/lib/kraljic.ts` |
| `RiskLevel` (TS) | low \| medium \| high \| critical |  | `src/lib/kraljic.ts` |
| `SpendImpact` (TS) | low \| medium \| high |  | `src/lib/kraljic.ts` |
| `GatilhoParcela` (TS) | entrada \| triagem_aprovada \| recebimento_conferido \| coleta_liberada |  | `src/lib/pedidoPagamento.ts` |
| `PrioridadePagamento` (TS) | urgente \| diaria |  | `src/lib/pedidoPagamento.ts` |
| `TipoCompra` (TS) | fabricado \| liso \| importadora \| gravacao_externa |  | `src/lib/pedidoPagamento.ts` |
| `STATUS_SO_DO_FINANCEIRO` (TS) | 'aprovado', 'agendado', 'pago', 'parcial' |  | `src/lib/pedidoPagamento.ts` |
| `ProjetoStatus` (TS) | backlog \| planning \| execution \| negotiation \| implementation \| completed \| cancelled |  | `src/lib/sourcingPipeline.ts` |
| `SavingTipo` (TS) | negotiated \| avoidance \| process \| specification |  | `src/lib/sourcingPipeline.ts` |
| `PrivateBucket` (TS) | documentos \| comprovantes \| fiscal-documents |  | `src/lib/storageFiles.ts` |
| `TipoEtapa` (TS) | start \| end \| approval \| condition \| action \| delay |  | `src/lib/workflowEtapas.ts` |
| `SLAStatus` (TS) | atrasado \| critico \| atencao \| no_prazo \| entregue \| sem_prazo |  | `src/pages/acompanhamento/AcompanhamentoHelpers.ts` |
| `EstadoRotina` (TS) | ok \| atencao \| alerta |  | `src/pages/admin/cronHeartbeats.ts` |
| `Nivel` (TS) | ok \| atencao \| critico |  | `src/pages/admin/dbHealthSnapshot.ts` |
| … +70 linhas — lista completa em `context.json` | | | |

## Dados de referência (seed — planos, categorias, perfis fixos)

| Tabela | Colunas | Valores | Origem |
|---|---|---|---|
| `currencies` | `code, name, symbol, decimal_places, is_active` | `('BRL', 'Real Brasileiro', 'R$', 2, true), ('USD', 'US Dollar', '$', 2, true), ('EUR', 'Euro', '€', 2, true) ON CONFLICT DO NOTHING` | `supabase/migrations/20260805100000_promo_supply_v2_seed_and_fixes.sql` |
| `audit_logs` | `id, user_id, user_email, user_name, action_type, entity_type, entity_id, entity_description, old_values, new_values, metadata, tenant_id, created_at` | `(gen_random_uuid(), v_actor, COALESCE(v_actor_email,'system'), 'user_roles_trigger', v_action::public.audit_action_type, 'usuario', v_target::text, format('Role %s: %s', TG_OP, COALESCE(NEW.role::text, OLD.role::text)), v_old, v_new, jsonb_build_object('source','user_roles_audit','op',TG_OP,'target_user_id',v_target,'target_email',v_target_email), COALESCE(v_tenant, gen_random_uuid()), now()) ON C …` | `supabase/migrations/20260805100000_promo_supply_v2_seed_and_fixes.sql` |
| `tenants` | `id, slug, name, status, plan, organization_id, default_currency, default_locale, created_at, updated_at` | `(gen_random_uuid(), 'promo-supply', 'Promo Supply', 'active', 'standard', v_org_id, 'BRL', 'pt-BR', now(), now()) ON CONFLICT (slug) DO UPDATE SET updated_at = now(), organization_id = EXCLUDED.organization_id RETURNING id INTO v_tenant_id` | `supabase/migrations/20260805100000_promo_supply_v2_seed_and_fixes.sql` |
| `user_tenants` | `user_id, tenant_id, role, is_default, joined_at` | `('fceb0729-82a2-458b-adb7-4c9716dc8801', v_tenant_id, 'admin', true, now()) ON CONFLICT (user_id, tenant_id) DO UPDATE SET is_default = true, role = 'admin'` | `supabase/migrations/20260805100000_promo_supply_v2_seed_and_fixes.sql` |
| `user_tenants` | `user_id, tenant_id, role, is_default, joined_at` | `('0da266d8-e1cf-40ac-9d69-265c46e67336', v_tenant_id, 'admin', true, now()) ON CONFLICT (user_id, tenant_id) DO UPDATE SET is_default = true, role = 'admin'` | `supabase/migrations/20260805100000_promo_supply_v2_seed_and_fixes.sql` |
| `user_tenants` | `user_id, tenant_id, role, is_default, joined_at` | `('2fafbb50-8ef0-4bf8-beed-e9952983e0e7', v_tenant_id, 'admin', true, now()) ON CONFLICT (user_id, tenant_id) DO UPDATE SET is_default = true, role = 'admin'` | `supabase/migrations/20260805100000_promo_supply_v2_seed_and_fixes.sql` |
| `user_tenants` | `user_id, tenant_id, role, is_default, joined_at` | `('b1255ee0-9637-4d52-a9b5-ab351d292ceb', v_tenant_id, 'admin', true, now()) ON CONFLICT (user_id, tenant_id) DO UPDATE SET is_default = true, role = 'admin'` | `supabase/migrations/20260805100000_promo_supply_v2_seed_and_fixes.sql` |
| `profiles` | `id, user_id, full_name, email, tenant_id, current_organization_id, preferred_locale, created_at, updated_at` | `(gen_random_uuid(), 'fceb0729-82a2-458b-adb7-4c9716dc8801', 'Administrador', 'adm01@promobrindes.com.br', v_tenant_id, v_org_id, 'pt-BR', now(), now()) ON CONFLICT (user_id) DO UPDATE SET tenant_id = v_tenant_id, current_organization_id = v_org_id, full_name = EXCLUDED.full_name, email = EXCLUDED.email, updated_at = now()` | `supabase/migrations/20260805100000_promo_supply_v2_seed_and_fixes.sql` |
| `profiles` | `id, user_id, full_name, email, tenant_id, current_organization_id, preferred_locale, created_at, updated_at` | `(gen_random_uuid(), '0da266d8-e1cf-40ac-9d69-265c46e67336', 'TI 02', 'ti02.promobrindes@gmail.com', v_tenant_id, v_org_id, 'pt-BR', now(), now()) ON CONFLICT (user_id) DO UPDATE SET tenant_id = v_tenant_id, current_organization_id = v_org_id, full_name = EXCLUDED.full_name, email = EXCLUDED.email, updated_at = now()` | `supabase/migrations/20260805100000_promo_supply_v2_seed_and_fixes.sql` |
| `profiles` | `id, user_id, full_name, email, tenant_id, current_organization_id, preferred_locale, created_at, updated_at` | `(gen_random_uuid(), '2fafbb50-8ef0-4bf8-beed-e9952983e0e7', 'TI', 'ti@promobrindes.com.br', v_tenant_id, v_org_id, 'pt-BR', now(), now()) ON CONFLICT (user_id) DO UPDATE SET tenant_id = v_tenant_id, current_organization_id = v_org_id, full_name = EXCLUDED.full_name, email = EXCLUDED.email, updated_at = now()` | `supabase/migrations/20260805100000_promo_supply_v2_seed_and_fixes.sql` |
| `devolucoes` | `numero, pedido_id, fornecedor_id, solicitante_id, status, tipo, motivo, motivo_detalhe, valor_total, resolucao, observacoes` | `( 'DEV-' \|\| to_char(now(), 'YYYYMMDDHH24MISS') \|\| '-A', v_pedido_a, v_forn_a, v_solicitante, 'solicitada', 'devolucao', 'defeito', 'Produto apresentou defeito de fábrica na primeira utilização.', 1250.00, 'credito', '[SEED] devolução em análise pela equipe de qualidade' ) RETURNING id INTO v_dev_id_1` | `supabase/migrations/20260806180000_seed_devolucoes_creditos.sql` |
| `devolucoes` | `numero, pedido_id, fornecedor_id, solicitante_id, status, tipo, motivo, motivo_detalhe, valor_total, resolucao, observacoes, data_aprovacao, data_envio, codigo_rastreamento, transportadora` | `( 'DEV-' \|\| to_char(now(), 'YYYYMMDDHH24MISS') \|\| '-B', v_pedido_b, v_forn_b, v_solicitante, 'em_transito', 'troca', 'troca', 'Cliente solicitou troca por modelo diferente.', 480.50, 'reposicao', '[SEED] devolução em trânsito para fornecedor', now() - interval '5 days', now() - interval '2 days', 'BR' \|\| (random() * 1e10)::bigint::text, 'Correios' ) RETURNING id INTO v_dev_id_2` | `supabase/migrations/20260806180000_seed_devolucoes_creditos.sql` |
| `devolucoes` | `numero, pedido_id, fornecedor_id, solicitante_id, status, tipo, motivo, motivo_detalhe, valor_total, resolucao, observacoes, data_aprovacao, data_envio, data_recebimento_fornecedor` | `( 'DEV-' \|\| to_char(now(), 'YYYYMMDDHH24MISS') \|\| '-C', v_pedido_a, v_forn_a, v_solicitante, 'credito_emitido', 'garantia', 'garantia', 'Garantia acionada dentro do prazo de 90 dias.', 2750.75, 'credito', '[SEED] crédito emitido pelo fornecedor', now() - interval '20 days', now() - interval '15 days', now() - interval '7 days' ) RETURNING id INTO v_dev_id_3` | `supabase/migrations/20260806180000_seed_devolucoes_creditos.sql` |
| `creditos_fornecedor` | `fornecedor_id, devolucao_id, tipo, valor, valor_utilizado, saldo, status, descricao, data_emissao` | `( v_forn_a, v_dev_id_3, 'credito_devolucao', 2750.75, 0, 2750.75, 'ativo', '[SEED] crédito gerado automaticamente para devolução concluída', now() - interval '7 days' )` | `supabase/migrations/20260806180000_seed_devolucoes_creditos.sql` |
| `permissions` | `name, description, module, action` | `('solicitacoes.view', 'Visualizar solicitações', 'solicitacoes', 'view'), ('solicitacoes.create', 'Criar solicitações', 'solicitacoes', 'create'), ('solicitacoes.edit', 'Editar solicitações', 'solicitacoes', 'edit'), ('solicitacoes.delete', 'Excluir solicitações', 'solicitacoes', 'delete'), ('solicitacoes.approve', 'Aprovar solicitações', 'solicitacoes', 'approve'), ('cotacoes.view', 'Visualizar c …` | `supabase/migrations/20261123090000_seed_permissions_e_role_permissions.sql` |

## Auditoria de consistência (código × schema) — trate como NÃO VERIFICADO

> `status`: inclui estados só de UI/realtime (ex.: `uploading`, `SUBSCRIBED`) que nunca vão ao banco — confira o arquivo antes de concluir que falta valor no enum.

| Tipo | Problema | Onde |
|---|---|---|
| status | valor `ADULTERADO` para `situacao` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/auditoria/AuditIntegrityPanel.tsx` |
| status | valor `liberado` para `situacao` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/pedidos/TriagemRecebimentoCard.tsx` |
| status | valor `retido` para `situacao` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/pedidos/TriagemRecebimentoCard.tsx` |
| status | valor `fluxo_aberto` para `situacao` usado no código não existe em nenhum enum do banco/TS | `compara:src/features/solicitacoes/hooks/useSolicitacoes.ts`<br>`compara:src/pages/kanban/KanbanWorkflow.tsx`<br>`escreve:src/features/aprovacoes/decidirSolicitacao.ts` |
| status | valor `sem_permissao` para `situacao` usado no código não existe em nenhum enum do banco/TS | `compara:src/features/solicitacoes/hooks/useSolicitacoes.ts`<br>`compara:src/pages/kanban/KanbanWorkflow.tsx`<br>`escreve:src/features/aprovacoes/decidirSolicitacao.ts` |
| status | valor `decidida` para `situacao` usado no código não existe em nenhum enum do banco/TS | `compara:src/features/solicitacoes/hooks/useSolicitacoes.ts`<br>`escreve:src/features/aprovacoes/decidirSolicitacao.ts` |
| status | valor `atualizado` para `situacao` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/documentos/DocumentosFiscais.tsx`<br>`escreve:src/pages/documentos/persistenciaFiscal.ts` |
| status | valor `ignorado` para `situacao` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/documentos/DocumentosFiscais.tsx`<br>`escreve:src/pages/documentos/persistenciaFiscal.ts` |
| status | valor `NON_COMPLIANT` para `overall_status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/auditoria/RlsCompliancePanel.tsx` |
| status | valor `COMPLIANT` para `overall_status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/services/rlsAuditService.ts` |
| status | valor `encontrado` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/BuscaAutomatica.tsx`<br>`escreve:src/components/compras/BuscaAutomatica.tsx`<br>`escreve:src/pages/cotacao/cotacaoHelpers.ts` |
| status | valor `idle` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/BuscaAutomatica.tsx`<br>`escreve:src/components/compras/BuscaAutomatica.tsx` |
| status | valor `searching` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/BuscaAutomatica.tsx` |
| status | valor `buscando` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/BuscaAutomatica.tsx` |
| status | valor `waived` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/ContractDetailsModal.tsx` |
| status | valor `delayed` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/DeliveryCalendar.tsx`<br>`compara:src/components/compras/delivery-calendar/deliveryCalendarHelpers.ts` |
| status | valor `in_transit` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/DeliveryCalendar.tsx`<br>`compara:src/components/compras/delivery-calendar/deliveryCalendarHelpers.ts` |
| status | valor `PARCIAL` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/KanbanBoard.tsx` |
| status | valor `em_cotacao` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/NovaSolicitacaoModal.tsx`<br>`compara:src/pages/solicitacoes/Solicitacoes.tsx`<br>`filtra:src/pages/negociacao-ia/NegociacaoIA.tsx` |
| status | valor `overdue` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/PendingApprovalsList.tsx`<br>`escreve:src/components/compras/pending-approvals/pendingApprovalsData.ts` |
| status | valor `recebido` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/PurchaseClimateWidget.tsx`<br>`compara:src/components/compras/delivery-calendar/deliveryCalendarHelpers.ts` |
| status | valor `ENTREGUE` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/SolicitacaoCard.tsx`<br>`compara:src/components/compras/SolicitacaoKanban.tsx` |
| status | valor `EM_COTACAO` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/SolicitacaoCard.tsx` |
| status | valor `FORNECEDOR_SELECIONADO` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/SolicitacaoCard.tsx` |
| status | valor `AGUARDANDO_COTACAO` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/SolicitacaoCard.tsx`<br>`escreve:src/types/legacyTypes.ts` |
| status | valor `Otimizado` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/SourcingHistoryConsole.tsx`<br>`escreve:src/lib/sourcingAnalytics.ts` |
| status | valor `Critico` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/SourcingHistoryConsole.tsx` |
| status | valor `upcoming` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/StatusTimeline.tsx`<br>`escreve:src/components/compras/StatusTimeline.tsx` |
| status | valor `current` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/StatusTimeline.tsx`<br>`compara:src/components/ui/indicators/StepAndHealth.tsx` |
| status | valor `applied` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/contract/ContractPenaltiesTab.tsx`<br>`compara:src/components/compras/contract/contractPenaltyActions.ts`<br>`compara:supabase/functions/generate-contract-pdf/index.ts`<br>`escreve:src/components/compras/contract/contractPenaltyActions.ts` |
| status | valor `contested` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/contract/contractPenaltyActions.ts` |
| status | valor `scheduled` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/delivery-calendar/deliveryCalendarHelpers.ts`<br>`escreve:src/components/compras/delivery-calendar/deliveryCalendarHelpers.ts` |
| status | valor `skipped` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/settings/TourSettingsPanel.tsx`<br>`compara:src/features/solicitacoes/fluxoAprovacao.ts`<br>`compara:src/hooks/useApprovalWorkflow.ts`<br>`compara:src/pages/admin/DependencyHealth.tsx` |
| status | valor `online` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/ui/indicators/MiscIndicators.tsx`<br>`escreve:src/components/ui/indicators/MiscIndicators.tsx` |
| status | valor `connecting` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/ui/indicators/MiscIndicators.tsx` |
| status | valor `expirada` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/features/cotacoes/hooks/useCotacoes.ts`<br>`compara:src/pages/cotacao/Cotacao.tsx`<br>`escreve:supabase/functions/check-expiry-alerts/index.ts` |
| status | valor `read` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/features/layout/components/chat/MessageBubble.tsx`<br>`escreve:src/features/layout/components/SupplierChat.tsx` |
| status | valor `SUBSCRIBED` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/features/layout/components/SupplierChat.tsx` |
| status | valor `sent` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/admin/FiscalDashboard.tsx`<br>`compara:src/pages/documentos/DocumentosFiscais.tsx`<br>`escreve:src/features/layout/components/chat/ChatArea.tsx`<br>`escreve:src/features/layout/components/chat/MessageBubble.tsx` |
| status | valor `rejeitado` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/features/solicitacoes/fluxoAprovacao.ts` |
| status | valor `todas` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/features/solicitacoes/hooks/useSolicitacoes.ts` |
| status | valor `solicitada` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/hooks/useDevolucoes.ts`<br>`escreve:src/pages/devolucoes/DevolucoesModals.tsx` |
| status | valor `credito_emitido` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/useDevolucoes.ts`<br>`escreve:src/pages/devolucoes/DevolucoesModals.tsx` |
| status | valor `vencedora` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/hooks/useLicitacoes.ts` |
| status | valor `homologada` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/useLicitacoes.ts`<br>`compara:src/pages/licitacoes/LicitacaoDetailDialog.tsx`<br>`compara:src/pages/licitacoes/Licitacoes.tsx`<br>`escreve:src/hooks/useLicitacoes.ts` |
| status | valor `verified` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/useMFA.ts` |
| status | valor `returned` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/usePurchaseHistory.ts` |
| status | valor `descartada` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/hooks/useWorkflowDLQ.ts` |
| status | valor `utilizado` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/lib/creditoFornecedor.ts` |
| status | valor `recebida_fornecedor` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/lib/devolucaoAceite.ts`<br>`escreve:src/pages/devolucoes/DevolucoesModals.tsx` |
| status | valor `EM_TRANSITO` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/acompanhamento/Acompanhamento.tsx` |
| status | valor `sucess` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/acompanhamento/Acompanhamento.tsx` |
| status | valor `empty` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/admin/DependencyHealth.tsx`<br>`escreve:src/pages/admin/DependencyHealth.tsx`<br>`escreve:supabase/functions/dependency-health/index.ts` |
| status | valor `queued` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/admin/DependencyHealth.tsx`<br>`escreve:supabase/functions/dependency-health/index.ts` |
| status | valor `morto` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/admin/FilaEventosPanel.tsx`<br>`compara:supabase/functions/_shared/promo-tarefas/eventos.ts` |
| status | valor `authorized` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/admin/FiscalDashboard.tsx` |
| status | valor `denied` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/admin/FiscalDashboard.tsx` |
| status | valor `suppressed_dedup` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/admin/HealthDashboard.tsx`<br>`escreve:supabase/functions/alert-dispatcher/index.ts` |
| status | valor `auto_resolved` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/admin/HealthDashboard.tsx` |
| status | valor `string` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/catalogo-xbz/xbzEspelho.ts` |
| status | valor `reposicao_enviada` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/pages/devolucoes/DevolucoesModals.tsx` |
| status | valor `matched` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/documentos/DocumentosFiscais.tsx`<br>`escreve:src/pages/documentos/conciliacaoFiscal.ts` |
| status | valor `validada` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/documentos/DocumentosFiscais.tsx`<br>`escreve:src/pages/documentos/RevisaoDocumentoFiscalDialog.tsx` |
| status | valor `unmatched` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/pages/documentos/conciliacaoFiscal.ts` |
| status | valor `em_andamento` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/licitacoes/LicitacaoDetailDialog.tsx`<br>`escreve:src/pages/gerar-ordem/GerarOrdem.tsx`<br>`escreve:src/pages/licitacoes/LicitacaoDetailDialog.tsx` |
| status | valor `publicada` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/licitacoes/LicitacaoDetailDialog.tsx`<br>`escreve:src/pages/licitacoes/LicitacaoDetailDialog.tsx` |
| status | valor `rascunho` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/licitacoes/LicitacaoDetailDialog.tsx`<br>`escreve:supabase/functions/punchout-receive/solicitation.ts` |
| status | valor `Status` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/pages/pagamentos/trilhaFinanceira.ts` |
| status | valor `ja_tem_senha` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/portal/PortalEntrar.tsx`<br>`escreve:supabase/functions/portal-fornecedor-convite/acoes.ts` |
| status | valor `sugerido` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/pages/recompra/RecompraInteligente.tsx`<br>`filtra:src/pages/recompra/RecompraInteligente.tsx` |
| status | valor `descartado` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/pages/recompra/RecompraInteligente.tsx` |
| status | valor `link` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/pages/sourcing/AcessoPortalCard.tsx`<br>`escreve:supabase/functions/portal-fornecedor-convite/acoes.ts`<br>`escreve:supabase/functions/portal-fornecedor-convite/index.ts` |
| status | valor `ja_tem_acesso` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/sourcing/AcessoPortalCard.tsx`<br>`escreve:supabase/functions/portal-fornecedor-convite/acoes.ts`<br>`escreve:supabase/functions/portal-fornecedor-convite/index.ts` |
| status | valor `PENDENTE` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/types/legacyTypes.ts` |
| status | valor `revogado` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/portal-fornecedor-convite/acoes.ts`<br>`escreve:supabase/functions/portal-fornecedor-convite/index.ts` |
| status | valor `attempt` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/spot-api/index.ts` |
| status | valor `quota_blocked` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/spot-api/index.ts`<br>`filtra:supabase/functions/spot-api/index.ts` |
| status | valor `finalizada` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/migrations/20260512142511_3e8db5bf-b32f-40a8-8fd9-7c7ddecc09de.sql`<br>`compara:supabase/migrations/20261113122251_fix_gatilhos_solicitacao_pagamento_orcamento.sql`<br>`compara:supabase/rollbacks/20261128230000_revert_fix_orcamento_comprometido_utilizado.sql` |
| status | valor `succeeded` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/migrations/20260711183343_43dc2b31-4f1c-4e2d-bea9-1da967fe29e5.sql` |
| status | valor `blocked` para `qualification_status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/compras/scorecard/supplierScorecardData.ts`<br>`compara:src/pages/portal-fornecedor/PortalFornecedor.tsx` |
| status | valor `qualified` para `qualification_status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/qualificacao/QualificacaoFornecedores.tsx` |
| status | valor `disqualified` para `qualification_status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/qualificacao/QualificacaoFornecedores.tsx` |
| status | valor `enroll` para `step` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/security/MFASettings.tsx` |
| status | valor `reconciled` para `reconciliation_status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/useExecutiveDashboardData.ts` |
| status | valor `matched` para `reconciliation_status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/documentos/DocumentosFiscais.tsx` |
| status | valor `unmatched` para `reconciliation_status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/documentos/DocumentosFiscais.tsx` |
| status | valor `open` para `state` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/_shared/circuit_breaker.ts` |
| status | valor `ativos` para `estado` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/admin/usuariosAdmin.ts` |
| status | valor `inativos` para `estado` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/admin/usuariosAdmin.ts` |
| status | valor `carregando` para `estado` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/licitacoes/Licitacoes.tsx`<br>`escreve:src/pages/licitacoes/Licitacoes.tsx` |
| status | valor `succeeded` para `last_status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/admin/dbHealthSnapshot.ts` |
| status | valor `suppressed_dedup` para `dispatch_status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/alert-dispatcher/index.ts` |
| status | valor `dispatch_error` para `sefaz_status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/fiscal-orchestrator/index.ts` |
| status | valor `finalizada` para `v_old_status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/migrations/20260512142511_3e8db5bf-b32f-40a8-8fd9-7c7ddecc09de.sql`<br>`compara:supabase/migrations/20261113122251_fix_gatilhos_solicitacao_pagamento_orcamento.sql`<br>`compara:supabase/rollbacks/20261128230000_revert_fix_orcamento_comprometido_utilizado.sql` |
| status | valor `finalizada` para `v_new_status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/migrations/20260512142511_3e8db5bf-b32f-40a8-8fd9-7c7ddecc09de.sql`<br>`compara:supabase/migrations/20261113122251_fix_gatilhos_solicitacao_pagamento_orcamento.sql`<br>`compara:supabase/rollbacks/20261128230000_revert_fix_orcamento_comprometido_utilizado.sql` |
| coluna | coluna `arquivado_em` usada no código não existe no schema de `solicitacoes` |  |
| coluna | coluna `arquivado_em` usada no código não existe no schema de `pedidos` |  |
| coluna | coluna `action` usada no código não existe no schema de `audit_logs` |  |
| coluna | coluna `actor_id` usada no código não existe no schema de `audit_logs` |  |
| coluna | coluna `resource_id` usada no código não existe no schema de `audit_logs` |  |
| coluna | coluna `resource_type` usada no código não existe no schema de `audit_logs` |  |
| rls | `blocked_countries`: acessada do front (1 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/components/security/BlockedCountriesPanel.tsx` |
| rls | `comprovantes_fornecedor`: acessada do front (1 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/hooks/useComprovantesFornecedor.ts` |
| rls | `evento_inbox_erros`: RLS ligado sem nenhuma política → só service_role acessa |  |
| rls | `exchange_rates`: front faz INSERT mas nenhuma política RLS permite INSERT → vai falhar/retornar vazio para usuários | `src/pages/admin/CambioCotacoes.tsx` |
| rls | `exchange_rates`: front faz UPDATE mas nenhuma política RLS permite UPDATE → vai falhar/retornar vazio para usuários | `src/pages/admin/CambioCotacoes.tsx` |
| rls | `fornecedor_homologacao`: acessada do front (2 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/hooks/useHomologacaoFornecedor.ts`<br>`src/pages/gerar-ordem/GerarOrdem.tsx` |
| rls | `fornecedor_homologacao_checklist`: acessada do front (1 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/hooks/useHomologacaoFornecedor.ts` |
| rls | `fornecedor_usuarios`: RLS ligado sem nenhuma política → só service_role acessa |  |
| rls | `geo_access_logs`: acessada do front (1 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/components/security/GeoAccessLogsPanel.tsx` |
| rls | `integration_outbox`: acessada do front (1 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/pages/admin/FilaEventosPanel.tsx` |
| rls | `qualification_history`: acessada do front (2 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/components/compras/QualificationHistoryTimeline.tsx`<br>`src/hooks/useFornecedores.ts` |
| rls | `qualification_requirements`: acessada do front (1 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/hooks/useSupplierQualification.ts` |
| rls | `sla_config`: acessada do front (1 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/hooks/useSlaConfig.ts` |
| rls | `supplier_documents`: acessada do front (3 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/components/compras/DashboardInsights.tsx`<br>`src/hooks/useFornecedores.ts`<br>`src/hooks/useSupplierQualification.ts` |
| rls | `supplier_qualification_scores`: acessada do front (3 arquivo(s)) e nenhuma migration do repo liga RLS nela — NÃO VERIFICADO, confirme no banco real | `src/components/compras/scorecard/supplierScorecardData.ts`<br>`src/hooks/useSupplierQualification.ts`<br>`src/pages/portal-fornecedor/portalFornecedorData.ts` |
| rpc | RPC `alcada_deve_subir` chamada mas não definida nas migrations/types | `supabase/functions/check-approval-escalations/index.ts` |
| rpc | RPC `xbz_api_write` chamada mas não definida nas migrations/types | `supabase/functions/_shared/xbz_client.ts` |
| dinâmico | 4 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `src/hooks/useOfflineSync.ts` |
| dinâmico | 7 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `src/hooks/useWorkflowDLQ.ts` |
| dinâmico | 3 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/_shared/spot_api.ts` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/check-sla-alerts/index.ts` |
| dinâmico | 4 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/external-db-bridge/index.ts` |
| dinâmico | 2 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/migrate-storage-paths/index.ts` |
| ddl dinâmico | 2 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('DROP POLICY IF EXISTS %I ON public.audit_logs', pol.policyname);` · `EXECUTE format('DROP POLICY IF EXISTS %I ON public.security_logs', pol.policyname);` | `supabase/migrations/20260317222336_b11455d7-3bed-421d-9f68-835d7ef26d66.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('DROP POLICY IF EXISTS %I ON public.rate_limit_logs', pol.policyname);` | `supabase/migrations/20260317225700_89f28570-4d8b-455a-8d44-8c36c454efd3.sql` |
| ddl dinâmico | 5 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE (SELECT string_agg(format('DROP POLICY IF EXISTS %I ON public.approval_rules', policyname), '; ') FROM pg_policies WHERE tablename='approval_rules' AND cmd='SELECT');` · `EXECUTE (SELECT string_agg(format('DROP POLICY IF EXISTS %I ON public.supplier_qualification_scores', policyname), '; ') FROM pg_policies WHERE tablename='supplier_qualification_scores' AND cmd='SELECT');` · `EXECUTE (SELECT string_agg(format('DROP POLICY IF EXISTS %I ON public.receiving_checklists', policyname), '; ') FROM pg_policies WHERE tablename='receiving_checklists' AND cmd='SELECT');` | `supabase/migrations/20260317230002_e7619b9a-5a26-4d44-9023-1d986f965464.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE 'REVOKE EXECUTE ON FUNCTION public.' \|\| quote_ident(func_record.func_name) \|\| '(' \|\| func_record.args \|\| ') FROM PUBLIC';` | `supabase/migrations/20260507194122_b32edeb5-a032-4132-8ee2-1fc234103852.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('ALTER FUNCTION %I.%I(%s) SET search_path = public, pg_temp;', func_record.nspname, func_record.proname, func_record.args);` | `supabase/migrations/20260514211742_3b400e1b-5a7e-4c5b-8326-3f4a7ab9e309.sql` |
| ddl dinâmico | 2 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated;', func_record.oid::regprocedure);` · `EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role;', func_record.oid::regprocedure);` | `supabase/migrations/20260514211800_648e4d06-4b0d-4ca2-b3e3-5c682f7b6079.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format( 'ALTER FUNCTION %I.%I(%s) SET search_path = public, pg_temp', r.nspname, r.proname, r.argtypes );` | `supabase/migrations/20260521142029_security_hardening.sql` |
| ddl dinâmico | 3 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('ALTER FUNCTION %I.%I(%s) SET search_path = public', r.nspname, r.proname, pg_get_function_identity_arguments(r.oid));` · `EXECUTE format('REVOKE ALL ON FUNCTION %I.%I(%s) FROM PUBLIC', r.nspname, r.proname, pg_get_function_identity_arguments(r.oid));` · `EXECUTE format('GRANT EXECUTE ON FUNCTION %I.%I(%s) TO service_role', r.nspname, r.proname, pg_get_function_identity_arguments(r.oid));` | `supabase/migrations/20260529192540_87382966-9b4e-41cf-851a-a359e114d03b.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('ALTER FUNCTION %I.%I(%s) SET search_path = public', r.nspname, r.proname, pg_get_function_identity_arguments(r.oid));` | `supabase/migrations/20260529192650_fc849ba0-cdfa-4a50-8c04-23fcee8f864d.sql` |
| ddl dinâmico | 2 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('ALTER FUNCTION %I.%I(%s) SET search_path = public', r.nspname, r.proname, r.args);` · `EXECUTE format('REVOKE ALL ON FUNCTION %I.%I(%s) FROM PUBLIC', r.nspname, r.proname, r.args);` | `supabase/migrations/20260531123936_21233c39-85c5-494f-bf4e-599e7756bdc9.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format( 'REVOKE EXECUTE ON FUNCTION %I.%I(%s) FROM PUBLIC, anon, authenticated', f.schema_name, f.func_name, f.args );` | `supabase/migrations/20260619194754_f1a59f1a-7413-46ad-86f5-3e325c85da41.sql` |
| ddl dinâmico | 11 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (public.tenant_in_my_group(tenant_id))', pol.policyname, pol.tablename);` · `EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (public.tenant_in_my_group(tenant_id))', pol.policyname, pol.tablename);` · `EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (public.tenant_in_my_group(tenant_id)) WITH CHECK (public.tenant_in_my_group(tenant_id))', pol.policyname, pol.tablename);` | `supabase/migrations/20260619205841_08fc0043-6b1e-4ed9-9c1a-89440df3c816.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format( 'CREATE TABLE IF NOT EXISTS public.%I PARTITION OF public.telemetry_logs FOR VALUES FROM (%L) TO (%L);', part_name, start_date, end_date );` | `supabase/migrations/20260712222930_cd4547af-7aac-44d8-8ac2-48991a40dfbf.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `IF EXISTS ( SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND policyname IN ( 'Authenticated users can … THEN CREATE POLICY "Users can manage own notifications" ON public.notifications FOR ALL TO authenticated US …` | `supabase/migrations/20260719000001_rls_using_true_cleanup.sql` |
| ddl dinâmico | 2 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', s::regprocedure);` · `EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', s::regprocedure);` | `supabase/migrations/20261112171300_secdef_revoga_anon.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format( 'ALTER TABLE public.%I ALTER COLUMN %I TYPE character(3) USING (CASE WHEN %I = %L THEN %L ELSE %I END)::character(3)', r.table_name, r.column_name, r.column_name, 'B', 'BRL', r.column_name);` | `supabase/migrations/20261112222817_moeda_char3_cotacao_pedido.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `execute format( 'create trigger a_fill_tenant_id before insert on public.%I ' 'for each row execute function public.fill_tenant_id_from_profile()', t);` | `supabase/migrations/20261112223246_fill_tenant_id_from_profile.sql` |
| ddl dinâmico | 2 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format( 'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES auth.users(id) ON DELETE %s NOT VALID', r.tabela, v_nome, r.coluna, r.acao );` · `EXECUTE format('ALTER TABLE public.%I VALIDATE CONSTRAINT %I', r.tabela, v_nome);` | `supabase/migrations/20261126164500_fks_aprovador_auth_users.sql` |
| ddl dinâmico | 5 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format( 'CREATE POLICY "admin_read_partition" ON public.%I FOR SELECT TO authenticated ' 'USING (public.has_role(auth.uid(), ''admin''::app_role) AND public.tenant_in_my_group(tenant_id))', t );` · `IF tem_tenant THEN CREATE POLICY "service_role_all_partition" ON public.audit_logs_legacy_20260712 FOR ALL TO service_role USING (true) WITH CHECK (true);` · `IF tem_tenant THEN CREATE POLICY "service_role_all_partition" ON public.telemetry_logs_legacy_20260712 FOR ALL TO service_role USING (true) WITH CHECK (true);` | `supabase/migrations/20261126174500_log_orfas_grants_e_escopo.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT IF EXISTS %I', t, cglobal);` | `supabase/migrations/20261126180000_unicidade_por_tenant.sql` |
| ddl dinâmico | 2 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I', r.tabela, v_nome);` · `EXECUTE format( 'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public.%I(id) ON DELETE RESTRICT%s', r.tabela, v_nome, r.coluna, r.alvo, CASE WHEN v_validada THEN '' ELSE ' NOT VALID' END );` | `supabase/migrations/20261128130000_on_delete_restrict_historico_financeiro.sql` |
| ddl dinâmico | 2 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `IF v_fora = 0 THEN CREATE POLICY "storage_produtos_leitura_publica" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'product-images' AND name LIKE 'products/%');` · `IF v_fora = 0 THEN DROP POLICY IF EXISTS "storage_produtos_leitura_publica" ON storage.objects;` | `supabase/migrations/20261128170500_bucket_product_images_config.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format( 'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING %s WITH CHECK %s;', 'tenant_isolation_' \|\| v_tabela, v_tabela, v_predicado, v_predicado);` | `supabase/migrations/20261128180000_rls_logs_arquivo_tenant.sql` |
| ddl dinâmico | 2 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('alter table public.%I alter column tenant_id drop default', r.table_name);` · `EXECUTE format( 'create trigger %I before insert on public.%I for each row execute function public.fill_tenant_id_from_profile()', v_nome, r.table_name );` | `supabase/migrations/20261128195000_tenant_id_sem_default_invalido.sql` |
| ddl dinâmico | 2 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', v_alvo);` · `EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO postgres, service_role', v_alvo);` | `supabase/migrations/20261205160000_revoga_execute_anon_funcoes_de_trigger.sql` |
| ddl dinâmico | 2 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('DROP TRIGGER IF EXISTS trg_assign_numero_sequencial ON public.%I', alvos[i][1]);` · `EXECUTE format( 'CREATE TRIGGER trg_assign_numero_sequencial BEFORE INSERT ON public.%I ' 'FOR EACH ROW EXECUTE FUNCTION public.assign_numero_sequencial(%L, %L)', alvos[i][1], alvos[i][2], alvos[i][3]);` | `supabase/migrations/20261207290000_numeracao_sequencial_atomica.sql` |
| ddl dinâmico | 2 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I', r.tabela, c.conname);` · `EXECUTE format( 'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public.%I(id) ON DELETE RESTRICT%s', r.tabela, c.conname, r.coluna, r.alvo, CASE WHEN c.convalidated THEN '' ELSE ' NOT VALID' END );` | `supabase/migrations/20261207330000_dossie_compliance_fornecedor_restrict.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `execute format('ALTER TABLE public.%I VALIDATE CONSTRAINT %I', r.tabela, r.conname);` | `supabase/migrations/20261208190000_politica_explicita_em_toda_fk_sem_cascata_cego.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `execute format('alter table public.%I validate constraint %I', r.tabela, r.conname);` | `supabase/migrations/20261208200000_valida_fk_e_resolve_tenant_zero.sql` |
| ddl dinâmico | 2 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', v_fn);` · `EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', v_fn);` | `supabase/migrations/20261213220000_espelhos_sem_execute_para_api.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `execute format('alter table public.tarefa_feriados drop constraint %I', v_pk);` | `supabase/migrations/20261221100000_promo_tarefas_modelo.sql` |
| ddl dinâmico | 2 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `execute format( 'ALTER TABLE public.%I DROP CONSTRAINT %I, ADD CONSTRAINT %I FOREIGN KEY (%s) REFERENCES %s.%I (%s) ON DELETE %s ON UPDATE CASCADE NOT VALID', r.tabela, r.conname, r.conname, r.filho_cols, r.pai_schema, r …` · `execute format('ALTER TABLE public.%I VALIDATE CONSTRAINT %I', r.tabela, r.conname);` | `supabase/migrations/20261221201000_fk_politica_tarefas_e_ocorrencias.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `execute format('revoke truncate on table %s from %I', r.tabela, r.grantee);` | `supabase/migrations/20261231093000_travas_privilegio_truncate_net_auditoria.sql` |
| ddl dinâmico | 3 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `execute format('revoke all on function %s from public, anon, authenticated', r.sig);` · `execute format('grant execute on function %s to service_role', r.sig);` · `execute format('alter function %s set search_path to ''public''', v_fn);` | `supabase/migrations/20261231170000_fecha_acl_espelhos_e_recusa_exposicao.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `execute format('alter table public.pedidos add constraint %I %s', r.nome, r.regra);` | `supabase/migrations/20270109120000_pedidos_valores_nao_negativos.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `execute format('alter table public.tarefa_feriados drop constraint %I', v_pk);` | `supabase/migrations/20270110100000_promo_kit_tarefas_0231.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `execute format('alter table public.tarefa_feriados drop constraint %I', v_pk);` | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I', r.tabela, v_nome);` | `supabase/rollbacks/20261126164500_revert_fks_aprovador_auth_users.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I UNIQUE (%I)', alvos[i][1], alvos[i][3], alvos[i][2]);` | `supabase/rollbacks/20261126180000_revert_unicidade_por_tenant.sql` |
| ddl dinâmico | 2 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I', r.tabela, v_nome);` · `EXECUTE format( 'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public.%I(id) ON DELETE CASCADE', r.tabela, v_nome, r.coluna, r.alvo );` | `supabase/rollbacks/20261128130000_revert_on_delete_restrict_historico_financeiro.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('ALTER TABLE public.spot_pedidos DROP CONSTRAINT %I', v_constraint);` | `supabase/rollbacks/20261128140000_revert_spot_pedidos_tenant.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format( 'alter table public.%I alter column tenant_id set default ''00000000-0000-0000-0000-000000000000''::uuid', r.table_name );` | `supabase/rollbacks/20261128195000_revert_tenant_id_sem_default_invalido.sql` |
| ddl dinâmico | 2 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I', r.tabela, c.conname);` · `EXECUTE format( 'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public.%I(id) ON DELETE CASCADE%s', r.tabela, c.conname, r.coluna, r.alvo, CASE WHEN c.convalidated THEN '' ELSE ' NOT VALID' END );` | `supabase/rollbacks/20261207330000_revert_dossie_compliance_fornecedor_restrict.sql` |
| ddl dinâmico | 2 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `execute format( 'ALTER TABLE public.%I DROP CONSTRAINT %I, ADD CONSTRAINT %I FOREIGN KEY (%s) REFERENCES %s ON DELETE NO ACTION ON UPDATE NO ACTION', r.child_table, r.constraint_name, r.constraint_name, r.cols, r.confrel …` · `execute format( 'ALTER TABLE public.%I DROP CONSTRAINT %I, ADD CONSTRAINT %I FOREIGN KEY (%s) REFERENCES %s ON DELETE NO ACTION ON UPDATE NO ACTION NOT VALID', r.child_table, r.constraint_name, r.constraint_name, r.cols, …` | `supabase/rollbacks/20261208170000_revert_fecha_inventario_secdef_e_fk_pai_raiz.sql` |
| ddl dinâmico | 1 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `execute format( 'ALTER TABLE public.%I DROP CONSTRAINT %I, ADD CONSTRAINT %I FOREIGN KEY (%s) REFERENCES %s (%s) ON DELETE %s ON UPDATE NO ACTION NOT VALID', r.tabela, c.conname, c.conname, c.filho_cols, c.pai_rel, c.pai …` | `supabase/rollbacks/20261208190000_revert_politica_fk_medium_low.sql` |
| ddl dinâmico | 2 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `execute format('alter table public.%I drop constraint %I', r.tabela, r.conname);` · `execute format('alter table public.%I add constraint %I foreign key (tenant_id) references public.tenants(id) on delete restrict on update cascade not valid', r.tabela, r.conname);` | `supabase/rollbacks/20261208200000_revert_valida_fk_e_tenant_zero.sql` |
| ddl dinâmico | 2 comando(s) de schema cujo efeito depende do banco em runtime (EXECUTE montado a partir do catálogo, ou IF que só o banco responde) — políticas/RLS/tabelas tocadas por eles podem estar diferentes do que este contexto mostra. Ex.: `execute format( 'ALTER TABLE public.%I DROP CONSTRAINT %I, ADD CONSTRAINT %I FOREIGN KEY (%s) REFERENCES %s.%I (%s) ON DELETE NO ACTION ON UPDATE NO ACTION NOT VALID', r.tabela, r.conname, r.conname, r.filho_cols, r.pai_ …` · `execute format('ALTER TABLE public.%I VALIDATE CONSTRAINT %I', r.tabela, r.conname);` | `supabase/rollbacks/20261221201000_revert_fk_politica_tarefas_e_ocorrencias.sql` |
| segurança | função `log_budget_changes` é SECURITY DEFINER sem `set search_path` na definição; `supabase/migrations/20261231170000_fecha_acl_espelhos_e_recusa_exposicao.sql` aplica `ALTER FUNCTION … SET search_path` em runtime depois dela — NÃO VERIFICADO se cobre esta função | `supabase/migrations/20260512141452_3be6aedb-f8fa-4312-b1be-610e86b46974.sql` |
| segurança | função `audit_pagamento_changes` é SECURITY DEFINER sem `set search_path` na definição; `supabase/migrations/20261231170000_fecha_acl_espelhos_e_recusa_exposicao.sql` aplica `ALTER FUNCTION … SET search_path` em runtime depois dela — NÃO VERIFICADO se cobre esta função | `supabase/migrations/20260512143218_6a3c9f90-f3f0-47c5-acb6-3aa5ab4de6cd.sql` |
| segurança | função `update_estoque_saldo` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/rollbacks/20261126154500_revert_rls_estoque_movimentacoes_papel_e_organizacao.sql` |

## Lacunas — o que este contexto NÃO consegue responder (perguntas para o dono do negócio)

- Nenhuma regra manual em `manual/`: prazos, limites, exceções comerciais, quem aprova o quê — só o negócio sabe.
- `solicitacoes.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `cotacoes.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `cotacoes.follow_up_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `fornecedores.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `contracts.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `pedidos.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `pagamentos.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `approval_workflows.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `approval_steps.etapa` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `approval_steps.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `spot_pedidos.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `fiscal_documents.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `fiscal_documents.reconciliation_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `fiscal_documents.sefaz_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `repurchase_suggestions.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `contract_penalties.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `receiving_checklists.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `devolucoes.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `devolucao_itens.estado_item` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `creditos_fornecedor.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `licitacoes.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `licitacao_propostas.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `scim_provisioning_log.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `punchout_catalogs.last_test_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `fiscal_events.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `workflow_approvals.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `workflow_audit_log.old_state` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `workflow_audit_log.new_state` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `system_alerts.dispatch_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `health_scan_runs.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `xbz_pedidos.id_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `xbz_pedidos.status_logistico` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `xbz_pedidos.id_lote_debito_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `xbz_pedidos.lote_debito_status_cliente` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `xbz_pedidos.status_data` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `xbz_pedidos.status_retirada` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `xbz_carrinho_log.response_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `spot_api_sync_log.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `xbz_api_cache.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `outbox_entregas.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `pedido_ocorrencias.situacao_prazo` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `acesso_usuario.situacao` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `comprovantes_fornecedor.envio_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `supplier_documents.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `supplier_qualification_scores.qualification_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `etapas.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `workflow_dlq.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- 212/232 tabelas sem `COMMENT ON TABLE` — o significado de negócio não está no schema: `solicitacoes`, `cotacoes`, `fornecedores`, `historico_compras`, `user_roles`, `profiles`, `dashboard_filter_favorites`, `contracts`, `contract_items`, `contract_documents`, `contract_history`, `order_contracts` …

## Regras manuais presentes

_nenhuma — copie `manual/TEMPLATE-regras-de-negocio.md`_
