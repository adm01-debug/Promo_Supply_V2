# Pendências catalogadas × realidade — Promo Supply V2 (05/12/2026, main @ 7e8d549)

Método: 6 auditores, cada um com um conjunto de documentos, conferiram cada item contra código, banco de produção (`lmypcdfsrgfftzhxawao`, só SELECT) e CI. Depois, 20 verificadores céticos tentaram derrubar os 20 achados mais graves. Severidades abaixo já ajustadas pelo veredito.

Categorias: **P** planejado e não iniciado · **A** iniciado e abandonado · **B** paralisado/bloqueado (dono, secret, custo) · **E** implementado errado / fachada / doc diz pronto e não está.

## 1. Críticos (verificados por cético)

| # | Item | Cat | Veredito | Evidência |
|---|---|---|---|---|
| 1 | Sync de pedidos XBZ parado: 21 falhas seguidas "XBZ sem resposta", último dado 04/12 15:57 UTC; #719/#720/#726 não resolveram | E | CONFIRMADO | `telemetry_logs`; `_shared/xbz_client.ts:90`; alerta `xbz_sync_stalled` HIGH aberto |
| 2 | Zero alçada de aprovação: `approval_rules`=0, `approval_workflows`=0, nenhum centro de custo com gestor; a "DLQ" é só localStorage | B | CONFIRMADO | `useApprovalWorkflow.ts:231-249`, `useWorkflowDLQ.ts:29,38` |
| 3 | Fluxo parado: 287 solicitações `pendente` (281 importadas em 24/11 como "Compra p/ pedido ORD/ORC/PED-…"); última cotação e último pedido em 06/08 | B | CONFIRMADO (título corrigido) | SELECT em `solicitacoes`/`cotacoes`/`pedidos` |
| 4 | Trava de orçamento só na tela: urgente passa, centro sem orçamento passa, erro da RPC passa; gatilhos do banco só contabilizam | E | CONFIRMADO | `useSolicitacoes.ts:218-232` |
| 5 | CORS `*` em produção (`ALLOWED_ORIGINS` vazia) | E | CONFIRMADO (preflight real) | `_shared/security.ts:93` |
| 6 | `spot-proxy` ainda faz login-robô no portal SPOT (risco de bloqueio da conta) | E | CONFIRMADO | `spot-proxy/index.ts:150,279,746` |
| 7 | PunchOut "Testar Setup" sem handshake cXML real (grava sessão, abre URL falsa) | E | CONFIRMADO | `punchout-setup/index.ts:107-139` |
| 8 | Policy ALL em `approval_workflows` sem checar papel: qualquer membro apaga/edita o processo de aprovação | E | CONFIRMADO | policy `Users can manage their organization workflows` |
| 9 | Anônimo consegue travar a conta de qualquer e-mail (`record_failed_login` executável por anon). Obs.: `has_role` NÃO vaza papel (refutado) | E | PARCIAL | `has_function_privilege` |
| 10 | Edge `xbz-api-fetch` publicada à mão, sem código no repo, `verify_jwt=false` | E | CONFIRMADO | snapshot Management API 04/12 |
| 11 | Bloqueio de IP / geo só configura: nada barra login de IP bloqueado | E | PARCIAL (whitelist é lida no log; IP já preenchido no banco) | `useGeoRestriction.ts`, `log_login_attempt` |
| 12 | `SourcingIntelligenceWidget` sempre mostra fornecedores fictícios rotulados "IA"; `SupplierEcosystemSection` sempre vazio (`produto_fornecedores`=0) | E | PARCIAL (PriceComparator usa cotações também) | `SourcingIntelligenceWidget.tsx:32-34` |
| 13 | Painel executivo baixa todas as linhas do tenant (9 `fetchAllRows`); `mv_dashboard_kpis` recalculada todo dia e ninguém lê | E | CONFIRMADO | `useExecutiveDashboardData.ts:116-213` |
| 14 | Teste de isolamento entre empresas (`tests-rls`) não roda no CI (decisão: escreve em produção) | B | CONFIRMADO | `.github/workflows/` sem `test:rls` |
| 15 | E-mail de follow-up de cotação pulado: sem `RESEND_API_KEY` (in-app funciona) | B | PARCIAL | `telemetry_logs` 20× |
| 16 | Secrets `EXTERNAL_DB_URL/KEY` da ponte do catálogo PIM | B | NÃO VERIFICÁVEL nesta sessão | `external-db-bridge/index.ts:170-180` |
| — | Rebaixados pelo cético: lote de status de pedido (trigger do banco barra; só UX ruim) · tenant zero em NF (gatilho corrige; 0/20 linhas afetadas) · 111 docs de fornecedor sem arquivo (seed, sem link na tela) · views do PIM "zerar ao reaplicar" (refutado) | — | REFUTADO/PARCIAL | — |

