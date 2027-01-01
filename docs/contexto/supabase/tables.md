# Tabelas

Um arquivo por tabela em `tables/<schema>/<tabela>.md` (colunas, constraints, índices, RLS/policies, triggers, grants). Métricas de volume em `stats.md`.

| tabela | tipo | RLS | policies | colunas | realtime | comentário |
|---|---|---|---|---|---|---|
| [public.account_lockouts](tables/public/account_lockouts.md) | table | sim | 2 | 8 | não |  |
| [public.acesso_auditoria](tables/public/acesso_auditoria.md) | table | sim | 1 | 11 | não | E027: trilha append-only de permissao e identidade. ator_user_id vem de auth.uid(), nunca do corpo da chamada. |
| [public.acesso_delegacao](tables/public/acesso_delegacao.md) | table | sim | 1 | 8 | não | E027: A empresta papeis para B entre inicio e fim (ferias, afastamento). papeis vazio = todos os papeis de A. revogada_em fecha antes do fim da janela. |
| [public.acesso_papeis](tables/public/acesso_papeis.md) | table | sim | 1 | 9 | não |  |
| [public.acesso_usuario](tables/public/acesso_usuario.md) | table | sim | 1 | 14 | não |  |
| [public.active_sessions](tables/public/active_sessions.md) | table | sim | 7 | 10 | não |  |
| [public.alcada_dd135_regras_copia](tables/public/alcada_dd135_regras_copia.md) | table | sim | 0 | 7 | não |  |
| [public.alert_subscriptions](tables/public/alert_subscriptions.md) | table | sim | 1 | 13 | não |  |
| [public.allowed_countries](tables/public/allowed_countries.md) | table | sim | 2 | 6 | não |  |
| [public.approval_delegations](tables/public/approval_delegations.md) | table | sim | 6 | 13 | não |  |
| [public.approval_history](tables/public/approval_history.md) | table | sim | 3 | 10 | não |  |
| [public.approval_rules](tables/public/approval_rules.md) | table | sim | 5 | 20 | não |  |
| [public.approval_steps](tables/public/approval_steps.md) | table | sim | 8 | 15 | sim |  |
| [public.approval_workflows](tables/public/approval_workflows.md) | table | sim | 8 | 17 | sim |  |
| [public.auction_bids](tables/public/auction_bids.md) | table | sim | 3 | 11 | sim |  |
| [public.audit_logs](tables/public/audit_logs.md) | table | sim | 3 | 19 | não |  |
| [public.audit_logs_ancora](tables/public/audit_logs_ancora.md) | table | sim | 0 | 4 | não | Linha unica (id = true) com a ponta da cadeia de hash de public.audit_logs: ultima sequencia e seu registro_hash (migration 20261126170000). RLS sem policy de proposito: so o trigger audit_logs_encadear_hash(), que e SECURITY DEFINER, a mantem; nenhum papel da API escreve aqui. |
| [public.blocked_countries](tables/public/blocked_countries.md) | table | sim | 2 | 7 | não | Paises bloqueados no acesso. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio. |
| [public.blocked_ips](tables/public/blocked_ips.md) | table | sim | 2 | 8 | não |  |
| [public.budget_audit_logs](tables/public/budget_audit_logs.md) | table | sim | 1 | 7 | não |  |
| [public.budget_transactions](tables/public/budget_transactions.md) | table | sim | 2 | 11 | não |  |
| [public.categorias](tables/public/categorias.md) | table | sim | 5 | 10 | não |  |
| [public.category_strategies](tables/public/category_strategies.md) | table | sim | 4 | 12 | não |  |
| [public.chave_mestra_alvo](tables/public/chave_mestra_alvo.md) | table | sim | 0 | 3 | não | Declaração deste sistema (E039): qual tabela local é qual entidade do ecossistema. Só esta tabela muda de repo para repo. |
| [public.chave_mestra_registro](tables/public/chave_mestra_registro.md) | table | sim | 0 | 6 | não | Catálogo das chaves do dono (E039). Uma linha por entidade do ecossistema: qual coluna leva a chave, de que tipo e de qual sistema-dono. |
| [public.checkpoint_snapshots](tables/public/checkpoint_snapshots.md) | table | sim | 1 | 12 | não | SEM PRODUTOR desde 10/12/2026: scan_checkpoint_health() foi dropada na migration 20261210020500 (abria alerta a cada chamada, sem dedupe). Tabela em 0 linhas; o cron cleanup-checkpoint-snapshots roda sobre tabela vazia. Nao recrie o scanner sem guarda de repeticao. |
| [public.comprovantes_fornecedor](tables/public/comprovantes_fornecedor.md) | table | sim | 3 | 29 | não |  |
| [public.contact_notes](tables/public/contact_notes.md) | table | sim | 5 | 8 | sim |  |
| [public.contract_documents](tables/public/contract_documents.md) | table | sim | 4 | 9 | não |  |
| [public.contract_history](tables/public/contract_history.md) | table | sim | 3 | 9 | não |  |
| [public.contract_items](tables/public/contract_items.md) | table | sim | 4 | 10 | não |  |
| [public.contract_penalties](tables/public/contract_penalties.md) | table | sim | 3 | 14 | não |  |
| [public.contracts](tables/public/contracts.md) | table | sim | 5 | 31 | sim |  |
| [public.contratos_produzidos](tables/public/contratos_produzidos.md) | table | sim | 0 | 5 | não |  |
| [public.cost_centers](tables/public/cost_centers.md) | table | sim | 4 | 14 | não |  |
| [public.cotacoes](tables/public/cotacoes.md) | table | sim | 3 | 35 | sim |  |
| [public.creditos_fornecedor](tables/public/creditos_fornecedor.md) | table | sim | 2 | 16 | sim |  |
| [public.cron_heartbeats](tables/public/cron_heartbeats.md) | table | sim | 2 | 8 | não | Health monitoring for scheduled cron edge functions. Each job upserts a row after each run. |
| [public.cron_watchdog_seen](tables/public/cron_watchdog_seen.md) | table | sim | 0 | 3 | não | Primeira vez que cron_watchdog() viu cada job do pg_cron (jobid, jobname, first_seen), para nao acusar de atrasado um job recem-criado. RLS sem policy de proposito: so service_role; o que o watchdog conclui aparece no painel Rotinas (cron_heartbeats + system_alerts). |
| [public.currencies](tables/public/currencies.md) | table | sim | 1 | 6 | não |  |
| [public.dashboard_filter_favorites](tables/public/dashboard_filter_favorites.md) | table | sim | 4 | 11 | não |  |
| [public.dashboard_layouts](tables/public/dashboard_layouts.md) | table | sim | 3 | 6 | não |  |
| [public.deadlock_snapshots](tables/public/deadlock_snapshots.md) | table | sim | 1 | 7 | não |  |
| [public.department_budgets](tables/public/department_budgets.md) | table | sim | 5 | 14 | não |  |
| [public.dependency_health](tables/public/dependency_health.md) | table | sim | 2 | 4 | não |  |
| [public.dependency_health_history](tables/public/dependency_health_history.md) | table | sim | 2 | 7 | não |  |
| [public.devolucao_itens](tables/public/devolucao_itens.md) | table | sim | 3 | 14 | não |  |
| [public.devolucoes](tables/public/devolucoes.md) | table | sim | 3 | 24 | sim |  |
| [public.edge_function_calls](tables/public/edge_function_calls.md) | table | sim | 1 | 6 | não | Correlacao request_id -> edge function, gravada por _invoke_edge_function no disparo. Permite ler net._http_response e saber QUAL funcao falhou. |
| [public.erp_connections](tables/public/erp_connections.md) | table | sim | 1 | 11 | não |  |
| [public.erp_sync_log](tables/public/erp_sync_log.md) | table | sim | 3 | 13 | não |  |
| [public.estoque](tables/public/estoque.md) | table | sim | 4 | 12 | não |  |
| [public.estoque_movimentacoes](tables/public/estoque_movimentacoes.md) | table | sim | 2 | 11 | não |  |
| [public.evento_destinos](tables/public/evento_destinos.md) | table | sim | 0 | 8 | não | Destinos do barramento promo-tarefas (nome, url, segredo_env). RLS sem policy de proposito: so service_role (edge eventos-despachante) le e escreve; a tela do admin ve pela RPC admin_fila_eventos_saude. |
| [public.evento_inbox](tables/public/evento_inbox.md) | table | sim | 0 | 9 | não | Eventos recebidos de outros sistemas, por evento_id, para o consumo ser idempotente. RLS sem policy de proposito: so service_role (edge eventos-inbox) escreve. |
| [public.evento_inbox_erros](tables/public/evento_inbox_erros.md) | table | sim | 0 | 7 | não |  |
| [public.evento_publicacao_falha](tables/public/evento_publicacao_falha.md) | table | sim | 0 | 11 | não | Evento publicado que nao achou destino ativo (motivo sem_destino) ou falhou ao ser enfileirado. RLS sem policy de proposito: so service_role; a contagem aparece na coluna sem_destino de evento_fila_saude e no painel Fila de eventos. |
| [public.exchange_rates](tables/public/exchange_rates.md) | table | sim | 3 | 7 | não |  |
| [public.financial_audit_logs](tables/public/financial_audit_logs.md) | table | sim | 1 | 9 | não |  |
| [public.fiscal_documents](tables/public/fiscal_documents.md) | table | sim | 3 | 28 | não |  |
| [public.fiscal_events](tables/public/fiscal_events.md) | table | sim | 2 | 16 | não |  |
| [public.fk_tenant_zero_movidas](tables/public/fk_tenant_zero_movidas.md) | table | sim | 0 | 5 | não | Registro de auditoria das linhas tiradas do tenant zero por migration (tabela, id, tenant_destino, migration). RLS sem policy de proposito: so service_role; e historico de migration, nao dado de uso. |
| [public.fornecedor_categorias](tables/public/fornecedor_categorias.md) | table | sim | 3 | 5 | não |  |
| [public.fornecedor_homologacao](tables/public/fornecedor_homologacao.md) | table | sim | 3 | 12 | não | RB-020: desfecho da homologacao do fornecedor (homologado, nao homologado ou provisorio RN-22), com aprovador e validade. |
| [public.fornecedor_homologacao_checklist](tables/public/fornecedor_homologacao_checklist.md) | table | sim | 3 | 12 | não | RB-020: um item do checklist de homologacao de fornecedor (Receita, Escavador, financeiro, Street View, Google, Reclame Aqui, visita) com resultado e evidencia. |
| [public.fornecedor_usuarios](tables/public/fornecedor_usuarios.md) | table | sim | 2 | 11 | não |  |
| [public.fornecedores](tables/public/fornecedores.md) | table | sim | 3 | 35 | sim |  |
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
| [public.outbox](tables/public/outbox.md) | table | sim | 0 | 8 | não | Evento publicado pelo barramento promo-tarefas, por evento_id, com chave_unica para a publicacao ser idempotente. RLS sem policy de proposito: so service_role (edge eventos-publicador e eventos-despachante); o admin ve a fila pelas RPCs admin_fila_eventos_*. |
| [public.outbox_entregas](tables/public/outbox_entregas.md) | table | sim | 0 | 8 | não | Uma linha por (evento, destino) com status, tentativas e ultimo erro: e a fila que a edge eventos-despachante drena. RLS sem policy de proposito: so service_role; admin ve e reenfileira pelas RPCs admin_fila_eventos_*. |
| [public.pagamentos](tables/public/pagamentos.md) | table | sim | 4 | 32 | sim |  |
| [public.password_reset_requests](tables/public/password_reset_requests.md) | table | sim | 4 | 14 | não |  |
| [public.payment_history](tables/public/payment_history.md) | table | sim | 2 | 9 | não |  |
| [public.pedido_itens](tables/public/pedido_itens.md) | table | sim | 3 | 19 | não |  |
| [public.pedido_ocorrencias](tables/public/pedido_ocorrencias.md) | table | sim | 2 | 27 | não | Ocorrencia de fornecedor aberta pelo Estoki numa OC do Supply (divergencia/reprovacao). Enquanto houver linha com resolvida_em IS NULL a parcela triagem_aprovada da OC fica retida (RN-34). |
| [public.pedidos](tables/public/pedidos.md) | table | sim | 3 | 46 | sim |  |
| [public.pedidos_de_cotacao](tables/public/pedidos_de_cotacao.md) | table | sim | 1 | 21 | não | Pedido de custo de item fora do catalogo, vindo do Gifts. Uma linha por revisao (E709). |
| [public.penalty_escalation_config](tables/public/penalty_escalation_config.md) | table | sim | 3 | 13 | não |  |
| [public.permissions](tables/public/permissions.md) | table | sim | 2 | 6 | não |  |
| [public.produto_fornecedores](tables/public/produto_fornecedores.md) | table | sim | 2 | 12 | não |  |
| [public.produto_personalizacoes](tables/public/produto_personalizacoes.md) | table | sim | 1 | 18 | não | Copia das tecnicas de personalizacao disponiveis por produto. Fonte: product_personalization_options do Promo Gifts V4. |
| [public.produtos](tables/public/produtos.md) | table | sim | 4 | 29 | não |  |
| [public.profiles](tables/public/profiles.md) | table | sim | 6 | 14 | não |  |
| [public.punchout_catalogs](tables/public/punchout_catalogs.md) | table | sim | 1 | 12 | não |  |
| [public.punchout_sessions](tables/public/punchout_sessions.md) | table | sim | 3 | 13 | não |  |
| [public.push_subscriptions](tables/public/push_subscriptions.md) | table | sim | 1 | 7 | não |  |
| [public.qualification_history](tables/public/qualification_history.md) | table | sim | 3 | 8 | não | Trilha de mudancas de qualificacao do fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio. |
| [public.qualification_requirements](tables/public/qualification_requirements.md) | table | sim | 2 | 11 | não | Catalogo de requisitos de qualificacao de fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio. |
| [public.query_telemetry](tables/public/query_telemetry.md) | table | sim | 2 | 13 | não |  |
| [public.rate_limit_logs](tables/public/rate_limit_logs.md) | table | sim | 1 | 10 | não |  |
| [public.receiving_checklists](tables/public/receiving_checklists.md) | table | sim | 3 | 19 | não |  |
| [public.regras_tarefa](tables/public/regras_tarefa.md) | table | sim | 1 | 28 | não |  |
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
| [public.sla_config](tables/public/sla_config.md) | table | sim | 4 | 5 | não |  |
| [public.solicitacoes](tables/public/solicitacoes.md) | table | sim | 9 | 47 | sim |  |
| [public.sourcing_awards](tables/public/sourcing_awards.md) | table | sim | 3 | 13 | não |  |
| [public.sourcing_event_criteria](tables/public/sourcing_event_criteria.md) | table | sim | 3 | 8 | não |  |
| [public.sourcing_event_lots](tables/public/sourcing_event_lots.md) | table | sim | 3 | 12 | não |  |
| [public.sourcing_event_questions](tables/public/sourcing_event_questions.md) | table | sim | 3 | 12 | não |  |
| [public.sourcing_events](tables/public/sourcing_events.md) | table | sim | 3 | 21 | não |  |
| [public.sourcing_invitations](tables/public/sourcing_invitations.md) | table | sim | 3 | 14 | não |  |
| [public.sourcing_projects](tables/public/sourcing_projects.md) | table | sim | 3 | 13 | não |  |
| [public.sourcing_response_items](tables/public/sourcing_response_items.md) | table | sim | 3 | 11 | não |  |
| [public.sourcing_responses](tables/public/sourcing_responses.md) | table | sim | 3 | 14 | não |  |
| [public.spot_api_sync_log](tables/public/spot_api_sync_log.md) | table | sim | 1 | 10 | não |  |
| [public.spot_pedidos](tables/public/spot_pedidos.md) | table | sim | 3 | 18 | não |  |
| [public.spot_sessions](tables/public/spot_sessions.md) | table | sim | 1 | 6 | não |  |
| [public.sso_configurations](tables/public/sso_configurations.md) | table | sim | 3 | 11 | não |  |
| [public.stale_alert_tolerancia](tables/public/stale_alert_tolerancia.md) | table | sim | 0 | 4 | não | Quanto tempo um alerta aberto pode ficar sem acao antes de virar stale_alerts. Ausente = 24h. |
| [public.supplier_bonifications](tables/public/supplier_bonifications.md) | table | sim | 3 | 16 | não |  |
| [public.supplier_documents](tables/public/supplier_documents.md) | table | sim | 3 | 17 | não | Documentos de qualificacao enviados pelo fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio. |
| [public.supplier_qualification_scores](tables/public/supplier_qualification_scores.md) | table | sim | 3 | 19 | não | Nota consolidada de qualificacao do fornecedor. Criada no painel; este arquivo e o CREATE TABLE que faltava no repositorio. |
| [public.system_alerts](tables/public/system_alerts.md) | table | sim | 2 | 16 | sim |  |
| [public.table_size_snapshots](tables/public/table_size_snapshots.md) | table | sim | 1 | 9 | não |  |
| [public.tarefa_anexos](tables/public/tarefa_anexos.md) | table | sim | 2 | 9 | não |  |
| [public.tarefa_carteira](tables/public/tarefa_carteira.md) | table | sim | 0 | 5 | não |  |
| [public.tarefa_checklist](tables/public/tarefa_checklist.md) | table | sim | 3 | 8 | não |  |
| [public.tarefa_colunas](tables/public/tarefa_colunas.md) | table | sim | 1 | 7 | não |  |
| [public.tarefa_comentarios](tables/public/tarefa_comentarios.md) | table | sim | 2 | 8 | não |  |
| [public.tarefa_config](tables/public/tarefa_config.md) | table | sim | 1 | 4 | não |  |
| [public.tarefa_eventos](tables/public/tarefa_eventos.md) | table | sim | 1 | 7 | não |  |
| [public.tarefa_feriados](tables/public/tarefa_feriados.md) | table | sim | 1 | 9 | não |  |
| [public.tarefa_ferias](tables/public/tarefa_ferias.md) | table | sim | 0 | 7 | não |  |
| [public.tarefa_inbox](tables/public/tarefa_inbox.md) | table | sim | 0 | 7 | não |  |
| [public.tarefa_modelos_aviso](tables/public/tarefa_modelos_aviso.md) | table | sim | 1 | 9 | não |  |
| [public.tarefa_motivos_cancelamento](tables/public/tarefa_motivos_cancelamento.md) | table | sim | 1 | 6 | não |  |
| [public.tarefa_papeis_vagos](tables/public/tarefa_papeis_vagos.md) | table | sim | 0 | 6 | não |  |
| [public.tarefa_quadros](tables/public/tarefa_quadros.md) | table | sim | 1 | 14 | não |  |
| [public.tarefa_robo_execucoes](tables/public/tarefa_robo_execucoes.md) | table | sim | 1 | 15 | não |  |
| [public.tarefa_robo_passos](tables/public/tarefa_robo_passos.md) | table | sim | 1 | 9 | não |  |
| [public.tarefa_robo_versoes](tables/public/tarefa_robo_versoes.md) | table | sim | 1 | 4 | não |  |
| [public.tarefa_robos](tables/public/tarefa_robos.md) | table | sim | 1 | 16 | não |  |
| [public.tarefa_rodizio_posicao](tables/public/tarefa_rodizio_posicao.md) | table | sim | 0 | 3 | não |  |
| [public.tarefa_times_dp](tables/public/tarefa_times_dp.md) | table | sim | 1 | 3 | não |  |
| [public.tarefas](tables/public/tarefas.md) | table | sim | 3 | 50 | não |  |
| [public.telemetry_logs](tables/public/telemetry_logs.md) | table | sim | 3 | 11 | não |  |
| [public.temp_file_snapshots](tables/public/temp_file_snapshots.md) | table | sim | 1 | 6 | não |  |
| [public.tenants](tables/public/tenants.md) | table | sim | 1 | 22 | não |  |
| [public.unspsc_codes](tables/public/unspsc_codes.md) | table | sim | 1 | 7 | não |  |
| [public.user_filter_preferences](tables/public/user_filter_preferences.md) | table | sim | 4 | 6 | não |  |
| [public.user_organizations](tables/public/user_organizations.md) | table | sim | 1 | 6 | não |  |
| [public.user_roles](tables/public/user_roles.md) | table | sim | 2 | 4 | não |  |
| [public.user_tenants](tables/public/user_tenants.md) | table | sim | 4 | 5 | não |  |
| [public.user_tour_preferences](tables/public/user_tour_preferences.md) | table | sim | 4 | 9 | não |  |
| [public.wal_rate_snapshots](tables/public/wal_rate_snapshots.md) | table | sim | 1 | 6 | não | SEM PRODUTOR desde 10/12/2026: scan_wal_generation_rate() foi dropada na migration 20261210020500 (abria alerta a cada chamada, sem dedupe). Tabela em 0 linhas; o cron cleanup-wal-rate-snapshots-daily roda sobre tabela vazia. Nao recrie o scanner sem guarda de repeticao. |
| [public.webauthn_challenges](tables/public/webauthn_challenges.md) | table | sim | 0 | 7 | não |  |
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
| [public.xbz_api_cache](tables/public/xbz_api_cache.md) | table | sim | 0 | 5 | não | Cache de resposta da API da XBZ por chave, para nao repetir chamada dentro da janela. RLS sem policy de proposito: so service_role (edge xbz). |
| [public.xbz_carrinho_log](tables/public/xbz_carrinho_log.md) | table | sim | 1 | 9 | não |  |
| [public.xbz_credentials](tables/public/xbz_credentials.md) | table | sim | 1 | 18 | não |  |
| [public.xbz_pedido_status_history](tables/public/xbz_pedido_status_history.md) | table | sim | 1 | 8 | não |  |
| [public.xbz_pedidos](tables/public/xbz_pedidos.md) | table | sim | 1 | 34 | não |  |
