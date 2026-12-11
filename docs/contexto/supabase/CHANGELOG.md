# CHANGELOG do snapshot Supabase

Diff semântico gerado a cada coleta em que algo mudou.

## 2026-12-11 05:20 UTC

- **edge functions** adicionado (1): `security-event`
- **edge functions** alterado (1): `fiscal-orchestrator`
- **functions** alterado (4): `public.log_security_event(_user_id uuid, _event_type text, _event_description text, _ip_address text, _user_agent text, _metadata jsonb, _severity text)`, `public.registrar_alerta_pagamento_xbz(p_tenant_id uuid, p_pedido_numero text, p_valor_total numeric, p_data_pagamento timestamp with time zone, p_id_lote_status integer, p_lote_status_cliente text)`, `public.scan_pagamento_xbz_pendente()`, `public.scan_security_definer_drift()`
- **migrations** adicionado (1): `20261210150000_secdef_revisa_funcoes_alerta_xbz`

## 2026-12-10 11:05 UTC

- **colunas** removido (86): `public.aliquotas_tributarias.cofins`, `public.aliquotas_tributarias.created_at`, `public.aliquotas_tributarias.icms`, `public.aliquotas_tributarias.id`, `public.aliquotas_tributarias.ipi`, `public.aliquotas_tributarias.iss`, `public.aliquotas_tributarias.ncm`, `public.aliquotas_tributarias.observacoes`, `public.aliquotas_tributarias.organization_id`, `public.aliquotas_tributarias.pis`, `public.aliquotas_tributarias.regime`, `public.aliquotas_tributarias.uf_destino`, `public.aliquotas_tributarias.uf_origem`, `public.aliquotas_tributarias.updated_at`, `public.aliquotas_tributarias.vigencia_fim`, `public.aliquotas_tributarias.vigencia_inicio`, `public.approval_hierarchy.cost_center_id`, `public.approval_hierarchy.created_at`, `public.approval_hierarchy.id`, `public.approval_hierarchy.max_approval_amount`, `public.approval_hierarchy.superior_id`, `public.approval_hierarchy.tenant_id`, `public.approval_hierarchy.user_id`, `public.entity_versions.change_summary`, `public.entity_versions.changed_at`, `public.entity_versions.changed_by`, `public.entity_versions.data`, `public.entity_versions.entity_id`, `public.entity_versions.entity_type`, `public.entity_versions.id`, `public.entity_versions.version_number`, `public.erp_field_mappings.connection_id`, `public.erp_field_mappings.entity`, `public.erp_field_mappings.id`, `public.erp_field_mappings.is_required`, `public.erp_field_mappings.source_field`, `public.erp_field_mappings.target_field`, `public.erp_field_mappings.transform_fn`, `public.sourcing_pipeline.actual_saving_value`, `public.sourcing_pipeline.baseline_value` … (+46)
- **constraints** removido (37): `public.aliquotas_tributarias.aliquotas_tributarias_organization_id_fkey`, `public.aliquotas_tributarias.aliquotas_tributarias_pkey`, `public.approval_hierarchy.approval_hierarchy_cost_center_id_fkey`, `public.approval_hierarchy.approval_hierarchy_pkey`, `public.approval_hierarchy.approval_hierarchy_superior_id_fkey`, `public.approval_hierarchy.approval_hierarchy_tenant_id_fkey`, `public.approval_hierarchy.approval_hierarchy_user_id_cost_center_id_key`, `public.approval_hierarchy.approval_hierarchy_user_id_fkey`, `public.entity_versions.entity_versions_changed_by_fkey`, `public.entity_versions.entity_versions_pkey`, `public.entity_versions.unique_entity_version`, `public.erp_field_mappings.erp_field_mappings_connection_id_entity_source_field_key`, `public.erp_field_mappings.erp_field_mappings_connection_id_fkey`, `public.erp_field_mappings.erp_field_mappings_entity_check`, `public.erp_field_mappings.erp_field_mappings_pkey`, `public.sourcing_pipeline.sourcing_pipeline_categoria_id_fkey`, `public.sourcing_pipeline.sourcing_pipeline_comprador_id_fkey`, `public.sourcing_pipeline.sourcing_pipeline_organization_id_fkey`, `public.sourcing_pipeline.sourcing_pipeline_pkey`, `public.sourcing_pipeline.sourcing_pipeline_status_check`, `public.sourcing_pipeline.sourcing_pipeline_tenant_id_fkey`, `public.sourcing_response_answers.sourcing_response_answers_pkey`, `public.sourcing_response_answers.sourcing_response_answers_question_id_fkey`, `public.sourcing_response_answers.sourcing_response_answers_response_id_fkey`, `public.sourcing_response_answers.sourcing_response_answers_response_id_question_id_key`, `public.sourcing_response_answers.sourcing_response_answers_tenant_id_fkey`, `public.spend_forecasts.spend_forecasts_categoria_id_fkey`, `public.spend_forecasts.spend_forecasts_organization_id_fkey`, `public.spend_forecasts.spend_forecasts_pkey`, `public.spend_forecasts.spend_forecasts_tenant_id_fkey`, `public.workflow_audit_log.workflow_audit_log_task_id_fkey`, `public.workflow_tasks.workflow_tasks_assigned_to_user_fkey`, `public.workflow_tasks.workflow_tasks_completed_by_fkey`, `public.workflow_tasks.workflow_tasks_instance_id_fkey`, `public.workflow_tasks.workflow_tasks_pkey`, `public.workflow_tasks.workflow_tasks_status_check`, `public.workflow_tasks.workflow_tasks_tenant_id_fkey`
- **cron jobs** adicionado (12): `156:cleanup-login-attempts-daily`, `157:cleanup-query-telemetry-daily`, `158:cleanup-security-logs-daily`, `159:cleanup-telemetry-logs-daily`, `160:cleanup-wal-rate-snapshots-daily`, `161:cleanup-webhook-events-daily`, `162:cleanup-geo-access-logs-daily`, `163:cleanup-deadlock-snapshots-daily`, `164:cleanup-expired-challenges-daily`, `165:cleanup-expired-password-resets-daily`, `166:pg-activity-watchdog-10min`, `168:expirar-solicitacoes-assinatura-daily`
- **edge functions** alterado (2): `xbz-proxy`, `xbz-sync-pedidos`
- **functions** adicionado (1): `public.registrar_alerta_pagamento_xbz(p_tenant_id uuid, p_pedido_numero text, p_valor_total numeric, p_data_pagamento timestamp with time zone, p_id_lote_status integer, p_lote_status_cliente text)`
- **functions** removido (23): `public.archive_audit_logs_older_than(_months integer)`, `public.archive_telemetry_logs_older_than(_months integer)`, `public.cleanup_health_scan_runs()`, `public.cleanup_old_rate_limit_logs()`, `public.ensure_audit_logs_partition(_month date)`, `public.ensure_telemetry_logs_partition(_month date)`, `public.get_cron_job_staleness()`, `public.get_failed_login_count(_email text, _minutes integer)`, `public.has_permission(_user_id uuid, _module text, _action text)`, `public.scan_blocking_locks()`, `public.scan_checkpoint_health(warn_requested_pct numeric, crit_requested_pct numeric, warn_ckpt_per_min numeric, crit_ckpt_per_min numeric, warn_maxwritten_rate numeric)`, `public.scan_dangerous_statements()`, `public.scan_duplicate_indexes()`, `public.scan_long_running_queries()`, `public.scan_replication_lag(warn_seconds integer, crit_seconds integer)`, `public.scan_rollback_rate()`, `public.scan_table_bloat(_min_dead_ratio numeric, _min_dead_tuples bigint)`, `public.scan_temp_file_usage(warn_mb_per_min numeric, crit_mb_per_min numeric, warn_files_per_min numeric, crit_files_per_min numeric)`, `public.scan_txid_wraparound()`, `public.scan_unindexed_fks()`, `public.scan_wal_generation_rate(warn_mb_per_min numeric, crit_mb_per_min numeric, spike_multiplier numeric)`, `public.tenants_in_my_group()`, `public.xbz_cron_key_get()`
- **functions** alterado (30): `public._invoke_xbz_sync()`, `public.cleanup_deadlock_snapshots()`, `public.cleanup_expired_challenges()`, `public.cleanup_expired_password_resets()`, `public.cleanup_old_geo_access_logs()`, `public.cleanup_old_login_attempts()`, `public.cleanup_old_query_telemetry()`, `public.cleanup_old_security_logs()`, `public.cleanup_old_telemetry_logs()`, `public.cleanup_old_wal_rate_snapshots()`, `public.cleanup_old_webhook_events()`, `public.cron_watchdog()`, `public.expirar_solicitacoes_assinatura()`, `public.fill_tenant_id_from_profile()`, `public.get_my_organization()`, `public.get_my_permissions()`, `public.get_user_grupo_id()`, `public.get_user_role(_user_id uuid)`, `public.has_role(_user_id uuid, _role app_role)`, `public.hook_password_verification_attempt(event jsonb)`, `public.log_audit_event(p_module text, p_action text, p_entity_id text, p_entity_description text, p_old_data jsonb, p_new_data jsonb, p_metadata jsonb)`, `public.pg_activity_watchdog()`, `public.recalcular_solicitacao_ao_informar_valor()`, `public.record_failed_login(_email text)`, `public.run_all_health_scans()`, `public.scan_pagamento_xbz_pendente()`, `public.scan_stale_statistics(stale_days integer, min_mod_pct numeric)`, `public.scan_temp_files_spill()`, `public.tenant_in_my_group(_tenant_id uuid)`, `public.update_updated_at_column()`
- **grants** removido (16): `public.aliquotas_tributarias:authenticated`, `public.aliquotas_tributarias:service_role`, `public.approval_hierarchy:authenticated`, `public.approval_hierarchy:service_role`, `public.entity_versions:authenticated`, `public.entity_versions:service_role`, `public.erp_field_mappings:authenticated`, `public.erp_field_mappings:service_role`, `public.sourcing_pipeline:authenticated`, `public.sourcing_pipeline:service_role`, `public.sourcing_response_answers:authenticated`, `public.sourcing_response_answers:service_role`, `public.spend_forecasts:authenticated`, `public.spend_forecasts:service_role`, `public.workflow_tasks:authenticated`, `public.workflow_tasks:service_role`
- **indexes** removido (33): `public.aliquotas_tributarias_pkey`, `public.approval_hierarchy_pkey`, `public.approval_hierarchy_user_id_cost_center_id_key`, `public.entity_versions_pkey`, `public.erp_field_mappings_connection_id_entity_source_field_key`, `public.erp_field_mappings_pkey`, `public.idx_aliquotas_lookup`, `public.idx_approval_hierarchy_cost_center_id`, `public.idx_approval_hierarchy_superior_id`, `public.idx_approval_hierarchy_tenant_id`, `public.idx_entity_versions_changed_by`, `public.idx_forecast_date`, `public.idx_pipeline_status`, `public.idx_sourcing_pipeline_categoria_id`, `public.idx_sourcing_pipeline_comprador_id`, `public.idx_sourcing_pipeline_organization_id`, `public.idx_sourcing_pipeline_tenant_id`, `public.idx_sourcing_response_answers_question_id`, `public.idx_sourcing_response_answers_tenant_id`, `public.idx_spend_forecasts_categoria_id`, `public.idx_spend_forecasts_organization_id`, `public.idx_spend_forecasts_tenant_id`, `public.idx_versions_date`, `public.idx_workflow_tasks_assigned_user`, `public.idx_workflow_tasks_completed_by`, `public.idx_workflow_tasks_instance`, `public.idx_workflow_tasks_tenant_id`, `public.sourcing_pipeline_pkey`, `public.sourcing_response_answers_pkey`, `public.sourcing_response_answers_response_id_question_id_key`, `public.spend_forecasts_pkey`, `public.unique_entity_version`, `public.workflow_tasks_pkey`
- **lints** removido (9): `fk_without_index:public.workflow_tasks.workflow_tasks_assigned_to_user_fkey`, `policy_auth_fn_not_wrapped:public.aliquotas_tributarias.Admin coord gerencia aliquotas`, `policy_auth_fn_not_wrapped:public.approval_hierarchy.approval_hierarchy_escrita_gestao`, `policy_auth_fn_not_wrapped:public.entity_versions.Author can insert own version`, `policy_auth_fn_not_wrapped:public.entity_versions.Author or admin can view versions`, `policy_auth_fn_not_wrapped:public.sourcing_pipeline.sourcing_pipeline_escrita_gestao`, `policy_auth_fn_not_wrapped:public.sourcing_response_answers.sourcing_response_answers_escrita_ordem`, `policy_auth_fn_not_wrapped:public.spend_forecasts.Tenant isolation for spend_forecasts`, `policy_auth_fn_not_wrapped:public.workflow_tasks.workflow_tasks_escrita_gestao`
- **migrations** adicionado (7): `20261209180000_alerta_xbz_pago_sem_debito_por_estado`, `20261209190000_storage_produtos_sem_listagem_anonima`, `20261209200000_corrige_mojibake_sourcing_event_lots`, `20261210000000_remove_tabelas_scaffolding_mortas`, `20261210013700_agenda_cleanups_orfaos_e_remove_funcoes_mortas`, `20261210020500_agenda_expiracao_assinatura_e_remove_scanners_duplicados`, `20261210140000_remove_has_permission_morta`
- **policies (RLS)** adicionado (1): `storage.objects.storage_produtos_leitura_autenticada`
- **policies (RLS)** removido (20): `public.aliquotas_tributarias.Admin coord gerencia aliquotas`, `public.aliquotas_tributarias.Grupo ve suas aliquotas`, `public.approval_hierarchy.approval_hierarchy_escrita_gestao`, `public.approval_hierarchy.approval_hierarchy_select_grupo`, `public.approval_hierarchy.tenant_isolation_approval_hierarchy`, `public.entity_versions.Author can insert own version`, `public.entity_versions.Author or admin can view versions`, `public.erp_field_mappings.ERP field mappings are visible to tenant admins`, `public.sourcing_pipeline.sourcing_pipeline_escrita_gestao`, `public.sourcing_pipeline.sourcing_pipeline_select_grupo`, `public.sourcing_pipeline.tenant_isolation_sourcing_pipeline`, `public.sourcing_response_answers.sourcing_response_answers_escrita_ordem`, `public.sourcing_response_answers.sourcing_response_answers_select_grupo`, `public.sourcing_response_answers.tenant_isolation_sourcing_response_answers`, `public.spend_forecasts.Tenant isolation for spend_forecasts`, `public.spend_forecasts.tenant_isolation_spend_forecasts`, `public.workflow_tasks.tenant_isolation_workflow_tasks`, `public.workflow_tasks.workflow_tasks_escrita_gestao`, `public.workflow_tasks.workflow_tasks_select_grupo`, `storage.objects.storage_produtos_leitura_publica`
- **tabelas** removido (8): `public.aliquotas_tributarias`, `public.approval_hierarchy`, `public.entity_versions`, `public.erp_field_mappings`, `public.sourcing_pipeline`, `public.sourcing_response_answers`, `public.spend_forecasts`, `public.workflow_tasks`
- **triggers** removido (7): `public.aliquotas_tributarias.trg_aliquotas_updated_at`, `public.approval_hierarchy.a_fill_tenant_id`, `public.sourcing_pipeline.a_fill_tenant_id`, `public.sourcing_pipeline.trg_sourcing_pipeline_set_updated_at`, `public.sourcing_response_answers.a_fill_tenant_id`, `public.spend_forecasts.a_fill_tenant_id`, `public.workflow_tasks.a_fill_tenant_id`

## 2026-12-09 22:25 UTC

- **cron jobs** removido (1): `117:expiry-alerts-check`
- **edge functions** alterado (6): `dependency-health`, `punchout-receive`, `receive-os-sync`, `scim-v2`, `spot-api`, `webauthn-authenticate`
- **functions** adicionado (1): `public.scan_pagamento_xbz_pendente()`
- **functions** alterado (8): `public._invoke_edge_function(_name text)`, `public.assign_numero_sequencial()`, `public.generate_sequential_number(prefix text, table_name text)`, `public.run_all_health_scans()`, `public.scan_fk_orfaos_listar()`, `public.scan_security_definer_drift()`, `public.scan_stale_alerts()`, `public.scan_temp_files_spill()`
- **migrations** adicionado (5): `20261209000000_remove_cron_expiracao_duplicado`, `20261209140000_alerta_que_vira_obsoleto_fecha_sozinho`, `20261209150000_secdef_revisa_as_duas_funcoes_novas`, `20261209160000_stale_alerts_um_aberto_por_origem`, `20261209170000_registra_no_ledger_o_que_rodou_fora_do_push`

## 2026-12-09 06:29 UTC