## 2. Por área (deduplicado)

### Integrações de fornecedor
- XBZ: `cancelarPedido` sem tela (P) · imports/funções mortas de catálogo em `xbz-proxy:36-40`, `_shared/xbz_client.ts:310-402` (A)
- SPOT: pedido via API pela metade — `createOrder` sem idempotência, sem `test` forçado, sem tela; linhas, maquetes, rastreio, cancelamento e `spot-session-ingest` não começaram (A/P) · ação inválida "groups" chegando de chamador externo, "Invalid session" intermitente (E)
- ERP: ~~`erp-sync` stub 501 com tela oferecendo sincronizar (A)~~ **fechado** — PR #769: `_shared/erp_connector.ts` faz o pull REST/JSON real (credencial AES-GCM, auth api_key/bearer/basic/oauth2, `settings.endpoints`/`settings.fields`), `erp-sync` grava `erp_sync_log` e devolve 200/422 em vez de 501; push continua recusado de proposito · PunchOut (ver #7)
- Ponte PIM: backfill `pim_product_id` 0% (`estoque` 0/24, `solicitacoes` 0/296) (B) · script de reconciliação nunca rodado (P) · `supplier_external_id` faltando em 3.628 produtos no PIM (P) · front ainda lê `produtos`/`produto_fornecedores` (menu Catálogo, `useProdutos` em 4 telas, `guided-buying-ai`) (A) · drop de `produtos`/`produto_fornecedores` (B) · `pedido_itens` 7/7 sem congelamento fiscal (B, sem OC nova para provar)

### Fluxo de compra / aprovação / orçamento
- Itens #2, #3, #4, #8 acima
- Nada grava `budget_transactions` (P) · Orçamentos: excluir sem confirmação, sem edição, "Anual" vira NaN (E)
- Kanban de solicitações com SLA fixo 72/48h ignorando `data_necessidade` (E)
- Contratos: modal de edição nunca abre; badge "Ativos" conta todos (A/E)
- Recompra analisa 500 itens sem ordenação (E)
- Disparo manual de follow-up de cotação inexistente (P) · conciliação NF-e sem escolha manual em ambiguidade (P)
- 3 solicitações não aprovadas com OC (dado legado) (B)
- Escalonamento duplicado: polling no navegador + cron (A)

### Dados inventados na tela (fachadas)
`BuscaAutomatica` "10.172 produtos" · `NegociacaoIA` economia/câmbio fixos · `Relatorios` gráfico de Saving e distribuição sempre vazios · `DashboardInsights` "98% documentação em dia" · barra em massa "~15% economia" · `VisualComparadorCotacoes` "IA 94%" · `ExecutiveAIInsights` "+18%", "R$ 142.500/ano", "ciclo subiu 12%" · `PriceVarianceAnalysis`/`KraljicMatrix`/`PurchaseClimateWidget` exemplos fixos · `SupplierThresholdConfig` 6 fornecedores fixos · `UrgentItemsList` "Notificar" só toast · `SavingsGoalPanel` meta só no navegador · `Pedidos` "4 Novas Movimentações" · `WorkflowAdmin` KPIs "0"/"--" + designer placeholder · `PedidoDetailsDialog` regra "boné" e aba auditoria vazia · `HistoricoCompras` drill-down inalcançável e gráfico mal rotulado · `RiskHeatMap` nota padrão 4.5 · calendário de entregas com tipo pelo índice · `Seguranca` card com literais · `AdminTelemetria` "undefined sucessos" + selo "100% VALIDADO" · rótulos "IA/Neural" em 6 telas · métricas de compradores carregadas só do navegador (`loadTargetsFromDb` sem chamador). (~25 itens, todos E)

