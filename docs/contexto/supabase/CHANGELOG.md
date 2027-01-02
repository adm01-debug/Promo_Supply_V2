# CHANGELOG do snapshot Supabase

Diff semântico gerado a cada coleta em que algo mudou.

## 2027-01-02 11:09 UTC

- **edge functions** alterado (51): `admin-usuarios`, `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `eventos-despachante`, `eventos-inbox`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `migrate-storage-paths`, `portal-fornecedor-convite`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `security-event`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `spot-proxy` … (+11)

## 2027-01-02 03:12 UTC

- **functions** adicionado (1): `public.saldo_retido_tarefa(p_pedido_id uuid)`
- **functions** alterado (3): `public.saldo_do_fabricado_atualizar(p_pedido_id uuid, p_aprovar boolean)`, `public.saldo_retido_por(p_pedido_id uuid)`, `public.supply_processar_evento_tarefas(p_evento_id uuid, p_tipo text, p_origem text, p_dados jsonb)`
- **migrations** adicionado (1): `20270118090000_saldo_retido_vira_tarefa`

## 2027-01-01 10:11 UTC

- **colunas** adicionado (4): `public.pedidos.arquivado_em`, `public.pedidos.arquivado_por`, `public.solicitacoes.arquivado_em`, `public.solicitacoes.arquivado_por`
- **functions** adicionado (1): `public.registrar_autor_do_arquivamento()`
- **indexes** adicionado (2): `public.idx_pedidos_abertos`, `public.idx_solicitacoes_abertas`
- **migrations** adicionado (1): `20270116090000_arquivar_em_vez_de_apagar`
- **triggers** adicionado (2): `public.pedidos.trg_pedidos_autor_arquivamento`, `public.solicitacoes.trg_solicitacoes_autor_arquivamento`

## 2027-01-01 09:13 UTC

- **colunas** adicionado (7): `public.alcada_dd135_regras_copia.ativo_antes`, `public.alcada_dd135_regras_copia.ativo_depois`, `public.alcada_dd135_regras_copia.escalacao_automatica_antes`, `public.alcada_dd135_regras_copia.escalacao_automatica_depois`, `public.alcada_dd135_regras_copia.escalacao_para_antes`, `public.alcada_dd135_regras_copia.escalacao_para_depois`, `public.alcada_dd135_regras_copia.id`
- **constraints** adicionado (1): `public.alcada_dd135_regras_copia.alcada_dd135_regras_copia_pkey`
- **edge functions** alterado (1): `check-approval-escalations`
- **functions** adicionado (5): `public.alcada_destino_por_papel(p_papel app_role)`, `public.alcada_destino_por_papel(p_papel text)`, `public.alcada_deve_subir(p_rule_id uuid, p_prazo_limite timestamp with time zone, p_aprovador uuid)`, `public.alcada_papel_da_faixa(p_min numeric, p_max numeric)`, `public.alcada_papel_do_destino(p_min numeric, p_max numeric)`
- **grants** adicionado (1): `public.alcada_dd135_regras_copia:service_role`
- **indexes** adicionado (1): `public.alcada_dd135_regras_copia_pkey`
- **lints** adicionado (1): `rls_no_policies:public.alcada_dd135_regras_copia`
- **migrations** adicionado (2): `20270115110000_alcada_escalacao_por_papel_dd135`, `20270115120000_alcada_dd135_faixas_e_subida`
- **tabelas** adicionado (1): `public.alcada_dd135_regras_copia`

## 2027-01-01 07:12 UTC

- **edge functions** alterado (18): `dependency-health`, `eventos-despachante`, `eventos-inbox`, `portal-fornecedor-convite`, `process-outbox`, `punchout-receive`, `receive-os-sync`, `run-audit`, `scim-v2`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `system-simulation`, `tarefas-api`, `tarefas-inbox`, `telemetry`, `webauthn-authenticate`, `webauthn-register`

## 2026-12-31 23:10 UTC

- **edge functions** alterado (42): `admin-usuarios`, `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `eventos-despachante`, `eventos-inbox`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `migrate-storage-paths`, `portal-fornecedor-convite`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `security-event`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `spot-proxy`, `system-simulation`, `tarefas-api`, `tarefas-inbox`, `telemetry`, `webauthn-authenticate`, `webauthn-register`, `workflow-engine` … (+2)

## 2026-12-31 21:11 UTC

- **extensions** adicionado (1): `http`
- **functions** adicionado (1): `public.xbz_api_write(_metodo text, _url text, _corpo text)`
- **migrations** adicionado (1): `20270111090000_xbz_api_write`

## 2026-12-31 19:14 UTC

- **functions** alterado (4): `public.has_role(_user_id uuid, _role app_role)`, `public.orcamento_sincronizar(p_tipo text, p_id uuid)`, `public.set_savings_goal(p_tenant_id uuid, p_meta_mensal numeric, p_alerta_percentual integer)`, `public.user_belongs_to_tenant(_user_id uuid, _tenant_id uuid)`
- **migrations** adicionado (2): `20270111171000_meta_de_economia_por_papel`, `20270113090000_orcamento_devolve_sobra_da_compra_encerrada`

## 2026-12-31 15:13 UTC

- **colunas** adicionado (1): `public.budget_transactions.competencia`
- **edge functions** alterado (18): `dependency-health`, `eventos-despachante`, `eventos-inbox`, `portal-fornecedor-convite`, `process-outbox`, `punchout-receive`, `receive-os-sync`, `run-audit`, `scim-v2`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `system-simulation`, `tarefas-api`, `tarefas-inbox`, `telemetry`, `webauthn-authenticate`, `webauthn-register`
- **functions** adicionado (5): `public.approval_steps_fecha_fluxo()`, `public.orcamento_ao_mudar()`, `public.orcamento_saldo_do_razao(p_cc uuid, p_ano integer, p_mes integer, OUT reservado numeric, OUT consumido numeric)`, `public.orcamento_saldo_inicial()`, `public.orcamento_sincronizar(p_tipo text, p_id uuid)`
- **functions** alterado (45): `public.aceitas_sem_aprovacao(p_pedido_id uuid)`, `public.check_budget_availability(p_cost_center_id uuid, p_valor numeric, p_data date)`, `public.check_login_access(_country_code text)`, `public.compra_cancelada_encerra()`, `public.compra_fechar(p_pedido_id uuid, p_motivo text, p_motivo_do_aviso text)`, `public.compra_guardar_retrato(p_pedido_id uuid)`, `public.compra_recalcular(p_pedido_id uuid, p_em_curso uuid)`, `public.current_tenant_id()`, `public.dados_da_compra(p_pedido_id uuid)`, `public.descontos_da_compra(p_pedido_id uuid)`, `public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text, p_versao integer)`, `public.forcar_papel_fornecedor()`, `public.generate_sequential_number(prefix text, table_name text)`, `public.get_email_lockout_status(_email text)`, `public.get_my_organization()`, `public.get_user_grupo_id()`, `public.guard_fornecedor_usuario_conta()`, `public.guard_solicitacao_exige_orcamento()`, `public.handle_pedido_budget_realization()`, `public.has_role(_user_id uuid, _role app_role)`, `public.linhas_da_compra(p_pedido_id uuid)`, `public.log_login_attempt(_email text, _ip_address text, _user_agent text, _success boolean, _failure_reason text)`, `public.numero_do_aviso(p_texto text)`, `public.ocorrencia_hora_da_resolucao(p_oc pedido_ocorrencias)`, `public.ocorrencia_publicar_resolvida(p_ocorrencia_id uuid, p_sempre_com_valor boolean)`, `public.ocorrencia_resolucao_atual(p_oc pedido_ocorrencias)`, `public.ocorrencias_abertas_do_pedido(p_pedido_id uuid)`, `public.pecas_devolvidas(p_pedido_id uuid)`, `public.portal_convite(p_invitation_id uuid)`, `public.portal_convites()`, `public.portal_enviar_proposta(p_invitation_id uuid, p_itens jsonb, p_respostas jsonb, p_observacoes text, p_termos boolean)`, `public.portal_recusar(p_invitation_id uuid, p_motivo text)`, `public.prazo_reclamacao(p_fornecedor_id uuid, p_data_marco date, p_data_ocorrencia date)`, `public.quantidade_da_compra(p_pedido_id uuid)`, `public.recalculate_department_budgets(p_cost_center_id uuid)`, `public.saldo_do_fabricado_atualizar(p_pedido_id uuid, p_aprovar boolean)`, `public.saldo_retido_por(p_pedido_id uuid)`, `public.solicitacao_retem_orcamento(p_solicitacao_id uuid, p_status text)`, `public.supply_processar_evento_tarefas(p_evento_id uuid, p_tipo text, p_origem text, p_dados jsonb)`, `public.sync_budget_on_payment()` … (+5)
- **indexes** adicionado (1): `public.idx_budget_transactions_ref`
- **migrations** adicionado (1): `20270111110000_orcamento_reserva_na_aprovacao_consumo_no_pagamento`
- **triggers** adicionado (5): `public.approval_steps.trg_approval_steps_fecha_fluxo`, `public.department_budgets.trg_orcamento_saldo_inicial`, `public.pagamentos.trg_orcamento_pagamentos`, `public.pedidos.trg_orcamento_pedidos`, `public.solicitacoes.trg_orcamento_solicitacoes`
- **triggers** removido (3): `public.pagamentos.trg_sync_budget_payment`, `public.pedidos.trg_pedido_budget_sync`, `public.solicitacoes.trg_update_budget_on_solicitacao`