- **colunas** adicionado (5): `public.fk_tenant_zero_movidas.id`, `public.fk_tenant_zero_movidas.migration`, `public.fk_tenant_zero_movidas.movido_em`, `public.fk_tenant_zero_movidas.tabela`, `public.fk_tenant_zero_movidas.tenant_destino`
- **constraints** adicionado (1): `public.fk_tenant_zero_movidas.fk_tenant_zero_movidas_pkey`
- **constraints** alterado (13): `public.contracts.contracts_currency_fkey`, `public.cotacoes.cotacoes_currency_fkey`, `public.exchange_rates.exchange_rates_base_currency_fkey`, `public.exchange_rates.exchange_rates_quote_currency_fkey`, `public.pedidos.pedidos_currency_fkey`, `public.repurchase_suggestions.repurchase_suggestions_fornecedor_id_fkey`, `public.repurchase_suggestions.repurchase_suggestions_produto_id_fkey`, `public.repurchase_suggestions.repurchase_suggestions_ultimo_pedido_id_fkey`, `public.unspsc_codes.unspsc_codes_tenant_id_fkey`, `public.user_tenants.user_tenants_user_id_fkey`, `public.user_tour_preferences.user_tour_preferences_user_id_fkey`, `public.workflow_sod_rules.workflow_sod_rules_tenant_id_fkey`, `public.workflow_templates.workflow_templates_tenant_id_fkey`
- **functions** adicionado (1): `public.assign_numero_sequencial()`
- **functions** alterado (9): `public._invoke_edge_function(_name text)`, `public.assign_numero_solicitacao()`, `public.check_budget_availability(p_cost_center_id uuid, p_valor numeric, p_data date)`, `public.generate_sequential_number(prefix text, table_name text)`, `public.guard_solicitacao_exige_orcamento()`, `public.guard_workflow_status_legitimo()`, `public.has_role(_user_id uuid, _role app_role)`, `public.scan_fk_orfaos_listar()`, `public.tenant_in_my_group(_tenant_id uuid)`
- **grants** adicionado (1): `public.fk_tenant_zero_movidas:service_role`
- **indexes** adicionado (1): `public.fk_tenant_zero_movidas_pkey`
- **lints** adicionado (3): `policy_auth_fn_not_wrapped:public.approval_workflows.approval_workflows_insert_solicitacao_propria`, `policy_auth_fn_not_wrapped:public.approval_workflows.approval_workflows_update_envolvido`, `rls_no_policies:public.fk_tenant_zero_movidas`
- **lints** removido (1): `policy_auth_fn_not_wrapped:public.approval_workflows.approval_workflows_manage_tenant`
- **migrations** adicionado (5): `20260108000000_baseline_tabelas_legadas_sem_create`, `20261207030000_approval_workflows_escrita_por_papel`, `20261207040000_trava_orcamento_no_update`, `20261207290000_numeracao_sequencial_atomica`, `20261208200000_valida_fk_e_resolve_tenant_zero`
- **policies (RLS)** adicionado (2): `public.approval_workflows.approval_workflows_insert_solicitacao_propria`, `public.approval_workflows.approval_workflows_update_envolvido`
- **policies (RLS)** removido (1): `public.approval_workflows.approval_workflows_manage_tenant`
- **tabelas** adicionado (1): `public.fk_tenant_zero_movidas`
- **tabelas** alterado (6): `public.blocked_countries`, `public.geo_access_logs`, `public.qualification_history`, `public.qualification_requirements`, `public.supplier_documents`, `public.supplier_qualification_scores`
- **triggers** adicionado (8): `public.cotacoes.trg_assign_numero_sequencial`, `public.devolucoes.trg_assign_numero_sequencial`, `public.fornecedores.trg_assign_numero_sequencial`, `public.licitacoes.trg_assign_numero_sequencial`, `public.pagamentos.trg_assign_numero_sequencial`, `public.pedidos.trg_assign_numero_sequencial`, `public.solicitacoes.trg_assign_numero_sequencial`, `public.sourcing_events.trg_assign_numero_sequencial`
- **triggers** removido (1): `public.solicitacoes.trg_assign_numero_solicitacao`
- **triggers** alterado (1): `public.solicitacoes.guard_solicitacao_exige_orcamento`

## 2026-12-08 22:01 UTC

- **colunas** adicionado (6): `public.pagamentos.banco_pagador`, `public.pagamentos.gatilho`, `public.pagamentos.idempotency_key`, `public.pagamentos.parcela`, `public.pagamentos.percentual`, `public.pagamentos.prioridade`
- **constraints** adicionado (4): `public.pagamentos.pagamentos_gatilho_check`, `public.pagamentos.pagamentos_parcela_check`, `public.pagamentos.pagamentos_percentual_check`, `public.pagamentos.pagamentos_prioridade_check`
- **constraints** alterado (303): `public.active_sessions.active_sessions_tenant_id_fkey`, `public.active_sessions.active_sessions_user_id_fkey`, `public.alert_subscriptions.alert_subscriptions_user_id_fkey`, `public.aliquotas_tributarias.aliquotas_tributarias_organization_id_fkey`, `public.allowed_countries.allowed_countries_added_by_fkey`, `public.approval_delegations.approval_delegations_delegado_id_fkey`, `public.approval_delegations.approval_delegations_delegante_id_fkey`, `public.approval_delegations.approval_delegations_organization_id_fkey`, `public.approval_delegations.approval_delegations_tenant_id_fkey`, `public.approval_hierarchy.approval_hierarchy_cost_center_id_fkey`, `public.approval_hierarchy.approval_hierarchy_superior_id_fkey`, `public.approval_hierarchy.approval_hierarchy_tenant_id_fkey`, `public.approval_hierarchy.approval_hierarchy_user_id_fkey`, `public.approval_history.approval_history_solicitacao_id_fkey`, `public.approval_history.approval_history_step_id_fkey`, `public.approval_history.approval_history_tenant_id_fkey`, `public.approval_history.approval_history_usuario_id_fkey`, `public.approval_history.approval_history_workflow_id_fkey`, `public.approval_rules.approval_rules_categoria_id_fkey`, `public.approval_rules.approval_rules_cost_center_id_fkey`, `public.approval_rules.approval_rules_escalacao_para_fkey`, `public.approval_rules.approval_rules_organization_id_fkey`, `public.approval_rules.approval_rules_tenant_id_fkey`, `public.approval_steps.approval_steps_aprovador_efetivo_id_fkey`, `public.approval_steps.approval_steps_aprovador_id_fkey`, `public.approval_steps.approval_steps_delegacao_id_fkey`, `public.approval_steps.approval_steps_organization_id_fkey`, `public.approval_steps.approval_steps_tenant_id_fkey`, `public.approval_steps.approval_steps_workflow_id_fkey`, `public.approval_workflows.approval_workflows_categoria_id_fkey`, `public.approval_workflows.approval_workflows_organization_id_fkey`, `public.approval_workflows.approval_workflows_rule_id_fkey`, `public.approval_workflows.approval_workflows_solicitacao_id_fkey`, `public.approval_workflows.approval_workflows_tenant_id_fkey`, `public.auction_bids.auction_bids_event_id_fkey`, `public.auction_bids.auction_bids_fornecedor_id_fkey`, `public.auction_bids.auction_bids_invitation_id_fkey`, `public.auction_bids.auction_bids_lot_id_fkey`, `public.auction_bids.auction_bids_tenant_id_fkey`, `public.audit_logs.audit_logs_organization_id_fkey` … (+263)
- **edge functions** alterado (43): `admin-usuarios`, `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `send-push-notification`, `spot-api`, `spot-proxy`, `system-simulation`, `telemetry`, `webauthn-authenticate`, `webauthn-register`, `weekly-report`, `weekly-summary-report` … (+3)
- **functions** adicionado (4): `public.guard_pagamento_supply_so_pede()`, `public.registrar_pedido_pagamento(p_pedido_id uuid, p_parcelas jsonb, p_prioridade text, p_cost_center_id uuid, p_banco_pagador text, p_forma_pagamento text, p_solicitante uuid)`, `public.scan_fk_orfaos_listar()`, `public.solicitar_pagamento_pedido(p_pedido_id uuid, p_parcelas jsonb, p_prioridade text, p_cost_center_id uuid, p_banco_pagador text, p_forma_pagamento text)`
- **functions** alterado (12): `public.auto_create_pagamento_on_delivery()`, `public.check_login_access(_country_code text)`, `public.generate_sequential_number(prefix text, table_name text)`, `public.has_role(_user_id uuid, _role app_role)`, `public.registrar_historico_documento_qualificacao()`, `public.registrar_historico_nota_qualificacao()`, `public.scan_cache_hit_ratio(min_ratio numeric, min_reads bigint)`, `public.scan_connection_saturation(warn_pct numeric, crit_pct numeric)`, `public.scan_fk_without_cascade_listar()`, `public.scan_security_definer_drift()`, `public.scan_stale_alerts()`, `public.tenant_in_my_group(_tenant_id uuid)`
- **indexes** adicionado (3): `public.uq_integration_outbox_idempotency_key`, `public.uq_pagamentos_idempotency_key`, `public.uq_pagamentos_pedido_parcela`
- **migrations** adicionado (5): `20261206280000_dlq_de_aprovacao_no_banco`, `20261206290000_stale_alerts_fecha_quando_origem_resolve`, `20261207010000_supply_pede_pagamento_ao_finance`, `20261208170000_fecha_inventario_secdef_e_fk_de_pai_raiz`, `20261208190000_politica_explicita_em_toda_fk_sem_cascata_cego`
- **triggers** adicionado (1): `public.pagamentos.a0_guard_pagamento_supply_so_pede`

## 2026-12-07 23:38 UTC

- **constraints** alterado (2): `public.qualification_history.qualification_history_fornecedor_id_fkey`, `public.supplier_documents.supplier_documents_fornecedor_id_fkey`
- **functions** adicionado (3): `public.perfil_no_meu_grupo(_tenant_id uuid, _org_id uuid)`, `public.registrar_historico_documento_qualificacao()`, `public.registrar_historico_nota_qualificacao()`
- **functions** removido (1): `public.check_escalation()`
- **functions** alterado (14): `public.check_login_access(_country_code text)`, `public.get_db_health_snapshot()`, `public.get_effective_approver(p_approver_id uuid, p_categoria_id uuid, p_valor numeric)`, `public.get_pagamentos_kpis(p_organization_id uuid, p_empresa_ids uuid[])`, `public.get_user_grupo_id()`, `public.has_role(_user_id uuid, _role app_role)`, `public.is_ip_whitelisted(_ip_address text)`, `public.log_login_attempt(_email text, _ip_address text, _user_agent text, _success boolean, _failure_reason text)`, `public.log_security_event(_user_id uuid, _event_type text, _event_description text, _ip_address text, _user_agent text, _metadata jsonb, _severity text)`, `public.record_failed_login(_email text)`, `public.resolve_alert(_alert_id uuid, _note text)`, `public.scan_blocking_locks()`, `public.scan_temp_file_usage(warn_mb_per_min numeric, crit_mb_per_min numeric, warn_files_per_min numeric, crit_files_per_min numeric)`, `public.tenant_in_my_group(_tenant_id uuid)`
- **grants** alterado (6): `public.geo_access_logs:authenticated`, `public.qualification_history:authenticated`, `public.rate_limit_logs:authenticated`, `public.signature_records:authenticated`, `public.signature_requests:authenticated`, `public.user_tenants:authenticated`
- **indexes** adicionado (1): `public.idx_qualification_history_created_at`
- **indexes** removido (20): `public.idx_alert_subs_user`, `public.idx_contracts_supplier_id`, `public.idx_contracts_tenant_id`, `public.idx_cost_centers_tenant_id`, `public.idx_cotacoes_tenant`, `public.idx_department_budgets_cost_center`, `public.idx_devolucoes_tenant_id`, `public.idx_estoque_org`, `public.idx_fornecedores_tenant`, `public.idx_fx_lookup`, `public.idx_licitacao_propostas_licitacao`, `public.idx_licitacoes_tenant_id`, `public.idx_notifications_tenant`, `public.idx_pagamentos_tenant`, `public.idx_pedidos_tenant`, `public.idx_produtos_tenant`, `public.idx_saved_filters_user_entity`, `public.idx_solicitacoes_tenant`, `public.idx_user_tenants_user`, `public.idx_versions_entity`
- **lints** adicionado (5): `realtime_replica_identity:public.auction_bids`, `realtime_replica_identity:public.contact_notes`, `realtime_replica_identity:public.creditos_fornecedor`, `realtime_replica_identity:public.devolucoes`, `realtime_replica_identity:public.notifications`
- **lints** removido (3): `policy_auth_fn_not_wrapped:public.geo_access_logs.Authenticated can insert geo access logs`, `policy_auth_fn_not_wrapped:public.rate_limit_logs.Authenticated insert rate limit logs`, `policy_auth_fn_not_wrapped:public.signature_records.assinatura_insere_registro`
- **migrations** adicionado (13): `20261207240000_saude_banco_admin_executa_snapshot`, `20261207250000_remove_check_escalation_orfa`, `20261207260000_realtime_publica_tabelas_que_o_front_assina`, `20261207270000_user_tenants_escrita_so_is_default`, `20261207280000_assinatura_e_logs_sem_escrita_livre`, `20261207300000_scan_locks_e_temp_file_gravam_alerta`, `20261207310000_kpis_pagamentos_exige_papel`, `20261207320000_record_failed_login_so_o_proprio_email`, `20261207330000_dossie_compliance_fornecedor_restrict`, `20261207340000_rls_admin_profiles_user_roles_escopo_tenant`, `20261207350000_resolve_alert_e_get_effective_approver_escopo_tenant`, `20261207360000_qualificacao_historico_com_produtor_e_tenant`, `20261207370000_indices_redundantes`
- **policies (RLS)** adicionado (1): `public.qualification_history.tenant_isolation_qualification_history`
- **policies (RLS)** removido (3): `public.geo_access_logs.Authenticated can insert geo access logs`, `public.rate_limit_logs.Authenticated insert rate limit logs`, `public.signature_records.assinatura_insere_registro`
- **policies (RLS)** alterado (6): `public.profiles.Admins can manage all profiles`, `public.profiles.Admins can view all profiles`, `public.profiles.Users can view their own profile`, `public.signature_requests.assinatura_atualiza_solicitacao`, `public.signature_requests.assinatura_cria_solicitacao`, `public.user_roles.Admins can manage all roles`
- **realtime** adicionado (5): `supabase_realtime:public.auction_bids`, `supabase_realtime:public.contact_notes`, `supabase_realtime:public.creditos_fornecedor`, `supabase_realtime:public.devolucoes`, `supabase_realtime:public.notifications`
- **triggers** adicionado (3): `public.supplier_documents.a_qualification_history_documento`, `public.supplier_qualification_scores.qualification_history_nota_insert`, `public.supplier_qualification_scores.qualification_history_nota_update`

## 2026-12-07 09:52 UTC

- **colunas** adicionado (13): `public.workflow_dlq.atualizado_em`, `public.workflow_dlq.criado_em`, `public.workflow_dlq.criado_por`, `public.workflow_dlq.erro`, `public.workflow_dlq.falhou_em`, `public.workflow_dlq.id`, `public.workflow_dlq.next_retry_at`, `public.workflow_dlq.organization_id`, `public.workflow_dlq.payload`, `public.workflow_dlq.retry_count`, `public.workflow_dlq.status`, `public.workflow_dlq.tenant_id`, `public.workflow_dlq.tipo`
- **constraints** adicionado (4): `public.workflow_dlq.workflow_dlq_pkey`, `public.workflow_dlq.workflow_dlq_retry_nao_negativo`, `public.workflow_dlq.workflow_dlq_status_valido`, `public.workflow_dlq.workflow_dlq_tipo_valido`
- **constraints** alterado (1): `public.alert_subscriptions.alert_subscriptions_channel_check`
- **edge functions** adicionado (1): `admin-usuarios`
- **edge functions** alterado (42): `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `send-push-notification`, `spot-api`, `spot-proxy`, `system-simulation`, `telemetry`, `webauthn-authenticate`, `webauthn-register`, `weekly-report`, `weekly-summary-report`, `workflow-engine` … (+2)
- **functions** adicionado (1): `public.check_login_access(_country_code text)`
- **functions** alterado (5): `public.check_budget_availability(p_cost_center_id uuid, p_valor numeric, p_data date)`, `public.fx_convert(_amount numeric, _from character, _to character, _date date)`, `public.has_role(_user_id uuid, _role app_role)`, `public.is_ip_whitelisted(_ip_address text)`, `public.resolve_alert(_alert_id uuid, _note text)`
- **grants** adicionado (2): `public.workflow_dlq:authenticated`, `public.workflow_dlq:service_role`
- **indexes** adicionado (2): `public.idx_workflow_dlq_pendentes`, `public.workflow_dlq_pkey`
- **lints** adicionado (4): `policy_auth_fn_not_wrapped:public.exchange_rates.exchange_rates_admin_insert`, `policy_auth_fn_not_wrapped:public.exchange_rates.exchange_rates_admin_update`, `policy_auth_fn_not_wrapped:public.workflow_dlq.workflow_dlq_insert_proprio`, `rpc_anon_executable:public.check_login_access(_country_code text)`
- **migrations** adicionado (3): `20261207041000_exchange_rates_escrita_admin`, `20261207220000_alert_subscriptions_aceita_canal_webhook`, `20261207230000_bloqueio_ip_barra_login`
- **policies (RLS)** adicionado (5): `public.exchange_rates.exchange_rates_admin_insert`, `public.exchange_rates.exchange_rates_admin_update`, `public.workflow_dlq.workflow_dlq_insert_proprio`, `public.workflow_dlq.workflow_dlq_select_grupo`, `public.workflow_dlq.workflow_dlq_update_grupo`
- **tabelas** adicionado (1): `public.workflow_dlq`

