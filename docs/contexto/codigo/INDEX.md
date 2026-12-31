# Contexto do projeto para agentes de IA

GERADO AUTOMATICAMENTE por scripts/ai-context/gerar.mjs — não editar à mão; será sobrescrito.
Publicado em `docs/contexto/codigo/` na branch `contexto` (gerada, nunca abra PR dela) a cada push em `main` e a cada hora pelo workflow `contexto.yml`; índice único das três fontes em `docs/contexto/00-INDEX.md`. Gere local com `node scripts/ai-context/gerar.mjs`. Commit-base: `22a619f51387b193294e2ee12e31c8b9acaaeb5a` (2026-12-31T11:11:34-03:00).

## Como usar (leia antes de planejar ou executar qualquer tarefa)
1. **Tela/rota/menu** → `rotas.json` (url/vista/menu → arquivo → hooks → tabelas → edges; `rotas_http_backend` para APIs) e `modulos.json` (módulo inteiro + dependências entre módulos).
2. **Hook/serviço/lógica** → `hooks.json`, `logica.json` (quem usa, o que toca, se tem teste).
3. **Edge function / serverless** → `edge-functions.json` (verify_jwt, tabelas, env, quem chama, órfãs).
4. **Banco** → `banco.json` (colunas, RLS, policies, índices, FKs, triggers, cron jobs, buckets, drift migration×types, uso no código) — visão do código; para o banco vivo use o MCP.
5. **Antes de criar arquivo** → `convencoes.json` (onde ficam as coisas, nomenclatura, alias), `componentes.json` (nomes duplicados, órfãos), `grafo.json` (hubs, ciclos de import) e `grafo-graphify.json` (grafo por AST: comunidades, símbolos mais chamados, comunidade de cada arquivo).
6. **CI/scripts/deploy/env/integrações/permissões/flags** → `ferramentas.json` e `scripts.json`.
7. **Antes de abrir PR** → `testes.json` (o que tem e não tem teste, onde os testes ficam), `baseline.json` (alertas, TODOs, hotspots, últimos commits).
Os JSONs são grandes: filtre com `grep`/`jq` pelo caminho/arquivo/tabela da sua tarefa; não carregue tudo.

## Stack
- linguagens: TypeScript (1569), SQL (859), Markdown (164), JavaScript (89), Shell (36), JSON (28), YAML (24), CSS (6)
- linguagem_principal: TypeScript
- framework: React
- backend_http: n/d
- bundler: Vite
- roteador: react-router
- banco: Supabase
- testes: vitest, playwright
- ui: tailwind, radix/shadcn
- estado: react-query, zustand
- gerenciador_pacotes: bun
- node: n/d
- python: n/d
- deploy: vercel
- monorepo: n/d
- pastas_fonte: src

## Números
| item | qtd |
|---|---|
| arquivos_total | 2801 |
| arquivos_codigo | 1661 |
| linhas_codigo | 305935 |
| rotas | 68 |
| rotas_http_backend | 0 |
| vistas_por_id | 0 |
| itens_menu | 52 |
| modulos | 95 |
| componentes | 392 |
| hooks | 122 |
| edge_functions | 51 |
| tabelas | 191 |
| migrations | 600 |
| cron_jobs | 98 |
| testes | 819 |
| workflows | 21 |
| scripts | 62 |
| docs_md | 164 |

## Onde ficam as coisas
- telas: src/pages (31), src/components (1), src/routes (1)
- componentes: src/components (231), src/pages (125), src/features (33)
- hooks: src/hooks (86), src/features (18), src/components (9)
- servicos_logica: src/lib (59), src/stores (5), src/integrations (3)
- testes: co-localizado (__tests__) (564), co-localizado (*.test) (90), outro (87)
- edge_functions: supabase/functions
- migrations: supabase/migrations
- scripts: scripts/ci (25), scripts/types-sync (7), scripts/inventario (5)
- docs: docs (5), (raiz) (4)
- nomenclatura: {"componentes":"PascalCase (88%)","hooks":"use + PascalCase","servicos":"camelCase (96%)","edge_functions":"kebab-case (98%)","tabelas":"snake_case (88%)"}
- instruções para agentes no repo: AGENTS.md, CLAUDE.md