## 2026-12-31 13:56 UTC

- **colunas** adicionado (30): `public.fornecedor_usuarios.aceito_em`, `public.fornecedor_usuarios.ativo`, `public.fornecedor_usuarios.convidado_por`, `public.fornecedor_usuarios.convite_expira_em`, `public.fornecedor_usuarios.convite_hash`, `public.fornecedor_usuarios.created_at`, `public.fornecedor_usuarios.email`, `public.fornecedor_usuarios.fornecedor_id`, `public.fornecedor_usuarios.id`, `public.fornecedor_usuarios.tenant_id`, `public.fornecedor_usuarios.user_id`, `public.pagamentos.valor_antes_do_encerramento`, `public.pedido_ocorrencias.atualizada_em`, `public.pedido_ocorrencias.desconto_combinado`, `public.pedido_ocorrencias.desfecho`, `public.pedido_ocorrencias.historico`, `public.pedido_ocorrencias.ja_reprovadas`, `public.pedido_ocorrencias.resolucao_automatica`, `public.pedido_ocorrencias.valor_abatimento`, `public.pedidos.compra_retrato`, `public.pedidos.devolvidas_descontadas`, `public.pedidos.encerrada_em`, `public.pedidos.encerrada_por`, `public.pedidos.encerramento_motivo`, `public.pedidos.encerramento_triagens`, `public.pedidos.quantidade_base`, `public.pedidos.quantidade_final`, `public.pedidos.valor_devido`, `public.pedidos.valor_encerramento`, `public.sourcing_responses.respostas`
- **constraints** adicionado (8): `public.fornecedor_usuarios.fornecedor_usuarios_convite_hash_key`, `public.fornecedor_usuarios.fornecedor_usuarios_email_check`, `public.fornecedor_usuarios.fornecedor_usuarios_fornecedor_id_email_key`, `public.fornecedor_usuarios.fornecedor_usuarios_fornecedor_id_fkey`, `public.fornecedor_usuarios.fornecedor_usuarios_pkey`, `public.fornecedor_usuarios.fornecedor_usuarios_tenant_id_fkey`, `public.fornecedor_usuarios.fornecedor_usuarios_user_id_fkey`, `public.pedido_ocorrencias.pedido_ocorrencias_desfecho_check`
- **constraints** alterado (1): `public.pedido_ocorrencias.pedido_ocorrencias_quantidade_positiva`
- **edge functions** adicionado (1): `portal-fornecedor-convite`
- **edge functions** alterado (41): `admin-usuarios`, `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `check-sla-alerts`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `eventos-despachante`, `eventos-inbox`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `security-event`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `spot-proxy`, `system-simulation`, `tarefas-api`, `tarefas-inbox`, `telemetry`, `webauthn-authenticate`, `webauthn-register`, `workflow-engine` … (+1)
- **functions** adicionado (25): `public.aceitas_sem_aprovacao(p_pedido_id uuid)`, `public.compra_cancelada_encerra()`, `public.compra_fechar(p_pedido_id uuid, p_motivo text, p_motivo_do_aviso text)`, `public.compra_guardar_retrato(p_pedido_id uuid)`, `public.compra_recalcular(p_pedido_id uuid, p_em_curso uuid)`, `public.dados_da_compra(p_pedido_id uuid)`, `public.descontos_da_compra(p_pedido_id uuid)`, `public.encerrar_compra(p_pedido_id uuid, p_motivo text)`, `public.fechar_ocorrencia_fornecedor(p_ocorrencia_id uuid, p_resolucao text, p_desfecho text, p_valor_abatimento numeric, p_ja_reprovadas boolean)`, `public.forcar_papel_fornecedor()`, `public.guard_fornecedor_usuario_conta()`, `public.linhas_da_compra(p_pedido_id uuid)`, `public.numero_do_aviso(p_texto text)`, `public.ocorrencia_hora_da_resolucao(p_oc pedido_ocorrencias)`, `public.ocorrencia_publicar_resolvida(p_ocorrencia_id uuid, p_sempre_com_valor boolean)`, `public.ocorrencia_resolucao_atual(p_oc pedido_ocorrencias)`, `public.pecas_devolvidas(p_pedido_id uuid)`, `public.portal_convite(p_invitation_id uuid)`, `public.portal_convites()`, `public.portal_enviar_proposta(p_invitation_id uuid, p_itens jsonb, p_respostas jsonb, p_observacoes text, p_termos boolean)`, `public.portal_recusar(p_invitation_id uuid, p_motivo text)`, `public.quantidade_da_compra(p_pedido_id uuid)`, `public.situacao_da_compra(p_pedido_id uuid)`, `public.tirar_desconto_da_ocorrencia(p_ocorrencia_id uuid, p_motivo text)`, `public.triagens_da_compra(p_pedido_id uuid)`
- **functions** removido (1): `public.fechar_ocorrencia_fornecedor(p_ocorrencia_id uuid, p_resolucao text)`
- **functions** alterado (12): `public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text, p_versao integer)`, `public.guard_pedido_triagem_do_estoki()`, `public.handle_new_user()`, `public.has_role(_user_id uuid, _role app_role)`, `public.ocorrencias_abertas_do_pedido(p_pedido_id uuid)`, `public.registrar_ocorrencia_aberta(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`, `public.registrar_pedido_pagamento(p_pedido_id uuid, p_parcelas jsonb, p_prioridade text, p_cost_center_id uuid, p_banco_pagador text, p_forma_pagamento text, p_solicitante uuid)`, `public.registrar_triagem_ok(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`, `public.saldo_do_fabricado_atualizar(p_pedido_id uuid, p_aprovar boolean)`, `public.saldo_retido_por(p_pedido_id uuid)`, `public.tenant_in_my_group(_tenant_id uuid)`, `public.triagem_somada(p_pedido_id uuid)`
- **grants** adicionado (1): `public.fornecedor_usuarios:service_role`
- **indexes** adicionado (7): `public.evento_inbox_ocorrencia_por_pedido`, `public.fornecedor_usuarios_convite_hash_key`, `public.fornecedor_usuarios_fornecedor_id_email_key`, `public.fornecedor_usuarios_pkey`, `public.idx_fornecedor_usuarios_email`, `public.idx_fornecedor_usuarios_tenant_id`, `public.idx_fornecedor_usuarios_user_id`
- **migrations** adicionado (5): `20270111120000_portal_fornecedor_isolamento`, `20270111140000_portal_fornecedor_leitura`, `20270111150000_portal_fornecedor_proposta`, `20270111180000_compra_encerrada_e_quantidade`, `20270111190000_ocorrencia_resolvida`
- **policies (RLS)** adicionado (2): `public.fornecedor_usuarios.fornecedor_usuarios_select_compras`, `public.fornecedor_usuarios.fornecedor_usuarios_select_grupo`
- **roles** adicionado (1): `supplier`
- **roles** alterado (2): `authenticator`, `postgres`
- **tabelas** adicionado (1): `public.fornecedor_usuarios`
- **triggers** adicionado (3): `auth.users.forcar_papel_fornecedor`, `public.fornecedor_usuarios.guard_fornecedor_usuario_conta`, `public.pedidos.a3_compra_cancelada_encerra`

## 2026-12-31 01:13 UTC

- **edge functions** alterado (2): `check-approval-escalations`, `eventos-inbox`

## 2026-12-31 00:29 UTC

- **colunas** adicionado (21): `public.pedidos_de_cotacao.cotacao_id`, `public.pedidos_de_cotacao.criado_em`, `public.pedidos_de_cotacao.descricao`, `public.pedidos_de_cotacao.foto_ref`, `public.pedidos_de_cotacao.gifts_item_id`, `public.pedidos_de_cotacao.gifts_orcamento_id`, `public.pedidos_de_cotacao.gravacao`, `public.pedidos_de_cotacao.id`, `public.pedidos_de_cotacao.motivo`, `public.pedidos_de_cotacao.observacao`, `public.pedidos_de_cotacao.orcamento_numero`, `public.pedidos_de_cotacao.quantidade`, `public.pedidos_de_cotacao.responder_ate`, `public.pedidos_de_cotacao.respondido_em`, `public.pedidos_de_cotacao.respondido_por`, `public.pedidos_de_cotacao.resposta`, `public.pedidos_de_cotacao.revisao`, `public.pedidos_de_cotacao.singu_fornecedor_sugerido_id`, `public.pedidos_de_cotacao.status`, `public.pedidos_de_cotacao.tenant_id`, `public.pedidos_de_cotacao.vendedor_dp_colaborador_id`
- **constraints** adicionado (10): `public.pedidos_de_cotacao.pedidos_de_cotacao_check`, `public.pedidos_de_cotacao.pedidos_de_cotacao_cotacao_id_fkey`, `public.pedidos_de_cotacao.pedidos_de_cotacao_descricao_check`, `public.pedidos_de_cotacao.pedidos_de_cotacao_gifts_item_id_check`, `public.pedidos_de_cotacao.pedidos_de_cotacao_gifts_orcamento_id_check`, `public.pedidos_de_cotacao.pedidos_de_cotacao_gifts_orcamento_id_gifts_item_id_revisao_key`, `public.pedidos_de_cotacao.pedidos_de_cotacao_pkey`, `public.pedidos_de_cotacao.pedidos_de_cotacao_quantidade_check`, `public.pedidos_de_cotacao.pedidos_de_cotacao_revisao_check`, `public.pedidos_de_cotacao.pedidos_de_cotacao_status_check`
- **edge functions** alterado (1): `eventos-inbox`
- **functions** adicionado (6): `public.guard_autoaprovacao_etapa()`, `public.guard_autoaprovacao_fluxo()`, `public.pedido_de_cotacao_fechar_tarefa(p pedidos_de_cotacao, p_desfecho text)`, `public.registrar_cotacao_cancelada(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`, `public.registrar_cotacao_solicitada(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`, `public.responder_pedido_de_cotacao(p_pedido_id uuid, p_resposta jsonb)`
- **functions** alterado (10): `public.auto_transition_solicitacao_on_cotacao_approval()`, `public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text, p_versao integer)`, `public.eventos_republicar_sem_destino(p_tipo text, p_limite integer)`, `public.generate_sequential_number(prefix text, table_name text)`, `public.get_user_grupo_id()`, `public.guard_solicitacao_escrita()`, `public.has_role(_user_id uuid, _role app_role)`, `public.supply_processar_evento_tarefas(p_evento_id uuid, p_tipo text, p_origem text, p_dados jsonb)`, `public.tenant_in_my_group(_tenant_id uuid)`, `public.trg_cotacao_approved_transition()`
- **grants** adicionado (2): `public.pedidos_de_cotacao:authenticated`, `public.pedidos_de_cotacao:service_role`
- **indexes** adicionado (4): `public.pedidos_de_cotacao_abertos`, `public.pedidos_de_cotacao_cotacao`, `public.pedidos_de_cotacao_gifts_orcamento_id_gifts_item_id_revisao_key`, `public.pedidos_de_cotacao_pkey`
- **lints** adicionado (1): `fk_without_index:public.pedidos_de_cotacao.pedidos_de_cotacao_cotacao_id_fkey`
- **migrations** adicionado (3): `20270111100500_bloqueia_autoaprovacao`, `20270111165000_destino_finance_ocorrencia_e_encerramento`, `20270112090000_cotacao_de_item_fora_do_catalogo`
- **policies (RLS)** adicionado (1): `public.pedidos_de_cotacao.Compras le os pedidos de cotacao`
- **tabelas** adicionado (1): `public.pedidos_de_cotacao`
- **triggers** adicionado (2): `public.approval_steps.b_guard_autoaprovacao_etapa`, `public.approval_workflows.b_guard_autoaprovacao_fluxo`

## 2026-12-30 23:10 UTC

- **edge functions** alterado (1): `xbz-proxy`

## 2026-12-30 22:18 UTC

- **colunas** adicionado (5): `public.sla_config.created_at`, `public.sla_config.critical_days`, `public.sla_config.tenant_id`, `public.sla_config.updated_at`, `public.sla_config.warning_days`
- **constraints** adicionado (3): `public.sla_config.sla_config_dias_check`, `public.sla_config.sla_config_pkey`, `public.sla_config.sla_config_tenant_id_fkey`
- **edge functions** alterado (1): `check-sla-alerts`
- **functions** alterado (4): `public.fill_tenant_id_from_profile()`, `public.has_role(_user_id uuid, _role app_role)`, `public.tenant_in_my_group(_tenant_id uuid)`, `public.update_updated_at_column()`
- **grants** adicionado (2): `public.sla_config:authenticated`, `public.sla_config:service_role`
- **indexes** adicionado (1): `public.sla_config_pkey`
- **migrations** adicionado (1): `20270112110000_sla_config_por_empresa`
- **policies (RLS)** adicionado (4): `public.sla_config.sla_config_altera_gestao`, `public.sla_config.sla_config_insere_gestao`, `public.sla_config.sla_config_select_grupo`, `public.sla_config.tenant_isolation_sla_config`
- **tabelas** adicionado (1): `public.sla_config`
- **triggers** adicionado (2): `public.sla_config.a_fill_tenant_id`, `public.sla_config.update_sla_config_updated_at`

## 2026-12-30 21:11 UTC

- **grants** removido (1): `public.webauthn_challenges:authenticated`
- **lints** adicionado (1): `rls_no_policies:public.webauthn_challenges`
- **migrations** adicionado (1): `20270111160000_webauthn_challenges_somente_servidor`
- **policies (RLS)** removido (3): `public.webauthn_challenges.Users can create their own challenges`, `public.webauthn_challenges.Users can delete their own challenges`, `public.webauthn_challenges.Users can view their own challenges`

## 2026-12-30 01:22 UTC

- **edge functions** alterado (1): `receive-os-sync`
- **functions** alterado (4): `public.tarefas_eh_dia_util(p_data date)`, `public.tarefas_feriados_do_espelho(p_uf text, p_cidade text)`, `public.tarefas_proximo_dia_util(p_data date, p_feriados date[])`, `public.tarefas_somar_dias_uteis(p_inicio date, p_n integer, p_feriados date[])`

## 2026-12-30 00:37 UTC

- **colunas** adicionado (1): `public.solicitacoes.papel_compra`
- **constraints** adicionado (1): `public.solicitacoes.solicitacoes_papel_compra_check`
- **edge functions** alterado (1): `receive-os-sync`
- **functions** alterado (3): `public.supply_tarefa_prazo_dias_uteis()`, `public.tarefas_eh_dia_util(p_data date)`, `public.tarefas_feriados_do_espelho(p_uf text, p_cidade text)`
- **indexes** adicionado (1): `public.uq_solicitacoes_item_papel`
- **migrations** adicionado (2): `20270110130000_prazo_os_fechada_no_fim_do_dia`, `20270111172000_uma_compra_por_item`

## 2026-12-29 16:51 UTC

- **edge functions** alterado (27): `dependency-health`, `eventos-despachante`, `eventos-inbox`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `security-event`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `spot-proxy`, `system-simulation`, `tarefas-api`, `tarefas-inbox`, `telemetry`, `webauthn-authenticate`, `webauthn-register`, `workflow-engine`, `xbz-proxy`

## 2026-12-29 15:25 UTC

- **edge functions** alterado (17): `admin-usuarios`, `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `eventos-despachante`, `eventos-inbox`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `spot-api`

## 2026-12-29 13:13 UTC

- **edge functions** alterado (1): `webauthn-register`

## 2026-12-29 12:30 UTC

- **edge functions** alterado (16): `dependency-health`, `eventos-despachante`, `eventos-inbox`, `process-outbox`, `punchout-receive`, `receive-os-sync`, `run-audit`, `scim-v2`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `system-simulation`, `tarefas-api`, `tarefas-inbox`, `telemetry`, `webauthn-authenticate`

## 2026-12-29 00:33 UTC

- **edge functions** alterado (40): `admin-usuarios`, `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `eventos-despachante`, `eventos-inbox`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `security-event`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `spot-proxy`, `system-simulation`, `tarefas-api`, `tarefas-inbox`, `telemetry`, `webauthn-authenticate`, `webauthn-register`, `workflow-engine`, `xbz-proxy`

## 2026-12-28 22:06 UTC

- **edge functions** alterado (16): `dependency-health`, `eventos-despachante`, `eventos-inbox`, `process-outbox`, `punchout-receive`, `receive-os-sync`, `run-audit`, `scim-v2`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `system-simulation`, `tarefas-api`, `tarefas-inbox`, `telemetry`, `webauthn-authenticate`
- **functions** adicionado (4): `public.guard_pedido_triagem_do_estoki()`, `public.saldo_do_fabricado_atualizar(p_pedido_id uuid, p_aprovar boolean)`, `public.saldo_retido_por(p_pedido_id uuid)`, `public.triagem_somada(p_pedido_id uuid)`
- **functions** alterado (4): `public.fechar_ocorrencia_fornecedor(p_ocorrencia_id uuid, p_resolucao text)`, `public.ocorrencias_abertas_do_pedido(p_pedido_id uuid)`, `public.pedido_ocorrencias_segura_parcela()`, `public.registrar_triagem_ok(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`
- **indexes** adicionado (1): `public.evento_inbox_triagem_por_pedido`
- **migrations** adicionado (1): `20270111170000_saldo_so_com_mercadoria_aprovada`
- **triggers** adicionado (1): `public.pedidos.a1_guard_pedido_triagem_do_estoki`

## 2026-12-27 23:09 UTC

- **edge functions** alterado (19): `alert-dispatcher`, `check-cotacao-followup`, `cotacao-followup-request`, `dependency-health`, `eventos-despachante`, `eventos-inbox`, `process-outbox`, `punchout-receive`, `receive-os-sync`, `run-audit`, `scim-v2`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `system-simulation`, `tarefas-api`, `tarefas-inbox`, `telemetry`, `webauthn-authenticate`
- **functions** alterado (5): `public.has_role(_user_id uuid, _role app_role)`, `public.ocorrencias_abertas_do_pedido(p_pedido_id uuid)`, `public.prazo_reclamacao(p_fornecedor_id uuid, p_data_marco date, p_data_ocorrencia date)`, `public.supply_processar_evento_tarefas(p_evento_id uuid, p_tipo text, p_origem text, p_dados jsonb)`, `public.tenant_in_my_group(_tenant_id uuid)`

## 2026-12-27 21:27 UTC

- **edge functions** alterado (17): `dependency-health`, `eventos-despachante`, `eventos-inbox`, `process-outbox`, `punchout-receive`, `receive-os-sync`, `run-audit`, `scim-v2`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `system-simulation`, `tarefas-api`, `tarefas-inbox`, `telemetry`, `webauthn-authenticate`, `webauthn-register`
- **functions** alterado (2): `public.registrar_ocorrencia_aberta(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`, `public.registrar_pagamento_efetuado(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`
- **migrations** adicionado (1): `20270110120000_evento_entra_carimbado`

## 2026-12-27 20:12 UTC

- **edge functions** alterado (50): `admin-usuarios`, `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `eventos-despachante`, `eventos-inbox`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `security-event`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `spot-proxy`, `system-simulation` … (+10)
- **grants** alterado (1): `public.fiscal_events:authenticated`
- **migrations** adicionado (1): `20270110110000_fiscal_events_somente_servidor`
- **policies (RLS)** removido (1): `public.fiscal_events.fiscal_events_escrita_ordem`

## 2026-12-27 13:10 UTC

- **colunas** adicionado (24): `public.acesso_usuario.dp_colaborador_id`, `public.acesso_usuario.user_id`, `public.evento_inbox.motivo`, `public.evento_inbox_sem_tratador.mais_antigo`, `public.evento_inbox_sem_tratador.mais_recente`, `public.evento_inbox_sem_tratador.origem`, `public.evento_inbox_sem_tratador.quantidade`, `public.evento_inbox_sem_tratador.tipo`, `public.regras_tarefa.chave_regra`, `public.regras_tarefa.condicao_conclusao`, `public.regras_tarefa.para_cada`, `public.regras_tarefa.prazo_horas_corridas`, `public.tarefa_ferias.atualizado_em`, `public.tarefa_ferias.colaborador_id`, `public.tarefa_ferias.dp_ferias_id`, `public.tarefa_ferias.fim`, `public.tarefa_ferias.inicio`, `public.tarefa_ferias.ocorrido_em`, `public.tarefa_ferias.situacao`, `public.tarefa_inbox_sem_tratador.mais_antigo`, `public.tarefa_inbox_sem_tratador.mais_recente`, `public.tarefa_inbox_sem_tratador.origem`, `public.tarefa_inbox_sem_tratador.quantidade`, `public.tarefa_inbox_sem_tratador.tipo`
- **constraints** adicionado (6): `public.regras_tarefa.regras_tarefa_condicao_conclusao_valida`, `public.regras_tarefa.regras_tarefa_para_cada_check`, `public.regras_tarefa.regras_tarefa_prazo_horas_corridas_check`, `public.tarefa_ferias.tarefa_ferias_check`, `public.tarefa_ferias.tarefa_ferias_pkey`, `public.tarefa_ferias.tarefa_ferias_situacao_check`
- **edge functions** alterado (16): `dependency-health`, `eventos-despachante`, `eventos-inbox`, `process-outbox`, `punchout-receive`, `receive-os-sync`, `run-audit`, `scim-v2`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `system-simulation`, `tarefas-api`, `tarefas-inbox`, `telemetry`, `webauthn-authenticate`
- **functions** adicionado (11): `public.acesso_colegas_do_time()`, `public.acesso_meu_time_id()`, `public.eventos_reprocessar_sem_tratador(p_tipo text, p_desde timestamp with time zone, p_limite integer)`, `public.tarefas_aplicar_ferias(p_tipo text, p_dados jsonb)`, `public.tarefas_dados_por_item(p_para_cada text, p_dados jsonb)`, `public.tarefas_prazo_da_regra(p_regra regras_tarefa, p_dados jsonb, p_agora timestamp with time zone)`, `public.tarefas_regras_ligar(p_sistema text, p_chaves text[], p_ligar boolean)`, `public.tarefas_regras_semear(p_sistema text)`, `public.tarefas_regras_semente(p_sistema text)`, `public.tarefas_status_publicacao(p_retorno text)`, `public.tarefas_trata_tipo(p_tipo text)`
- **functions** alterado (69): `public.acesso_chefe_id(p_time_id text)`, `public.acesso_meu_colaborador_id()`, `public.acesso_meus_papeis(p_sistema text)`, `public.acesso_minha_conta_id()`, `public.acesso_pode(p_entidade text, p_acao text, p_alvo uuid, p_time text, p_sistema text, p_escopo text)`, `public.acesso_tem_papel(p_papel text, p_sistema text)`, `public.evento_inbox_ao_receber()`, `public.evento_inbox_processar(p_evento_id uuid, p_processar text)`, `public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text, p_versao integer)`, `public.eventos_receber(p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb, p_processar text)`, `public.eventos_reprocessar_entrada(p_evento_id uuid)`, `public.eventos_republicar_sem_destino(p_tipo text, p_limite integer)`, `public.eventos_rota_testar(p_origem text, p_destino text)`, `public.promo_tarefas_agenda_saude()`, `public.registrar_prazo_prometido(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`, `public.tarefas_abrir_papel_vago(p_papel text, p_escopo text, p_sistema_papel text, p_sistema text, p_time_id text, p_evento_id uuid)`, `public.tarefas_andar_dias_uteis(p_dia date, p_n integer, p_sentido integer, p_feriados date[])`, `public.tarefas_antes_de_gravar()`, `public.tarefas_aplicar_acesso(p_tipo text, p_evento_id uuid, p_dados jsonb)`, `public.tarefas_aplicar_carteira(p_evento_id uuid, p_dados jsonb)`, `public.tarefas_aplicar_colaborador(p_tipo text, p_dados jsonb)`, `public.tarefas_avaliar_condicao(p_condicao jsonb, p_dados jsonb)`, `public.tarefas_avaliar_folha(c jsonb, p_dados jsonb)`, `public.tarefas_condicao_data(p_valor jsonb)`, `public.tarefas_condicao_valida(p_cond jsonb, p_nivel integer)`, `public.tarefas_conferir_checklist()`, `public.tarefas_conferir_coluna()`, `public.tarefas_conferir_fechamento()`, `public.tarefas_config(p_chave text, p_padrao jsonb)`, `public.tarefas_dia_util(p_data date, p_feriados date[])`, `public.tarefas_dias_uteis_entre(p_a date, p_b date, p_feriados date[])`, `public.tarefas_disponivel(p_colaborador_id uuid)`, `public.tarefas_eh_dia_util(p_data date)`, `public.tarefas_fechar_papeis_preenchidos(p_tipo text)`, `public.tarefas_feriados_do_espelho(p_uf text, p_cidade text)`, `public.tarefas_horas_uteis_entre(p_inicio timestamp with time zone, p_fim timestamp with time zone)`, `public.tarefas_meu_colaborador_id()`, `public.tarefas_ocupantes(p_papel text, p_departamento text, p_sistema text)`, `public.tarefas_origem(p_regra_id uuid, p_criado_por_id uuid, p_responsavel_id uuid)`, `public.tarefas_pode(p_acao text, p_responsavel_id uuid, p_criado_por_id uuid, p_time_id text)` … (+29)
- **grants** adicionado (3): `public.evento_inbox_sem_tratador:service_role`, `public.tarefa_ferias:service_role`, `public.tarefa_inbox_sem_tratador:service_role`
- **indexes** adicionado (12): `public.acesso_papeis_colaborador_idx`, `public.acesso_usuario_auth_user_id_uidx`, `public.acesso_usuario_colaborador_uidx`, `public.acesso_usuario_conta_uidx`, `public.acesso_usuario_dp_idx`, `public.acesso_usuario_dp_uidx`, `public.acesso_usuario_time_idx`, `public.acesso_usuario_user_id_uidx`, `public.evento_inbox_motivo_idx`, `public.regras_tarefa_chave_idx`, `public.tarefa_ferias_colaborador_idx`, `public.tarefa_ferias_pkey`
- **lints** adicionado (1): `rls_no_policies:public.tarefa_ferias`
- **lints** removido (5): `rls_no_policies:public.acesso_auditoria`, `view_security_definer:public.evento_fila_motivos`, `view_security_definer:public.evento_fila_saude`, `view_security_definer:public.evento_rota_entrada`, `view_security_definer:public.evento_rota_saude`
- **migrations** adicionado (1): `20270110100000_promo_kit_tarefas_0231`
- **policies (RLS)** adicionado (1): `public.acesso_auditoria.acesso_auditoria_sem_app`
- **policies (RLS)** alterado (2): `public.acesso_papeis.acesso_papeis_ler_proprio`, `public.acesso_usuario.acesso_usuario_ler_proprio`
- **tabelas** adicionado (1): `public.tarefa_ferias`
- **views** adicionado (2): `public.evento_inbox_sem_tratador`, `public.tarefa_inbox_sem_tratador`
- **views** alterado (4): `public.evento_fila_motivos`, `public.evento_fila_saude`, `public.evento_rota_entrada`, `public.evento_rota_saude`

## 2026-12-27 05:12 UTC

- **edge functions** alterado (16): `dependency-health`, `eventos-despachante`, `eventos-inbox`, `process-outbox`, `punchout-receive`, `receive-os-sync`, `run-audit`, `scim-v2`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `system-simulation`, `tarefas-api`, `tarefas-inbox`, `telemetry`, `webauthn-authenticate`

## 2026-12-26 22:49 UTC

- **constraints** adicionado (4): `public.pedidos.pedidos_desconto_nao_negativo`, `public.pedidos.pedidos_taxa_conversao_positiva`, `public.pedidos.pedidos_valor_frete_nao_negativo`, `public.pedidos.pedidos_valor_total_nao_negativo`
- **edge functions** alterado (1): `check-cotacao-followup`
- **migrations** adicionado (1): `20270109120000_pedidos_valores_nao_negativos`

## 2026-12-26 03:53 UTC

- **edge functions** alterado (40): `admin-usuarios`, `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `eventos-despachante`, `eventos-inbox`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `security-event`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `spot-proxy`, `system-simulation`, `tarefas-api`, `tarefas-inbox`, `telemetry`, `webauthn-authenticate`, `webauthn-register`, `workflow-engine`, `xbz-proxy`

## 2026-12-25 20:44 UTC

- **colunas** adicionado (38): `public.acesso_auditoria.acao`, `public.acesso_auditoria.antes`, `public.acesso_auditoria.ator_user_id`, `public.acesso_auditoria.colaborador_id`, `public.acesso_auditoria.criado_em`, `public.acesso_auditoria.depois`, `public.acesso_auditoria.entidade`, `public.acesso_auditoria.entidade_id`, `public.acesso_auditoria.id`, `public.acesso_auditoria.origem`, `public.acesso_auditoria.tenant_id`, `public.acesso_delegacao.criado_em`, `public.acesso_delegacao.de_colaborador`, `public.acesso_delegacao.fim`, `public.acesso_delegacao.id`, `public.acesso_delegacao.inicio`, `public.acesso_delegacao.papeis`, `public.acesso_delegacao.para_colaborador`, `public.acesso_delegacao.revogada_em`, `public.chave_mestra_alvo.criado_em`, `public.chave_mestra_alvo.entidade`, `public.chave_mestra_alvo.tabela`, `public.chave_mestra_registro.coluna`, `public.chave_mestra_registro.comentario`, `public.chave_mestra_registro.criado_em`, `public.chave_mestra_registro.dono`, `public.chave_mestra_registro.entidade`, `public.chave_mestra_registro.tipo`, `public.fornecedor_homologacao.singu_fornecedor_id`, `public.fornecedores.singu_fornecedor_id`, `public.produtos.gifts_produto_id`, `public.vw_chaves_sem_dono.coluna`, `public.vw_chaves_sem_dono.dono`, `public.vw_chaves_sem_dono.entidade`, `public.vw_chaves_sem_dono.pct_sem_chave`, `public.vw_chaves_sem_dono.sem_chave`, `public.vw_chaves_sem_dono.tabela`, `public.vw_chaves_sem_dono.total`
- **constraints** adicionado (8): `public.acesso_auditoria.acesso_auditoria_pkey`, `public.acesso_delegacao.acesso_delegacao_check`, `public.acesso_delegacao.acesso_delegacao_check1`, `public.acesso_delegacao.acesso_delegacao_pkey`, `public.chave_mestra_alvo.chave_mestra_alvo_entidade_fkey`, `public.chave_mestra_alvo.chave_mestra_alvo_pkey`, `public.chave_mestra_alvo.chave_mestra_alvo_tabela_qualificada`, `public.chave_mestra_registro.chave_mestra_registro_pkey`
- **functions** adicionado (9): `public.acesso_auditar(p_entidade text, p_entidade_id text, p_acao text, p_colaborador_id uuid, p_antes jsonb, p_depois jsonb, p_origem text, p_tenant_id uuid)`, `public.acesso_chefe_id(p_time_id text)`, `public.acesso_meu_colaborador_id()`, `public.acesso_meus_papeis(p_sistema text)`, `public.acesso_minha_conta_id()`, `public.acesso_pode(p_entidade text, p_acao text, p_alvo uuid, p_time text, p_sistema text, p_escopo text)`, `public.acesso_tem_papel(p_papel text, p_sistema text)`, `public.chaves_mestras_aplicar()`, `public.chaves_sem_dono()`
- **functions** alterado (7): `public.has_role(_user_id uuid, _role app_role)`, `public.scan_temp_files_spill()`, `public.tarefas_config(p_chave text, p_padrao jsonb)`, `public.tarefas_meu_colaborador_id()`, `public.tarefas_pode(p_acao text, p_responsavel_id uuid, p_criado_por_id uuid, p_time_id text)`, `public.tarefas_pode_configurar(p_time_id text)`, `public.tenant_in_my_group(_tenant_id uuid)`
- **grants** adicionado (6): `public.acesso_auditoria:service_role`, `public.acesso_delegacao:authenticated`, `public.acesso_delegacao:service_role`, `public.chave_mestra_alvo:service_role`, `public.chave_mestra_registro:service_role`, `public.vw_chaves_sem_dono:service_role`
- **grants** alterado (2): `public.fornecedor_homologacao:authenticated`, `public.fornecedor_homologacao_checklist:authenticated`
- **indexes** adicionado (12): `public.acesso_auditoria_colaborador_idx`, `public.acesso_auditoria_entidade_idx`, `public.acesso_auditoria_pkey`, `public.acesso_delegacao_de_idx`, `public.acesso_delegacao_para_idx`, `public.acesso_delegacao_pkey`, `public.chave_mestra_alvo_entidade_idx`, `public.chave_mestra_alvo_pkey`, `public.chave_mestra_registro_pkey`, `public.ix_public_fornecedor_homologacao_singu_fornecedor_id`, `public.ix_public_fornecedores_singu_fornecedor_id`, `public.ix_public_produtos_gifts_produto_id`
- **lints** adicionado (7): `policy_auth_fn_not_wrapped:public.contract_documents.buyer_le_contract_documents`, `policy_auth_fn_not_wrapped:public.contract_items.buyer_le_contract_items`, `policy_auth_fn_not_wrapped:public.contracts.buyer_le_contracts`, `rls_no_policies:public.acesso_auditoria`, `rls_no_policies:public.chave_mestra_alvo`, `rls_no_policies:public.chave_mestra_registro`, `view_security_definer:public.vw_chaves_sem_dono`
- **migrations** adicionado (6): `20270104090000_buyer_le_contratos_isolado_por_tenant`, `20270104100000_homologacao_fornecedor_sem_truncate`, `20270105100000_temp_spill_aponta_a_origem`, `20270106090000_truncate_fora_do_default_acl`, `20270107090000_promo_chaves_mestras`, `20270108090000_promo_acessos_gancho_permissao`
- **policies (RLS)** adicionado (1): `public.acesso_delegacao.acesso_delegacao_ler_minhas`
- **policies (RLS)** alterado (3): `public.contract_documents.buyer_le_contract_documents`, `public.contract_items.buyer_le_contract_items`, `public.contracts.buyer_le_contracts`
- **tabelas** adicionado (4): `public.acesso_auditoria`, `public.acesso_delegacao`, `public.chave_mestra_alvo`, `public.chave_mestra_registro`
- **views** adicionado (1): `public.vw_chaves_sem_dono`

## 2026-12-25 16:18 UTC

- **edge functions** alterado (5): `ai-negotiation`, `process-outbox`, `run-audit`, `system-simulation`, `telemetry`
- **indexes** adicionado (1): `public.idx_fornecedores_org_razao`
- **migrations** adicionado (1): `20270101100000_indice_listagem_fornecedores`

## 2026-12-25 14:18 UTC

- **cron jobs** alterado (15): `124:cleanup-spot-api-sync-log`, `130:cleanup-temp-file-snapshots-daily`, `14:cleanup-checkpoint-snapshots`, `156:cleanup-login-attempts-daily`, `157:cleanup-query-telemetry-daily`, `158:cleanup-security-logs-daily`, `159:cleanup-telemetry-logs-daily`, `160:cleanup-wal-rate-snapshots-daily`, `161:cleanup-webhook-events-daily`, `162:cleanup-geo-access-logs-daily`, `163:cleanup-deadlock-snapshots-daily`, `165:cleanup-expired-password-resets-daily`, `16:cleanup-integration-outbox-daily`, `1:cleanup-health-scan-runs`, `2:cleanup-system-alerts`
- **functions** alterado (1): `public.apply_lgpd_retention()`
- **migrations** adicionado (1): `20270109090000_pausa_rotinas_de_expurgo`

## 2026-12-25 09:12 UTC

- **edge functions** alterado (1): `spot-api`

## 2026-12-25 06:57 UTC

- **constraints** alterado (4): `public.fornecedor_homologacao.fornecedor_homologacao_fornecedor_id_fkey`, `public.fornecedor_homologacao.fornecedor_homologacao_tenant_id_fkey`, `public.fornecedor_homologacao_checklist.fornecedor_homologacao_checklist_fornecedor_id_fkey`, `public.fornecedor_homologacao_checklist.fornecedor_homologacao_checklist_tenant_id_fkey`
- **edge functions** alterado (50): `admin-usuarios`, `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `eventos-despachante`, `eventos-inbox`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `security-event`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `spot-proxy`, `system-simulation` … (+10)
- **functions** alterado (4): `public.run_all_health_scans()`, `public.scan_fk_without_cascade_listar()`, `public.scan_slow_query_hotspots()`, `public.update_updated_at_column()`
- **migrations** adicionado (2): `20261225120000_updated_at_nas_tabelas_de_homologacao`, `20270103090000_scan_lenta_le_pss_uma_vez`
- **triggers** adicionado (2): `public.fornecedor_homologacao.trg_fornecedor_homologacao_set_updated_at`, `public.fornecedor_homologacao_checklist.trg_fornecedor_homologacao_checklist_set_updated_at`

## 2026-12-25 05:12 UTC

- **edge functions** alterado (50): `admin-usuarios`, `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `eventos-despachante`, `eventos-inbox`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `security-event`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `spot-proxy`, `system-simulation` … (+10)
- **functions** alterado (1): `public.eventos_segredo_destino(p_nome text)`

## 2026-12-25 02:38 UTC

- **colunas** removido (7): `public._temp_probe.app`, `public._temp_probe.backend_type`, `public._temp_probe.dt`, `public._temp_probe.pid`, `public._temp_probe.q`, `public._temp_probe.state`, `public._temp_probe.usename`
- **functions** alterado (1): `public.edge_sync_check_respostas()`
- **grants** removido (2): `public._temp_probe:authenticated`, `public._temp_probe:service_role`
- **lints** removido (2): `no_primary_key:public._temp_probe`, `rls_no_policies:public._temp_probe`
- **migrations** adicionado (1): `20270102090000_baseline_secdef_edge_sync_check_respostas`
- **tabelas** removido (1): `public._temp_probe`

## 2026-12-25 00:43 UTC

- **colunas** adicionado (7): `public._temp_probe.app`, `public._temp_probe.backend_type`, `public._temp_probe.dt`, `public._temp_probe.pid`, `public._temp_probe.q`, `public._temp_probe.state`, `public._temp_probe.usename`
- **grants** adicionado (2): `public._temp_probe:authenticated`, `public._temp_probe:service_role`
- **lints** adicionado (2): `no_primary_key:public._temp_probe`, `rls_no_policies:public._temp_probe`
- **tabelas** adicionado (1): `public._temp_probe`

## 2026-12-24 22:18 UTC

- **colunas** adicionado (11): `public.evento_rota_entrada.origem`, `public.evento_rota_entrada.testes_recebidos`, `public.evento_rota_entrada.ultimo_teste_recebido_em`, `public.evento_rota_saude.ativo`, `public.evento_rota_saude.destino`, `public.evento_rota_saude.situacao`, `public.evento_rota_saude.ultima_entrega_real_em`, `public.evento_rota_saude.ultimo_teste_em`, `public.evento_rota_saude.ultimo_teste_entregue_em`, `public.evento_rota_saude.ultimo_teste_erro`, `public.evento_rota_saude.ultimo_teste_status`
- **colunas** alterado (1): `public.pedido_itens.pedido_id`
- **constraints** adicionado (4): `public.pedido_itens.pedido_itens_quantidade_positiva`, `public.pedido_itens.pedido_itens_total_bate_com_unitario`, `public.pedido_itens.pedido_itens_valor_total_nao_negativo`, `public.pedido_itens.pedido_itens_valor_unitario_nao_negativo`
- **edge functions** alterado (12): `dependency-health`, `eventos-despachante`, `eventos-inbox`, `punchout-receive`, `receive-os-sync`, `scim-v2`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `tarefas-api`, `tarefas-inbox`, `webauthn-authenticate`
- **functions** adicionado (3): `public.criar_funcao_trava_acl(p_regprocedure text, p_papeis text[])`, `public.eventos_rota_testar(p_origem text, p_destino text)`, `public.verifica_acl_secdef()`
- **functions** removido (1): `public.eventos_receber(p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`
- **functions** alterado (13): `public.alerts_mttr_by_type(days integer)`, `public.alerts_noisy_scanners(days integer)`, `public.alerts_severity_timeseries(days integer)`, `public.autorizar_coleta_pedido(p_pedido_id uuid, p_tipo_compra text, p_tipo_coleta text, p_volumes integer, p_peso_kg numeric, p_disponivel_a_partir_de date)`, `public.edge_sync_check_respostas()`, `public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text, p_versao integer)`, `public.eventos_receber(p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb, p_processar text)`, `public.get_user_grupo_id()`, `public.has_role(_user_id uuid, _role app_role)`, `public.supply_autorizar_coleta(p_pedido_id uuid, p_autorizada_em timestamp with time zone, p_disponivel_a_partir_de date, p_tipo_coleta text, p_volumes integer, p_peso_kg numeric)`, `public.tarefas_pode(p_acao text, p_responsavel_id uuid, p_criado_por_id uuid, p_time_id text)`, `public.tenant_in_my_group(_tenant_id uuid)`, `public.user_belongs_to_tenant(_user_id uuid, _tenant_id uuid)`
- **grants** adicionado (2): `public.evento_rota_entrada:service_role`, `public.evento_rota_saude:service_role`
- **lints** adicionado (2): `view_security_definer:public.evento_rota_entrada`, `view_security_definer:public.evento_rota_saude`
- **migrations** adicionado (7): `20261230140000_integridade_pedido_itens_e_buckets`, `20261231165000_destrava_tipo_de_retorno_dos_alerts`, `20261231170000_fecha_acl_espelhos_e_recusa_exposicao`, `20261231175000_alerts_no_formato_do_painel_com_guarda`, `20261231180000_promo_eventos_02001`, `20261231190000_coleta_aceita_retorno_text_do_publicar`, `20261231191000_eventos_publicar_so_servico`
- **storage buckets** alterado (3): `comprovantes`, `documentos`, `fiscal-documents`
- **views** adicionado (2): `public.evento_rota_entrada`, `public.evento_rota_saude`

## 2026-12-24 17:45 UTC

- **functions** alterado (1): `public.edge_sync_check_respostas()`
- **migrations** adicionado (1): `20261230130000_edge_sync_check_respostas_usa_alert_type`

## 2026-12-24 16:50 UTC

- **colunas** adicionado (23): `public.fornecedor_homologacao.aprovado_em`, `public.fornecedor_homologacao.aprovado_por`, `public.fornecedor_homologacao.created_at`, `public.fornecedor_homologacao.desfecho`, `public.fornecedor_homologacao.fornecedor_id`, `public.fornecedor_homologacao.id`, `public.fornecedor_homologacao.observacao`, `public.fornecedor_homologacao.provisorio_expira_em`, `public.fornecedor_homologacao.provisorio_limite`, `public.fornecedor_homologacao.tenant_id`, `public.fornecedor_homologacao.updated_at`, `public.fornecedor_homologacao_checklist.conferido_em`, `public.fornecedor_homologacao_checklist.conferido_por`, `public.fornecedor_homologacao_checklist.created_at`, `public.fornecedor_homologacao_checklist.evidencia`, `public.fornecedor_homologacao_checklist.fornecedor_id`, `public.fornecedor_homologacao_checklist.id`, `public.fornecedor_homologacao_checklist.item`, `public.fornecedor_homologacao_checklist.observacao`, `public.fornecedor_homologacao_checklist.processos`, `public.fornecedor_homologacao_checklist.resultado`, `public.fornecedor_homologacao_checklist.tenant_id`, `public.fornecedor_homologacao_checklist.updated_at`
- **constraints** adicionado (13): `public.fornecedor_homologacao.fornecedor_homologacao_desfecho_check`, `public.fornecedor_homologacao.fornecedor_homologacao_fornecedor_id_fkey`, `public.fornecedor_homologacao.fornecedor_homologacao_pkey`, `public.fornecedor_homologacao.fornecedor_homologacao_provisorio_check`, `public.fornecedor_homologacao.fornecedor_homologacao_tenant_id_fkey`, `public.fornecedor_homologacao.fornecedor_homologacao_um_por_fornecedor`, `public.fornecedor_homologacao_checklist.fornecedor_homologacao_checklist_fornecedor_id_fkey`, `public.fornecedor_homologacao_checklist.fornecedor_homologacao_checklist_item_check`, `public.fornecedor_homologacao_checklist.fornecedor_homologacao_checklist_pkey`, `public.fornecedor_homologacao_checklist.fornecedor_homologacao_checklist_processos_check`, `public.fornecedor_homologacao_checklist.fornecedor_homologacao_checklist_resultado_check`, `public.fornecedor_homologacao_checklist.fornecedor_homologacao_checklist_tenant_id_fkey`, `public.fornecedor_homologacao_checklist.fornecedor_homologacao_checklist_um_por_item`
- **edge functions** alterado (12): `dependency-health`, `eventos-despachante`, `eventos-inbox`, `punchout-receive`, `receive-os-sync`, `scim-v2`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `tarefas-api`, `tarefas-inbox`, `webauthn-authenticate`
- **functions** adicionado (2): `public.fill_tenant_id_from_fornecedor_homologacao()`, `public.homologar_fornecedor(p_fornecedor_id uuid, p_desfecho text, p_observacao text, p_provisorio_limite numeric, p_provisorio_expira_em date)`
- **functions** alterado (9): `public.evento_inbox_ao_receber()`, `public.evento_inbox_processar(p_evento_id uuid, p_processar text)`, `public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text, p_versao integer)`, `public.eventos_receber(p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`, `public.eventos_receber(p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb, p_processar text)`, `public.eventos_republicar_sem_destino(p_tipo text, p_limite integer)`, `public.has_role(_user_id uuid, _role app_role)`, `public.tarefas_processar_evento(p_evento_id uuid, p_tipo text, p_origem text, p_dados jsonb)`, `public.tenant_in_my_group(_tenant_id uuid)`
- **grants** adicionado (4): `public.fornecedor_homologacao:authenticated`, `public.fornecedor_homologacao:service_role`, `public.fornecedor_homologacao_checklist:authenticated`, `public.fornecedor_homologacao_checklist:service_role`
- **indexes** adicionado (6): `public.fornecedor_homologacao_checklist_pkey`, `public.fornecedor_homologacao_checklist_um_por_item`, `public.fornecedor_homologacao_pkey`, `public.fornecedor_homologacao_um_por_fornecedor`, `public.idx_fornecedor_homologacao_checklist_fornecedor`, `public.idx_fornecedor_homologacao_tenant`
- **lints** adicionado (3): `fk_without_index:public.fornecedor_homologacao_checklist.fornecedor_homologacao_checklist_tenant_id_fkey`, `policy_auth_fn_not_wrapped:public.fornecedor_homologacao.fornecedor_homologacao_aprovador`, `policy_auth_fn_not_wrapped:public.fornecedor_homologacao_checklist.fornecedor_homologacao_checklist_compras`
- **migrations** adicionado (1): `20261231160000_rb020_homologacao_checklist`
- **policies (RLS)** adicionado (6): `public.fornecedor_homologacao.fornecedor_homologacao_aprovador`, `public.fornecedor_homologacao.fornecedor_homologacao_leitura`, `public.fornecedor_homologacao.tenant_isolation_fornecedor_homologacao`, `public.fornecedor_homologacao_checklist.fornecedor_homologacao_checklist_compras`, `public.fornecedor_homologacao_checklist.fornecedor_homologacao_checklist_leitura`, `public.fornecedor_homologacao_checklist.tenant_isolation_fornecedor_homologacao_checklist`
- **tabelas** adicionado (2): `public.fornecedor_homologacao`, `public.fornecedor_homologacao_checklist`
- **triggers** adicionado (2): `public.fornecedor_homologacao.trg_fill_tenant_id_from_fornecedor_homologacao`, `public.fornecedor_homologacao_checklist.trg_fill_tenant_id_from_fornecedor_homologacao_checklist`

## 2026-12-24 08:01 UTC

- **functions** alterado (2): `public.has_role(_user_id uuid, _role app_role)`, `public.tenant_in_my_group(_tenant_id uuid)`
- **grants** alterado (133): `public.account_lockouts:authenticated`, `public.active_sessions:authenticated`, `public.alert_subscriptions:authenticated`, `public.allowed_countries:authenticated`, `public.approval_delegations:authenticated`, `public.approval_history:authenticated`, `public.approval_rules:authenticated`, `public.approval_steps:authenticated`, `public.approval_workflows:authenticated`, `public.auction_bids:authenticated`, `public.blocked_countries:authenticated`, `public.blocked_ips:authenticated`, `public.budget_transactions:authenticated`, `public.categorias:authenticated`, `public.category_strategies:authenticated`, `public.checkpoint_snapshots:authenticated`, `public.contact_notes:authenticated`, `public.contract_documents:authenticated`, `public.contract_history:authenticated`, `public.contract_items:authenticated`, `public.contract_penalties:authenticated`, `public.contracts:authenticated`, `public.cost_centers:authenticated`, `public.cotacoes:authenticated`, `public.creditos_fornecedor:authenticated`, `public.cron_heartbeats:authenticated`, `public.currencies:authenticated`, `public.dashboard_filter_favorites:authenticated`, `public.dashboard_layouts:authenticated`, `public.deadlock_snapshots:authenticated`, `public.department_budgets:authenticated`, `public.dependency_health:authenticated`, `public.dependency_health_history:authenticated`, `public.devolucao_itens:authenticated`, `public.devolucoes:authenticated`, `public.edge_function_calls:authenticated`, `public.erp_connections:authenticated`, `public.erp_sync_log:authenticated`, `public.estoque:authenticated`, `public.estoque_movimentacoes:authenticated` … (+93)
- **migrations** adicionado (1): `20261231093000_travas_privilegio_truncate_net_auditoria`
- **policies (RLS)** adicionado (1): `public.produtos.produtos_select_grupo`
- **policies (RLS)** alterado (2): `public.produtos.tenant_isolation_produtos`, `public.workflow_audit_log.workflow_audit_log_escrita_gestao`

## 2026-12-24 05:40 UTC

- **edge functions** alterado (50): `admin-usuarios`, `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `eventos-despachante`, `eventos-inbox`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `security-event`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `spot-proxy`, `system-simulation` … (+10)

## 2026-12-24 05:04 UTC

- **edge functions** alterado (12): `dependency-health`, `eventos-despachante`, `eventos-inbox`, `punchout-receive`, `receive-os-sync`, `scim-v2`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `tarefas-api`, `tarefas-inbox`, `webauthn-authenticate`
- **functions** adicionado (1): `public.selecionar_cotacao_vencedora(p_cotacao_id uuid, p_justificativa text)`
- **functions** alterado (13): `public._invoke_edge_function(_name text)`, `public._invoke_sincronizar_produtos_gifts()`, `public._invoke_sincronizar_singu()`, `public._invoke_spot_sync(_action text)`, `public._invoke_xbz_sync()`, `public.alerts_mttr_by_type(days integer)`, `public.alerts_noisy_scanners(days integer)`, `public.alerts_severity_timeseries(days integer)`, `public.get_user_grupo_id()`, `public.has_role(_user_id uuid, _role app_role)`, `public.tarefas_pode(p_acao text, p_responsavel_id uuid, p_criado_por_id uuid, p_time_id text)`, `public.tenant_in_my_group(_tenant_id uuid)`, `public.user_belongs_to_tenant(_user_id uuid, _tenant_id uuid)`
- **migrations** adicionado (2): `20261231100000_restaura_execute_ci_snapshot_nas_invoke`, `20261231140000_cotacao_vencedora_unica`

## 2026-12-24 01:58 UTC

- **edge functions** alterado (50): `admin-usuarios`, `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `eventos-despachante`, `eventos-inbox`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `security-event`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `spot-proxy`, `system-simulation` … (+10)

## 2026-12-23 23:46 UTC

- **edge functions** alterado (49): `admin-usuarios`, `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `eventos-despachante`, `eventos-inbox`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `security-event`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `spot-proxy`, `system-simulation`, `tarefas-api` … (+9)

## 2026-12-23 21:38 UTC

- **edge functions** alterado (50): `admin-usuarios`, `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `eventos-despachante`, `eventos-inbox`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `security-event`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `spot-proxy`, `system-simulation` … (+10)

## 2026-12-23 18:23 UTC

- **functions** alterado (1): `public.run_all_health_scans()`
- **migrations** adicionado (1): `20261223140000_health_scans_fecham_alerta_quando_voltam_a_passar`

## 2026-12-23 17:31 UTC

- **colunas** adicionado (6): `public.edge_function_calls.checked_at`, `public.edge_function_calls.fired_at`, `public.edge_function_calls.function_name`, `public.edge_function_calls.outcome`, `public.edge_function_calls.request_id`, `public.edge_function_calls.status_code`
- **constraints** adicionado (1): `public.edge_function_calls.edge_function_calls_pkey`
- **cron jobs** adicionado (1): `180:edge-sync-check-respostas`
- **extensions** adicionado (1): `dblink`
- **functions** adicionado (1): `public.edge_sync_check_respostas()`
- **functions** alterado (1): `public._invoke_edge_function(_name text)`
- **grants** adicionado (2): `public.edge_function_calls:authenticated`, `public.edge_function_calls:service_role`
- **indexes** adicionado (3): `public.edge_function_calls_pkey`, `public.idx_edge_function_calls_funcao_fired`, `public.idx_edge_function_calls_pendentes`
- **lints** adicionado (1): `policy_auth_fn_not_wrapped:public.edge_function_calls.edge_function_calls_admin_le`
- **migrations** adicionado (1): `20261223150000_invoke_edge_function_reporta_erro_http`
- **policies (RLS)** adicionado (1): `public.edge_function_calls.edge_function_calls_admin_le`
- **tabelas** adicionado (1): `public.edge_function_calls`

## 2026-12-23 16:48 UTC

- **edge functions** alterado (1): `spot-api`
- **functions** alterado (73): `public._invoke_edge_function(_name text)`, `public.autorizar_coleta_pedido(p_pedido_id uuid, p_tipo_compra text, p_tipo_coleta text, p_volumes integer, p_peso_kg numeric, p_disponivel_a_partir_de date)`, `public.evento_inbox_ao_receber()`, `public.evento_inbox_processar(p_evento_id uuid, p_processar text)`, `public.eventos_cron_valido(p_token text)`, `public.eventos_destino_ativar(p_nome text, p_ativo boolean)`, `public.eventos_destino_salvar(p_nome text, p_url text, p_tipos text[], p_segredo_env text, p_ativo boolean, p_max_tentativas integer)`, `public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text, p_versao integer)`, `public.eventos_receber(p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`, `public.eventos_receber(p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb, p_processar text)`, `public.eventos_republicar_sem_destino(p_tipo text, p_limite integer)`, `public.eventos_segredo_destino(p_nome text)`, `public.has_role(_user_id uuid, _role app_role)`, `public.prazo_reclamacao(p_fornecedor_id uuid, p_data_marco date, p_data_ocorrencia date)`, `public.promo_tarefas_agenda_saude()`, `public.run_all_health_scans()`, `public.scan_security_definer_drift()`, `public.supply_autorizar_coleta(p_pedido_id uuid, p_autorizada_em timestamp with time zone, p_disponivel_a_partir_de date, p_tipo_coleta text, p_volumes integer, p_peso_kg numeric)`, `public.supply_processar_evento_tarefas(p_evento_id uuid, p_tipo text, p_origem text, p_dados jsonb)`, `public.supply_tarefa_prazo_dias_uteis()`, `public.tarefas_abrir_papel_vago(p_papel text, p_escopo text, p_sistema_papel text, p_sistema text, p_time_id text, p_evento_id uuid)`, `public.tarefas_api_atualizar(p_tarefa_id uuid, p_versao bigint, p_patch jsonb, p_autor_id uuid)`, `public.tarefas_api_listar(p_responsavel_id uuid, p_desde_seq bigint)`, `public.tarefas_aplicar_acesso(p_tipo text, p_evento_id uuid, p_dados jsonb)`, `public.tarefas_aplicar_carteira(p_evento_id uuid, p_dados jsonb)`, `public.tarefas_aplicar_colaborador(p_tipo text, p_dados jsonb)`, `public.tarefas_avaliar_condicao(p_condicao jsonb, p_dados jsonb)`, `public.tarefas_avaliar_folha(c jsonb, p_dados jsonb)`, `public.tarefas_condicao_data(p_valor jsonb)`, `public.tarefas_conferir_checklist()`, `public.tarefas_conferir_coluna()`, `public.tarefas_conferir_fechamento()`, `public.tarefas_config(p_chave text, p_padrao jsonb)`, `public.tarefas_cronometro(p_tarefa_id uuid, p_acao text, p_minutos integer)`, `public.tarefas_disponivel(p_colaborador_id uuid)`, `public.tarefas_eh_dia_util(p_data date)`, `public.tarefas_fechar_papeis_preenchidos(p_tipo text)`, `public.tarefas_horas_uteis_entre(p_inicio timestamp with time zone, p_fim timestamp with time zone)`, `public.tarefas_meu_colaborador_id()`, `public.tarefas_modelo_aviso_aprovar(p_id uuid, p_aprovar boolean)` … (+33)
- **migrations** adicionado (1): `20261223120000_baseline_secdef_aceita_68_funcoes_do_kit_01931`

## 2026-12-23 05:12 UTC

- **edge functions** alterado (6): `punchout-receive`, `scim-v2`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `webauthn-authenticate`

## 2026-12-23 00:31 UTC

- Snapshot inicial.