## 2026-12-06 18:33 UTC

- **cron jobs** adicionado (2): `130:cleanup-temp-file-snapshots-daily`, `131:scan-runs-sla-hourly`
- **edge functions** alterado (1): `health-dashboard`
- **functions** adicionado (1): `public.scan_fk_without_cascade_listar()`
- **functions** removido (2): `public.scan_cache_hit_ratio()`, `public.scan_connection_saturation()`
- **functions** alterado (14): `public.admin_scan_runs_sla_status()`, `public.cleanup_old_temp_file_snapshots()`, `public.get_email_lockout_status(_email text)`, `public.log_login_attempt(_email text, _ip_address text, _user_agent text, _success boolean, _failure_reason text)`, `public.record_failed_login(_email text)`, `public.run_all_health_scans()`, `public.scan_cache_hit_ratio(min_ratio numeric, min_reads bigint)`, `public.scan_connection_saturation(warn_pct numeric, crit_pct numeric)`, `public.scan_fk_without_cascade()`, `public.scan_idle_in_transaction()`, `public.scan_scan_runs_sla()`, `public.scan_slow_query_hotspots()`, `public.scan_tables_without_pk(min_rows_critical bigint, allowlist text[])`, `public.scan_temp_files_spill()`
- **migrations** adicionado (9): `20261206150000_tentativas_restantes_contam_falhas_reais`, `20261206170000_revive_scan_de_spill_em_disco`, `20261206190000_liga_vigilancias_ociosas`, `20261206200000_alerta_sem_coluna_status`, `20261206210000_scan_query_lenta_volta_a_rodar`, `20261206220000_remove_scanner_duplicado_e_liga_conexao_cache`, `20261206230000_fk_sem_cascata_um_alerta_por_gravidade`, `20261206240000_scan_sem_pk_volta_a_poder_gravar`, `20261206260000_sugestao_de_fk_deixa_de_ser_cascade_cego`

## 2026-12-06 09:55 UTC

- **colunas** adicionado (3): `public.approval_workflows.motivo_sem_alcada`, `public.approval_workflows.sem_alcada_registrado_por`, `public.notification_preferences.supplier_sla_config`
- **cron jobs** adicionado (3): `126:run-all-health-scans-hourly`, `127:security-definer-drift-daily`, `128:secret-rotation-due-daily`
- **edge functions** adicionado (1): `cotacao-followup-request`
- **edge functions** alterado (21): `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-suggestion`, `check-cotacao-followup`, `dependency-health`, `erp-sync`, `fiscal-orchestrator`, `guided-buying-ai`, `process-solicitacao-neural`, `punchout-receive`, `receive-os-sync`, `run-audit`, `scim-v2`, `send-push-notification`, `spot-api`, `system-simulation`, `telemetry`, `webauthn-authenticate`, `workflow-engine`, `xbz-proxy`, `xbz-sync-pedidos`
- **functions** adicionado (2): `public.guard_solicitacao_exige_orcamento()`, `public.set_savings_goal(p_tenant_id uuid, p_meta_mensal numeric, p_alerta_percentual integer)`
- **functions** removido (5): `public.suggest_unspsc_code(item_name text)`, `public.test_no_defaults(p_organization_id uuid, p_period text, p_category_id uuid, p_supplier_id uuid)`, `public.test_subselect(p_organization_id uuid, p_period text, p_category_id uuid)`, `public.test_with_defaults(p_organization_id uuid, p_period text, p_category_id uuid, p_supplier_id uuid)`, `public.xbz_test_probe()`
- **functions** alterado (80): `public._invoke_edge_function(_name text)`, `public._invoke_spot_sync(_action text)`, `public.admin_scan_runs_sla_status()`, `public.apply_penalty_escalation()`, `public.aprovador_pode_decidir_etapa(p_workflow_id uuid, p_etapa integer, p_status text, p_aprovador_id uuid, p_aprovador_efetivo_id uuid, p_uid uuid)`, `public.assign_numero_solicitacao()`, `public.assinar_documento(p_request_id uuid, p_signature_png text, p_content_sha256 text, p_signer_name text, p_ip text, p_user_agent text)`, `public.audit_logs_bloquear_alteracao()`, `public.audit_logs_bloquear_truncate()`, `public.audit_logs_encadear_hash()`, `public.auto_transition_solicitacao_on_workflow_approved()`, `public.calc_checklist_overall_score()`, `public.check_budget_availability(p_cost_center_id uuid, p_valor numeric, p_data date)`, `public.check_secret_rotation_due()`, `public.check_telemetry_alerts()`, `public.cleanup_old_telemetry()`, `public.cron_watchdog()`, `public.ensure_single_default_filter()`, `public.fill_tenant_id_from_profile()`, `public.get_compras_dashboard_metrics(p_organization_id uuid, p_period text, p_category_id uuid, p_supplier_id uuid, p_empresa_ids uuid[])`, `public.get_dashboard_kpis(_from date, _to date)`, `public.get_email_lockout_status(_email text)`, `public.get_fornecedores_kpis(p_organization_id uuid, p_empresa_ids uuid[])`, `public.get_my_organization()`, `public.get_pagamentos_kpis(p_organization_id uuid, p_empresa_ids uuid[])`, `public.get_pedidos_kpis(p_organization_id uuid, p_empresa_ids uuid[])`, `public.get_solicitacoes_compradores(p_ids uuid[])`, `public.get_solicitacoes_kpis(p_organization_id uuid, p_empresa_ids uuid[])`, `public.get_user_grupo_id()`, `public.guard_licitacao_lance()`, `public.guard_pedido_exclusao_por_status()`, `public.guard_pedido_exige_solicitacao_aprovada()`, `public.guard_pedido_item_congelado()`, `public.guard_profile_org_change()`, `public.guard_solicitacao_escrita()`, `public.guard_workflow_status_legitimo()`, `public.has_role(_user_id uuid, _role app_role)`, `public.is_account_locked(_email text)`, `public.is_ip_whitelisted(_ip_address text)`, `public.log_login_attempt(_email text, _ip_address text, _user_agent text, _success boolean, _failure_reason text)` … (+40)
- **grants** removido (141): `public.account_lockouts:anon`, `public.active_sessions:anon`, `public.alert_subscriptions:anon`, `public.aliquotas_tributarias:anon`, `public.allowed_countries:anon`, `public.approval_delegations:anon`, `public.approval_hierarchy:anon`, `public.approval_history:anon`, `public.approval_rules:anon`, `public.approval_steps:anon`, `public.approval_workflows:anon`, `public.auction_bids:anon`, `public.audit_logs:anon`, `public.blocked_countries:anon`, `public.blocked_ips:anon`, `public.budget_audit_logs:anon`, `public.budget_transactions:anon`, `public.categorias:anon`, `public.category_strategies:anon`, `public.checkpoint_snapshots:anon`, `public.contact_notes:anon`, `public.contract_documents:anon`, `public.contract_history:anon`, `public.contract_items:anon`, `public.contract_penalties:anon`, `public.contracts:anon`, `public.cost_centers:anon`, `public.cotacoes:anon`, `public.creditos_fornecedor:anon`, `public.cron_heartbeats:anon`, `public.currencies:anon`, `public.dashboard_filter_favorites:anon`, `public.dashboard_layouts:anon`, `public.deadlock_snapshots:anon`, `public.department_budgets:anon`, `public.dependency_health:anon`, `public.dependency_health_history:anon`, `public.devolucao_itens:anon`, `public.devolucoes:anon`, `public.entity_versions:anon` … (+101)
- **indexes** adicionado (13): `public.idx_approval_delegations_delegado_id`, `public.idx_approval_history_usuario_id`, `public.idx_approval_rules_escalacao_para`, `public.idx_approval_steps_aprovador_efetivo_id`, `public.idx_approval_steps_aprovador_id`, `public.idx_devolucoes_aprovador_id`, `public.idx_devolucoes_solicitante_id`, `public.idx_entity_versions_changed_by`, `public.idx_licitacoes_responsavel_id`, `public.idx_receiving_checklists_inspector_id`, `public.idx_signature_records_signed_by`, `public.idx_signature_requests_contract_id`, `public.idx_signature_requests_requested_by`
- **lints** adicionado (1): `policy_auth_fn_not_wrapped:public.approval_workflows.Admins and coordinators can delete workflows`
- **lints** removido (13): `fk_without_index:public.approval_delegations.approval_delegations_delegado_id_fkey`, `fk_without_index:public.approval_history.approval_history_usuario_id_fkey`, `fk_without_index:public.approval_rules.approval_rules_escalacao_para_fkey`, `fk_without_index:public.approval_steps.approval_steps_aprovador_efetivo_id_fkey`, `fk_without_index:public.approval_steps.approval_steps_aprovador_id_fkey`, `fk_without_index:public.devolucoes.devolucoes_aprovador_id_fkey`, `fk_without_index:public.devolucoes.devolucoes_solicitante_id_fkey`, `fk_without_index:public.entity_versions.entity_versions_changed_by_fkey`, `fk_without_index:public.licitacoes.licitacoes_responsavel_id_fkey`, `fk_without_index:public.receiving_checklists.receiving_checklists_inspector_id_fkey`, `fk_without_index:public.signature_records.signature_records_signed_by_fkey`, `fk_without_index:public.signature_requests.signature_requests_contract_id_fkey`, `fk_without_index:public.signature_requests.signature_requests_requested_by_fkey`
- **migrations** adicionado (25): `20261205120000_trava_orcamento_no_banco`, `20261205122300_hardening_workflow_lockout`, `20261205140000_backfill_alcada_aprovacao`, `20261205150000_alcada_pendente_e_policy_admin`, `20261205160000_revoga_execute_anon_funcoes_de_trigger`, `20261205161500_xbz_api_cache_resultado`, `20261205180000_solicitacoes_compradores`, `20261205200000_xbz_heartbeat_por_tenant`, `20261205210000_assinatura_digital_persistida`, `20261205230000_sla_por_fornecedor_configuravel`, `20261206010000_audit_action_block_sod`, `20261206020000_savings_goal_por_empresa`, `20261206030000_organization_id_em_solicitacoes`, `20261206040000_indices_fks_sem_indice`, `20261206060000_resolve_alert_sem_audit_logs`, `20261206063000_fill_tenant_id_guarda_organization_id`, `20261206065000_cron_run_all_health_scans`, `20261206073000_updated_at_confiavel_e_scanner_sem_falso_positivo`, `20261206080000_revoga_grants_do_papel_anon_em_public`, `20261206090000_cron_vigilancia_de_seguranca`, `20261206100000_remove_funcoes_de_teste_do_banco`, `20261206110000_limpa_baseline_secdef_de_funcoes_removidas`, `20261206120000_atualiza_assinatura_de_6_funcoes_no_baseline`, `20261206130000_fecha_inventario_security_definer`, `20261206140000_remove_funcao_unspsc_hardcoded`
- **policies (RLS)** adicionado (1): `public.approval_workflows.Admins and coordinators can delete workflows`
- **triggers** adicionado (18): `public.account_lockouts.trg_account_lockouts_set_updated_at`, `public.category_strategies.trg_category_strategies_set_updated_at`, `public.cost_centers.trg_cost_centers_set_updated_at`, `public.cron_heartbeats.trg_cron_heartbeats_set_updated_at`, `public.geo_settings.trg_geo_settings_set_updated_at`, `public.organizations.trg_organizations_set_updated_at`, `public.penalty_escalation_config.trg_penalty_escalation_config_set_updated_at`, `public.qualification_requirements.trg_qualification_requirements_set_updated_at`, `public.solicitacoes.guard_solicitacao_exige_orcamento`, `public.sourcing_events.trg_sourcing_events_set_updated_at`, `public.sourcing_pipeline.trg_sourcing_pipeline_set_updated_at`, `public.sourcing_responses.trg_sourcing_responses_set_updated_at`, `public.spot_pedidos.trg_spot_pedidos_set_updated_at`, `public.supplier_bonifications.trg_supplier_bonifications_set_updated_at`, `public.supplier_documents.trg_supplier_documents_set_updated_at`, `public.supplier_qualification_scores.trg_supplier_qualification_scores_set_updated_at`, `public.workflow_instances.trg_workflow_instances_set_updated_at`, `public.workflow_templates.trg_workflow_templates_set_updated_at`
- **types/enums** alterado (1): `public.audit_action_type`

## 2026-12-05 19:56 UTC

