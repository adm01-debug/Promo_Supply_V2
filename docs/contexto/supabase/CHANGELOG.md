# CHANGELOG do snapshot Supabase

Diff semântico gerado a cada coleta em que algo mudou.

## 2026-12-17 01:51 UTC

- **edge functions** alterado (6): `dependency-health`, `punchout-receive`, `scim-v2`, `sincronizar-produtos-gifts`, `spot-api`, `webauthn-authenticate`

## 2026-12-16 21:12 UTC

- **edge functions** alterado (48): `admin-usuarios`, `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `eventos-despachante`, `eventos-inbox`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `security-event`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `spot-proxy`, `system-simulation` … (+8)
- **functions** alterado (1): `public.registrar_pagamento_efetuado(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`
- **migrations** adicionado (1): `20261219130000_comprovante_de_parcela_pendente`

## 2026-12-16 19:08 UTC

- **config: storage_config** alterado (1): `storage_config`

## 2026-12-16 13:19 UTC

- **edge functions** alterado (48): `admin-usuarios`, `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `eventos-despachante`, `eventos-inbox`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `security-event`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `spot-proxy`, `system-simulation` … (+8)
- **functions** alterado (11): `public._invoke_sincronizar_produtos_gifts()`, `public._invoke_sincronizar_singu()`, `public._invoke_xbz_sync()`, `public.eventos_despachante_autorizado(p_token text)`, `public.fechar_ocorrencia_fornecedor(p_ocorrencia_id uuid, p_resolucao text)`, `public.has_role(_user_id uuid, _role app_role)`, `public.pedido_ocorrencias_segura_parcela()`, `public.registrar_ocorrencia_aberta(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`, `public.registrar_prazo_prometido(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`, `public.registrar_triagem_ok(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`, `public.scan_security_definer_drift()`
- **migrations** adicionado (3): `20261216090000_cron_comando_estatico_sem_uuid_literal`, `20261216100000_revoga_authenticated_registrar_prazo_prometido`, `20261216100100_baseline_secdef_aceita_6_funcoes_auditadas`

## 2026-12-16 00:35 UTC

- **edge functions** alterado (45): `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `eventos-despachante`, `eventos-inbox`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `security-event`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `spot-proxy`, `system-simulation`, `telemetry`, `webauthn-authenticate`, `webauthn-register` … (+5)

## 2026-12-15 23:25 UTC

- **edge functions** alterado (5): `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `spot-api`

## 2026-12-15 19:34 UTC

- **edge functions** alterado (1): `dependency-health`
- **functions** alterado (2): `public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text)`, `public.publicar_compra_emitida()`
- **migrations** adicionado (1): `20261215180000_compra_emitida_ao_abrir_oc`
- **triggers** alterado (1): `public.pedidos.a2_publica_compra_emitida`

## 2026-12-15 18:27 UTC

- **edge functions** alterado (3): `dependency-health`, `punchout-receive`, `webauthn-authenticate`
- **functions** alterado (2): `public.registrar_ocorrencia_aberta(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`, `public.registrar_triagem_ok(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`
- **migrations** adicionado (1): `20261215160000_ocorrencia_ids_nao_uuid_recusa_sem_500`

## 2026-12-15 16:26 UTC

- **edge functions** alterado (6): `punchout-receive`, `scim-v2`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `webauthn-authenticate`

## 2026-12-15 13:15 UTC

- **edge functions** alterado (48): `admin-usuarios`, `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `eventos-despachante`, `eventos-inbox`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `security-event`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `spot-proxy`, `system-simulation` … (+8)

## 2026-12-15 12:21 UTC

- **colunas** adicionado (18): `public.pagamentos.parcela_retida_em`, `public.pedido_ocorrencias.aberta_em`, `public.pedido_ocorrencias.champions_item_id`, `public.pedido_ocorrencias.champions_pedido_id`, `public.pedido_ocorrencias.detalhes`, `public.pedido_ocorrencias.evento_id`, `public.pedido_ocorrencias.id`, `public.pedido_ocorrencias.motivo`, `public.pedido_ocorrencias.ocorrencia_id`, `public.pedido_ocorrencias.origem`, `public.pedido_ocorrencias.pedido_id`, `public.pedido_ocorrencias.quantidade_divergente`, `public.pedido_ocorrencias.recebida_em`, `public.pedido_ocorrencias.resolucao`, `public.pedido_ocorrencias.resolvida_em`, `public.pedido_ocorrencias.resolvida_por`, `public.pedido_ocorrencias.singu_fornecedor_id`, `public.pedido_ocorrencias.tenant_id`
- **config: storage_config** alterado (1): `storage_config`
- **constraints** adicionado (6): `public.pedido_ocorrencias.pedido_ocorrencias_idempotente`, `public.pedido_ocorrencias.pedido_ocorrencias_motivo_nao_vazio`, `public.pedido_ocorrencias.pedido_ocorrencias_pedido_id_fkey`, `public.pedido_ocorrencias.pedido_ocorrencias_pkey`, `public.pedido_ocorrencias.pedido_ocorrencias_quantidade_positiva`, `public.pedido_ocorrencias.pedido_ocorrencias_resolucao_coerente`
- **edge functions** alterado (48): `admin-usuarios`, `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `eventos-despachante`, `eventos-inbox`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `security-event`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `spot-proxy`, `system-simulation` … (+8)
- **functions** adicionado (5): `public.fechar_ocorrencia_fornecedor(p_ocorrencia_id uuid, p_resolucao text)`, `public.ocorrencias_abertas_do_pedido(p_pedido_id uuid)`, `public.pedido_ocorrencias_segura_parcela()`, `public.registrar_ocorrencia_aberta(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`, `public.registrar_prazo_prometido(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`
- **functions** alterado (3): `public.has_role(_user_id uuid, _role app_role)`, `public.registrar_triagem_ok(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`, `public.tenant_in_my_group(_tenant_id uuid)`
- **grants** adicionado (2): `public.pedido_ocorrencias:authenticated`, `public.pedido_ocorrencias:service_role`
- **indexes** adicionado (4): `public.idx_pedido_ocorrencias_abertas`, `public.idx_pedido_ocorrencias_tenant_recentes`, `public.pedido_ocorrencias_idempotente`, `public.pedido_ocorrencias_pkey`
- **lints** adicionado (2): `fk_without_index:public.pedido_ocorrencias.pedido_ocorrencias_pedido_id_fkey`, `policy_auth_fn_not_wrapped:public.pedido_ocorrencias.pedido_ocorrencias_leitura`
- **migrations** adicionado (2): `20261215103000_ocorrencia_aberta_retem_saldo_do_fornecedor`, `20261215140000_recebe_prazo_prometido_do_champions`
- **policies (RLS)** adicionado (2): `public.pedido_ocorrencias.pedido_ocorrencias_leitura`, `public.pedido_ocorrencias.pedido_ocorrencias_tenant`
- **tabelas** adicionado (1): `public.pedido_ocorrencias`
- **triggers** adicionado (1): `public.pedido_ocorrencias.pedido_ocorrencias_segura_parcela`

## 2026-12-15 11:15 UTC

- **colunas** adicionado (10): `public.prazo_aceite_por_fornecedor.aceite_maximo_horas`, `public.prazo_aceite_por_fornecedor.aceite_mediano_horas`, `public.prazo_aceite_por_fornecedor.aceite_medio_horas`, `public.prazo_aceite_por_fornecedor.aceite_minimo_horas`, `public.prazo_aceite_por_fornecedor.amostras`, `public.prazo_aceite_por_fornecedor.fornecedor_id`, `public.prazo_aceite_por_fornecedor.fornecedor_nome`, `public.prazo_aceite_por_fornecedor.primeiro_aceite_em`, `public.prazo_aceite_por_fornecedor.tenant_id`, `public.prazo_aceite_por_fornecedor.ultimo_aceite_em`
- **cron jobs** adicionado (1): `174:eventos-despachante-1min`
- **edge functions** adicionado (1): `eventos-despachante`
- **edge functions** alterado (20): `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-suggestion`, `dependency-health`, `erp-sync`, `eventos-inbox`, `fiscal-orchestrator`, `guided-buying-ai`, `process-solicitacao-neural`, `punchout-receive`, `receive-os-sync`, `scim-v2`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `system-simulation`, `telemetry`, `webauthn-authenticate`, `workflow-engine`
- **functions** adicionado (1): `public.eventos_despachante_autorizado(p_token text)`
- **functions** alterado (7): `public.auto_create_pagamento_on_delivery()`, `public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text)`, `public.eventos_reenfileirar(p_evento_id uuid, p_destino text)`, `public.generate_sequential_number(prefix text, table_name text)`, `public.publicar_compra_emitida()`, `public.registrar_pedido_pagamento(p_pedido_id uuid, p_parcelas jsonb, p_prioridade text, p_cost_center_id uuid, p_banco_pagador text, p_forma_pagamento text, p_solicitante uuid)`, `public.registrar_triagem_ok(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`
- **grants** adicionado (2): `public.prazo_aceite_por_fornecedor:authenticated`, `public.prazo_aceite_por_fornecedor:service_role`
- **migrations** adicionado (3): `20261215120000_outbox_do_kit_e_despachante`, `20261216120000_porta_prazo_aceite_por_fornecedor`, `20261219120000_triagem_ok_recusa_sem_aprovar_oc`
- **tabelas** alterado (1): `public.outbox`
- **vault secrets (nomes)** adicionado (1): `promo_eventos_cron`
- **views** adicionado (1): `public.prazo_aceite_por_fornecedor`

## 2026-12-15 07:44 UTC

- **edge functions** alterado (1): `check-sla-alerts`

## 2026-12-15 06:30 UTC

- **edge functions** alterado (1): `eventos-inbox`

## 2026-12-15 03:42 UTC

- **functions** alterado (1): `public.registrar_triagem_ok(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`

## 2026-12-15 03:02 UTC

- **colunas** adicionado (2): `public.pedidos.triagem_ok_em`, `public.pedidos.triagem_resumo`
- **edge functions** alterado (29): `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `cotacao-followup-request`, `dependency-health`, `erp-sync`, `escalate-solicitacao`, `eventos-inbox`, `fiscal-orchestrator`, `guided-buying-ai`, `process-solicitacao-neural`, `punchout-receive`, `receive-os-sync`, `scim-v2`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `system-simulation`, `telemetry`, `webauthn-authenticate`, `weekly-report`, `weekly-summary-report`, `workflow-engine`
- **functions** adicionado (1): `public.registrar_triagem_ok(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`
- **migrations** adicionado (1): `20261215100000_triagem_ok_libera_parcela_do_fabricado`

## 2026-12-15 00:40 UTC

- **edge functions** alterado (47): `admin-usuarios`, `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `eventos-inbox`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `security-event`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `spot-proxy`, `system-simulation`, `telemetry` … (+7)

## 2026-12-14 23:16 UTC

- **edge functions** alterado (47): `admin-usuarios`, `ai-demand-prediction`, `ai-negotiation`, `ai-supplier-risk`, `ai-supplier-suggestion`, `alert-dispatcher`, `check-approval-escalations`, `check-cotacao-followup`, `check-expiry-alerts`, `check-sla-alerts`, `cotacao-followup-request`, `dependency-health`, `erp-credential-encrypt`, `erp-sync`, `escalate-solicitacao`, `eventos-inbox`, `external-db-bridge`, `fiscal-orchestrator`, `generate-contract-pdf`, `guided-buying-ai`, `health-dashboard`, `maintain-partitions`, `migrate-storage-paths`, `process-invoice-idp`, `process-outbox`, `process-solicitacao-neural`, `punchout-encrypt`, `punchout-receive`, `punchout-setup`, `receive-os-sync`, `run-audit`, `scim-v2`, `security-event`, `send-push-notification`, `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts`, `spot-api`, `spot-proxy`, `system-simulation`, `telemetry` … (+7)

## 2026-12-14 20:48 UTC

- **functions** alterado (17): `public._invoke_sincronizar_produtos_gifts()`, `public._invoke_sincronizar_singu()`, `public.aplicar_espelho_gifts_produtos(p_organization_id uuid, p_lote jsonb, p_tecnicas jsonb, p_inativar_ausentes boolean, p_ids_catalogo jsonb)`, `public.aplicar_espelho_singu_fornecedores(p_organization_id uuid, p_tenant_id uuid, p_lote jsonb, p_inativar_ausentes boolean)`, `public.cron_watchdog()`, `public.eventos_finalizar(p_evento_id uuid, p_destino text, p_ok boolean, p_erro text)`, `public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text)`, `public.eventos_receber(p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`, `public.eventos_reenfileirar(p_evento_id uuid, p_destino text)`, `public.eventos_reenviar_janela(p_destino text, p_de timestamp with time zone, p_ate timestamp with time zone)`, `public.eventos_reprocessar_entrada(p_evento_id uuid)`, `public.eventos_reservar_lote(p_limite integer)`, `public.ler_segredos_gifts()`, `public.ler_segredos_singu()`, `public.publicar_compra_emitida()`, `public.resolve_stale_system_error_alerts()`, `public.scan_security_definer_drift()`

## 2026-12-14 20:20 UTC

- Snapshot inicial.