## Módulos (menu → domínio)
| módulo | itens de menu | telas/rotas | arquivos | hooks locais | edges | tabelas |
|---|---|---|---|---|---|---|
| components/accessibility | 0 | 0 | 5 | 1 | 0 | 0 |
| components/admin | 0 | 0 | 8 | 4 | 2 | 6 |
| components/compras | 0 | 1 | 123 | 115 | 11 | 74 |
| components/navigation | 0 | 0 | 5 | 1 | 1 | 0 |
| components/pagamentos | 0 | 0 | 10 | 13 | 2 | 9 |
| components/pedidos | 0 | 0 | 9 | 17 | 2 | 12 |
| components/security | 0 | 0 | 19 | 10 | 4 | 21 |
| components/ui | 0 | 0 | 57 | 9 | 1 | 0 |
| features/aprovacoes | 0 | 0 | 7 | 0 | 1 | 3 |
| features/auth | 0 | 0 | 8 | 3 | 2 | 4 |
| features/cotacoes | 0 | 0 | 5 | 8 | 2 | 9 |
| features/layout | 0 | 0 | 33 | 111 | 11 | 69 |
| features/pedidos | 0 | 0 | 5 | 7 | 2 | 9 |
| features/solicitacoes | 0 | 0 | 9 | 14 | 2 | 13 |
| hooks | 0 | 0 | 91 | 98 | 8 | 78 |
| lib | 0 | 0 | 59 | 88 | 10 | 64 |
| pages | 0 | 1 | 1 | 0 | 1 | 0 |
| pages/admin | 13 | 14 | 39 | 20 | 14 | 42 |
| pages/admin-telemetria | 1 | 1 | 3 | 3 | 2 | 3 |
| pages/auth | 0 | 2 | 3 | 6 | 4 | 6 |
| pages/catalogo-produtos | 1 | 1 | 2 | 4 | 2 | 8 |
| pages/catalogo-spot | 0 | 0 | 8 | 10 | 4 | 2 |
| pages/catalogo-xbz | 0 | 0 | 20 | 8 | 4 | 7 |
| pages/configuracoes | 1 | 1 | 2 | 12 | 2 | 14 |
| pages/cotacao | 0 | 0 | 10 | 26 | 4 | 21 |
| pages/dashboard | 2 | 1 | 2 | 42 | 4 | 35 |
| pages/dev | 0 | 1 | 1 | 3 | 2 | 0 |
| pages/devolucoes | 0 | 0 | 5 | 13 | 2 | 16 |
| pages/documentos | 0 | 0 | 8 | 3 | 4 | 8 |
| pages/estoque | 1 | 1 | 2 | 6 | 2 | 8 |
| pages/historico | 0 | 0 | 8 | 13 | 2 | 10 |
| pages/kanban | 1 | 1 | 1 | 3 | 2 | 7 |
| pages/legal | 0 | 2 | 1 | 0 | 0 | 0 |
| pages/pedidos | 0 | 0 | 5 | 27 | 2 | 24 |
| pages/perfil | 0 | 1 | 1 | 3 | 3 | 4 |
| pages/portal | 0 | 3 | 6 | 7 | 3 | 4 |
| pages/portal-fornecedor | 1 | 1 | 3 | 4 | 3 | 10 |
| pages/recebimento | 0 | 0 | 7 | 3 | 2 | 10 |
| pages/seguranca | 0 | 1 | 1 | 13 | 5 | 25 |
| pages/solicitacoes | 1 | 1 | 2 | 33 | 4 | 19 |
| pages/sourcing | 0 | 0 | 10 | 15 | 3 | 19 |
| routes | 28 | 33 | 2 | 157 | 33 | 133 |
| stores | 0 | 0 | 5 | 0 | 1 | 2 |

## Rotas (url → arquivo)
- `/` [redirect] → **ARQUIVO NÃO RESOLVIDO** (protegida)
- `/__dev/visual-comparador` [tela] → src/components/compras/visual-comparador/VisualComparadorChartsHarness.tsx
- `/__dev/xbz-network-panel` [tela] → src/pages/dev/XbzNetworkPanelHarness.tsx
- `/*` [tela] → src/pages/NotFound.tsx
- `/acompanhamento` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/admin/cambio` [tela] → src/pages/admin/CambioCotacoes.tsx (protegida)
- `/admin/dependency-health` [tela] → src/pages/admin/DependencyHealth.tsx (protegida)
- `/admin/docs` [tela] → src/pages/admin/DeveloperDocs.tsx (protegida)
- `/admin/erp` [tela] → src/pages/admin/ERPConnections.tsx (protegida)
- `/admin/fiscal` [tela] → src/pages/admin/FiscalDashboard.tsx (protegida)
- `/admin/health` [tela] → src/pages/admin/HealthDashboard.tsx (protegida)
- `/admin/health/alerts/:id` [tela] → src/pages/admin/AlertDetail.tsx (protegida)
- `/admin/punchout` [tela] → src/pages/admin/PunchOutCatalogs.tsx (protegida)
- `/admin/scim-log` [tela] → src/pages/admin/ScimProvisioningLog.tsx (protegida)
- `/admin/sourcing-pipeline` [tela] → src/pages/admin/SourcingPipeline.tsx (protegida)
- `/admin/sso` [tela] → src/pages/admin/SSOConfig.tsx (protegida)
- `/admin/storage-migration` [tela] → src/pages/admin/StorageMigration.tsx (protegida)
- `/admin/telemetria` [tela] → src/pages/admin-telemetria/AdminTelemetria.tsx (protegida)
- `/admin/usuarios` [tela] → src/pages/admin/Usuarios.tsx (protegida)
- `/admin/workflows` [tela] → src/pages/admin/WorkflowAdmin.tsx (protegida)
- `/aprovacoes` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/auditoria` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/auth` [tela] → src/pages/auth/Auth.tsx
- `/auth/nova-senha` [tela] → src/pages/auth/Auth.tsx
- `/buyer-performance` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/catalogo-produtos` [tela] → src/pages/catalogo-produtos/CatalogoProdutos.tsx (protegida)
- `/catalogo-spot` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/catalogo-xbz` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/compliance` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/compras` [tela] → src/pages/dashboard/ComprasDashboard.tsx (protegida)
- `/configuracoes-centro-custo` [tela] → src/pages/configuracoes/ConfiguracoesCentroCusto.tsx (protegida)
- `/contratos` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/cotacao` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/cotacao/:id` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/cotacao/comercial` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/dashboard-executivo` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/devolucoes` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/documentos-fiscais` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/estoque` [tela] → src/pages/estoque/GestaoEstoque.tsx (protegida)
- `/fornecedores` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/gerar-ordem` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/historico-compras` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/kanban` [tela] → src/pages/kanban/KanbanWorkflow.tsx (protegida)
- `/licitacoes` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/negociacao-ia` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/orcamentos` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/pagamentos` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/pedidos` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/perfil` [tela] → src/pages/perfil/MeuPerfil.tsx (protegida)
- `/portal` [tela] → src/pages/portal/PortalConvites.tsx
- `/portal-fornecedor` [tela] → src/pages/portal-fornecedor/PortalFornecedor.tsx (protegida)
- `/portal/convites/:id` [tela] → src/pages/portal/PortalConvite.tsx
- `/portal/entrar` [tela] → src/pages/portal/PortalEntrar.tsx
- `/privacidade` [tela] → src/pages/legal/Legal.tsx
- `/qualificacao-fornecedores` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/recebimento` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/recompra-inteligente` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/relatorios` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/relatorios/negociacoes` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/seguranca` [tela] → src/pages/seguranca/Seguranca.tsx (protegida)
- `/solicitacoes` [tela] → src/pages/solicitacoes/Solicitacoes.tsx (protegida)
- `/sourcing` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/sourcing/:id` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/sourcing/:id/auction` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/sourcing/novo` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/supplier-performance` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/tarefas` [tela] → src/routes/papeisPorRota.ts (protegida)
- `/termos` [tela] → src/pages/legal/Legal.tsx