- **colunas** adicionado (31): `public.signature_records.content_sha256`, `public.signature_records.created_at`, `public.signature_records.id`, `public.signature_records.ip_address`, `public.signature_records.request_id`, `public.signature_records.signature_png`, `public.signature_records.signed_by`, `public.signature_records.signer_email`, `public.signature_records.signer_name`, `public.signature_records.tenant_id`, `public.signature_records.user_agent`, `public.signature_requests.contract_id`, `public.signature_requests.created_at`, `public.signature_requests.document_name`, `public.signature_requests.document_type`, `public.signature_requests.expires_at`, `public.signature_requests.id`, `public.signature_requests.message`, `public.signature_requests.requested_by`, `public.signature_requests.signed_at`, `public.signature_requests.signer_email`, `public.signature_requests.signer_name`, `public.signature_requests.status`, `public.signature_requests.tenant_id`, `public.signature_requests.updated_at`, `public.tenants.xbz_last_sync_at`, `public.xbz_api_cache.body`, `public.xbz_api_cache.created_at`, `public.xbz_api_cache.error`, `public.xbz_api_cache.req_id`, `public.xbz_api_cache.status`
- **constraints** adicionado (14): `public.signature_records.signature_records_pkey`, `public.signature_records.signature_records_request_id_fkey`, `public.signature_records.signature_records_signed_by_fkey`, `public.signature_records.signature_records_tenant_id_fkey`, `public.signature_records.signature_records_um_por_pedido`, `public.signature_requests.signature_requests_contract_id_fkey`, `public.signature_requests.signature_requests_document_name_check`, `public.signature_requests.signature_requests_document_type_check`, `public.signature_requests.signature_requests_pkey`, `public.signature_requests.signature_requests_requested_by_fkey`, `public.signature_requests.signature_requests_signer_email_check`, `public.signature_requests.signature_requests_status_check`, `public.signature_requests.signature_requests_tenant_id_fkey`, `public.xbz_api_cache.xbz_api_cache_pkey`
- **edge functions** removido (1): `xbz-api-fetch`
- **edge functions** alterado (41): `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `send-push-notification`, `spot-api`, `spot-proxy`, `system-simulation`, `telemetry`, `webauthn-authenticate`, `webauthn-register`, `weekly-report`, `weekly-summary-report`, `workflow-engine`, `xbz-proxy` … (+1)
- **functions** adicionado (9): `public.assinar_documento(p_request_id uuid, p_signature_png text, p_content_sha256 text, p_signer_name text, p_ip text, p_user_agent text)`, `public.expirar_solicitacoes_assinatura()`, `public.get_email_lockout_status(_email text)`, `public.get_solicitacoes_compradores(p_ids uuid[])`, `public.signature_requests_touch()`, `public.xbz_api_body(_req_id bigint, _from integer, _len integer)`, `public.xbz_api_cache_put(_req_id bigint)`, `public.xbz_test_probe()`, `public.xbz_watchdog_resolve_por_tenant_tenant()`
- **functions** alterado (7): `public.get_user_grupo_id()`, `public.log_login_attempt(_email text, _ip_address text, _user_agent text, _success boolean, _failure_reason text)`, `public.record_failed_login(_email text)`, `public.tenant_in_my_group(_tenant_id uuid)`, `public.xbz_api_result(_req_id bigint)`, `public.xbz_sync_watchdog()`, `public.xbz_watchdog_resolve_por_tenant()`
- **grants** adicionado (5): `public.signature_records:authenticated`, `public.signature_records:service_role`, `public.signature_requests:authenticated`, `public.signature_requests:service_role`, `public.xbz_api_cache:service_role`
- **indexes** adicionado (7): `public.idx_signature_records_tenant`, `public.idx_signature_requests_tenant_status`, `public.idx_xbz_api_cache_created`, `public.signature_records_pkey`, `public.signature_records_um_por_pedido`, `public.signature_requests_pkey`, `public.xbz_api_cache_pkey`
- **lints** adicionado (11): `fk_without_index:public.signature_records.signature_records_signed_by_fkey`, `fk_without_index:public.signature_requests.signature_requests_contract_id_fkey`, `fk_without_index:public.signature_requests.signature_requests_requested_by_fkey`, `policy_auth_fn_not_wrapped:public.approval_workflows.approval_workflows_manage_tenant`, `policy_auth_fn_not_wrapped:public.signature_records.assinatura_insere_registro`, `policy_auth_fn_not_wrapped:public.signature_records.assinatura_leitura_registros`, `policy_auth_fn_not_wrapped:public.signature_requests.assinatura_atualiza_solicitacao`, `policy_auth_fn_not_wrapped:public.signature_requests.assinatura_cria_solicitacao`, `policy_auth_fn_not_wrapped:public.signature_requests.assinatura_leitura_autenticada_requests`, `rls_no_policies:public.xbz_api_cache`, `rpc_anon_executable:public.get_email_lockout_status(_email text)`
- **lints** removido (2): `policy_auth_fn_not_wrapped:public.approval_workflows.Users can manage their organization workflows`, `rpc_anon_executable:public.record_failed_login(_email text)`
- **policies (RLS)** adicionado (8): `public.approval_workflows.approval_workflows_manage_tenant`, `public.signature_records.assinatura_insere_registro`, `public.signature_records.assinatura_leitura_registros`, `public.signature_records.tenant_isolation_signature_records`, `public.signature_requests.assinatura_atualiza_solicitacao`, `public.signature_requests.assinatura_cria_solicitacao`, `public.signature_requests.assinatura_leitura_autenticada_requests`, `public.signature_requests.tenant_isolation_signature_requests`
- **policies (RLS)** removido (1): `public.approval_workflows.Users can manage their organization workflows`
- **tabelas** adicionado (3): `public.signature_records`, `public.signature_requests`, `public.xbz_api_cache`
- **triggers** adicionado (2): `public.signature_requests.trg_signature_requests_touch`, `public.tenants.trg_tenants_xbz_last_sync`

## 2026-12-05 11:33 UTC

- **edge functions** alterado (1): `xbz-sync-pedidos`
- **functions** adicionado (3): `public.recalcular_solicitacao_ao_informar_valor()`, `public.tg_system_alerts_preenche_message()`, `public.xbz_watchdog_resolve_por_tenant()`
- **functions** alterado (7): `public.claim_alerts_batch(p_batch_size integer)`, `public.cron_watchdog()`, `public.get_effective_approver(p_approver_id uuid, p_categoria_id uuid, p_valor numeric)`, `public.get_user_role(_user_id uuid)`, `public.guard_pedido_exclusao_por_status()`, `public.resolve_stale_system_error_alerts()`, `public.xbz_sync_watchdog()`
- **migrations** adicionado (5): `20261204180000_alerta_sem_mensagem_e_heartbeat_parado`, `20261205030000_triagem_informar_valor_recalcula_alcada`, `20261205040000_guard_pedido_exclusao_com_checklist`, `20261205100000_xbz_watchdog_por_credencial`, `20261205103000_cron_watchdog_heartbeat_comparado_com_o_job_casado`
- **triggers** adicionado (3): `public.solicitacoes.b0_recalcular_ao_informar_valor`, `public.system_alerts.trg_system_alerts_message`, `public.xbz_pedidos.trg_xbz_pedidos_sync_heartbeat`

## 2026-12-05 02:16 UTC

- **edge functions** alterado (22): `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-suggestion`, `dependency-health`, `erp-sync`, `fiscal-orchestrator`, `guided-buying-ai`, `process-invoice-idp`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `receive-os-sync`, `run-audit`, `scim-v2`, `send-push-notification`, `spot-api`, `system-simulation`, `telemetry`, `webauthn-authenticate`, `workflow-engine`, `xbz-proxy`, `xbz-sync-pedidos`
- **functions** alterado (2): `public.has_role(_user_id uuid, _role app_role)`, `public.tenant_in_my_group(_tenant_id uuid)`
- **migrations** adicionado (1): `20261204190000_hardening_rls_outbox_e_user_tenants`
- **policies (RLS)** adicionado (2): `public.user_tenants.user_tenants_sem_delete_cliente`, `public.user_tenants.user_tenants_sem_insert_cliente`
- **policies (RLS)** alterado (2): `public.integration_outbox.outbox_admin_read`, `public.integration_outbox.outbox_authenticated_enqueue`

## 2026-12-04 19:37 UTC

- **edge functions** adicionado (1): `xbz-api-fetch`
- **edge functions** alterado (41): `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `send-push-notification`, `spot-api`, `spot-proxy`, `system-simulation`, `telemetry`, `webauthn-authenticate`, `webauthn-register`, `weekly-report`, `weekly-summary-report`, `workflow-engine`, `xbz-proxy` … (+1)
- **functions** adicionado (2): `public.xbz_api_enqueue(_url text)`, `public.xbz_api_result(_req_id bigint)`
- **functions** alterado (3): `public.has_role(_user_id uuid, _role app_role)`, `public.tenant_in_my_group(_tenant_id uuid)`, `public.xbz_sync_watchdog()`
- **lints** adicionado (2): `policy_auth_fn_not_wrapped:public.system_alerts.Admins update system alerts`, `policy_auth_fn_not_wrapped:public.user_tenants.Users can toggle their own default tenant`
- **migrations** adicionado (4): `20261127131500_rls_update_user_tenants_e_system_alerts`, `20261204120000_xbz_watchdog_causa_explicita_e_severidade_canonica`, `20261204150000_xbz_api_via_pg_net`, `20261204160000_xbz_api_async`
- **policies (RLS)** adicionado (2): `public.system_alerts.Admins update system alerts`, `public.user_tenants.Users can toggle their own default tenant`

## 2026-12-04 10:57 UTC

- **edge functions** alterado (2): `scim-v2`, `spot-api`
- **functions** alterado (3): `public.handle_pedido_budget_realization()`, `public.recalculate_saldo_comprometido(p_fornecedor_id uuid)`, `public.solicitacao_retem_orcamento(p_solicitacao_id uuid, p_status text)`
- **migrations** adicionado (3): `20261203020000_cancela_fluxos_criados_pelo_fuzz_test`, `20261204021000_saldo_comprometido_fornecedor`, `20261204022000_orcamento_libera_comprometido`

## 2026-12-03 22:00 UTC

- **colunas** adicionado (2): `public.solicitacoes.triagem_em`, `public.solicitacoes.triagem_motivo`
- **constraints** adicionado (1): `public.licitacao_lances.licitacao_lances_valor_lance_positivo`
- **edge functions** alterado (20): `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-suggestion`, `check-approval-escalations`, `check-expiry-alerts`, `check-sla-alerts`, `dependency-health`, `erp-sync`, `fiscal-orchestrator`, `guided-buying-ai`, `process-solicitacao-neural`, `punchout-receive`, `receive-os-sync`, `scim-v2`, `send-push-notification`, `spot-api`, `system-simulation`, `telemetry`, `webauthn-authenticate`, `workflow-engine`
- **functions** adicionado (1): `public.guard_licitacao_lance()`
- **functions** alterado (3): `public.auto_block_low_score_supplier()`, `public.auto_calculate_delivery_penalty()`, `public.update_licitacao_best_bid()`
- **grants** alterado (4): `public.budget_audit_logs:anon`, `public.budget_audit_logs:authenticated`, `public.financial_audit_logs:anon`, `public.financial_audit_logs:authenticated`
- **lints** adicionado (1): `realtime_replica_identity:public.licitacao_lances`
- **migrations** adicionado (4): `20261203030000_multa_atraso_nao_trava_entrega`, `20261203040000_trilha_auditoria_imutavel`, `20261203050000_triagem_pedidos_champions_sem_valor`, `20261204013000_regras_leilao_reverso_no_banco`
- **realtime** adicionado (2): `supabase_realtime:public.licitacao_lances`, `supabase_realtime_messages_publication:realtime.messages`
- **realtime** removido (7): `supabase_realtime_messages_publication:realtime.messages_2026_11_29`, `supabase_realtime_messages_publication:realtime.messages_2026_11_30`, `supabase_realtime_messages_publication:realtime.messages_2026_12_01`, `supabase_realtime_messages_publication:realtime.messages_2026_12_02`, `supabase_realtime_messages_publication:realtime.messages_2026_12_03`, `supabase_realtime_messages_publication:realtime.messages_2026_12_04`, `supabase_realtime_messages_publication:realtime.messages_2026_12_05`
- **triggers** adicionado (1): `public.licitacao_lances.a1_guard_licitacao_lance`

## 2026-12-02 17:57 UTC

- **edge functions** alterado (5): `dependency-health`, `punchout-receive`, `scim-v2`, `spot-api`, `webauthn-authenticate`
- **functions** alterado (1): `public.guard_pedido_item_congelado()`

## 2026-12-02 13:43 UTC

- **functions** adicionado (1): `public.guard_pedido_item_congelado()`
- **migrations** adicionado (1): `20261203010000_congelamento_fiscal_imutavel`
- **triggers** adicionado (1): `public.pedido_itens.a1_guard_pedido_item_congelado`

## 2026-12-02 03:23 UTC

- **edge functions** alterado (1): `receive-os-sync`

## 2026-12-02 02:32 UTC

- **colunas** adicionado (4): `public.xbz_pedidos.expedicao_agendamento_id`, `public.xbz_pedidos.pronto_para_retirada`, `public.xbz_pedidos.status_data`, `public.xbz_pedidos.status_retirada`
- **edge functions** alterado (9): `dependency-health`, `punchout-receive`, `receive-os-sync`, `scim-v2`, `spot-api`, `spot-proxy`, `webauthn-authenticate`, `xbz-proxy`, `xbz-sync-pedidos`
- **functions** alterado (2): `public.handle_pedido_budget_realization()`, `public.recalculate_department_budgets(p_cost_center_id uuid)`
- **indexes** adicionado (1): `public.idx_xbz_pedidos_retirada`
- **migrations** adicionado (2): `20261202050000_concluida_nao_prende_orcamento`, `20261202060000_xbz_pedidos_retirada`

## 2026-12-02 01:27 UTC

- **edge functions** alterado (6): `dependency-health`, `punchout-receive`, `receive-os-sync`, `scim-v2`, `spot-api`, `webauthn-authenticate`
- **functions** adicionado (1): `public.hook_password_verification_attempt(event jsonb)`
- **functions** alterado (7): `public.get_user_grupo_id()`, `public.has_role(_user_id uuid, _role app_role)`, `public.is_account_locked(_email text)`, `public.log_login_attempt(_email text, _ip_address text, _user_agent text, _success boolean, _failure_reason text)`, `public.tenant_in_my_group(_tenant_id uuid)`, `public.trigger_recalculate_qualification_score()`, `public.validate_solicitacao_status_transition()`
- **lints** adicionado (3): `policy_auth_fn_not_wrapped:public.cron_heartbeats.Admins can read cron heartbeats`, `policy_auth_fn_not_wrapped:public.entity_versions.Author can insert own version`, `policy_auth_fn_not_wrapped:public.entity_versions.Author or admin can view versions`
- **lints** removido (1): `policy_auth_fn_not_wrapped:public.entity_versions.Authenticated can insert versions`
- **migrations** adicionado (42): `20261126154500_rls_estoque_movimentacoes_papel_e_organizacao`, `20261126160000_current_tenant_id_resolve_por_cadastro`, `20261126161500_secdef_revoga_authenticated_manutencao`, `20261126164500_fks_aprovador_auth_users`, `20261126170000_ancora_cadeia_audit_logs`, `20261126173000_devolucoes_numero_unique`, `20261126174500_log_orfas_grants_e_escopo`, `20261126180000_unicidade_por_tenant`, `20261126181500_fiscal_documents_unicidade_nf`, `20261126183000_dropa_sql_arbitrario_e_audit_rls`, `20261126195500_check_budget_availability_le_department_budgets`, `20261127193000_perf08_mv_dashboard_kpis_refresh_diario`, `20261127200000_severity_canonica_system_alerts`, `20261128090000_grant_get_dashboard_kpis_authenticated`, `20261128120000_cron_watchdog_le_heartbeats`, `20261128130000_on_delete_restrict_historico_financeiro`, `20261128140000_spot_pedidos_tenant`, `20261128150000_neg10_sod_e_policy_approval_steps`, `20261128160000_lockout_servidor_guarda`, `20261128170000_contracts_supplier_id_uuid`, `20261128170500_bucket_product_images_config`, `20261128180000_rls_logs_arquivo_tenant`, `20261128181000_rls_organizations_spend_forecasts_tenant`, `20261128190000_notificacoes_tenant_por_empresa`, `20261128194000_supplier_qualification_scores_tenant`, `20261128195000_tenant_id_sem_default_invalido`, `20261128198000_claim_alerts_batch`, `20261128200000_alcada_auto_aprovacao_configuravel`, `20261128201000_lockout_rpc_publica`, `20261128230000_fix_orcamento_comprometido_utilizado`, `20261128230100_check_budget_availability_le_department_budgets`, `20261128231000_remove_tabelas_orfas_de_particionamento`, `20261201210000_guard_pedido_detecta_papel_no_jwt`, `20261201210100_guard_pedido_exclusao_por_status`, `20261201220000_kpis_recortam_por_empresa`, `20261201230000_orcamento_fallback_consumo_real_e_teto_mensal`, `20261202000000_recalculo_orcamento_nao_zera_sem_fonte`, `20261202001000_check_budget_availability_checa_tenant`, `20261202010000_hook_lockout_no_servidor`, `20261202020000_sla_dos_scanners_vem_do_agendamento` … (+2)
- **policies (RLS)** adicionado (3): `public.cron_heartbeats.Admins can read cron heartbeats`, `public.entity_versions.Author can insert own version`, `public.entity_versions.Author or admin can view versions`
- **policies (RLS)** removido (3): `public.cron_heartbeats.Authenticated users can read cron heartbeats`, `public.entity_versions.Authenticated can insert versions`, `public.entity_versions.Authenticated can view versions`

## 2026-12-02 00:40 UTC

- **config: auth_config** alterado (1): `auth_config`
- **constraints** adicionado (1): `public.system_alerts.system_alerts_severity_canonica_check`
- **edge functions** alterado (38): `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `maintain-partitions`, `migrate-storage-paths`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `run-audit`, `scim-v2`, `send-push-notification`, `spot-api`, `spot-proxy`, `system-simulation`, `telemetry`, `webauthn-authenticate`, `webauthn-register`, `weekly-report`, `weekly-summary-report`, `workflow-engine`, `xbz-proxy`, `xbz-sync-pedidos`
- **functions** adicionado (4): `public.cron_intervalo_minutos(p_schedule text)`, `public.guard_workflow_status_legitimo()`, `public.sla_minutos_do_job(p_jobname text)`, `public.system_alerts_severity_canonica()`
- **functions** alterado (6): `public.admin_scan_runs_sla_status()`, `public.check_budget_availability(p_cost_center_id uuid, p_valor numeric, p_data date)`, `public.is_account_locked(_email text)`, `public.log_login_attempt(_email text, _ip_address text, _user_agent text, _success boolean, _failure_reason text)`, `public.recalculate_department_budgets(p_cost_center_id uuid)`, `public.tenant_in_my_group(_tenant_id uuid)`
- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_12_05`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_28`
- **triggers** adicionado (2): `public.approval_workflows.a1_guard_workflow_status_legitimo`, `public.system_alerts.trg_system_alerts_severity_canonica`

## 2026-12-01 22:57 UTC

- **edge functions** alterado (2): `dependency-health`, `process-invoice-idp`
- **functions** adicionado (7): `public.get_compras_dashboard_metrics(p_organization_id uuid, p_period text, p_category_id uuid, p_supplier_id uuid, p_empresa_ids uuid[])`, `public.get_compras_sla_metrics(p_organization_id uuid, p_period text, p_category_id uuid, p_supplier_id uuid, p_empresa_ids uuid[])`, `public.get_fornecedores_kpis(p_organization_id uuid, p_empresa_ids uuid[])`, `public.get_pagamentos_kpis(p_organization_id uuid, p_empresa_ids uuid[])`, `public.get_pedidos_kpis(p_organization_id uuid, p_empresa_ids uuid[])`, `public.get_solicitacoes_kpis(p_organization_id uuid, p_empresa_ids uuid[])`, `public.guard_pedido_exclusao_por_status()`
- **functions** removido (6): `public.get_compras_dashboard_metrics(p_organization_id uuid, p_period text, p_category_id uuid, p_supplier_id uuid)`, `public.get_compras_sla_metrics(p_organization_id uuid, p_period text, p_category_id uuid, p_supplier_id uuid)`, `public.get_fornecedores_kpis(p_organization_id uuid)`, `public.get_pagamentos_kpis(p_organization_id uuid)`, `public.get_pedidos_kpis(p_organization_id uuid)`, `public.get_solicitacoes_kpis(p_organization_id uuid)`
- **functions** alterado (5): `public.check_budget_availability(p_cost_center_id uuid, p_valor numeric, p_data date)`, `public.cron_watchdog()`, `public.get_user_grupo_id()`, `public.guard_pedido_exige_solicitacao_aprovada()`, `public.recalculate_department_budgets(p_cost_center_id uuid)`
- **triggers** adicionado (1): `public.pedidos.a1_guard_pedido_exclusao_por_status`

## 2026-12-01 21:16 UTC

- **config: storage_config** alterado (1): `storage_config`
- **edge functions** alterado (1): `workflow-engine`

## 2026-12-01 14:16 UTC

- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_27`

## 2026-12-01 11:16 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_12_04`

## 2026-11-30 14:14 UTC

