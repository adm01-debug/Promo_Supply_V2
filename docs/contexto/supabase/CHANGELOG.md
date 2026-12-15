# CHANGELOG do snapshot Supabase

Diff semântico gerado a cada coleta em que algo mudou.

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

