# Matriz edge function x tabela

> Gerado por `node scripts/ci/gerar-matriz-edge-tabela.mjs` — não editar à mão.
> Fonte: chamadas `.from('tabela')` em `supabase/functions/<funcao>/**/*.ts` (sem testes e sem `_shared`).
>
> Não cobre: tabelas acessadas por `.rpc()` (chamada de função, não de tabela), por nome em variável
> (`from(nome)`) nem por SQL cru. Chamadas `storage.from('bucket')` são bucket de storage, não tabela, e ficam de fora.
> Também conta `.from()` que esteja dentro de código comentado — é varredura de texto, não AST.
> As tabelas usadas por `_shared/` saem na última seção: elas valem para TODA função que importa o helper.

## Por função

| Função | Tabelas |
|---|---|
| `admin-usuarios` | `audit_logs`, `profiles`, `security_logs`, `tenants`, `user_roles` |
| `ai-demand-prediction` | — |
| `ai-negotiation` | — |
| `ai-supplier-risk` | — |
| `ai-supplier-suggestion` | — |
| `alert-dispatcher` | `system_alerts` |
| `check-approval-escalations` | `approval_history`, `approval_steps`, `approval_workflows`, `solicitacoes` |
| `check-cotacao-followup` | `cotacoes`, `notifications`, `profiles` |
| `check-expiry-alerts` | `contracts`, `cotacoes`, `pagamentos`, `profiles`, `user_roles` |
| `check-sla-alerts` | `pagamentos`, `pedidos`, `sla_config`, `solicitacoes`, `user_roles` |
| `cotacao-followup-request` | `cotacoes`, `notifications` |
| `dependency-health` | `audit_logs`, `dependency_health`, `dependency_health_history` |
| `erp-credential-encrypt` | `user_tenants` |
| `erp-sync` | `erp_connections`, `erp_sync_log` |
| `escalate-solicitacao` | `approval_history`, `pedidos`, `profiles`, `solicitacoes`, `user_roles` |
| `eventos-despachante` | — |
| `eventos-inbox` | — |
| `external-db-bridge` | `query_telemetry` |
| `fiscal-orchestrator` | `fiscal_documents`, `fiscal_events`, `user_roles` |
| `generate-contract-pdf` | `contract_items`, `contract_penalties`, `contracts` |
| `guided-buying-ai` | `fornecedores`, `produtos` |
| `health-dashboard` | `audit_logs`, `health_scan_runs`, `system_alerts`, `v_system_health_overview` |
| `maintain-partitions` | — |
| `migrate-storage-paths` | `profiles` |
| `portal-fornecedor-convite` | `audit_logs`, `fornecedor_usuarios`, `sourcing_events`, `sourcing_invitations`, `user_tenants` |
| `process-invoice-idp` | — |
| `process-outbox` | `integration_outbox` |
| `process-solicitacao-neural` | — |
| `punchout-encrypt` | `user_tenants` |
| `punchout-receive` | `profiles`, `punchout_catalogs`, `punchout_sessions`, `solicitacoes` |
| `punchout-setup` | `punchout_catalogs`, `punchout_sessions`, `user_tenants` |
| `receive-os-sync` | `profiles`, `solicitacoes`, `tenants`, `user_tenants` |
| `run-audit` | `security_definer_baseline`, `system_alerts` |
| `scim-v2` | `fornecedor_usuarios`, `profiles`, `scim_provisioning_log`, `sso_configurations`, `user_tenants` |
| `security-event` | — |
| `send-push-notification` | `profiles`, `push_subscriptions`, `user_roles`, `user_tenants` |
| `sincronizar-cadastros-singu` | `audit_logs`, `fornecedores`, `system_alerts` |
| `sincronizar-produtos-gifts` | — |
| `spot-api` | `spot_api_sync_log`, `spot_pedidos`, `spot_sessions`, `tenants`, `user_roles`, `user_tenants` |
| `spot-proxy` | `spot_pedidos`, `spot_sessions`, `tenants`, `user_roles`, `user_tenants` |
| `system-simulation` | — |
| `tarefas-api` | — |
| `tarefas-inbox` | — |
| `telemetry` | `telemetry_logs` |
| `webauthn-authenticate` | `webauthn_challenges`, `webauthn_credentials` |
| `webauthn-register` | `webauthn_challenges`, `webauthn_credentials` |
| `weekly-report` | `cotacoes`, `pagamentos`, `pedidos`, `solicitacoes`, `user_roles` |
| `weekly-summary-report` | `cotacoes`, `pedidos`, `solicitacoes`, `user_roles` |
| `workflow-engine` | `workflow_approvals`, `workflow_edges`, `workflow_instances`, `workflow_logs`, `workflow_nodes` |
| `xbz-proxy` | `xbz_credentials` |
| `xbz-sync-pedidos` | `tenants`, `xbz_credentials`, `xbz_pedido_status_history`, `xbz_pedidos` |

## Por tabela