## Rotas HTTP de backend
- (nenhum)

## Vistas por id (menu/ViewRouter → arquivo)
- (nenhum)

## Edge functions
- `admin-usuarios` — tabelas: audit_logs, profiles, security_logs, tenants, user_roles; chamada por 1 arquivo(s) do front
- `ai-demand-prediction` — tabelas: -; chamada por 1 arquivo(s) do front
- `ai-negotiation` — tabelas: -; chamada por 1 arquivo(s) do front
- `ai-supplier-risk` — tabelas: -; chamada por 1 arquivo(s) do front
- `ai-supplier-suggestion` — tabelas: -; chamada por 1 arquivo(s) do front
- `alert-dispatcher` — tabelas: system_alerts; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `check-approval-escalations` — tabelas: approval_history, approval_steps, approval_workflows, solicitacoes; chamada por 0 arquivo(s) do front, por SQL/cron
- `check-cotacao-followup` — tabelas: cotacoes, notifications, profiles; chamada por 0 arquivo(s) do front, por SQL/cron
- `check-expiry-alerts` — tabelas: contracts, cotacoes, pagamentos, profiles, user_roles; chamada por 0 arquivo(s) do front, por SQL/cron
- `check-sla-alerts` — tabelas: pagamentos, pedidos, sla_config, solicitacoes, user_roles; chamada por 1 arquivo(s) do front, por SQL/cron
- `cotacao-followup-request` — tabelas: cotacoes, notifications; chamada por 1 arquivo(s) do front
- `dependency-health` (verify_jwt=false) — tabelas: audit_logs, dependency_health, dependency_health_history; chamada por 1 arquivo(s) do front
- `erp-credential-encrypt` — tabelas: user_tenants; chamada por 1 arquivo(s) do front
- `erp-sync` — tabelas: erp_connections, erp_sync_log; chamada por 1 arquivo(s) do front
- `escalate-solicitacao` — tabelas: approval_history, pedidos, profiles, solicitacoes, user_roles; chamada por 2 arquivo(s) do front
- `eventos-despachante` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front, por SQL/cron
- `eventos-inbox` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front, por SQL/cron
- `external-db-bridge` — tabelas: query_telemetry; chamada por 2 arquivo(s) do front
- `fiscal-orchestrator` — tabelas: fiscal_documents, fiscal_events, user_roles; chamada por 1 arquivo(s) do front
- `generate-contract-pdf` — tabelas: contract_items, contract_penalties, contracts; chamada por 1 arquivo(s) do front
- `guided-buying-ai` — tabelas: fornecedores, produtos; chamada por 1 arquivo(s) do front
- `health-dashboard` — tabelas: audit_logs, health_scan_runs, system_alerts, v_system_health_overview; chamada por 1 arquivo(s) do front
- `maintain-partitions` — tabelas: -; chamada por 1 arquivo(s) do front
- `migrate-storage-paths` — tabelas: profiles; chamada por 1 arquivo(s) do front
- `portal-fornecedor-convite` (verify_jwt=false) — tabelas: audit_logs, fornecedor_usuarios, sourcing_events, sourcing_invitations, user_tenants; chamada por 2 arquivo(s) do front
- `process-invoice-idp` — tabelas: -; chamada por 1 arquivo(s) do front
- `process-outbox` — tabelas: integration_outbox; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `process-solicitacao-neural` — tabelas: -; chamada por 2 arquivo(s) do front
- `punchout-encrypt` — tabelas: user_tenants; chamada por 1 arquivo(s) do front
- `punchout-receive` (verify_jwt=false) — tabelas: profiles, punchout_catalogs, punchout_sessions, solicitacoes; chamada por 0 arquivo(s) do front
- `punchout-setup` — tabelas: punchout_catalogs, punchout_sessions, user_tenants; chamada por 1 arquivo(s) do front
- `receive-os-sync` (verify_jwt=false) — tabelas: profiles, solicitacoes, tenants, user_tenants; chamada por 0 arquivo(s) do front
- `run-audit` — tabelas: security_definer_baseline, system_alerts; chamada por 1 arquivo(s) do front
- `scim-v2` (verify_jwt=false) — tabelas: fornecedor_usuarios, profiles, scim_provisioning_log, sso_configurations, user_tenants; chamada por 1 arquivo(s) do front
- `security-event` — tabelas: -; chamada por 1 arquivo(s) do front
- `send-push-notification` — tabelas: profiles, push_subscriptions, user_roles, user_tenants; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `sincronizar-cadastros-singu` (verify_jwt=false) — tabelas: audit_logs, fornecedores, system_alerts; chamada por 0 arquivo(s) do front, por SQL/cron
- `sincronizar-produtos-gifts` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front, por SQL/cron
- `spot-api` (verify_jwt=false) — tabelas: spot_api_sync_log, spot_pedidos, spot_sessions, tenants, user_roles, user_tenants; chamada por 1 arquivo(s) do front, por SQL/cron
- `spot-proxy` — tabelas: spot_pedidos, spot_sessions, tenants, user_roles, user_tenants; chamada por 1 arquivo(s) do front
- `system-simulation` — tabelas: -; chamada por 1 arquivo(s) do front
- `tarefas-api` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `tarefas-inbox` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `telemetry` — tabelas: telemetry_logs; chamada por 1 arquivo(s) do front
- `webauthn-authenticate` (verify_jwt=false) — tabelas: webauthn_challenges, webauthn_credentials; chamada por 1 arquivo(s) do front
- `webauthn-register` — tabelas: webauthn_challenges, webauthn_credentials; chamada por 1 arquivo(s) do front
- `weekly-report` — tabelas: cotacoes, pagamentos, pedidos, solicitacoes, user_roles; chamada por 0 arquivo(s) do front, por SQL/cron
- `weekly-summary-report` — tabelas: cotacoes, pedidos, solicitacoes, user_roles; chamada por 0 arquivo(s) do front, por SQL/cron
- `workflow-engine` — tabelas: workflow_approvals, workflow_edges, workflow_instances, workflow_logs, workflow_nodes; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `xbz-proxy` — tabelas: approval_workflows, xbz_carrinho_log, xbz_credentials; chamada por 1 arquivo(s) do front
- `xbz-sync-pedidos` — tabelas: tenants, xbz_credentials, xbz_pedido_status_history, xbz_pedidos; chamada por 0 arquivo(s) do front, por SQL/cron