### Fechados nesta rodada

- **Assinatura digital** (≈fachada → persistida): PR #768. `signature_requests`/`signature_records` com RLS **RESTRICTIVE** por tenant, RPC `assinar_documento` (SECURITY DEFINER + `search_path`), tela lista/cria/assina/baixa comprovante (JSON com hash SHA-256, assinante e PNG), anexo opcional e `expiry` via `expirar_solicitacoes_assinatura()`. Migration já aplicada em produção; PR aberta pela regra 8 (DDL).
- **ERP `erp-sync`**: ver Integrações de fornecedor (PR #769).
- **Orçamento por centro de custo (FN-03 e FN-04)** — *revalidado em produção em 07/12/2026, não são mais defeito*. `check_budget_availability` em produção já lê `department_budgets` como fonte principal (`budget_source = 'department_budgets_ano'`) e o fallback para centro sem linha anual **calcula** o consumo a partir de `solicitacoes`/`pedidos`/`pagamentos`, usando `GREATEST` contra as colunas antigas. Prova: os 7 centros devolvem `available: false` com saldo real (Administrativo R$ 363.000 de R$ 600.000; TI R$ 312.000 de R$ 850.000), não mais o orçamento cheio. Os três triggers foram reescritos com `solicitacao_retem_orcamento()` e trabalham com delta: `handle_pedido_budget_realization` usa só os status que a CHECK permite (`aprovado, enviado, em_transito, entregue, parcial`), `update_budget_on_solicitacao_change` trata `concluida`/`rejeitada`/`cancelada` e mudança de centro de custo, e `sync_budget_on_payment` ignora pagamento que tem `pedido_id` (era essa a dupla contagem em `valor_utilizado`). `budget_transactions` continua com 0 linhas e 0 escritores, mas virou via morta tolerada: não há terceiro ponto de verdade.
- **Dados inventados na tela (fachada)** — as ~25 ocorrências foram corrigidas: existem testes de regressão na `main` que reprovam se os valores fixos voltarem (ex.: `visualComparadorParecer.test.tsx` exige ausência de "CONFIANCA: 94%", `bulkPlanningConsoleValorReal.test.tsx` exige ausência de "correlação de 94%"). `grep` por "10.172", "98" em `DashboardInsights`, "142.500" e "~15% economia" na `main` volta vazio.
- **Termos de Uso / Privacidade sem rota (LGPD)** — rotas existem: `src/routes/AppRoutes.tsx:107` (`/termos`) e `:113` (`/privacidade`).
- **Passkey com cadastro ativo** — resolvido com fail-closed explícito: `src/components/security/PasskeyManager.tsx:111` avisa que a verificação de assinatura no servidor está pendente e `:119` desabilita o botão "Adicionar Passkey" com o motivo.
- **Acessibilidade com regras em `warn`** — PR #869: as duas regras `jsx-a11y` foram para `error`, com as 29 violações em 15 arquivos corrigidas (`role="button"` + `tabIndex` + Enter/Espaço onde é controle; `role="presentation"` onde é wrapper ou zona de hover/drop). Medido: 29 → 0 violações, `eslint src` com 0 erros, 639 testes dos módulos tocados passando.
- **CORS do `dependency-health`**: teste de integração afirmava `*` com `ALLOWED_ORIGINS` configurada e derrubava o job de Deno; agora envia `Origin` e confere o eco (está nas duas PRs para destravar a main).
- **#9 — anônimo trava conta de qualquer e-mail (`record_failed_login`)**: fechado pela migration
  `20261207320000` (10/12/2026), que também corrigiu a regressão que a migration anterior
  (20261205122300) tinha aberto (qualquer `authenticated` travava colega). Verificado em produção
  10/12/2026: `has_function_privilege('anon', 'public.record_failed_login(text)', 'execute')` =
  `false`; guarda no corpo (`v_role = 'service_role' OR v_caller = v_email`) impede travar e-mail
  alheio; `authenticated`/`service_role` mantêm EXECUTE (replay pós-login de `Auth.tsx` intacto).

### Segurança / acesso
- #5, #8, #10, #11 acima (#9 fechado — ver "Fechados nesta rodada")
- Passkey: login desligado (fail-closed) mas cadastro de passkey continua ativo (A)
- MFA: 0 fatores verificados; admin só com senha (B)
- 2 usuários só-Google com Google desligado (B)
- Bloqueio por senhas erradas no servidor exige plano Team (B, custo)
- Senha de QA vazada em log de CI: rotação NÃO VERIFICADA (B)
- `tenant_id` no JWT não preenchido — funciona por contorno, quebra com 2ª empresa (B)
- Convite do Portal do Fornecedor desligado (falta papel `supplier`) (B)
- Busca avançada sem escapar `%`/`,` no ilike (E)
- Bucket `product-images` listável por anônimo (E, baixo)
- `validateTenant` stub exportado (A)
- Secret scanning: 2 padrões desligados (P) · `redigir-relatorio` não portado: artifact do Playwright sem limpar segredo em repo público (P)
- Termos de Uso/Privacidade sem rota (P, LGPD)

### Edges / crons / observabilidade
- `workflow-engine` sem chamador e recebendo ~1.400 chamadas de fuzz/dia em produção (B, decisão)
- `fiscal-orchestrator` sem chamador; fiscal parado desde agosto (B)
- `maintain-partitions` sem chamador (B, decisão registrada)
- outbox: worker roda 96×/dia sem produtor (B)
- Webhook do `alert-dispatcher` é código morto (CHECK não aceita `webhook`) (E) · alertas não disparam push (P)
- 13 funções de saúde do banco (`run_all_health_scans` etc.) sem cron (A)
- `secret_rotation_schedule` vazia e sem cron (A)
- 8 crons de negócio rodando com o role `ci_snapshot` (B)
- Dois crons chamando `check-expiry-alerts`; nome `outbox-worker-1min` roda a cada 15 min (E)
- 10 pedidos com SLA vencido alertando a cada 30 min, sem dono (B)
- Inventário semanal do banco falha (token 401); `inventario/estado/banco.json` não existe (E)
- Sem backup fora do Supabase (P)
- `generate-contract-pdf` gera HTML (P) · `ai-demand-prediction`/`ai-negotiation` não persistem resultado (P)

### Qualidade / CI / docs
- Acessibilidade: regras em `warn` (A) · 39 `aria-describedby` órfãos (P)
- i18n: 12 chamadas `t()` contra ~1.134 textos fixos (A)
- `no-unused-vars` só avisa (560) (A) · lint/implicit-any ratchet, workflow-pins, settings-guard, bundle-budget não portados (P)
- E2E sem fluxo logado (B) · 6 specs de simulação nunca criados (P)
- 11 componentes órfãos + ~15 símbolos órfãos + imports mortos em 9 arquivos (A)
- Tours: 3 de 21 alvos existem; "reiniciar tour" vazio (A/E) · `QuickActionsFAB` dispara evento no alvo errado (E) · classe Tailwind inválida no `MainLayout` (E) · painéis de dependências leem JSON inexistente (E)
- `05-PROGRESSO` diz 300/300 etapas, mas 137 sem verificação de comportamento e 11 ainda "PR aguardando dono" já aplicadas (E, doc)
- `07-REGRAS` diz RLS "NÃO VERIFICADO" com snapshot já existente; nenhuma regra em `manual/` (E/P)
- `AGENTS.md` diz 41 edges em paridade; produção tem 42 (E, doc)
- `regras-de-negocio.md` item 2 diz DDL não aplicado; está aplicado (E, doc)
- Migração para `src/features/` parada (A, sem efeito no usuário)