- **realtime** removido (2): `supabase_realtime_messages_publication:realtime.messages_2026_11_25`, `supabase_realtime_messages_publication:realtime.messages_2026_11_26`

## 2026-11-30 13:15 UTC

- **realtime** adicionado (2): `supabase_realtime_messages_publication:realtime.messages_2026_12_02`, `supabase_realtime_messages_publication:realtime.messages_2026_12_03`

## 2026-11-28 19:11 UTC

- **colunas** adicionado (2): `public.devolucao_itens.produto_id`, `public.devolucoes.localizacao_estoque`
- **colunas** removido (105): `public.spot_customization_options.allow_full_color`, `public.spot_customization_options.area`, `public.spot_customization_options.component_id`, `public.spot_customization_options.created_at`, `public.spot_customization_options.hotspot`, `public.spot_customization_options.id`, `public.spot_customization_options.is_default`, `public.spot_customization_options.location_id`, `public.spot_customization_options.max_colors`, `public.spot_customization_options.prices`, `public.spot_customization_options.product_reference`, `public.spot_customization_options.raw`, `public.spot_customization_options.service_code`, `public.spot_customization_options.synced_at`, `public.spot_customization_options.table_code_option`, `public.spot_customization_options.technique_code`, `public.spot_customization_options.technique_name`, `public.spot_customization_options.updated_at`, `public.spot_estoque.created_at`, `public.spot_estoque.id`, `public.spot_estoque.incoming_date`, `public.spot_estoque.incoming_quantity`, `public.spot_estoque.product_reference`, `public.spot_estoque.quantity`, `public.spot_estoque.sku`, `public.spot_estoque.synced_at`, `public.spot_estoque.updated_at`, `public.spot_produtos.brand`, `public.spot_produtos.catalogs`, `public.spot_produtos.category_name`, `public.spot_produtos.country_of_origin`, `public.spot_produtos.created_at`, `public.spot_produtos.currency`, `public.spot_produtos.description`, `public.spot_produtos.id`, `public.spot_produtos.main_image_url`, `public.spot_produtos.name`, `public.spot_produtos.raw`, `public.spot_produtos.reference`, `public.spot_produtos.synced_at` … (+65)
- **constraints** adicionado (1): `public.devolucao_itens.devolucao_itens_produto_id_fkey`
- **constraints** removido (13): `public.spot_customization_options.spot_customization_options_pkey`, `public.spot_customization_options.spot_customization_options_service_code_key`, `public.spot_estoque.spot_estoque_pkey`, `public.spot_estoque.spot_estoque_sku_key`, `public.spot_produtos.spot_produtos_pkey`, `public.spot_produtos.spot_produtos_reference_key`, `public.spot_skus.spot_skus_pkey`, `public.spot_skus.spot_skus_sku_key`, `public.xbz_cores.xbz_cores_pkey`, `public.xbz_produto_fiscal.xbz_produto_fiscal_pkey`, `public.xbz_produto_fiscal.xbz_produto_fiscal_tenant_id_produto_id_key`, `public.xbz_produtos.xbz_produtos_pkey`, `public.xbz_produtos.xbz_produtos_tenant_id_produto_id_key`
- **cron jobs** removido (3): `125:spot-api-sync-stock`, `31:spot-api-sync-catalog`, `32:spot-api-sync-customization`
- **functions** alterado (3): `public._invoke_spot_sync(_action text)`, `public.fill_tenant_id_from_profile()`, `public.update_updated_at_column()`
- **grants** removido (21): `public.spot_customization_options:anon`, `public.spot_customization_options:authenticated`, `public.spot_customization_options:service_role`, `public.spot_estoque:anon`, `public.spot_estoque:authenticated`, `public.spot_estoque:service_role`, `public.spot_produtos:anon`, `public.spot_produtos:authenticated`, `public.spot_produtos:service_role`, `public.spot_skus:anon`, `public.spot_skus:authenticated`, `public.spot_skus:service_role`, `public.xbz_cores:anon`, `public.xbz_cores:authenticated`, `public.xbz_cores:service_role`, `public.xbz_produto_fiscal:anon`, `public.xbz_produto_fiscal:authenticated`, `public.xbz_produto_fiscal:service_role`, `public.xbz_produtos:anon`, `public.xbz_produtos:authenticated`, `public.xbz_produtos:service_role`
- **indexes** adicionado (1): `public.idx_devolucao_itens_produto_id`
- **indexes** removido (24): `public.idx_spot_custom_default`, `public.idx_spot_custom_product_ref`, `public.idx_spot_estoque_product_ref`, `public.idx_spot_produtos_catalogs`, `public.idx_spot_produtos_name`, `public.idx_spot_produtos_type_legacy`, `public.idx_spot_produtos_type_new`, `public.idx_spot_skus_product_ref`, `public.idx_xbz_produtos_last_synced`, `public.idx_xbz_produtos_nome_lower`, `public.idx_xbz_produtos_sku`, `public.spot_customization_options_pkey`, `public.spot_customization_options_service_code_key`, `public.spot_estoque_pkey`, `public.spot_estoque_sku_key`, `public.spot_produtos_pkey`, `public.spot_produtos_reference_key`, `public.spot_skus_pkey`, `public.spot_skus_sku_key`, `public.xbz_cores_pkey`, `public.xbz_produto_fiscal_pkey`, `public.xbz_produto_fiscal_tenant_id_produto_id_key`, `public.xbz_produtos_pkey`, `public.xbz_produtos_tenant_id_produto_id_key`
- **lints** removido (4): `policy_auth_fn_not_wrapped:public.spot_customization_options.Allowed roles can view spot customization`, `policy_auth_fn_not_wrapped:public.spot_estoque.Allowed roles can view spot estoque`, `policy_auth_fn_not_wrapped:public.spot_produtos.Allowed roles can view spot produtos`, `policy_auth_fn_not_wrapped:public.spot_skus.Allowed roles can view spot skus`
- **migrations** adicionado (2): `20261128235000_int01_remove_espelho_catalogo_spot`, `20261128235500_devolucoes_estoque_retorno`
- **policies (RLS)** removido (7): `public.spot_customization_options.Allowed roles can view spot customization`, `public.spot_estoque.Allowed roles can view spot estoque`, `public.spot_produtos.Allowed roles can view spot produtos`, `public.spot_skus.Allowed roles can view spot skus`, `public.xbz_cores.xbz_cores_read_authenticated`, `public.xbz_produto_fiscal.xbz_produto_fiscal_group_read`, `public.xbz_produtos.xbz_produtos_group_read`
- **tabelas** removido (7): `public.spot_customization_options`, `public.spot_estoque`, `public.spot_produtos`, `public.spot_skus`, `public.xbz_cores`, `public.xbz_produto_fiscal`, `public.xbz_produtos`
- **triggers** removido (9): `public.spot_customization_options.trg_spot_custom_updated`, `public.spot_estoque.trg_spot_estoque_updated`, `public.spot_produtos.trg_spot_produtos_updated`, `public.spot_skus.trg_spot_skus_updated`, `public.xbz_cores.trg_xbz_cores_updated`, `public.xbz_produto_fiscal.a_fill_tenant_id`, `public.xbz_produto_fiscal.trg_xbz_produto_fiscal_updated`, `public.xbz_produtos.a_fill_tenant_id`, `public.xbz_produtos.trg_xbz_produtos_updated`

## 2026-11-28 17:10 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_12_01`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_24`

## 2026-11-27 20:12 UTC

- **edge functions** alterado (41): `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `send-push-notification`, `spot-api`, `spot-proxy`, `system-simulation`, `telemetry`, `webauthn-authenticate`, `webauthn-register`, `weekly-report`, `weekly-summary-report`, `workflow-engine`, `xbz-proxy` … (+1)

## 2026-11-27 01:55 UTC

- **colunas** removido (162): `public.audit_logs_202605.action_type`, `public.audit_logs_202605.created_at`, `public.audit_logs_202605.entity_description`, `public.audit_logs_202605.entity_id`, `public.audit_logs_202605.entity_type`, `public.audit_logs_202605.id`, `public.audit_logs_202605.ip_address`, `public.audit_logs_202605.metadata`, `public.audit_logs_202605.new_values`, `public.audit_logs_202605.old_values`, `public.audit_logs_202605.organization_id`, `public.audit_logs_202605.tenant_id`, `public.audit_logs_202605.user_agent`, `public.audit_logs_202605.user_email`, `public.audit_logs_202605.user_id`, `public.audit_logs_202605.user_name`, `public.audit_logs_202606.action_type`, `public.audit_logs_202606.created_at`, `public.audit_logs_202606.entity_description`, `public.audit_logs_202606.entity_id`, `public.audit_logs_202606.entity_type`, `public.audit_logs_202606.id`, `public.audit_logs_202606.ip_address`, `public.audit_logs_202606.metadata`, `public.audit_logs_202606.new_values`, `public.audit_logs_202606.old_values`, `public.audit_logs_202606.organization_id`, `public.audit_logs_202606.tenant_id`, `public.audit_logs_202606.user_agent`, `public.audit_logs_202606.user_email`, `public.audit_logs_202606.user_id`, `public.audit_logs_202606.user_name`, `public.audit_logs_202607.action_type`, `public.audit_logs_202607.created_at`, `public.audit_logs_202607.entity_description`, `public.audit_logs_202607.entity_id`, `public.audit_logs_202607.entity_type`, `public.audit_logs_202607.id`, `public.audit_logs_202607.ip_address`, `public.audit_logs_202607.metadata` … (+122)
- **constraints** removido (28): `public.audit_logs_202605.audit_logs_202605_pkey`, `public.audit_logs_202605.audit_logs_organization_id_fkey`, `public.audit_logs_202605.audit_logs_tenant_id_fkey`, `public.audit_logs_202605.audit_logs_user_id_fkey`, `public.audit_logs_202606.audit_logs_202606_pkey`, `public.audit_logs_202606.audit_logs_organization_id_fkey`, `public.audit_logs_202606.audit_logs_tenant_id_fkey`, `public.audit_logs_202606.audit_logs_user_id_fkey`, `public.audit_logs_202607.audit_logs_202607_pkey`, `public.audit_logs_202607.audit_logs_organization_id_fkey`, `public.audit_logs_202607.audit_logs_tenant_id_fkey`, `public.audit_logs_202607.audit_logs_user_id_fkey`, `public.audit_logs_202608.audit_logs_202608_pkey`, `public.audit_logs_202608.audit_logs_organization_id_fkey`, `public.audit_logs_202608.audit_logs_tenant_id_fkey`, `public.audit_logs_202608.audit_logs_user_id_fkey`, `public.audit_logs_202609.audit_logs_202609_pkey`, `public.audit_logs_202609.audit_logs_organization_id_fkey`, `public.audit_logs_202609.audit_logs_tenant_id_fkey`, `public.audit_logs_202609.audit_logs_user_id_fkey`, `public.audit_logs_legacy_20260712.audit_logs_legacy_20260712_pkey`, `public.telemetry_logs_202605.telemetry_logs_202605_pkey`, `public.telemetry_logs_202606.telemetry_logs_202606_pkey`, `public.telemetry_logs_202607.telemetry_logs_202607_pkey`, `public.telemetry_logs_202608.telemetry_logs_202608_pkey`, `public.telemetry_logs_202609.telemetry_logs_202609_pkey`, `public.telemetry_logs_legacy_20260712.telemetry_logs_legacy_20260712_pkey`, `public.telemetry_logs_legacy_20260712.telemetry_logs_user_id_fkey`
- **functions** adicionado (3): `public.check_budget_availability(p_cost_center_id uuid, p_valor numeric, p_data date)`, `public.recalculate_department_budgets(p_cost_center_id uuid)`, `public.solicitacao_retem_orcamento(p_solicitacao_id uuid, p_status text)`
- **functions** removido (1): `public.check_budget_availability(p_cost_center_id uuid, p_valor numeric)`
- **functions** alterado (6): `public.apply_lgpd_retention()`, `public.check_telemetry_alerts()`, `public.fill_tenant_id_from_profile()`, `public.handle_pedido_budget_realization()`, `public.sync_budget_on_payment()`, `public.update_budget_on_solicitacao_change()`
- **grants** removido (36): `public.audit_logs_202605:anon`, `public.audit_logs_202605:authenticated`, `public.audit_logs_202605:service_role`, `public.audit_logs_202606:anon`, `public.audit_logs_202606:authenticated`, `public.audit_logs_202606:service_role`, `public.audit_logs_202607:anon`, `public.audit_logs_202607:authenticated`, `public.audit_logs_202607:service_role`, `public.audit_logs_202608:anon`, `public.audit_logs_202608:authenticated`, `public.audit_logs_202608:service_role`, `public.audit_logs_202609:anon`, `public.audit_logs_202609:authenticated`, `public.audit_logs_202609:service_role`, `public.audit_logs_legacy_20260712:anon`, `public.audit_logs_legacy_20260712:authenticated`, `public.audit_logs_legacy_20260712:service_role`, `public.telemetry_logs_202605:anon`, `public.telemetry_logs_202605:authenticated`, `public.telemetry_logs_202605:service_role`, `public.telemetry_logs_202606:anon`, `public.telemetry_logs_202606:authenticated`, `public.telemetry_logs_202606:service_role`, `public.telemetry_logs_202607:anon`, `public.telemetry_logs_202607:authenticated`, `public.telemetry_logs_202607:service_role`, `public.telemetry_logs_202608:anon`, `public.telemetry_logs_202608:authenticated`, `public.telemetry_logs_202608:service_role`, `public.telemetry_logs_202609:anon`, `public.telemetry_logs_202609:authenticated`, `public.telemetry_logs_202609:service_role`, `public.telemetry_logs_legacy_20260712:anon`, `public.telemetry_logs_legacy_20260712:authenticated`, `public.telemetry_logs_legacy_20260712:service_role`
- **indexes** removido (84): `public.audit_logs_202605_action_type_idx`, `public.audit_logs_202605_created_at_idx`, `public.audit_logs_202605_entity_id_idx`, `public.audit_logs_202605_entity_type_entity_id_idx`, `public.audit_logs_202605_entity_type_idx`, `public.audit_logs_202605_organization_id_created_at_idx`, `public.audit_logs_202605_pkey`, `public.audit_logs_202605_tenant_id_idx`, `public.audit_logs_202605_user_id_idx`, `public.audit_logs_202606_action_type_idx`, `public.audit_logs_202606_created_at_idx`, `public.audit_logs_202606_entity_id_idx`, `public.audit_logs_202606_entity_type_entity_id_idx`, `public.audit_logs_202606_entity_type_idx`, `public.audit_logs_202606_organization_id_created_at_idx`, `public.audit_logs_202606_pkey`, `public.audit_logs_202606_tenant_id_idx`, `public.audit_logs_202606_user_id_idx`, `public.audit_logs_202607_action_type_idx`, `public.audit_logs_202607_created_at_idx`, `public.audit_logs_202607_entity_id_idx`, `public.audit_logs_202607_entity_type_entity_id_idx`, `public.audit_logs_202607_entity_type_idx`, `public.audit_logs_202607_organization_id_created_at_idx`, `public.audit_logs_202607_pkey`, `public.audit_logs_202607_tenant_id_idx`, `public.audit_logs_202607_user_id_idx`, `public.audit_logs_202608_action_type_idx`, `public.audit_logs_202608_created_at_idx`, `public.audit_logs_202608_entity_id_idx`, `public.audit_logs_202608_entity_type_entity_id_idx`, `public.audit_logs_202608_entity_type_idx`, `public.audit_logs_202608_organization_id_created_at_idx`, `public.audit_logs_202608_pkey`, `public.audit_logs_202608_tenant_id_idx`, `public.audit_logs_202608_user_id_idx`, `public.audit_logs_202609_action_type_idx`, `public.audit_logs_202609_created_at_idx`, `public.audit_logs_202609_entity_id_idx`, `public.audit_logs_202609_entity_type_entity_id_idx` … (+44)
- **lints** removido (16): `policy_auth_fn_not_wrapped:public.audit_logs_202605.admin_read_partition`, `policy_auth_fn_not_wrapped:public.audit_logs_202606.admin_read_partition`, `policy_auth_fn_not_wrapped:public.audit_logs_202607.admin_read_partition`, `policy_auth_fn_not_wrapped:public.audit_logs_202608.admin_read_partition`, `policy_auth_fn_not_wrapped:public.audit_logs_202609.admin_read_partition`, `policy_auth_fn_not_wrapped:public.audit_logs_legacy_20260712.admin_read_partition`, `policy_auth_fn_not_wrapped:public.audit_logs_legacy_20260712.audit_logs_legacy_admin_read`, `policy_auth_fn_not_wrapped:public.telemetry_logs_202605.admin_read_partition`, `policy_auth_fn_not_wrapped:public.telemetry_logs_202606.admin_read_partition`, `policy_auth_fn_not_wrapped:public.telemetry_logs_202607.admin_read_partition`, `policy_auth_fn_not_wrapped:public.telemetry_logs_202608.admin_read_partition`, `policy_auth_fn_not_wrapped:public.telemetry_logs_202609.admin_read_partition`, `policy_auth_fn_not_wrapped:public.telemetry_logs_legacy_20260712.Admins can view telemetry logs`, `policy_auth_fn_not_wrapped:public.telemetry_logs_legacy_20260712.admin_read_partition`, `policy_auth_fn_not_wrapped:public.telemetry_logs_legacy_20260712.admins_read_legacy_telemetry`, `policy_auth_fn_not_wrapped:public.telemetry_logs_legacy_20260712.authenticated_insert_telemetry_logs`
- **policies (RLS)** removido (40): `public.audit_logs_202605.admin_read_partition`, `public.audit_logs_202605.service_role_all_partition`, `public.audit_logs_202605.tenant_isolation_audit_logs_202605`, `public.audit_logs_202606.admin_read_partition`, `public.audit_logs_202606.service_role_all_partition`, `public.audit_logs_202606.tenant_isolation_audit_logs_202606`, `public.audit_logs_202607.admin_read_partition`, `public.audit_logs_202607.service_role_all_partition`, `public.audit_logs_202607.tenant_isolation_audit_logs_202607`, `public.audit_logs_202608.admin_read_partition`, `public.audit_logs_202608.service_role_all_partition`, `public.audit_logs_202608.tenant_isolation_audit_logs_202608`, `public.audit_logs_202609.admin_read_partition`, `public.audit_logs_202609.service_role_all_partition`, `public.audit_logs_202609.tenant_isolation_audit_logs_202609`, `public.audit_logs_legacy_20260712.admin_read_partition`, `public.audit_logs_legacy_20260712.audit_logs_legacy_admin_read`, `public.audit_logs_legacy_20260712.service_role_all_partition`, `public.audit_logs_legacy_20260712.tenant_isolation_audit_logs_legacy_20260712`, `public.telemetry_logs_202605.admin_read_partition`, `public.telemetry_logs_202605.service_role_all_partition`, `public.telemetry_logs_202605.tenant_isolation_telemetry_logs_202605`, `public.telemetry_logs_202606.admin_read_partition`, `public.telemetry_logs_202606.service_role_all_partition`, `public.telemetry_logs_202606.tenant_isolation_telemetry_logs_202606`, `public.telemetry_logs_202607.admin_read_partition`, `public.telemetry_logs_202607.service_role_all_partition`, `public.telemetry_logs_202607.tenant_isolation_telemetry_logs_202607`, `public.telemetry_logs_202608.admin_read_partition`, `public.telemetry_logs_202608.service_role_all_partition`, `public.telemetry_logs_202608.tenant_isolation_telemetry_logs_202608`, `public.telemetry_logs_202609.admin_read_partition`, `public.telemetry_logs_202609.service_role_all_partition`, `public.telemetry_logs_202609.tenant_isolation_telemetry_logs_202609`, `public.telemetry_logs_legacy_20260712.Admins can view telemetry logs`, `public.telemetry_logs_legacy_20260712.admin_read_partition`, `public.telemetry_logs_legacy_20260712.admins_read_legacy_telemetry`, `public.telemetry_logs_legacy_20260712.authenticated_insert_telemetry_logs`, `public.telemetry_logs_legacy_20260712.service_role_all_partition`, `public.telemetry_logs_legacy_20260712.tenant_isolation_telemetry_logs_legacy_20260712`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_23`
- **tabelas** removido (12): `public.audit_logs_202605`, `public.audit_logs_202606`, `public.audit_logs_202607`, `public.audit_logs_202608`, `public.audit_logs_202609`, `public.audit_logs_legacy_20260712`, `public.telemetry_logs_202605`, `public.telemetry_logs_202606`, `public.telemetry_logs_202607`, `public.telemetry_logs_202608`, `public.telemetry_logs_202609`, `public.telemetry_logs_legacy_20260712`
- **triggers** removido (17): `public.audit_logs_202605.a_fill_tenant_id`, `public.audit_logs_202606.a_fill_tenant_id`, `public.audit_logs_202607.a_fill_tenant_id`, `public.audit_logs_202608.a_fill_tenant_id`, `public.audit_logs_202609.a_fill_tenant_id`, `public.audit_logs_legacy_20260712.a_fill_tenant_id`, `public.telemetry_logs_202605.a_fill_tenant_id`, `public.telemetry_logs_202605.trigger_check_telemetry_alerts`, `public.telemetry_logs_202606.a_fill_tenant_id`, `public.telemetry_logs_202606.trigger_check_telemetry_alerts`, `public.telemetry_logs_202607.a_fill_tenant_id`, `public.telemetry_logs_202607.trigger_check_telemetry_alerts`, `public.telemetry_logs_202608.a_fill_tenant_id`, `public.telemetry_logs_202608.trigger_check_telemetry_alerts`, `public.telemetry_logs_202609.a_fill_tenant_id`, `public.telemetry_logs_202609.trigger_check_telemetry_alerts`, `public.telemetry_logs_legacy_20260712.a_fill_tenant_id`