| Tabela | Funções |
|---|---|
| `approval_history` | `check-approval-escalations`, `escalate-solicitacao` |
| `approval_steps` | `check-approval-escalations` |
| `approval_workflows` | `check-approval-escalations` |
| `audit_logs` | `admin-usuarios`, `dependency-health`, `health-dashboard`, `portal-fornecedor-convite`, `sincronizar-cadastros-singu` |
| `contract_items` | `generate-contract-pdf` |
| `contract_penalties` | `generate-contract-pdf` |
| `contracts` | `check-expiry-alerts`, `generate-contract-pdf` |
| `cotacoes` | `check-cotacao-followup`, `check-expiry-alerts`, `cotacao-followup-request`, `weekly-report`, `weekly-summary-report` |
| `dependency_health` | `dependency-health` |
| `dependency_health_history` | `dependency-health` |
| `erp_connections` | `erp-sync` |
| `erp_sync_log` | `erp-sync` |
| `fiscal_documents` | `fiscal-orchestrator` |
| `fiscal_events` | `fiscal-orchestrator` |
| `fornecedor_usuarios` | `portal-fornecedor-convite`, `scim-v2` |
| `fornecedores` | `guided-buying-ai`, `sincronizar-cadastros-singu` |
| `health_scan_runs` | `health-dashboard` |
| `integration_outbox` | `process-outbox` |
| `notifications` | `check-cotacao-followup`, `cotacao-followup-request` |
| `pagamentos` | `check-expiry-alerts`, `check-sla-alerts`, `weekly-report` |
| `pedidos` | `check-sla-alerts`, `escalate-solicitacao`, `weekly-report`, `weekly-summary-report` |
| `produtos` | `guided-buying-ai` |
| `profiles` | `admin-usuarios`, `check-cotacao-followup`, `check-expiry-alerts`, `escalate-solicitacao`, `migrate-storage-paths`, `punchout-receive`, `receive-os-sync`, `scim-v2`, `send-push-notification` |
| `punchout_catalogs` | `punchout-receive`, `punchout-setup` |
| `punchout_sessions` | `punchout-receive`, `punchout-setup` |
| `push_subscriptions` | `send-push-notification` |
| `query_telemetry` | `external-db-bridge` |
| `scim_provisioning_log` | `scim-v2` |
| `security_definer_baseline` | `run-audit` |
| `security_logs` | `admin-usuarios` |
| `sla_config` | `check-sla-alerts` |
| `solicitacoes` | `check-approval-escalations`, `check-sla-alerts`, `escalate-solicitacao`, `punchout-receive`, `receive-os-sync`, `weekly-report`, `weekly-summary-report` |
| `sourcing_events` | `portal-fornecedor-convite` |
| `sourcing_invitations` | `portal-fornecedor-convite` |
| `spot_api_sync_log` | `spot-api` |
| `spot_pedidos` | `spot-api`, `spot-proxy` |
| `spot_sessions` | `spot-api`, `spot-proxy` |
| `sso_configurations` | `scim-v2` |
| `system_alerts` | `alert-dispatcher`, `health-dashboard`, `run-audit`, `sincronizar-cadastros-singu` |
| `telemetry_logs` | `telemetry` |
| `tenants` | `admin-usuarios`, `receive-os-sync`, `spot-api`, `spot-proxy`, `xbz-sync-pedidos` |
| `user_roles` | `admin-usuarios`, `check-expiry-alerts`, `check-sla-alerts`, `escalate-solicitacao`, `fiscal-orchestrator`, `send-push-notification`, `spot-api`, `spot-proxy`, `weekly-report`, `weekly-summary-report` |
| `user_tenants` | `erp-credential-encrypt`, `portal-fornecedor-convite`, `punchout-encrypt`, `punchout-setup`, `receive-os-sync`, `scim-v2`, `send-push-notification`, `spot-api`, `spot-proxy` |
| `v_system_health_overview` | `health-dashboard` |
| `webauthn_challenges` | `webauthn-authenticate`, `webauthn-register` |
| `webauthn_credentials` | `webauthn-authenticate`, `webauthn-register` |
| `workflow_approvals` | `workflow-engine` |
| `workflow_edges` | `workflow-engine` |
| `workflow_instances` | `workflow-engine` |
| `workflow_logs` | `workflow-engine` |
| `workflow_nodes` | `workflow-engine` |
| `xbz_credentials` | `xbz-proxy`, `xbz-sync-pedidos` |
| `xbz_pedido_status_history` | `xbz-sync-pedidos` |
| `xbz_pedidos` | `xbz-sync-pedidos` |

## Por helper de `_shared/` (herdado por quem importa)

> Estas tabelas NÃO estão nas seções acima: o `.from()` está no helper, não na função.
> Quem importa o helper toca a tabela.

| Helper | Tabelas |
|---|---|
| `_shared/destinatariosPorPapel.ts` | `profiles`, `user_roles` |
| `_shared/idempotency.ts` | `webhook_events` |
| `_shared/logger.ts` | `telemetry_logs` |
| `_shared/notifications.ts` | `notification_preferences`, `notifications`, `profiles`, `push_subscriptions` |
| `_shared/security.ts` | `user_tenants` |
| `_shared/tarefasDeCompras.ts` | `evento_inbox`, `evento_inbox_erros` |
| `_shared/telemetry.ts` | `telemetry_logs` |
| `_shared/xbz_auth.ts` | `user_roles`, `user_tenants`, `xbz_carrinho_log`, `xbz_credentials` |
| `_shared/xbz_confirmacao.ts` | `xbz_pedidos` |
| `_shared/xbz_pedidos.ts` | `approval_workflows`, `user_tenants`, `xbz_carrinho_log`, `xbz_envio_reservas`, `xbz_pedidos` |
| `_shared/zappMensagens.ts` | `profiles` |