## Cron jobs (pg_cron / vercel)
- `alert-dispatcher-1min` * * * * * (20261121153000_religa_crons_negocio_vault.sql)
- `approval-escalation-check` */15 * * * * → edge check-approval-escalations (20261121153000_religa_crons_negocio_vault.sql)
- `archive-audit-logs-old-partitions` 30 3 2 * * (20260712223354_e00522cc-ebe6-4957-bfef-dd6d115c4f5b.sql)
- `archive-telemetry-logs-old-partitions` 45 3 3 * * (20260712223444_2608de7b-4f9c-4f50-a31a-d8f8834233e9.sql)
- `check_secret_rotation_due_daily` 0 6 * * * (20260712222404_4c5c4e92-d7a7-4548-9b05-5a5607c29869.sql)
- `cleanup_expired_password_resets_daily` 35 3 * * * (20260712222142_a253a878-d059-471c-bcd0-7a8f1ce178b9.sql)
- `cleanup-audit-logs-daily` 15 3 * * * (20260711153258_f292f3e6-aff3-4382-9b85-99a3edd5224b.sql)
- `cleanup-checkpoint-snapshots` 30 3 * * 0 (20261127160000_versiona_jobs_manutencao_e_watchdog_xbz.sql)
- `cleanup-deadlock-snapshots-daily` 36 3 * * * (20261210013700_agenda_cleanups_orfaos_e_remove_funcoes_mortas.sql)
- `cleanup-expired-challenges-daily` 2 3 * * * (20261210013700_agenda_cleanups_orfaos_e_remove_funcoes_mortas.sql)
- `cleanup-expired-password-resets-daily` 42 3 * * * (20261210013700_agenda_cleanups_orfaos_e_remove_funcoes_mortas.sql)
- `cleanup-geo-access-logs` 05 4 * * * (20260711183924_3acc4e45-ed15-45d8-b20d-15add5c34b87.sql)
- `cleanup-geo-access-logs-daily` 32 3 * * * (20261210013700_agenda_cleanups_orfaos_e_remove_funcoes_mortas.sql)
- `cleanup-health-scan-runs` 0 2 * * * (20261127160000_versiona_jobs_manutencao_e_watchdog_xbz.sql)
- `cleanup-health-scan-runs-daily` 5 8 * * * (20260712195527_2f3ed84f-104a-4828-8d30-2e569a97d1e9.sql)
- `cleanup-integration-outbox-daily` 30 3 * * * (20260711183148_8694a780-0861-49f9-a337-d565e5e15ef4.sql)
- `cleanup-login-attempts` 55 3 * * * (20260711183924_3acc4e45-ed15-45d8-b20d-15add5c34b87.sql)
- `cleanup-login-attempts-daily` 5 3 * * * (20261210013700_agenda_cleanups_orfaos_e_remove_funcoes_mortas.sql)
- `cleanup-query-telemetry` 55 3 * * * (20260711191946_872a6814-ab1c-4596-b6d7-c3e5c8379396.sql)
- `cleanup-query-telemetry-daily` 10 3 * * * (20261210013700_agenda_cleanups_orfaos_e_remove_funcoes_mortas.sql)
- `cleanup-rate-limit-logs` 00 4 * * * (20260711183924_3acc4e45-ed15-45d8-b20d-15add5c34b87.sql)
- `cleanup-security-logs-daily` 15 3 * * * (20261210013700_agenda_cleanups_orfaos_e_remove_funcoes_mortas.sql)
- `cleanup-spot-api-sync-log` 40 3 * * * (20261127180000_perf05_indices_system_alerts_e_spot_sync_log.sql)
- `cleanup-system-alerts` 45 3 * * * (20260711183647_cb1ddb07-f7db-40d3-bb0e-d42adfb914a0.sql)
- `cleanup-telemetry-hourly` 30 * * * * (20260711153258_f292f3e6-aff3-4382-9b85-99a3edd5224b.sql)
- `cleanup-telemetry-logs` 50 3 * * * (20260711183924_3acc4e45-ed15-45d8-b20d-15add5c34b87.sql)
- `cleanup-telemetry-logs-daily` 20 3 * * * (20261210013700_agenda_cleanups_orfaos_e_remove_funcoes_mortas.sql)
- `cleanup-temp-file-snapshots-daily` 35 3 * * * (20261206170000_revive_scan_de_spill_em_disco.sql)
- `cleanup-wal-rate-snapshots-daily` 25 3 * * * (20261210013700_agenda_cleanups_orfaos_e_remove_funcoes_mortas.sql)
- `cleanup-webhook-events-daily` 28 3 * * * (20261210013700_agenda_cleanups_orfaos_e_remove_funcoes_mortas.sql)
- `contract-expiry-check` 0 7 * * * → edge check-expiry-alerts (20261121153000_religa_crons_negocio_vault.sql)
- `cotacao-followup-check` 0 12 * * * → edge check-cotacao-followup (20261121153000_religa_crons_negocio_vault.sql)
- `cron-watchdog` */5 * * * * (20260711183343_43dc2b31-4f1c-4e2d-bea9-1da967fe29e5.sql)
- `cron-watchdog-15min` */15 * * * * (20261122130000_corrige_cron_watchdog_nomes_mortos.sql)
- `edge-sync-check-respostas` */5 * * * * (20261223150000_invoke_edge_function_reporta_erro_http.sql)
- `ensure-audit-logs-next-partition` 0 4 25 * * (20260712223300_6f689f47-2c15-468b-b667-679e47facc11.sql)
- `ensure-telemetry-logs-next-partition` 0 4 25 * * (20260712222930_cd4547af-7aac-44d8-8ac2-48991a40dfbf.sql)
- `eventos-despachante-1min` * * * * * → edge eventos-despachante (20261215120000_outbox_do_kit_e_despachante.sql)
- `expirar-solicitacoes-assinatura-daily` 38 3 * * * (20261210020500_agenda_expiracao_assinatura_e_remove_scanners_duplicados.sql)
- `expiry-alerts-check` 0 10 * * * → edge check-expiry-alerts (20261121153000_religa_crons_negocio_vault.sql)
- `lgpd_retention_daily` 15 3 * * * (20260712215341_6309002c-447e-4a28-8473-3fdc3c8fe92e.sql)
- `limpa-historico-cron-semanal` 17 4 * * 0 (20261113124508_cron_limpa_historico_semanal.sql)
- `outbox-worker-1min` * * * * * (20261121153000_religa_crons_negocio_vault.sql)
- `pg-activity-watchdog` */2 * * * * (20260712110815_762ad29c-b3f7-4e44-a0ec-f6b624174ca3.sql)
- `pg-activity-watchdog-10min` */10 * * * * (20261210013700_agenda_cleanups_orfaos_e_remove_funcoes_mortas.sql)
- `promo-tarefas-robos` * * * * * (20261221100000_promo_tarefas_modelo.sql)
- `promo-tarefas-varrer-atrasos` 15 11 * * 1-5 (20261221100000_promo_tarefas_modelo.sql)
- `refresh-mv-dashboard-kpis` */15 * * * * (20260712222620_110cc02b-1d32-42e6-a778-96d41f60eeb2.sql)
- `reset-pg-stat-statements` 0 5 * * 1 (20261127160000_versiona_jobs_manutencao_e_watchdog_xbz.sql)
- `run-all-health-scans-hourly` 17 * * * * (20260712195527_2f3ed84f-104a-4828-8d30-2e569a97d1e9.sql)
- `scan_duplicate_indexes_weekly` 47 4 * * 1 (20260713110159_94ff935c-b0ce-41ae-8d40-bda6ca91f908.sql)
- `scan_table_growth_daily` 17 3 * * * (20260713105907_4b197a0e-74a0-4812-9175-87b9ca7c56ba.sql)
- `scan_txid_wraparound_30min` */30 * * * * (20260713110314_5a4d642f-daaa-45c3-903b-93a46d92bfa6.sql)
- `scan_unused_indexes_weekly` 23 4 * * 1 (20260713110028_8ada5be7-193d-41f7-be83-9cd839c1ea56.sql)
- `scan-autovacuum-starvation-daily` 45 5 * * * (20260712193915_b284d70d-8be1-40ea-bc27-9960670c2653.sql)
- `scan-blocking-locks-1m` * * * * * (20260713105330_daf01ebf-ca7d-477b-b37a-d968d74afc67.sql)
- `scan-cache-hit-ratio-30m` */30 * * * * (20260713105021_ef02f040-6e49-4cd8-b68f-8a9c06e9abdb.sql)
- `scan-connection-saturation-5m` */5 * * * * (20260713105021_ef02f040-6e49-4cd8-b68f-8a9c06e9abdb.sql)
- `scan-dangerous-statements` 17 * * * * (20260712110143_e51c0b00-e688-4f8e-971f-74952f32cac7.sql)
- `scan-deadlocks-conflicts-15min` */15 * * * * (20260712193607_e90c84a9-d4eb-42b3-8564-899bacc01fa2.sql)
- `scan-idle-in-txn-2m` */2 * * * * (20260713105624_e9839757-2d20-4362-9acb-6a4c4e20a482.sql)
- `scan-invalid-dup-indexes-daily` 45 4 * * * (20260712194543_ce151ace-bcd7-41ef-a90a-45b137ebd495.sql)
- `scan-lock-waits-2min` */2 * * * * (20260712195141_7ca09192-718b-4750-8fc4-0c2f7e582404.sql)
- `scan-long-running-queries-2m` */2 * * * * (20260713105021_ef02f040-6e49-4cd8-b68f-8a9c06e9abdb.sql)
- `scan-long-running-transactions-10min` */10 * * * * (20260712142817_cb94f248-eabf-4053-bdd7-aa03f4bf09f1.sql)
- `scan-long-running-txn-5min` */5 * * * * (20260712195030_ff90d369-cac2-4bc6-949e-efc30b3cb9f9.sql)
- `scan-particoes-semanal` 45 4 * * 0 (20261117170000_corrige_alertas_sistema_e_agenda_scan_particoes.sql)
- `scan-partition-candidates-weekly` 0 6 * * 3 (20260712141935_8b9bcc8b-e10f-4daf-9fff-34edf503ca62.sql)
- `scan-replication-slots-30m` */30 * * * * (20260712194423_2774c8d2-c16b-490e-baec-5530d857a2d8.sql)
- `scan-rollback-rate-15m` */15 * * * * (20260713104844_2b93e809-e50c-42b3-8e4d-116073563946.sql)
- `scan-runs-sla-hourly` 47 * * * * (20261206190000_liga_vigilancias_ociosas.sql)
- `scan-scan-runs-sla` */10 * * * * (20260712224134_ca41be74-9d7b-4676-9337-9ebbdecedab3.sql)
- `scan-schema-hygiene-weekly` 0 7 * * 0 (20260712195253_10a16ba3-8b4a-424c-ba4b-2c3af454030a.sql)
- `scan-sequence-exhaustion-daily` 15 6 * * * (20260712194927_357b0d5b-8b64-42dd-8df1-0dcedef79735.sql)
- `scan-slow-query-hotspots-1h` 7 * * * * (20260713105738_d761e68c-1321-43bc-b757-9ede7dc86517.sql)
- `scan-stale-alerts-daily` 30 7 * * * (20260712195408_36fb0763-69fd-42de-8270-201660eb8fe7.sql)
- `scan-tables-without-pk-daily` 15 5 * * * (20260712192008_74f174de-700f-4c1e-93fe-f8cea3ca8355.sql)
- `scan-temp-file-usage-10min` */10 * * * * (20260712192153_2a9b74d6-8ba5-4308-ba55-87b4b9396331.sql)
- `scan-temp-spill-15m` */15 * * * * (20260713105504_34c5b9f6-89bd-47ed-956a-449faeb0d993.sql)
- `scan-toast-bloat-weekly` 0 6 * * 0 (20260712194040_3b7d19ab-d3dd-42ee-933b-4340975fe077.sql)
- `scan-unindexed-fks-weekly` 30 5 * * 1 (20260713105146_e80e0d55-eec6-4fb9-a279-49501a05bb70.sql)
- `scan-unused-indexes-weekly` 15 5 * * 1 (20260712194659_702ebacc-eef1-4a7a-a2fc-2a58f8ea316e.sql)
- `scan-xid-wraparound-daily` 30 3 * * * (20260712194304_ad9d9443-9507-4e9f-8751-193ff290401e.sql)
- `secret-rotation-due-daily` 53 5 * * * (20261206090000_cron_vigilancia_de_seguranca.sql)
- `security_definer_drift_quarterly` 0 4 1 1,4,7,10 * (20260712215549_fcc6489a-009e-4050-8955-9ac162d4f3dd.sql)
- `security-definer-drift-daily` 23 5 * * * (20261206090000_cron_vigilancia_de_seguranca.sql)
- `sincronizar-fornecedores-singu` 10 5 * * * (20261206181000_fornecedores_sync_singu_cron.sql)
- `sincronizar-produtos-gifts` 0 6 * * * (20261206310000_produtos_sync_gifts_cron.sql)
- `sla-alert-check` 0 */4 * * * → edge check-sla-alerts (20260402113249_b5e59bf9-8946-423d-8295-96738436f121.sql)
- `sla-alerts-check` */30 * * * * → edge check-sla-alerts (20261121153000_religa_crons_negocio_vault.sql)
- `spot-api-sync-orders-30min` */30 * * * * (20261121225000_versiona_job_spot_sync_orders_30min.sql)
- `spot-api-sync-stock` */20 * * * * (20261121232500_corrige_quota_cron_spot_stock.sql)
- `tarefas-varrer-prazos` 35 11 * * 1-5 (20261222120000_promo_tarefas_supply_compras.sql)
- `weekly-procurement-report` 0 11 * * 1 → edge weekly-report (20261121153000_religa_crons_negocio_vault.sql)
- `weekly-summary-report-job` 0 8 * * 1 → edge weekly-summary-report (20261121153000_religa_crons_negocio_vault.sql)
- `weekly-vacuum-analyze` 0 4 * * 0 (20261127160000_versiona_jobs_manutencao_e_watchdog_xbz.sql)
- `xbz-sync-pedidos-30min` */30 * * * * (20261120165300_versiona_job_xbz_sync_30min.sql)
- `xbz-sync-watchdog-hourly` 15 * * * * (20261127160000_versiona_jobs_manutencao_e_watchdog_xbz.sql)