## 2026-11-27 01:14 UTC

- **edge functions** alterado (1): `alert-dispatcher`
- **functions** alterado (8): `public.calculate_supplier_qualification_score(p_fornecedor_id uuid)`, `public.check_budget_availability(p_cost_center_id uuid, p_valor numeric)`, `public.claim_alerts_batch(p_batch_size integer)`, `public.fill_tenant_id_from_profile()`, `public.fill_tenant_id_from_supplier()`, `public.get_user_grupo_id()`, `public.has_role(_user_id uuid, _role app_role)`, `public.tenant_in_my_group(_tenant_id uuid)`

## 2026-11-27 00:33 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_30`

## 2026-11-26 23:30 UTC

- **colunas** alterado (1): `public.contracts.supplier_id`
- **constraints** adicionado (1): `public.contracts.contracts_supplier_id_fkey`
- **edge functions** alterado (41): `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `send-push-notification`, `spot-api`, `spot-proxy`, `system-simulation`, `telemetry`, `webauthn-authenticate`, `webauthn-register`, `weekly-report`, `weekly-summary-report`, `workflow-engine`, `xbz-proxy` … (+1)
- **functions** adicionado (2): `public.aprovador_pode_decidir_etapa(p_workflow_id uuid, p_etapa integer, p_status text, p_aprovador_id uuid, p_aprovador_efetivo_id uuid, p_uid uuid)`, `public.validar_decisao_approval_step()`
- **functions** alterado (12): `public.apply_penalty_escalation()`, `public.auto_approve_low_value_solicitacao()`, `public.auto_block_low_score_supplier()`, `public.auto_calculate_delivery_penalty()`, `public.check_workflow_sod(p_instance_id uuid, p_approver_id uuid, p_entity_id uuid)`, `public.clear_login_lockout(_email text)`, `public.fill_tenant_id_from_profile()`, `public.has_role(_user_id uuid, _role app_role)`, `public.is_account_locked(_email text)`, `public.is_ip_whitelisted(_ip_address text)`, `public.log_login_attempt(_email text, _ip_address text, _user_agent text, _success boolean, _failure_reason text)`, `public.record_failed_login(_email text)`
- **grants** adicionado (1): `public.supplier_compliance_summary:anon`
- **indexes** adicionado (1): `public.idx_contracts_supplier_id`
- **lints** adicionado (1): `policy_auth_fn_not_wrapped:public.approval_steps.approval_steps_aprovador_decide_etapa`
- **lints** removido (1): `policy_auth_fn_not_wrapped:public.approval_steps.Approvers can update their steps`
- **policies (RLS)** adicionado (1): `public.approval_steps.approval_steps_aprovador_decide_etapa`
- **policies (RLS)** removido (1): `public.approval_steps.Approvers can update their steps`
- **triggers** adicionado (1): `public.approval_steps.trg_approval_steps_decisao`
- **views** alterado (1): `public.supplier_compliance_summary`

## 2026-11-26 20:29 UTC

- **colunas** adicionado (1): `public.system_alerts.dispatch_lease_until`
- **edge functions** alterado (2): `alert-dispatcher`, `process-outbox`
- **functions** adicionado (1): `public.claim_alerts_batch(p_batch_size integer)`
- **functions** alterado (3): `public.is_account_locked(_email text)`, `public.log_login_attempt(_email text, _ip_address text, _user_agent text, _success boolean, _failure_reason text)`, `public.record_failed_login(_email text)`
- **indexes** adicionado (1): `public.idx_system_alerts_fila_dispatch`

## 2026-11-26 19:16 UTC

- **colunas** alterado (43): `public.approval_delegations.tenant_id`, `public.approval_hierarchy.tenant_id`, `public.approval_history.tenant_id`, `public.approval_rules.tenant_id`, `public.approval_steps.tenant_id`, `public.approval_workflows.tenant_id`, `public.auction_bids.tenant_id`, `public.budget_transactions.tenant_id`, `public.category_strategies.tenant_id`, `public.contact_notes.tenant_id`, `public.contract_documents.tenant_id`, `public.contract_history.tenant_id`, `public.contract_items.tenant_id`, `public.contract_penalties.tenant_id`, `public.contracts.tenant_id`, `public.cost_centers.tenant_id`, `public.creditos_fornecedor.tenant_id`, `public.department_budgets.tenant_id`, `public.devolucao_itens.tenant_id`, `public.devolucoes.tenant_id`, `public.fornecedor_categorias.tenant_id`, `public.licitacao_lances.tenant_id`, `public.licitacao_propostas.tenant_id`, `public.licitacoes.tenant_id`, `public.order_contracts.tenant_id`, `public.payment_history.tenant_id`, `public.penalty_escalation_config.tenant_id`, `public.receiving_checklists.tenant_id`, `public.sourcing_awards.tenant_id`, `public.sourcing_event_criteria.tenant_id`, `public.sourcing_event_lots.tenant_id`, `public.sourcing_event_questions.tenant_id`, `public.sourcing_events.tenant_id`, `public.sourcing_invitations.tenant_id`, `public.sourcing_pipeline.tenant_id`, `public.sourcing_response_answers.tenant_id`, `public.sourcing_response_items.tenant_id`, `public.sourcing_responses.tenant_id`, `public.spend_forecasts.tenant_id`, `public.supplier_bonifications.tenant_id` … (+3)
- **edge functions** alterado (3): `check-approval-escalations`, `spot-api`, `spot-proxy`
- **functions** adicionado (1): `public.fill_tenant_id_from_supplier()`
- **functions** alterado (6): `public.auto_block_low_score_supplier()`, `public.auto_calculate_delivery_penalty()`, `public.clear_login_lockout(_email text)`, `public.fill_tenant_id_from_profile()`, `public.has_role(_user_id uuid, _role app_role)`, `public.tenant_in_my_group(_tenant_id uuid)`
- **policies (RLS)** adicionado (13): `public.audit_logs_202605.tenant_isolation_audit_logs_202605`, `public.audit_logs_202606.tenant_isolation_audit_logs_202606`, `public.audit_logs_202607.tenant_isolation_audit_logs_202607`, `public.audit_logs_202608.tenant_isolation_audit_logs_202608`, `public.audit_logs_202609.tenant_isolation_audit_logs_202609`, `public.audit_logs_legacy_20260712.tenant_isolation_audit_logs_legacy_20260712`, `public.telemetry_logs.tenant_isolation_telemetry_logs`, `public.telemetry_logs_202605.tenant_isolation_telemetry_logs_202605`, `public.telemetry_logs_202606.tenant_isolation_telemetry_logs_202606`, `public.telemetry_logs_202607.tenant_isolation_telemetry_logs_202607`, `public.telemetry_logs_202608.tenant_isolation_telemetry_logs_202608`, `public.telemetry_logs_202609.tenant_isolation_telemetry_logs_202609`, `public.telemetry_logs_legacy_20260712.tenant_isolation_telemetry_logs_legacy_20260712`
- **policies (RLS)** alterado (3): `public.organizations.Users can see their organizations`, `public.spend_forecasts.Tenant isolation for spend_forecasts`, `storage.objects.storage_produtos_leitura_publica`
- **storage buckets** alterado (1): `product-images`
- **triggers** adicionado (63): `public.active_sessions.a_fill_tenant_id`, `public.approval_hierarchy.a_fill_tenant_id`, `public.auction_bids.a_fill_tenant_id`, `public.audit_logs_202605.a_fill_tenant_id`, `public.audit_logs_202606.a_fill_tenant_id`, `public.audit_logs_202607.a_fill_tenant_id`, `public.audit_logs_202608.a_fill_tenant_id`, `public.audit_logs_202609.a_fill_tenant_id`, `public.audit_logs_legacy_20260712.a_fill_tenant_id`, `public.budget_transactions.a_fill_tenant_id`, `public.categorias.a_fill_tenant_id`, `public.category_strategies.a_fill_tenant_id`, `public.contract_penalties.a_fill_tenant_id`, `public.erp_connections.a_fill_tenant_id`, `public.erp_sync_log.a_fill_tenant_id`, `public.fiscal_events.a_fill_tenant_id`, `public.fornecedor_categorias.a_fill_tenant_id`, `public.integration_outbox.a_fill_tenant_id`, `public.notifications.a_fill_tenant_id`, `public.order_contracts.a_fill_tenant_id`, `public.profiles.a_fill_tenant_id`, `public.punchout_catalogs.a_fill_tenant_id`, `public.punchout_sessions.a_fill_tenant_id`, `public.receiving_checklists.a_fill_tenant_id`, `public.savings_tracker.a_fill_tenant_id`, `public.scim_provisioning_log.a_fill_tenant_id`, `public.sourcing_awards.a_fill_tenant_id`, `public.sourcing_event_questions.a_fill_tenant_id`, `public.sourcing_pipeline.a_fill_tenant_id`, `public.sourcing_projects.a_fill_tenant_id`, `public.sourcing_response_answers.a_fill_tenant_id`, `public.sourcing_response_items.a_fill_tenant_id`, `public.sourcing_responses.a_fill_tenant_id`, `public.spend_forecasts.a_fill_tenant_id`, `public.spot_pedidos.a_fill_tenant_id`, `public.supplier_documents.a_fill_tenant_id`, `public.supplier_qualification_scores.a_fill_tenant_id`, `public.supplier_qualification_scores.a_fill_tenant_id_supplier`, `public.system_alerts.a_fill_tenant_id`, `public.telemetry_logs.a_fill_tenant_id` … (+23)

## 2026-11-26 18:15 UTC

- **colunas** adicionado (1): `public.spot_pedidos.tenant_id`
- **constraints** adicionado (1): `public.spot_pedidos.spot_pedidos_tenant_id_fkey`
- **constraints** alterado (4): `public.cotacoes.cotacoes_solicitacao_id_fkey`, `public.creditos_fornecedor.creditos_fornecedor_fornecedor_id_fkey`, `public.payment_history.payment_history_pagamento_id_fkey`, `public.receiving_checklists.receiving_checklists_pedido_id_fkey`
- **edge functions** alterado (1): `run-audit`
- **functions** adicionado (1): `public.audit_rls_policies()`
- **functions** removido (2): `public.exec_sql(sql_query text)`, `public.execute_read_query(p_sql text)`
- **indexes** adicionado (3): `public.idx_spot_pedidos_tenant`, `public.uq_fiscal_documents_chave`, `public.uq_fiscal_documents_nf`
- **policies (RLS)** adicionado (1): `public.spot_pedidos.tenant_isolation_spot_pedidos`

## 2026-11-26 17:11 UTC

- **colunas** adicionado (4): `public.audit_logs_ancora.atualizado_em`, `public.audit_logs_ancora.id`, `public.audit_logs_ancora.registro_hash`, `public.audit_logs_ancora.sequencia`
- **constraints** adicionado (12): `public.approval_delegations.approval_delegations_delegado_id_fkey`, `public.approval_delegations.approval_delegations_delegante_id_fkey`, `public.approval_history.approval_history_usuario_id_fkey`, `public.approval_rules.approval_rules_escalacao_para_fkey`, `public.approval_steps.approval_steps_aprovador_efetivo_id_fkey`, `public.approval_steps.approval_steps_aprovador_id_fkey`, `public.audit_logs_ancora.audit_logs_ancora_id_check`, `public.audit_logs_ancora.audit_logs_ancora_pkey`, `public.devolucoes.devolucoes_aprovador_id_fkey`, `public.devolucoes.devolucoes_solicitante_id_fkey`, `public.licitacoes.licitacoes_responsavel_id_fkey`, `public.receiving_checklists.receiving_checklists_inspector_id_fkey`
- **constraints** removido (10): `public.contracts.contracts_contract_number_key`, `public.cost_centers.cost_centers_code_key`, `public.cotacoes.cotacoes_numero_key`, `public.fornecedores.fornecedores_cnpj_key`, `public.fornecedores.fornecedores_codigo_key`, `public.licitacoes.licitacoes_numero_key`, `public.pagamentos.pagamentos_numero_key`, `public.pedidos.pedidos_numero_key`, `public.produtos.produtos_codigo_key`, `public.solicitacoes.solicitacoes_numero_key`
- **functions** alterado (7): `public.apply_lgpd_retention()`, `public.audit_log_conteudo_canonico(r audit_logs)`, `public.has_role(_user_id uuid, _role app_role)`, `public.maintain_monthly_partitions(p_parent_table text, p_ahead_months integer, p_retain_months integer)`, `public.tenant_in_my_group(_tenant_id uuid)`, `public.upsert_cron_heartbeat(p_job_name text, p_status text, p_error text)`, `public.verificar_integridade_audit_logs()`
- **grants** adicionado (1): `public.audit_logs_ancora:service_role`
- **grants** alterado (24): `public.audit_logs_202605:anon`, `public.audit_logs_202605:authenticated`, `public.audit_logs_202606:anon`, `public.audit_logs_202606:authenticated`, `public.audit_logs_202607:anon`, `public.audit_logs_202607:authenticated`, `public.audit_logs_202608:anon`, `public.audit_logs_202608:authenticated`, `public.audit_logs_202609:anon`, `public.audit_logs_202609:authenticated`, `public.audit_logs_legacy_20260712:anon`, `public.audit_logs_legacy_20260712:authenticated`, `public.telemetry_logs_202605:anon`, `public.telemetry_logs_202605:authenticated`, `public.telemetry_logs_202606:anon`, `public.telemetry_logs_202606:authenticated`, `public.telemetry_logs_202607:anon`, `public.telemetry_logs_202607:authenticated`, `public.telemetry_logs_202608:anon`, `public.telemetry_logs_202608:authenticated`, `public.telemetry_logs_202609:anon`, `public.telemetry_logs_202609:authenticated`, `public.telemetry_logs_legacy_20260712:anon`, `public.telemetry_logs_legacy_20260712:authenticated`
- **indexes** adicionado (11): `public.audit_logs_ancora_pkey`, `public.uq_contracts_tenant_contract_number`, `public.uq_cost_centers_tenant_code`, `public.uq_cotacoes_tenant_numero`, `public.uq_devolucoes_tenant_numero`, `public.uq_fornecedores_tenant_codigo`, `public.uq_licitacoes_tenant_numero`, `public.uq_pagamentos_tenant_numero`, `public.uq_pedidos_tenant_numero`, `public.uq_produtos_tenant_codigo`, `public.uq_solicitacoes_tenant_numero`
- **indexes** removido (10): `public.contracts_contract_number_key`, `public.cost_centers_code_key`, `public.cotacoes_numero_key`, `public.fornecedores_cnpj_key`, `public.fornecedores_codigo_key`, `public.licitacoes_numero_key`, `public.pagamentos_numero_key`, `public.pedidos_numero_key`, `public.produtos_codigo_key`, `public.solicitacoes_numero_key`
- **lints** adicionado (13): `fk_without_index:public.approval_delegations.approval_delegations_delegado_id_fkey`, `fk_without_index:public.approval_delegations.approval_delegations_delegante_id_fkey`, `fk_without_index:public.approval_history.approval_history_usuario_id_fkey`, `fk_without_index:public.approval_rules.approval_rules_escalacao_para_fkey`, `fk_without_index:public.approval_steps.approval_steps_aprovador_efetivo_id_fkey`, `fk_without_index:public.approval_steps.approval_steps_aprovador_id_fkey`, `fk_without_index:public.devolucoes.devolucoes_aprovador_id_fkey`, `fk_without_index:public.devolucoes.devolucoes_solicitante_id_fkey`, `fk_without_index:public.licitacoes.licitacoes_responsavel_id_fkey`, `fk_without_index:public.receiving_checklists.receiving_checklists_inspector_id_fkey`, `policy_auth_fn_not_wrapped:public.audit_logs_legacy_20260712.admin_read_partition`, `policy_auth_fn_not_wrapped:public.telemetry_logs_legacy_20260712.admin_read_partition`, `rls_no_policies:public.audit_logs_ancora`
- **policies (RLS)** adicionado (4): `public.audit_logs_legacy_20260712.admin_read_partition`, `public.audit_logs_legacy_20260712.service_role_all_partition`, `public.telemetry_logs_legacy_20260712.admin_read_partition`, `public.telemetry_logs_legacy_20260712.service_role_all_partition`
- **policies (RLS)** alterado (10): `public.audit_logs_202605.admin_read_partition`, `public.audit_logs_202606.admin_read_partition`, `public.audit_logs_202607.admin_read_partition`, `public.audit_logs_202608.admin_read_partition`, `public.audit_logs_202609.admin_read_partition`, `public.telemetry_logs_202605.admin_read_partition`, `public.telemetry_logs_202606.admin_read_partition`, `public.telemetry_logs_202607.admin_read_partition`, `public.telemetry_logs_202608.admin_read_partition`, `public.telemetry_logs_202609.admin_read_partition`
- **tabelas** adicionado (1): `public.audit_logs_ancora`

## 2026-11-26 16:26 UTC

- **functions** adicionado (1): `public.guard_pedido_exige_solicitacao_aprovada()`
- **functions** alterado (8): `public.auto_transition_solicitacao_on_pedido_created()`, `public.current_tenant_id()`, `public.get_user_grupo_id()`, `public.grant_tenant_access_on_insert()`, `public.handle_new_user()`, `public.has_role(_user_id uuid, _role app_role)`, `public.tenant_in_my_group(_tenant_id uuid)`, `public.update_estoque_saldo()`
- **lints** adicionado (1): `policy_auth_fn_not_wrapped:public.estoque_movimentacoes.estoque_movimentacoes_insert_papeis`
- **lints** removido (1): `policy_auth_fn_not_wrapped:public.estoque_movimentacoes.Movimentações: inserir na própria organização`
- **migrations** adicionado (2): `20261126121047_guard_pedido_exige_solicitacao_aprovada`, `20261126122905_handle_new_user_papel_viewer`
- **policies (RLS)** adicionado (1): `public.estoque_movimentacoes.estoque_movimentacoes_insert_papeis`
- **policies (RLS)** removido (1): `public.estoque_movimentacoes.Movimentações: inserir na própria organização`
- **triggers** adicionado (1): `public.pedidos.a1_guard_pedido_exige_solicitacao_aprovada`

## 2026-11-26 15:17 UTC

- **edge functions** alterado (32): `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `dependency-health`, `erp-sync`, `escalate-solicitacao`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `maintain-partitions`, `process-invoice-idp`, `process-solicitacao-neural`, `punchout-receive`, `receive-os-sync`, `scim-v2`, `send-push-notification`, `spot-api`, `spot-proxy`, `system-simulation`, `telemetry`, `webauthn-authenticate`, `weekly-report`, `weekly-summary-report`, `workflow-engine`, `xbz-proxy`, `xbz-sync-pedidos`
- **functions** alterado (11): `public.admin_scan_runs_sla_status()`, `public.auto_transition_solicitacao_on_cotacao_approval()`, `public.cleanup_health_scan_runs()`, `public.get_compras_dashboard_metrics(p_organization_id uuid, p_period text, p_category_id uuid, p_supplier_id uuid)`, `public.get_dashboard_kpis(_from date, _to date)`, `public.refresh_mv_dashboard_kpis()`, `public.resolve_stale_system_error_alerts()`, `public.tenant_in_my_group(_tenant_id uuid)`, `public.trg_cotacao_approved_transition()`, `public.trigger_recalculate_qualification_score()`, `public.validate_solicitacao_status_transition()`
- **migrations** adicionado (3): `20261126115421_fix_cotacao_nao_aprova_solicitacao`, `20261126150000_remove_trigger_duplicado_solicitacoes_e_qualificacao`, `20261126151000_admin_scan_runs_sla_catalogo_real`
- **triggers** removido (2): `public.solicitacoes.trg_validate_solicitacao_status`, `public.supplier_documents.trg_recalculate_qualification_score`

## 2026-11-26 13:27 UTC

- **cron jobs** adicionado (1): `125:spot-api-sync-stock`
- **cron jobs** removido (1): `122:spot-api-sync-stock`
- **edge functions** alterado (7): `alert-dispatcher`, `dependency-health`, `punchout-receive`, `receive-os-sync`, `scim-v2`, `webauthn-authenticate`, `xbz-sync-pedidos`
- **functions** alterado (3): `public._invoke_spot_sync(_action text)`, `public.cleanup_old_query_telemetry()`, `public.cleanup_old_spot_sync_log()`
- **migrations** adicionado (3): `20261127170000_reduz_frequencia_cron_spot_stock`, `20261127180000_perf05_indices_system_alerts_e_spot_sync_log`, `20261127190000_perf08_dropa_indices_redundantes`

## 2026-11-26 12:18 UTC

- **edge functions** alterado (38): `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `send-push-notification`, `spot-proxy`, `system-simulation`, `telemetry`, `webauthn-authenticate`, `webauthn-register`, `weekly-report`, `weekly-summary-report`, `workflow-engine`, `xbz-proxy`, `xbz-sync-pedidos`

## 2026-11-26 11:12 UTC

- **edge functions** alterado (2): `alert-dispatcher`, `spot-api`

## 2026-11-26 10:13 UTC

- **edge functions** alterado (6): `check-approval-escalations`, `check-cotacao-followup`, `punchout-receive`, `scim-v2`, `send-push-notification`, `spot-api`

## 2026-11-26 09:14 UTC

- **cron jobs** adicionado (1): `124:cleanup-spot-api-sync-log`
- **cron jobs** alterado (1): `19:refresh-mv-dashboard-kpis`
- **functions** adicionado (1): `public.cleanup_old_spot_sync_log()`
- **indexes** adicionado (2): `public.idx_spot_sync_log_created`, `public.idx_system_alerts_created_desc`
- **indexes** removido (22): `public.idx_approval_steps_workflow_id`, `public.idx_approval_workflows_org`, `public.idx_audit_logs_entity_type`, `public.idx_categorias_org`, `public.idx_cotacoes_fornecedor`, `public.idx_cotacoes_solicitacao`, `public.idx_cotacoes_status`, `public.idx_fornecedores_org`, `public.idx_pagamentos_org`, `public.idx_pagamentos_status`, `public.idx_pagamentos_vencimento`, `public.idx_pedidos_fornecedor`, `public.idx_pedidos_organization_id`, `public.idx_pedidos_status`, `public.idx_produtos_org`, `public.idx_rate_limit_logs_ip`, `public.idx_saved_filters_user_id`, `public.idx_solicitacoes_organization_id`, `public.idx_solicitacoes_status`, `public.idx_workflow_approvals_instance_id`, `public.idx_workflow_edges_source_node_id`, `public.idx_workflow_logs_instance_id`
- **indexes** alterado (1): `public.idx_system_alerts_pending_dispatch`

## 2026-11-26 08:17 UTC

- **functions** alterado (1): `public.get_dashboard_kpis(_from date, _to date)`

## 2026-11-26 07:14 UTC

- **edge functions** alterado (4): `alert-dispatcher`, `check-cotacao-followup`, `scim-v2`, `send-push-notification`

## 2026-11-26 06:21 UTC

- **functions** alterado (2): `public.cleanup_health_scan_runs()`, `public.xbz_sync_watchdog()`
- **migrations** adicionado (1): `20261127160000_versiona_jobs_manutencao_e_watchdog_xbz`

## 2026-11-26 05:13 UTC

- **edge functions** alterado (1): `process-outbox`
- **functions** alterado (2): `public._invoke_edge_function(_name text)`, `public.claim_outbox_batch(p_batch_size integer)`
- **migrations** adicionado (1): `20261127150000_outbox_claim_atomico_e_frequencia`

## 2026-11-26 04:51 UTC

- **cron jobs** alterado (1): `18:outbox-worker-1min`
- **functions** adicionado (1): `public.claim_outbox_batch(p_batch_size integer)`
- **functions** alterado (2): `public.cron_watchdog()`, `public.resolve_stale_system_error_alerts()`
- **migrations** adicionado (1): `20261127140000_cron_watchdog_falha_por_janela_de_tempo`

## 2026-11-26 04:39 UTC

- **functions** alterado (4): `public.apply_lgpd_retention()`, `public.cleanup_old_integration_outbox()`, `public.cleanup_old_system_alerts()`, `public.cron_watchdog()`
- **migrations** adicionado (1): `20261127130000_retencao_system_alerts_fonte_unica`

## 2026-11-26 04:24 UTC

- **cron jobs** alterado (1): `2:cleanup-system-alerts`
- **functions** alterado (1): `public.cleanup_old_system_alerts()`

## 2026-11-26 04:15 UTC

- **config: auth_config** adicionado (1): `auth_config`
- **config: network_restrictions** adicionado (1): `network_restrictions`
- **config: pooler_config** adicionado (1): `pooler_config`
- **config: postgres_config** adicionado (1): `postgres_config`
- **config: postgrest_config** adicionado (1): `postgrest_config`
- **config: storage_config** adicionado (1): `storage_config`
- **edge functions** adicionado (41): `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `send-push-notification`, `spot-api`, `spot-proxy`, `system-simulation`, `telemetry`, `webauthn-authenticate`, `webauthn-register`, `weekly-report`, `weekly-summary-report`, `workflow-engine`, `xbz-proxy` … (+1)

## 2026-11-26 03:17 UTC

- **functions** alterado (1): `public.resolve_alert(_alert_id uuid, _note text)`

## 2026-11-26 02:22 UTC

- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_22`

## 2026-11-26 00:37 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_29`

## 2026-11-25 23:25 UTC

- **colunas** adicionado (1): `public.pagamentos.data_agendamento`
- **migrations** adicionado (1): `20261127120000_pagamentos_data_agendamento`

## 2026-11-25 20:13 UTC