## Integrações externas
- SDKs: Sentry, Supabase, i18next, react-query, zod
- hosts mais citados: api.resend.com, ws.spotgifts.com.br, www.spotgifts.com.br, api.deepseek.com, api.pwnedpasswords.com, app.invalid, app.zappweb.app.br, erp.empresa.com, example.okta.com, fornecedor.com.br, hello-v3.vercel.app, hooks.slack.com, hub-harmony-unite.lovable.app, raw.githubusercontent.com, xml.cxml.org
- webhooks recebidos: dependency-health, eventos-despachante, eventos-inbox, portal-fornecedor-convite, punchout-receive, receive-os-sync, scim-v2, sincronizar-cadastros-singu, sincronizar-produtos-gifts, spot-api, tarefas-api, tarefas-inbox, webauthn-authenticate
- env de integração (só nomes): CRON_SECRET, DEEPSEEK_API_KEY, GITHUB_DISPATCH_TOKEN, PROMO_CHAMPIONS_WEBHOOK_SECRET, PROMO_DESIGN_WEBHOOK_SECRET, PROMO_EVENTOS_CRON_SECRET, PROMO_TAREFAS_WEBHOOK_SECRETS, RESEND_API_KEY, SCIM_BEARER_TOKEN, SEFAZ_API_TOKEN, SEFAZ_WEBHOOK_URL, SLACK_WEBHOOK_URL, VITE_SENTRY_DSN