- **functions** alterado (3): `public.has_role(_user_id uuid, _role app_role)`, `public.tenant_in_my_group(_tenant_id uuid)`, `public.update_licitacao_best_bid()`
- **lints** adicionado (30): `policy_auth_fn_not_wrapped:public.approval_hierarchy.approval_hierarchy_escrita_gestao`, `policy_auth_fn_not_wrapped:public.auction_bids.auction_bids_escrita_ordem`, `policy_auth_fn_not_wrapped:public.erp_sync_log.erp_sync_log_escrita_gestao`, `policy_auth_fn_not_wrapped:public.fiscal_events.fiscal_events_escrita_ordem`, `policy_auth_fn_not_wrapped:public.fornecedor_categorias.fornecedor_categorias_escrita_gestao`, `policy_auth_fn_not_wrapped:public.licitacao_lances.licitacao_lances_escrita_ordem`, `policy_auth_fn_not_wrapped:public.punchout_sessions.punchout_sessions_escrita_ordem`, `policy_auth_fn_not_wrapped:public.savings_tracker.savings_tracker_escrita_gestao`, `policy_auth_fn_not_wrapped:public.scim_provisioning_log.scim_provisioning_log_escrita_admin`, `policy_auth_fn_not_wrapped:public.sourcing_awards.sourcing_awards_escrita_ordem`, `policy_auth_fn_not_wrapped:public.sourcing_event_criteria.sourcing_event_criteria_escrita_ordem`, `policy_auth_fn_not_wrapped:public.sourcing_event_lots.sourcing_event_lots_escrita_ordem`, `policy_auth_fn_not_wrapped:public.sourcing_event_questions.sourcing_event_questions_escrita_ordem`, `policy_auth_fn_not_wrapped:public.sourcing_events.sourcing_events_escrita_ordem`, `policy_auth_fn_not_wrapped:public.sourcing_invitations.sourcing_invitations_escrita_ordem`, `policy_auth_fn_not_wrapped:public.sourcing_pipeline.sourcing_pipeline_escrita_gestao`, `policy_auth_fn_not_wrapped:public.sourcing_projects.sourcing_projects_escrita_gestao`, `policy_auth_fn_not_wrapped:public.sourcing_response_answers.sourcing_response_answers_escrita_ordem`, `policy_auth_fn_not_wrapped:public.sourcing_response_items.sourcing_response_items_escrita_ordem`, `policy_auth_fn_not_wrapped:public.sourcing_responses.sourcing_responses_escrita_ordem`, `policy_auth_fn_not_wrapped:public.sso_configurations.sso_configurations_escrita_admin`, `policy_auth_fn_not_wrapped:public.workflow_approvals.workflow_approvals_escrita_gestao`, `policy_auth_fn_not_wrapped:public.workflow_audit_log.workflow_audit_log_escrita_gestao`, `policy_auth_fn_not_wrapped:public.workflow_edges.workflow_edges_escrita_gestao`, `policy_auth_fn_not_wrapped:public.workflow_instances.workflow_instances_escrita_gestao`, `policy_auth_fn_not_wrapped:public.workflow_logs.workflow_logs_escrita_gestao`, `policy_auth_fn_not_wrapped:public.workflow_nodes.workflow_nodes_escrita_gestao`, `policy_auth_fn_not_wrapped:public.workflow_sod_rules.workflow_sod_rules_escrita_gestao`, `policy_auth_fn_not_wrapped:public.workflow_tasks.workflow_tasks_escrita_gestao`, `policy_auth_fn_not_wrapped:public.workflow_templates.workflow_templates_escrita_gestao`
- **migrations** adicionado (1): `20261126153000_rls_fase2_30_tabelas_por_papel`
- **policies (RLS)** adicionado (71): `public.approval_hierarchy.approval_hierarchy_escrita_gestao`, `public.approval_hierarchy.approval_hierarchy_select_grupo`, `public.auction_bids.auction_bids_escrita_ordem`, `public.auction_bids.auction_bids_select_grupo`, `public.erp_sync_log.erp_sync_log_escrita_gestao`, `public.erp_sync_log.erp_sync_log_select_grupo`, `public.erp_sync_log.tenant_isolation_erp_sync_log`, `public.fiscal_events.fiscal_events_escrita_ordem`, `public.fiscal_events.fiscal_events_select_grupo`, `public.fiscal_events.tenant_isolation_fiscal_events`, `public.fornecedor_categorias.fornecedor_categorias_escrita_gestao`, `public.fornecedor_categorias.fornecedor_categorias_select_grupo`, `public.licitacao_lances.licitacao_lances_escrita_ordem`, `public.licitacao_lances.licitacao_lances_select_grupo`, `public.punchout_sessions.punchout_sessions_escrita_ordem`, `public.punchout_sessions.punchout_sessions_select_grupo`, `public.punchout_sessions.tenant_isolation_punchout_sessions`, `public.savings_tracker.savings_tracker_escrita_gestao`, `public.savings_tracker.savings_tracker_select_grupo`, `public.scim_provisioning_log.scim_provisioning_log_escrita_admin`, `public.scim_provisioning_log.scim_provisioning_log_select_grupo`, `public.scim_provisioning_log.tenant_isolation_scim_provisioning_log`, `public.sourcing_awards.sourcing_awards_escrita_ordem`, `public.sourcing_awards.sourcing_awards_select_grupo`, `public.sourcing_event_criteria.sourcing_event_criteria_escrita_ordem`, `public.sourcing_event_criteria.sourcing_event_criteria_select_grupo`, `public.sourcing_event_lots.sourcing_event_lots_escrita_ordem`, `public.sourcing_event_lots.sourcing_event_lots_select_grupo`, `public.sourcing_event_questions.sourcing_event_questions_escrita_ordem`, `public.sourcing_event_questions.sourcing_event_questions_select_grupo`, `public.sourcing_events.sourcing_events_escrita_ordem`, `public.sourcing_events.sourcing_events_select_grupo`, `public.sourcing_invitations.sourcing_invitations_escrita_ordem`, `public.sourcing_invitations.sourcing_invitations_select_grupo`, `public.sourcing_pipeline.sourcing_pipeline_escrita_gestao`, `public.sourcing_pipeline.sourcing_pipeline_select_grupo`, `public.sourcing_projects.sourcing_projects_escrita_gestao`, `public.sourcing_projects.sourcing_projects_select_grupo`, `public.sourcing_response_answers.sourcing_response_answers_escrita_ordem`, `public.sourcing_response_answers.sourcing_response_answers_select_grupo` … (+31)
- **policies (RLS)** removido (11): `public.erp_sync_log.ERP sync logs are tenant-isolated`, `public.fiscal_events.fiscal_events tenant isolation`, `public.punchout_sessions.tenant isolation punchout_sessions`, `public.scim_provisioning_log.SCIM logs isolated by tenant`, `public.sso_configurations.SSO configurations isolated by tenant`, `public.workflow_approvals.Tenant isolation for workflow_approvals`, `public.workflow_edges.Tenant isolation for workflow_edges`, `public.workflow_instances.Tenant isolation for workflow_instances`, `public.workflow_logs.Tenant isolation for workflow_logs`, `public.workflow_nodes.Tenant isolation for workflow_nodes`, `public.workflow_templates.Tenant isolation for workflow_templates`
- **policies (RLS)** alterado (19): `public.approval_hierarchy.tenant_isolation_approval_hierarchy`, `public.auction_bids.tenant_isolation_auction_bids`, `public.fornecedor_categorias.tenant_isolation_fornecedor_categorias`, `public.licitacao_lances.tenant_isolation_licitacao_lances`, `public.savings_tracker.tenant_isolation_savings_tracker`, `public.sourcing_awards.tenant_isolation_sourcing_awards`, `public.sourcing_event_criteria.tenant_isolation_sourcing_event_criteria`, `public.sourcing_event_lots.tenant_isolation_sourcing_event_lots`, `public.sourcing_event_questions.tenant_isolation_sourcing_event_questions`, `public.sourcing_events.tenant_isolation_sourcing_events`, `public.sourcing_invitations.tenant_isolation_sourcing_invitations`, `public.sourcing_pipeline.tenant_isolation_sourcing_pipeline`, `public.sourcing_projects.tenant_isolation_sourcing_projects`, `public.sourcing_response_answers.tenant_isolation_sourcing_response_answers`, `public.sourcing_response_items.tenant_isolation_sourcing_response_items`, `public.sourcing_responses.tenant_isolation_sourcing_responses`, `public.workflow_audit_log.tenant_isolation_workflow_audit_log`, `public.workflow_sod_rules.tenant_isolation_workflow_sod_rules`, `public.workflow_tasks.tenant_isolation_workflow_tasks`

## 2026-11-25 19:10 UTC

- **functions** alterado (2): `public.current_tenant_id()`, `public.user_belongs_to_tenant(_user_id uuid, _tenant_id uuid)`
- **migrations** adicionado (2): `20261113180001_storage_policies_por_bucket`, `20261126140000_rls_fase2_notifications_e_category_strategies`

## 2026-11-25 12:20 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_28`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_21`

## 2026-11-25 11:13 UTC

- **functions** alterado (3): `public.get_my_organization()`, `public.has_role(_user_id uuid, _role app_role)`, `public.tenant_in_my_group(_tenant_id uuid)`
- **lints** adicionado (4): `policy_auth_fn_not_wrapped:public.category_strategies.category_strategies_escrita_admin_coord`, `policy_auth_fn_not_wrapped:public.category_strategies.tenant_isolation`, `policy_auth_fn_not_wrapped:public.notifications.Users can delete their own notifications`, `policy_auth_fn_not_wrapped:public.notifications.tenant_isolation_notifications`
- **migrations** adicionado (322): `20250102000000_compras_production`, `20251216162747_c7d5b816-cc67-4a20-8eac-aeda17c1db98`, `20251216163227_7109e99a-58a4-48de-8bce-f05daa6d8de3`, `20251216163235_f88e3e2e-dbcc-4c94-825f-ba624bdf9699`, `20251216175601_09bef357-a53c-430f-a804-87ffa2032908`, `20251220142204_16a9bb4a-ce42-4aaf-9de3-10f0ad0e2343`, `20251220145628_690ef073-d843-45ed-95d3-7b3158d2a0e9`, `20251220181110_c3da115e-7cad-4dc4-b147-3b888d4c332e`, `20251231120356_3ae6d121-b315-421d-a18c-f2155c8f692f`, `20251231124623_0e87b288-4dd1-4c9f-a749-9521063fc8e9`, `20251231124632_ea8bac6c-d56e-4396-8c99-c1eb772c63c6`, `20251231131007_37368865-d1b2-49cf-b292-2d7eefd5842f`, `20251231131344_91120ebc-5790-48f7-8136-586a54120751`, `20251231132431_1b93121d-151b-4729-a7b4-31449aa836e9`, `20260107172217_de06dea9-cebf-4340-afb0-58240cc1305f`, `20260108121914_c65220f2-3087-4c98-8977-516da335701e`, `20260108121940_53728049-5423-4b02-bbf0-c7933111258a`, `20260108200215_37789714-fc43-4f82-bf80-ec23f5221216`, `20260111025047_ef19eb03-bc15-4917-87a8-f230df328ef2`, `20260305235141_fb0a94fe-0f86-4435-b5ef-211b31315d40`, `20260305235259_6352128a-66c0-4236-b4ef-0533ffe26b4a`, `20260306002711_53c14912-5d65-4bbb-bc3e-d9bca734770b`, `20260314200210_522a5d31-0ebd-4623-a88a-386d4b76b4df`, `20260314200709_bea0cf6c-6af4-4936-a667-9edc8d986d7b`, `20260314201406_4a72b2f1-149a-4a09-a5f5-1f29b5ac9eb4`, `20260314201641_3ab6905f-02a0-4547-8557-94be6328f16e`, `20260315143051_bc8cf5e2-b51a-4c11-8f01-e3a59649063e`, `20260315150226_a87f820e-b073-45d2-8637-5fbb0dc5fbb9`, `20260315150651_927a71bc-ebad-480f-b1c4-efe83c949cc4`, `20260315151013_dfff8719-f695-4626-98f6-1380350d5d9a`, `20260315151408_8ffa629b-ebf8-41cd-a770-8b0d78746e04`, `20260315151901_0b81998e-797d-4956-96dd-95829ea06c24`, `20260315164635_39bb111c-4995-4b60-ab28-3f83a84b78e2`, `20260315173730_7339fd92-4c67-404b-8051-3157db7a50bc`, `20260315223230_eeba531f-0b98-4764-b2a4-213d214e6494`, `20260315223242_169684f3-beec-4caa-9566-70e5fadf7676`, `20260317185335_36f3a1e4-58fc-4edd-9d74-2716b579b366`, `20260317192813_fdf8b9ee-e383-42f2-9b2c-ed0b62e83734`, `20260317200943_0aa56f87-1df6-402d-8e21-1621b37baeb0`, `20260317201619_b1fdf364-9772-43d4-a769-7e51c33cc5eb` … (+282)
- **policies (RLS)** adicionado (3): `public.category_strategies.category_strategies_escrita_admin_coord`, `public.notifications.Users can delete their own notifications`, `public.notifications.notificacoes_thread_followup_cotacao`
- **policies (RLS)** alterado (2): `public.category_strategies.tenant_isolation`, `public.notifications.tenant_isolation_notifications`

## 2026-11-24 22:11 UTC

- **functions** alterado (1): `public._invoke_edge_function(_name text)`

## 2026-11-24 21:12 UTC

- **functions** alterado (4): `public.get_cost_center_performance_report()`, `public.get_cost_center_performance_report(p_organization_id uuid)`, `public.get_user_grupo_id()`, `public.tenant_in_my_group(_tenant_id uuid)`

## 2026-11-24 17:12 UTC

- **functions** alterado (4): `public.tenant_in_my_group(_tenant_id uuid)`, `public.validate_cotacao_status_transition()`, `public.validate_pagamento_status_transition()`, `public.validate_pedido_status_transition()`
- **triggers** removido (1): `public.pedidos.trg_validate_pedido_status`

## 2026-11-24 16:14 UTC

- **functions** alterado (2): `public.find_approval_rule(p_valor numeric, p_categoria_id uuid)`, `public.tenant_in_my_group(_tenant_id uuid)`

## 2026-11-24 15:12 UTC

- **functions** adicionado (1): `public.assign_numero_solicitacao()`
- **functions** alterado (1): `public.generate_sequential_number(prefix text, table_name text)`
- **triggers** adicionado (1): `public.solicitacoes.trg_assign_numero_solicitacao`

## 2026-11-24 04:19 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_27`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_20`

## 2026-11-24 00:29 UTC

- **colunas** adicionado (1): `public.solicitacoes.external_ref`
- **functions** alterado (1): `public.validate_pagamento_status_transition()`
- **indexes** adicionado (1): `public.idx_solicitacoes_external_ref`

## 2026-11-23 22:12 UTC

- **functions** alterado (1): `public.generate_sequential_number(prefix text, table_name text)`

## 2026-11-23 20:12 UTC

- **functions** adicionado (1): `public.get_my_permissions()`
- **functions** alterado (3): `public.generate_sequential_number(prefix text, table_name text)`, `public.get_compras_sla_metrics(p_organization_id uuid, p_period text, p_category_id uuid, p_supplier_id uuid)`, `public.get_user_grupo_id()`

## 2026-11-23 12:31 UTC

- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_26`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_19`

## 2026-11-22 19:10 UTC

- **functions** adicionado (1): `public.get_compras_sla_metrics(p_organization_id uuid, p_period text, p_category_id uuid, p_supplier_id uuid)`
- **functions** alterado (1): `public.get_user_grupo_id()`

## 2026-11-22 14:11 UTC

- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_18`

## 2026-11-22 13:11 UTC

- **functions** alterado (2): `public.cron_watchdog()`, `public.resolve_stale_system_error_alerts()`
- **indexes** adicionado (1): `public.idx_solicitacoes_pim_product_id`

## 2026-11-22 12:16 UTC

- **colunas** adicionado (3): `public.cron_watchdog_seen.first_seen`, `public.cron_watchdog_seen.jobid`, `public.cron_watchdog_seen.jobname`
- **constraints** adicionado (1): `public.cron_watchdog_seen.cron_watchdog_seen_pkey`
- **cron jobs** adicionado (1): `123:cron-watchdog-15min`
- **functions** adicionado (1): `public.resolve_stale_system_error_alerts()`
- **functions** alterado (4): `public._invoke_xbz_sync()`, `public.check_telemetry_alerts()`, `public.cron_watchdog()`, `public.xbz_sync_watchdog()`
- **grants** adicionado (1): `public.cron_watchdog_seen:service_role`
- **indexes** adicionado (1): `public.cron_watchdog_seen_pkey`
- **lints** adicionado (1): `rls_no_policies:public.cron_watchdog_seen`
- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_25`
- **tabelas** adicionado (1): `public.cron_watchdog_seen`

## 2026-11-21 23:10 UTC

- **cron jobs** adicionado (2): `121:spot-api-sync-orders-30min`, `122:spot-api-sync-stock`
- **cron jobs** removido (1): `33:spot-api-sync-stock`
- **functions** alterado (1): `public._invoke_spot_sync(_action text)`

## 2026-11-21 19:09 UTC

- **colunas** adicionado (9): `public.estoque.pim_product_id`, `public.pedido_itens.codigo_fornecedor`, `public.pedido_itens.ipi_rate`, `public.pedido_itens.ncm`, `public.pedido_itens.pim_product_id`, `public.pedido_itens.pim_variant_id`, `public.repurchase_suggestions.pim_product_id`, `public.solicitacoes.pim_product_id`, `public.solicitacoes.pim_variant_id`
- **functions** alterado (1): `public._invoke_edge_function(_name text)`
- **indexes** adicionado (1): `public.idx_pedido_itens_pim_product_id`

## 2026-11-21 17:41 UTC

- **cron jobs** adicionado (8): `113:alert-dispatcher-1min`, `114:approval-escalation-check`, `115:contract-expiry-check`, `116:cotacao-followup-check`, `117:expiry-alerts-check`, `118:sla-alerts-check`, `119:weekly-procurement-report`, `120:weekly-summary-report-job`
- **functions** alterado (1): `public._invoke_edge_function(_name text)`

## 2026-11-21 16:12 UTC

- **functions** alterado (2): `public._invoke_edge_function(_name text)`, `public.cron_watchdog()`

## 2026-11-21 14:11 UTC

- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_17`

## 2026-11-21 12:17 UTC

- **cron jobs** adicionado (1): `112:xbz-sync-pedidos-30min`
- **cron jobs** removido (1): `23:xbz-sync-pedidos-30min`
- **functions** alterado (1): `public._invoke_xbz_sync()`
- **realtime** adicionado (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_24`

## 2026-11-20 22:11 UTC

- **functions** alterado (1): `public.has_role(_user_id uuid, _role app_role)`

## 2026-11-20 18:15 UTC

- **migrations** adicionado (10): `20261117150000_religa_cadastro_de_usuarios`, `20261117160000_indices_nunca_aplicados`, `20261117162000_auditoria_preserva_autoria`, `20261117170000_corrige_alertas_sistema_e_agenda_scan_particoes`, `20261117180000_popula_etapas_dos_templates_de_workflow`, `20261117190000_remove_cleanup_old_audit_logs_quebrado`, `20261117200000_telemetria_retencao_unica_90_dias`, `20261117210000_audit_logs_append_only_hash_encadeado`, `20261117220000_audit_logs_hash_defaults`, `20261117230000_retencao_fonte_unica`

## 2026-11-20 17:10 UTC

- **functions** adicionado (1): `public.auto_transition_solicitacao_on_workflow_approved()`
- **migrations** adicionado (1): `20261120120000_fio2_workflow_approved_promove_solicitacao`
- **triggers** adicionado (1): `public.approval_workflows.trg_workflow_approved_promotes_solicitacao`

## 2026-11-20 04:14 UTC

- **realtime** removido (2): `supabase_realtime_messages_publication:realtime.messages_2026_11_15`, `supabase_realtime_messages_publication:realtime.messages_2026_11_16`

## 2026-11-20 00:45 UTC

- **realtime** adicionado (2): `supabase_realtime_messages_publication:realtime.messages_2026_11_22`, `supabase_realtime_messages_publication:realtime.messages_2026_11_23`

## 2026-11-19 12:17 UTC

- **lints** adicionado (1): `policy_auth_fn_not_wrapped:public.entity_versions.Authenticated can insert versions`
- **lints** removido (1): `policy_auth_fn_not_wrapped:public.entity_versions.Users can insert versions`
- **migrations** adicionado (1): `20261119000000_entity_versions_politicas_authenticated`
- **policies (RLS)** adicionado (2): `public.entity_versions.Authenticated can insert versions`, `public.entity_versions.Authenticated can view versions`
- **policies (RLS)** removido (2): `public.entity_versions.Users can insert versions`, `public.entity_versions.Users can view versions`

## 2026-11-18 19:10 UTC

- Snapshot inicial.