## Permissões / papéis
- papéis no código: admin (19), user (9), system (7), supplier (5), buyer (4), principal (2), assistant (1), authenticated (1), button (1), gravacao (1), sem_papel (1), todos (1)
- enums de papel: app_role: admin|coordinator|buyer|finance|viewer|supplier|diretor|assistente
- guards: src/features/auth/components/ProtectedRoute.tsx · rotas protegidas: 58 · públicas: /__dev/visual-comparador, /__dev/xbz-network-panel, /*, /auth, /auth/nova-senha, /portal, /portal/convites/:id, /portal/entrar, /privacidade, /termos
- feature flags: ENABLE_ANALYTICS, ENABLE_DEBUG

## Alertas (baseline.json → alertas)
- rotas_sem_arquivo: 0
- componentes_ambiguos: 0
- menu_sem_destino: 2 — ex.: Fechar -> close-modal, Mais -> more
- edges_orfas: 4 — ex.: alert-dispatcher, process-outbox, send-push-notification
- edges_chamadas_sem_pasta: 1 — ex.: external-data
- tabelas_sem_rls: 1 — ex.: zz_prova_sem_pk_20261206
- tabelas_usadas_sem_definicao: 0
- tabelas_com_drift_migration_vs_types: 50 — ex.: active_sessions, approval_delegations, approval_history
- rpcs_sem_definicao: 0
- componentes_orfaos: 3 — ex.: src/components/animations/MotionComponents.tsx, src/components/molecules/EliteFormField.tsx, src/components/ui/chart.tsx
- componentes_com_nome_duplicado: 9 — ex.: AnimatedCounter, COLORS, Confetti
- scripts_orfaos: 1 — ex.: scripts/ci/sonda-edges-negocio.sql
- arquivos_nao_lidos_por_tamanho: 0
- env_usadas_nao_declaradas: 0
- ciclos_de_import: 0
- possiveis_segredos_no_codigo: 4 — ex.: scripts/ci/inventario-types/banco.unit.mjs:18, scripts/ci/inventario-types/banco.unit.mjs:227, scripts/ci/inventario-types/identidade.unit.mjs:285

## Grafo de código (graphify)
- não gerado neste run. uvx --from "graphifyy[sql]" graphify update .  (ou: bun run graph:update); saída em graphify-out/ — graph.json e graph.html NÃO são versionados (dezenas de MB); use `graphify query/path/explain` localmente

## Hotspots (arquivos mais alterados, 90 dias)
- supabase/migrations/ledger.json (46)
- src/integrations/supabase/types.ts (19)
- docs/plano-execucao-2026-12-25/plano_200_etapas.csv (17)
- docs/mapa/MATRIZ_EDGE_TABELA.md (13)
- docs/pendencias/_indice.md (12)
- src/pages/pedidos/PedidoDetailsDialog.tsx (12)
- package-lock.json (11)
- docs/ci/README.md (10)
- supabase/functions/eventos-inbox/index.ts (10)
- bun.lock (9)
- package.json (9)
- src/components/compras/SolicitacaoCard.tsx (9)
- src/pages/gerar-ordem/GerarOrdem.tsx (9)
- src/pages/solicitacoes/Solicitacoes.tsx (9)
- supabase/functions/spot-api/index.ts (9)

## Workflows
- `aplicar-migration-prod.yml` — Aplicar migration no banco de producao (workflow_dispatch)
- `automation-local.yml` — Automação local (pull_request, push, workflow_dispatch)
- `backup-sentinela.yml` — Sentinela de ponto de restauracao (semanal) (schedule, workflow_dispatch; cron 37 11 * * 4)
- `branch-hygiene-audit.yml` — Branch Hygiene Audit (schedule, workflow_dispatch; cron 34 9 * * 1)
- `contexto.yml` — Contexto para agentes de IA (1h) (push, schedule, workflow_dispatch; cron 3 * * * *)
- `dependency-review.yml` — Dependency Review (pull_request)
- `deploy-edge-functions.yml` — Deploy das edge functions (push, workflow_dispatch)
- `guards.yml` — Guards offline do repositorio (pull_request, push, workflow_dispatch)
- `inventario-estado-semanal.yml` — Inventário do estado real (semanal) (schedule, workflow_dispatch; cron 41 10 * * 1)
- `ledger-drift.yml` — Ledger de migrations: repo x banco (pull_request, push, schedule, workflow_dispatch; cron 41 4 * * *)
- `main.yml` — Freight Quest CI/CD (pull_request, push)
- `notifica-falha-main.yml` — Notifica falha na main (workflow_run)
- `paridade-banco.yml` — Paridade migrations x banco (semanal) (push, schedule, workflow_dispatch; cron 0 9 * * 1)
- `provisionar-secret-champions-webhook.yml` — Provisionar secret do webhook Promo Champions (workflow_dispatch)
- `provisionar-secret-design-sync.yml` — Provisionar secret do webhook Promo Design (workflow_dispatch)
- `provisionar-secret-eventos-estoki.yml` — Provisionar secret PROMO_EVENTOS_ESTOKI (Supply -> Estoki) (workflow_dispatch)
- `provisionar-secret-spot-api-key.yml` — Provisionar SPOT_API_ACCESS_KEY da edge spot-api (workflow_dispatch)
- `provisionar-vapid.yml` — Provisionar VAPID na edge de push (workflow_dispatch)
- `teste-diario-barramento-estoki.yml` — Teste diario barramento Supply -> Estoki (schedule, workflow_dispatch; cron 17 10 * * *)
- `teste-diario-barramento-kit.yml` — Teste diario barramento (kit promo-eventos) (schedule, workflow_dispatch; cron 47 10 * * *)
- `types-sync.yml` — types-sync (push, schedule, workflow_dispatch; cron 7 * * * *)

## Scripts npm
- `maintenance:doctor`: `sh scripts/maintenance/run.sh doctor --root .`
- `maintenance:check`: `sh scripts/maintenance/run.sh check --root . --ref origin/main`
- `maintenance:heal`: `sh scripts/maintenance/run.sh heal --root . --ref origin/main`
- `test:maintenance`: `node --test scripts/maintenance/maintenance.unit.mjs`
- `dev`: `vite`
- `build`: `vite build`
- `build:dev`: `vite build --mode development`
- `lint`: `eslint .`
- `preview`: `vite preview`
- `test`: `vitest run`
- `test:rls`: `vitest run --config ./vitest.rls.config.ts`
- `test:bridge`: `bun run scripts/validate-bridge.ts`
- `test:watch`: `vitest`
- `test:e2e`: `playwright test`
- `test:load`: `npx artillery run src/tests/load/backend-stress.yml`
- `test:coverage`: `vitest run --coverage`
- `test:all`: `npm run lint && npm run typecheck && npm run test && npm run test:coverage && npm run test:e2e`
- `test:simulate`: `curl -X POST "$VITE_SUPABASE_URL/functions/v1/system-simulation" -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" -H "Content-Type: application/json" -d '{"iterations": 50}'`
- `typecheck`: `tsc --noEmit -p tsconfig.app.json && tsc --noEmit -p tsconfig.node.json`
- `contexto:codigo`: `node scripts/ai-context/gerar.mjs --out docs/contexto/codigo`
- `contexto:regras`: `python3 scripts/regras_negocio/generate.py --repo . --out docs/contexto/regras --profile regras --schema-snapshot docs/contexto/supabase --no-pointer`
- `contexto:banco`: `python3 scripts/supabase_snapshot/snapshot.py`
- `contexto:indice`: `python3 scripts/regras_negocio/indice.py --repo . --out docs/contexto/00-INDEX.md --fonte "banco real=docs/contexto/supabase" --fonte "código=docs/contexto/codigo" --fonte "regras de negócio=docs/contexto/regras"`
- `test:scripts`: `node --test scripts/ci/*.unit.mjs scripts/lib/*.test.mjs`
- `contagens`: `node scripts/ci/contagens-repo.mjs`
- `docs:ci`: `node scripts/ci/render-workflow-docs.mjs`
- `docs:matriz-edge`: `node scripts/ci/gerar-matriz-edge-tabela.mjs`
- `guards`: `npm run test:scripts && node scripts/ci/check-test-inventory.mjs && node scripts/ci/render-workflow-docs.mjs --check && node scripts/ci/gerar-matriz-edge-tabela.mjs --check`
- `prepare`: ``
- `automation:doctor`: `node scripts/automation.mjs doctor`
- `automation:test`: `node scripts/automation.mjs test`
- `automation:check`: `node scripts/automation.mjs check --ref HEAD`
- `automation:heal`: `node scripts/automation.mjs heal --ref origin/main`
- `automation:nightly`: `node scripts/automation.mjs nightly --ref origin/main`
- `automation:graph`: `node scripts/automation.mjs graph`
- `automation:status`: `node scripts/automation.mjs graph status`
- `automation:install-hooks`: `node scripts/automation.mjs install-hooks`
- `automation:uninstall-hooks`: `node scripts/automation.mjs uninstall-hooks`

## Documentos (raiz e docs/)
- `AGENTS.md` — AGENTS.md — Promo Supply V2 (190 linhas)
- `CLAUDE.md` (2 linhas)
- `ESTADO_ATUAL.md` — ESTADO ATUAL DO SISTEMA — Promo Supply V2 (270 linhas)
- `README.md` — Welcome to your Lovable project (77 linhas)
- `docs/AUTOMACAO_LOCAL.md` — Automação local — Promo_Supply_V2 (125 linhas)
- `docs/auditoria-branches-261231.md` — Auditoria de branches remotas, 31/12/2026 (206 linhas)
- `docs/auditoria-implementacao-261120.md` — Auditoria: o que foi planejado × o que está implementado — Promo Supply V2 (1286 linhas)
- `docs/auditoria-revalidacao-2026-11-29.md` — Revalidação da auditoria "planejado × implementado" — 2026-11-29 (1313 linhas)
- `docs/prod-readiness.md` — Prontidão para produção — Promo Supply V2 (551 linhas)
- subpastas de docs/: docs/plano-execucao-2026-12-25 (29), docs/pendencias (20), docs/agentes (11), docs/qa (9), docs/auditoria (7), docs/arsenal-auditoria (5), docs/auditoria-design (4), docs/contexto (2), docs/conventions (2), docs/integracao (2), docs/ci (1), docs/garimpo (1), docs/mapa (1), docs/planos (1), docs/resgate-bd-docker (1)


## Últimos commits
- 2026-12-31 `22a619f` feat(orcamento): reserva na aprovação, consumo no pagamento e as telas que faltavam (#1600)
- 2026-12-31 `c1b34b3` fix(plano): registra E032 e E055 como concluídas (#1601)
- 2026-12-31 `dc30276` fix(plano): devolve o status concluida de E045 a E048, apagado pela PR 1424 (#1599)
- 2026-12-31 `5da4d11` feat(portal): portal do fornecedor isolado por empresa, com convite desligado (#1596)
- 2026-12-31 `57a7fe2` feat(ocorrencias): encerrar pede o desfecho, e o valor devido sai dos fatos (#1550)
- 2026-12-31 `3e02a13` docs(auditoria): registra a prova de cada branch remota excluida ou mantida (#1598)
- 2026-12-31 `19922ed` fix(plano): devolve o status de 18 etapas que a #1424 apagou por base antiga (#1597)
- 2026-12-31 `dcd0ed2` fix(rollbacks): 18 desfazers abrem transacao para a recusa parar de verdade (#1594)
- 2026-12-31 `8131c0f` docs(garimpo): prova dos 256 apagados por simbolo vivo, nao por texto de commit (#1593)
- 2026-12-31 `966494b` refactor(compras): clima de compras usa o indicador de tendencia que existia sem tela (#1592)
- 2026-12-30 `6d42cfc` chore(db): sincronizar types.ts com o banco [auto] (#1544)
- 2026-12-30 `6b9b61b` fix(aprovacoes): criador nao rejeita a propria solicitacao, escalacao grava e avisa o substituto (resgate #1498) (#1587)
- 2026-12-30 `332176e` feat(cotacao): cota item que nao esta no catalogo (resgate #1526) (#1577)
- 2026-12-30 `22088af` fix(aprovacoes): quem criou a solicitacao nao aprova nem aumenta depois (#1585)
- 2026-12-30 `109ddc9` fix(eventos): Finance assina so ocorrencia.resolvida (tira compra.encerrada) (#1583)

## Arquivos deste diretório
- `docs/contexto/codigo/rotas.json`
- `docs/contexto/codigo/modulos.json`
- `docs/contexto/codigo/componentes.json`
- `docs/contexto/codigo/hooks.json`
- `docs/contexto/codigo/edge-functions.json`
- `docs/contexto/codigo/banco.json`
- `docs/contexto/codigo/ferramentas.json`
- `docs/contexto/codigo/scripts.json`
- `docs/contexto/codigo/testes.json`
- `docs/contexto/codigo/logica.json`
- `docs/contexto/codigo/grafo.json`
- `docs/contexto/codigo/grafo-arestas.json`
- `docs/contexto/codigo/convencoes.json`
- `docs/contexto/codigo/grafo-graphify.json`
- `docs/contexto/codigo/baseline.json`
- `docs/contexto/codigo/manifest.json` (commit, data, hashes, erros — único arquivo com data/hora)
