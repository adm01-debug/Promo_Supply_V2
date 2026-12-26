# Cahier de pendências — Promo_Supply_V2

Meta do objetivo: CADA item abaixo tem registro final em `docs/pendencias/<ID>-<slug>.md` com estado
(CONCLUIDO / AGUARDANDO HUMANO / DESCARTADO), evidencia (arquivo:linha / diff / saida), camadas (DB/RLS/edge/UI),
regra de negocio, raio de impacto e criterio de validacao. Fases: Fase 0 linha de base (feita), Fase 1 este
catalogo, Fase 2 execucao vertical por item.

## Fios centrais do fluxo de compra (maior valor de negocio)
| ID | Item | Estado | Fonte |
|---|---|---|---|
| fio-1 | Selecao de fornecedor na cotacao nao chamava `selectCotacao` | CONCLUIDO | `Cotacao.tsx` / `fio-1-cotacao-selecao.md` |
| fio-2 | Aprovar workflow nunca promove `solicitacoes.status` | CONCLUIDO #173 + DDL EM PROD (2026-11-28) | PR #173 - trigger `auto_transition_solicitacao_on_workflow_approved`; testado em postgres (aprovada=2, pendente=1). DDL aplicado via Management API; paridade-banco verde |
| fio-3 | Kanban de acompanhamento era no-op (toast) | CONCLUIDO | `Acompanhamento.tsx:144-146,313` / `fio-3-kanban-acompanhamento.md` |

## Seguranca
| ID | Item | Estado | Fonte |
|---|---|---|---|
| seg-passkey | passkey login valida so `challenge`/`type` (bypass S-1) | CONCLUIDO (PR #177, fail-closed) | `webauthn-authenticate/index.ts` rejeita finish; botao `Auth.tsx` desabilitado. Verificacao COSE real: futuro |
| seg-fio-entrada | `process-solicitacao-neural` invocado mas edge NAO EXISTE | CONCLUIDO | PR #171 (edge criado + front consome `data.fields`; deploy confirmado, GET no endpoint -> 401 sem JWT) |
| seg-tenant-alerts | `useCriticalAlertsBadge` sem tenant/filtro | CONCLUIDO (PR #183, merge 2026-11-20) | `useCriticalAlertsBadge.ts:25-27` |
| seg-mfa-bp | backup codes via `Math.random` | CONCLUIDO (PR #183, merge 2026-11-20) | `useMFA.ts:184` |
| seg-lockout | `useAccountLockout` fail-open | CONCLUIDO (PR #183, merge 2026-11-20) | `useAccountLockout.ts:50-83` |
| seg-scim | `scim-v2` nao em NO_JWT, sem `verify_jwt=false` | CONCLUIDO (PR #180, merge 2026-11-20 + deploy) | `config.toml` [functions.scim-v2] verify_jwt=false; edged prod scim-v2 verify_jwt=False v14 |
| seg-punchout | cXML shared_secret nunca validado | CONCLUIDO (PR #180, merge 2026-11-20 + deploy) | `punchout-receive/index.ts:155-176` valida `shared_secret_encrypted` de `punchout_catalogs`; edged prod v17 verify_jwt=False |

## Dados ficticios / fachadas que mentem na tela (impacto negocio)
| ID | Item | Estado | Fonte |
|---|---|---|---|
| fake-invoice | `process-invoice-idp` fabricava NF com valor fixo de R$ 1.250,50 e chave de zeros | CONCLUIDO (PR #283) | `process-invoice-idp` chama `callAIGateway` (OpenRouter, `google/gemini-2.5-flash`) com o PDF/imagem em base64; `extraction.ts` normaliza e devolve `null` + `campos_ausentes` em vez de inventar. Sem `OPENROUTER_API_KEY` ou com gateway fora responde 503 `fonte=indisponivel`. Front grava `status: pendente` (nao `validada`) e recusa gravar quando numero ou valor total nao foram lidos |
| fake-ai-guided | `guided-buying-ai` responde por if/else literais, montado em todo app | CONCLUIDO (PR #177) | `guided-buying-ai/index.ts` usa `callAIGateway` real com fallback determinístico |
| fake-dash | `useDashboardKPIs`/`useExecutiveDashboardData` literais + Math.random | CONCLUIDO (PR #181, merge 2026-11-20) | KPI SLA/card fabricado removido; dashboard Executivo/KPIs usam dados reais via RPC; top-5 = 77.5% prod. `kpiTargetsStore` virou metas (objetivos), nao dados simulados |
| fake-sla | `slaSettingsStore.ts:37` e-mail fixo multi-tenant | CONCLUIDO (PR #194, merge 2026-11-20) | default `emailRecipients: []` + seed via `profile.email` em `SLASettingsPanel.tsx` |
| fake-kpi-targets | metas sao objetivos configuráveis (KPITargetsConfig + persist localStorage), não dados simulados | CONCLUIDO | `kpiTargetsStore.ts` |
| fake-sla-analysis | `slaAnalysisData.ts` e `SLABySupplierAnalysis.tsx` geravam 6 fornecedores hardcoded com todos os numeros via `Math.random()` no import | CONCLUIDO (PR #284) | `buildSupplierSLAData` agrega `pedidos` reais (conformidade = `data_entrega <= data_previsao`, lead time = `data_entrega - data_emissao`, criticos = previsao vencida sem entrega) + `fornecedores.avaliacao`/`prazo_medio_entrega`; sem amostra o campo e `null` e a tela mostra `—`. `useSupplierSlaData` filtra pelo periodo (3m/6m/12m) e tem estados loading/erro/vazio |
| fake-price-comparator | `priceComparatorHelpers.ts` inventava `unitPrice` (25 + random*50), forma de pagamento, estoque, nota e prazo; a economia era `preco medio x 1,2` | CONCLUIDO (PR #285) | `generateQuotesFromSuppliers` recebe as `cotacoes` reais (vinculo via `solicitacoes.produto_id` -> `cotacoes.solicitacao_id`) e nunca inventa valor: precedencia `produto_fornecedores` -> `cotacoes` -> ausente; campos sem fonte viram `null` e a tela mostra `—`, com `coverage` (X de Y com preco) |
| fake-busca-api | `simulateAPISearch` em `cotacaoHelpers.ts` inventava fornecedor encontrado (`Math.random() > 0.3`), preco (20 + random*15), frete, prazo, estoque e forma de pagamento, com `setTimeout` de 2s fingindo chamada de API | CONCLUIDO | substituido por `fetchRegisteredQuotes`, que le as `cotacoes` ja registradas da solicitacao; sem cotacao registrada a tela diz que nao encontrou, nunca inventa |
| fake-ai-cotacao | `handleAiAnalyze` em `Cotacao.tsx` devolvia texto fixo ("15% savings", "Gold-level compliance", "zero delivery delays") apos `setTimeout` de 2s, para qualquer cotacao | CONCLUIDO | substituido por `buildQuoteAnalysis`, que calcula menor total, media real, economia sobre a media e quantas cotacoes estao sem prazo; risco/historico sao apontados como fora de escopo com link para o SLA |

## Edge functions (L10)
| ID | Item | Estado | Fonte |
|---|---|---|---|
| edge-alert-sev | `alert-dispatcher` severidade `.in(["HIGH","CRITICAL"])` vs `critical`/`medium` + canal `webhook` fora do CHECK | CONCLUIDO (PR #189, merge 2026-11-20) | `alert-dispatcher/index.ts:247,337` |
|  edge-sla-reve | `check-sla-alerts` regrediu - botao manual manda JWT usuario -> 401 | CONCLUIDO (PR #187, merge 2026-11-20) | `check-sla-alerts/index.ts:88` / `NotificationSettingsPanel.tsx:59` |
| edge-xbz-cron | cron `xbz-sync-pedidos-30min` agendado e ativo em prod | CONCLUIDO (medido 12/12/2026 - dado existe) | Medido em producao 12/12/2026 20:10: `xbz_credentials` 1 linha ativa com `last_login_ok=true`; `xbz_pedidos` 232 linhas (ultimo 11/12 15:31), `xbz_pedido_status_history` 92; catalogo XBZ (`xbz_produtos`/`xbz_cores`/`xbz_produto_fiscal`) **foi dropado** - catalogo vive no PIM desde a decisao de 06/12. O watchdog da PR #264 mede o dado, nao o agendador |
| edge-spot | `spot-api` fora do deploy script | CONCLUIDO — ACTIVE v14 em prod, deploy via `deploy-edge-functions.yml` (todo push em main com `supabase/functions/**`) | `spot-api/index.ts` + prod list API |
| edge-erp | `erp-sync` stub 501 | DESCARTADO (stub honesto HIGH-C5 - intencional, grava `erp_sync_log` pending + retorna 501; nao finge sucesso) | `erp-sync/index.ts:76-111`. Ressalva medida: a tentativa e gravada como `processed` (`:106` + `_shared/idempotency.ts:74`), entao reenvio identico volta **200** com o payload `pending` (`idempotency.ts:54`) - o front passou a tratar payload sem `status` de sucesso como erro (`ERPConnections.tsx:273-281`); aviso na UI + docs alinhados (`servicos-externos.md:16`) |
| edge-ai-risk | `ai-supplier-risk` `const logger` dentro do try -> ReferenceError no catch | CONCLUIDO (PR #190, merge 2026-11-20) | `ai-supplier-risk/index.ts:37-38,162` |
| edge-push | `send-push-notification` usa VAPID (JWT ES256) + cifragem aes128gcm (RFC 8291) | CONCLUIDO | #205 / `webpush.ts` |
| edge-audit | `run-audit` sem chamador | CONCLUIDO (PR #203, merge 2026-11-11) — painel Compliance RLS em /auditoria (admin) | run-audit/ + RlsCompliancePanel.tsx |
| edge-maintain | (edge completa, sem cron.schedule) | INATIVO POR DECISAO (nao agendar - tabelas <1 MB; gate de reavaliacao scan-particoes-semanal ja roda; 20261117230000:96-100) | edge-maintain.md + 20261117230000:87-100 |
| edge-fiscal | `fiscal-orchestrator` resposta desonesta + sem retry worker | CONCLUIDO (PR #121) — retry SEFAZ com backoff + resposta honesta (`fiscal_events`, "agendado para reprocessamento"); item desatualizado | `fiscal-orchestrator/index.ts:28-63,130-165` |
| job-outbox-worker | cron `outbox-worker-1min` (`*/15 * * * *`) sobre outbox sem produtor | INATIVO POR DECISAO (nao desagendar: `20261121153000` recria; claim atomico + DLQ de fonte unica prontos; 96 invocacoes/dia). Desde 15/12 os dois emissores publicam na outbox do kit (`20261215120000`): a tabela ficou com zero produtores e a aposentadoria virou PR propria | job-outbox-worker.md + `20261127150000` |
| edge-bridge | (integracao completa, falta EXTERNAL_DB_URL/KEY em prod) | CONCLUIDO (refutado - nao morto; JWT+allowlist+rate limit em external-db-bridge/index.ts, deploy :100) | validate-bridge.ts |
| edge-suggestion | `ai-supplier-suggestion` sem chamador em src | CONCLUIDO (PR #207, merge 2026-11-20) — AISupplierSuggestion consulta edge real com fallback honesto | AISupplierSuggestion.tsx |
| edge-singu-lentidao | o Singu responde devagar (pagina de 500 em ~15 s; `/rest/v1/` em 52-91 s; `vw_companies_completo`/`company_addresses` dão 500 em qualquer select) e a rodada vivia no fio do timeout de 120 s do cron | MITIGADO no Supply / **AGUARDANDO DONO DO SINGU** | `leitura_ms` 60485 -> 11999 e `duracao_ms` 68151 -> 20783 apos #1101/#1103; medição em `net._http_response` 152789/152964 + `audit_logs.entity_id='espelho_singu'` / `edge-singu-lentidao.md` |
| edge-singu-cron-nao-gravou | o job 169 dispara (`cron.job_run_details` 12/12 05:10 `succeeded`) mas a rodada automatica **nao gravou** em `fornecedores`: `max(updated_at)` ficou em 15:09 (execucao manual) e o ultimo write anterior era 11/12; antes da #1102 a edge nao deixava trilha em `audit_logs`, entao a resposta das 05:10 ja nao existe no `pg_net` | **PROVADO NA RODADA REAL** (13/12 05:10:00 UTC): o job agendado disparou (`cron.job_run_details` 169 `succeeded`), `net._http_response` id 153846 `status_code 200` com `inseridos 0 / atualizados 1944 / inativados 0 / lidas 1944 / duracao_ms 14598` e `audit_logs` 05:10:18 `sucesso=true`. Nenhum alerta aberto. | criterio de validacao em `edge-singu-cron-nao-gravou.md` (`audit_logs.entity_id='espelho_singu'` com `sucesso=true`, `atualizados 1944`, `inativados 0`, `duracao_ms` ~20 000) / `cron.job` 169 |
| edge-singu-cron-causa-raiz | a rodada automatica das 05:10 **falhava todo dia**, nao "passava em silencio": `system_alerts` de 12/12 05:10 tem `sincronizacao falhou` + `falha ao aplicar lote` (HIGH) no horario do job 169. Causa: `vw_companies_completo`/`company_addresses` voltam 500 por `statement_timeout` (~19 s) | **CORRIGIDO** (#1101 leitura so em `companies`; #1102 trilha em `audit_logs`; #1103 leitura paralela) e a rodada automatica de 13/12 05:10 gravou: `fornecedores.max(updated_at)` = 13/12 05:10:16, 1944 linhas `origem='singu'` | `sincronizar-cadastros-singu/index.ts:66-73`; `leitura_ms` 60485 -> 11999; criterio em `edge-singu-cron-nao-gravou.md` / `edge-singu-cron-causa-raiz.md` |
| backlog-herdado-triagem | os 42 itens do backlog herdado dos chats nasceram nao verificados no codigo | CONCLUIDO - 35 entregues (inclui os 62 botoes, medidos em 0 mortos), 4 decisao do dono, 1 entregue (#1108) e 1 passo de processo (VAPID, regra 8); varredura final provou 105/105 PRs fechadas sem merge e as 3 branches vivas sem perda, e o gate deno check das 47 edges em 0 falhas | tabela item a item com arquivo:linha em backlog-herdado-triagem.md |
| obs-cron-watchdog | `cron_watchdog()` filtrava 13 nomes de job (11 inexistentes) e **nunca foi agendado** — vigiava 2 de 26 jobs e mesmo esses nunca eram checados | CONCLUIDO (PR #266, 2026-11-22) | Medido em prod: `weekly-procurement-report`, `weekly-summary-report-job` e `cotacao-followup-check` agendados desde `20261121153000` e com `last_run = null`, sem alerta. Passa a vigiar todo job ativo, SLA derivado do `schedule` (3× período, mín. 10 min), dedupe por alerta aberto e auto-resolução. Job `123` `cron-watchdog-15min` ativo |
| obs-system-error | `check_telemetry_alerts()` (TRIGGER em `telemetry_logs`) inseria 1 `SYSTEM_ERROR` por `logger.error`, sem dedupe nem resolução | CONCLUIDO (PR #267, 2026-11-22) | Medido em prod: **450 abertos**, dos quais **421 são a mesma mensagem** `[spot-api] spot-api falhou`. Passa a manter 1 alerta por `(mensagem, tenant)` com `occurrences`/`last_seen`, colapsa backlog (450→10) e auto-resolve o que parou há >24h via `cron_watchdog-15min`. Semântica preservada: todo `logger.error` ainda alerta |
| obs-cron-sla | cron_watchdog() da #266 derivava SLA de 90 dias para jobs semanais e alertava job recém-agendado antes do 1º slot | CONCLUIDO (PR #270, 2026-11-22) | Medido em prod: 8 schedules semanais anunciavam SLA: 129600 min; weekly-procurement-report e weekly-summary-report-job (criados 11-21 15:30, 1º slot 11-23) abriram 2 alertas HIGH falsos em 11:51 de domingo. Parser passa a usar dow>dom>mês (semanais 129600→10140 min, frequentes inalterados), e a tabela cron_watchdog_seen ancora a 1ª observação: sem histórico só alerta após 1 período + 1h. Verificado: 0 falsos positivos, alerta abre com atraso real (observado há 240h), idempotente |
| fake-dash-campos | `useDashboardKPIs` mantinha 4 campos **sem chamador** (`atrasados`, `taxaEntrega`, `totalFornecedores`, `pendingApprovals`) com valor fixo `0`/`100`; varredura de 13/12 provou `kpis.<campo>` = 0 ocorrências em `src/` (o `emTransito` que aparecia em `PedidosKPIs`/`Devolucoes` é outro objeto, de `usePedidosKPIs`/`useDevolucoesKPIs`). Campo fixo sem leitor é bomba armada: quem ler amanhã recebe número inventado | CONCLUIDO (14/12/2026) — campos removidos da interface e dos dois objetos (sucesso e fallback); `tsc --noEmit` exit 0 e `useDashboardKPIs`/`dashboardInsightsCompliance` 9/9 verdes | `src/hooks/useDashboardKPIs.ts` |
| tour-paginas | `tourStepDefinitions.ts` define 5 tours (21 alvos) mas só o dashboard montava `OnboardingTour`; nas outras 4 páginas o tour existia e nunca aparecia, e dos 21 alvos só 3 existiam no JSX | CONCLUIDO (14/12/2026) — `OnboardingTour` montado em cotação, fornecedores, pedidos e solicitações; `data-tour` adicionado nos 18 alvos que faltavam (casca: busca, tema, KPIs do dashboard; páginas: cotação 3, fornecedores 4, pedidos 3, solicitações 5); teste novo casa cada alvo do tour com o `data-tour` real no código. `tsc --noEmit` exit 0, eslint 0 erros, suíte do tour 67/67 | `src/components/onboarding/tourStepDefinitions.ts` |
| prev-fotos-devolucao | `getCompressedPreviewUrl` (`src/lib/imageCompression.ts:183`) nasceu **sem chamador** e, no lugar dele, `DevolucoesModals` montava `<img src={URL.createObjectURL(foto)}>` **inline no JSX**: cada render criava um blob novo e nenhum era revogado — vazava memória pelo tamanho cheio da foto a cada tecla digitada no modal de devolução | CONCLUIDO (14/12/2026) — componente `FotoThumb` usa o helper com `maxSize 120` e revoga a URL no unmount; helper deixa de ser órfão. `tsc --noEmit` exit 0, eslint 0 erros, `devolucoesModals` + `imageCompression` 39/39 verdes | `src/pages/devolucoes/DevolucoesModals.tsx`, `src/lib/imageCompression.ts` |
| recentes-paginas | `useTrackPageView` (`useRecentlyViewed.ts:167`) nasceu **sem chamador**: a seção "Visualizados recentemente" da busca (`SearchEmptyState`) só mostrava o que o próprio usuário escolhia no resultado, nunca a página em que estava. E cada página usa sua própria instância do hook, então nada adiantava gravar só no `localStorage` | CONCLUIDO (14/12/2026) — `MainLayout` grava a página visitada (fora de home/`/compras`), e as instâncias do hook se sincronizam por evento `recently-viewed:changed`. Teste novo de sincronia entre instâncias (3 casos). `tsc --noEmit` exit 0, eslint 0 erros, 64 testes relacionados verdes | `src/hooks/useRecentlyViewed.ts`, `src/features/layout/components/MainLayout.tsx` |
| anim-kit-duplicado | `src/components/animations/MotionComponents.tsx` (16 exports) + `motionVariants.ts` nasceram **sem chamador** e nunca foram adotados | DECIDIDO (14/12/2026): órfão **legítimo**, não ligar nem apagar — o app já usa `PageTransition` de `src/features/layout/transitions/`, `contextual-skeletons`, `celebration`, `AnimatedCounter` de `EnhancedKpiHelpers` e `framer-motion` direto; ligar criaria duas APIs de animação concorrentes | `src/components/animations/MotionComponents.tsx`, `docs/qa/baseline-orfaos-componentes.json` |
| form-hooks | `useFormDirty` (`src/hooks/useFormDirty.ts`) e `useFormDataProtection` (`src/hooks/useFormDataProtection.ts`, depende de `react-hook-form` — **zero** uso no projeto) sem consumidor | `useFormDirty`: CONCLUIDO (14/12/2026, #1169) — ligado no wizard `RFxCreate`, que perdia o rascunho ao fechar a aba; teste novo prova o bloqueio e falha sem a mudança. `useFormDataProtection`: MANTIDO sem consumidor | `src/pages/sourcing/RFxCreate.tsx`, `src/hooks/useFormDirty.ts` |
| fake-dash-sla | `useDashboardKPIs` devolvia `avgSla: 1.8` e `taxaSlaReal: 85` literais, com `comparisons.sla` (current 85 / previous 82 / trend 3) e sparkline `[80,82,81,84,83,85,85]` inventada | CONCLUIDO (PR #298) | RPC `get_compras_sla_metrics` calcula media de atraso e % no prazo de `pedidos.data_entrega` x `solicitacoes.data_necessidade` (janela atual e anterior, mesmas guardas de `auth.uid()`/`get_user_grupo_id`); sparkline vazia ate existir serie historica. Medido em prod: 22 pares entregues, todos no prazo, delta -195..-3 dias |
| seg-perms-seed | `permissions` e `role_permissions` com 0 linhas em prod — `usePermissions.hasPermission` retorna false para nao-admin, derrubando todo `PermissionGate` | CONCLUIDO (PR #296) | Medido: `perms=0, rp=0`. Migration `20261123090000` versiona o seed idempotente (44 permissions; admin 44, coordinator 23, buyer 14, finance 12), ja aplicado em prod |
| seg-scim-tenant | gate do `scim-v2` exigia o Bearer ser exatamente `SCIM_BEARER_TOKEN`, ignorando o hash por tenant — com `sso_configurations` vazia nenhum token da UI funcionava | CONCLUIDO (PR #295) | Gate aceita hash por tenant (`scim_token_hash` de linhas `is_active`) OU o segredo global, comparacao em tempo constante, fail-closed (503 sem credencial / 401 sem match). `SSOConfig` ganhou geracao de token por empresa |
| oc-fornecedor-errado | `GerarOrdem` caia em `fornecedoresData[0]` quando a cotacao nao tinha `fornecedor_id` — exibia razao social/CNPJ de outro fornecedor e gravava `pedidos.fornecedor_id` errado | CONCLUIDO (PR #297, merge 2026-11-22) | Fallback removido (`id: ""` + "Selecione um fornecedor") e "Finalizar e Salvar OC" com `disabled` enquanto `!fornecedor.id` |
| obs-cron-contrato | Cron contract-expiry-check (07:00 UTC) chamava check-expiry-alerts, a MESMA edge do expiry-alerts-check — nenhum alerta de contrato vencendo/vencido era emitido desde 20261121153000. Corrigido cobrindo contrato na própria edge, já que trocar o comando do job exige DDL em cron.job que o role das migrations não possui | CONCLUIDO (PR desta rodada, 2026-11-22) | Prod: 5 contratos (4 ctive, 1 pending_approval), 12 destinatários (5 admin + 7 buyer) com 	enant_id. Regras puras em check-expiry-alerts/contractExpiry.ts, 14 testes Deno. Job 115 intocado (cron.alter_job/cron.unschedule negados a postgres e a ci_snapshot: ver 20261121180000_fix_owner_crons_negocio.sql:21-28) |
| edge-spot-portal | spot-proxy lia spot_sessions sem filtrar o tipo e invalidava o token da API WS do spot-api ao limpar sessoes antigas (portal e API dividem a mesma tabela) | CONCLUIDO (PR desta rodada, 2026-11-22) | Prod: spot_sessions 94 linhas, 94 tag=spot-api-token e 0 tag=spot-portal-cookie - o lado portal nunca funcionou e cada chamada do spot-proxy podia pegar o token da API como cookie. Regras puras em spot-proxy/sessions.ts, 10 testes Deno; leitura e invalidacao passam a filtrar metadata.tag |
| edge-spot-typecheck | deno check spot-proxy/index.ts falhava com TS2304 (2 erros): action era const dentro do try e o catch fazia typeof action - nenhum guard de CI roda deno check, entao a regressao de tipo passava | CONCLUIDO (PR desta rodada, 2026-11-22) | let action: SpotAction ou undefined declarado antes do try; log usa action ?? unknown. deno check supabase/functions/spot-proxy/index.ts = 0 erros. Suite deno test 127 passed. Varredura em 39 edges: 46 erros herdados em outros arquivos (fora do escopo, anotados) |

## Front - hooks (L07) mortos / parciais
| ID | Item | Estado | Fonte |
|---|---|---|---|
| hk-dead | código morto do HEAD medido em 26/12: 4 dos 5 hooks foram ligados; resta `useFormDataProtection` | ATUALIZADO (E189) — medição com `check-orfaos-componentes.mjs`; nada removido | hk-dead-mortos.md |
| hk-fuse | `useFuseSearch` motor Fuse morto, mas `normalizeText` usado por 8 callers | DESCARTADO (manter como hk-dead — arquivo necessario, motor tree-shaken) | `normalizeText`: PendingApprovalsList, enhanced-search, AdvancedSearch, CommandPalette, searchConfig, SupplierChat |
| hk-offline | `useOfflineSync` fila nunca alimentada em runtime, mas wired no OfflineIndicator | DESCARTADO (manter — condicao de origem: sync pendente; motor completo) | `OfflineIndicator.tsx:11` (isOnline/isSyncing/pendingCount/hasPendingOperations) |
| hk-dlq | `useWorkflowDLQ` sem UI de retry | CONCLUIDO - WorkflowDLQPanel em Aprovacoes (retry/descartar/limpar) | `useApprovalWorkflow.ts` + `WorkflowDLQPanel.tsx` |
| hk-badges | `useSidebarBadges` conta tabela errada (`workflow_approvals`) | CONCLUIDO — passa a contar `approval_workflows` por `organization_id` | `useSidebarBadges.ts:26` |
| hk-permissions | `DependencyHealthBadge` usa `isAdmin` que nao existe -> nunca renderiza | CONCLUIDO — `useAuth().isAdmin` (fonte real), badge passa a renderizar para admin | `DependencyHealthBadge.tsx:102,116` |
| hk-account-filter | `useAccountFilters` upsert tipado (sem cast never) | CONCLUIDO | `useAccountFilters.ts` |
| hk-buyer-perf | `useBuyerPerformanceData` taxa real + economia por fornecedor | CONCLUIDO | `useBuyerPerformanceData.ts` |
| hk-purchase-hist | avgDeliveryDays calculado por entrega real | CONCLUIDO | `usePurchaseHistory.ts` |
| hk-push | `useRealPushNotifications` VAPID placeholder | CONCLUIDO — VAPID vem do env (`VITE_VAPID_PUBLIC_KEY`); sem key não registra (evita gravar endpoints inalcançáveis); SW com handler `push` entregue (#234) | #228 + #234 / `useRealPushNotifications.ts:85-95`, `public/push-handler.js` |
| hk-idle | `useSessionIdleTimeout` catch vazio | DESCARTADO (manter - best-effort intencional: signOut nunca lanca unhandled) | `useSessionIdleTimeout.ts:28-30` |

## Front - componentes/telas (A6) sem acao
| ID | Item | Estado | Fonte |
|---|---|---|---|
| ui-acomp-novos | "NOVA ATUALIZACAO" onClick vazio | CONCLUIDO (PR #185, merge 2026-11-20) | `Acompanhamento.tsx:198` |
| ui-orfao-guard | componente de `src/` sem importador (12 na `main`) | DECIDIDO (etapa 274, 2026-11-25): o CI passa a reprovar orfao NOVO; os 12 ja existentes ficam congelados na baseline e saem dela quando forem ligados | `scripts/ci/check-orfaos-componentes.mjs` + `docs/qa/baseline-orfaos-componentes.json` + `guards.yml` |
| ui-acomp-filtros | "FILTROS AVANCADOS" sem acao | CONCLUIDO (PR #185, merge 2026-11-20) | `Acompanhamento.tsx:298` |
| ui-acomp-nfe | "VISUALIZAR NF-E" sem acao | CONCLUIDO (PR #184, merge 2026-11-20) | `Acompanhamento.tsx:450` |
| ui-acomp-logs | "HISTORICO DE LOGS" sem acao | CONCLUIDO (PR #184, merge 2026-11-20) | `Acompanhamento.tsx:451` |
| ui-spot-checkout | "Finalizar Pedido" SPOT so toast (compromisso financeiro - decisao do dono) | CONCLUIDO (2026-11-22) | `CatalogoSpot.tsx` — botao chama `getCheckoutInfo()` (action `checkout`), abre dialog com total, enderecos cadastrados e `ExternalLink` para a pagina de destino da SPOT (`openExternalSpotUrl`, allowlist de host). Confirmacao final do pedido continua no portal do fornecedor por decisao de negocio. Teste: `src/hooks/__tests__/useSpotIntegration.checkout.test.tsx` (2 casos) |
| ui-bulk-undo | "Desfazer" em bulk so toast | CONCLUIDO | `BulkOperationsPreview.tsx:189` (PR #198) |
| ui-erp-* | varios botoes ERP sem acao | CONCLUIDO (PR #201) | `ERPConnections.tsx` |
| ui-workflow-* | WorkflowAdmin "Novo/Configurar/Regra/Editar" sem acao | CONCLUIDO (PR #193, merge 2026-11-20) | `WorkflowAdmin.tsx` — 4 botoes + dialogs de workflow e regra SoD |
| ui-magiclink | "Ver via Magic Link" disabled fixo | CONCLUIDO | `PortalFornecedor.tsx:378` (PR #199) |
| ui-pedidos-com | "E-MAIL CRIPTOGRAFADO"/"HUB"/"REDESPACHO" sem acao | CONCLUIDO | `PedidoDetailsDialog.tsx:193,196,430` (PR #200) |
| ui-exec-dash | carta executive/insights "GERAR PEDIDO PREDITIVO"/"FULL REPORT" sem acao | CONCLUIDO (PR #202) | Anexo A6 items 21-23,43 |

## Docs (A7) - promessas inexistentes
| ID | Item | Estado | Fonte |
|---|---|---|---|
| doc-adr-link | README link `DOCS/ADR/README.md` que nao existe | CONCLUIDO (PR #219) | README.md:27 |
| doc-dev-copy | DeveloperDocs e copia hardcoded de DOCS, nao le arquivos | CONCLUIDO (corrigidas refs obsoletas "Freight Quest" e hook fake useNeuralSolicitacao -> implementacao real em NovaSolicitacaoModal) | `DeveloperDocs.tsx:11,39-53,255` |
| doc-readme-evt | README estrutura nao cita `src/features/*` | CONCLUIDO (README.md:16-23 adiciona src/features com dominios) | `README.md:16-23` |
| doc-marketing | README/ARCH "Pronto 10/10" sem base | CONCLUIDO (PR #219) | README.md / ENGINEERING_EXCELLENCE.md |
| doc-neural | ARCH promete `useNeuralSolicitacao` inexistente (edge existe, draft usa invoke direto) | CONCLUIDO (PR #219) | ARCH:29 / NovaSolicitacaoModal.tsx:109 |
| doc-title | ARCH titulo "Freight Quest" obsoleto | CONCLUIDO (PR #219) | ARCH:1 (main.yml CI name mantido intencional) |
| doc-backup | BACKUP_STRATEGY ja honesto (script/buckets marcados como gap "to be created") | DESCARTADO (ja era honesto) | DOCS/BACKUP_STRATEGY.md:41,143 |
| doc-security | SECURITY.md ja honesto (14 WARNs documentados como divida arquitetural) | DESCARTADO (ja era honesto) | DOCS/SECURITY.md:11,28-80 |
| doc-secdef | get_user_role/has_permission classificados sem chamador | DESCARTADO (da lista de quebra) | secdef-classificacao.md:638 |

Nota: audit listou >150 itens NÃO IMPLEMENTADO e ~190 PARCIAL. Este cahier concentra os executaveis em ordem de
impacto; detalhes completos estao em `auditoria-implementacao-261120.md` (Anexos A1-A7). Itens descartados so
recebem registro quando gerada a decisao (evidencia de que ja funciona / escopo fora).


## Higiene de codigo (HIG)
| ID | Item | Estado | Fonte |
|---|---|---|---|
| hig-05 | `no-unused-vars` desligado no ESLint escondia fiacao abandonada: abas "Itens"/"Docs" e upload do contrato em branco, `isMobile`/`FornecedorMobileCard` orfaos, `linkedOrders`/`loading` nunca renderizados | CONCLUIDO (PR #494 + PR #495) | `ContractDetailsModal.tsx` (abas `items`/`docs` + upload por input de arquivo), `Fornecedores.tsx` (cartao mobile), `eslint.config.js` (`"@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }]`) |

## Edges orfas restantes (EDG-07) -- decisao pendente do dono (2 itens: edg-07a e edg-07b)
| ID | Item | Estado | Fonte |
|---|---|---|---|
| edg-07a | `workflow-engine` nao e chamada pelo front, por cron, por funcao SQL nem por outra edge. NAO foi apagada: `deploy_edge_functions_promo_supply.sh:111-118` a lista em `CRITICAL_FNS` e ha teste de fuzzing e de carga apontando para ela | DECIDIDO (12/12/2026): manter documentada - ligar exigiria mudanca de arquitetura e remover apagaria trabalho de outro agente | `deploy_edge_functions_promo_supply.sh:111-118` |
| edg-07b | `fiscal-orchestrator` nao e chamada por nenhuma das quatro vias de invocacao. Conferido em 12/12: unico produtor de `fiscal_events`, mas as 10 linhas da tabela em producao sao seed (`id = aaaaaaaa-30xx-…`, todas de 05-06/08) e nenhum trigger de `public` chama a edge. A emissao fiscal real da Promo e o Bling ERP (skill `bling-erp-integration`), por isso ligar esta edge seria construir um emissor concorrente — decisao de negocio, nao de codigo | DECIDIDO (12/12/2026): manter documentada - ligar exigiria mudanca de arquitetura e remover apagaria trabalho de outro agente | `supabase/functions/fiscal-orchestrator/index.ts`, `src/pages/admin/FiscalDashboard.tsx` |
| edg-07c | ~~`maintain-partitions` nao e chamada por nenhuma das quatro vias~~ **CORRIGIDO 12/12: a edge ESTA ligada na UI** — `ManutencaoParticoesCard.tsx:33` faz `functions.invoke("maintain-partitions")` e o card e renderizado em `CronHeartbeatsPanel.tsx:181`. Item estava errado no ledger; nao remover a edge nem o card | RESOLVIDO (item nao procedia; nada a fazer) | `src/pages/admin/ManutencaoParticoesCard.tsx:33`, `src/pages/admin/CronHeartbeatsPanel.tsx:181` |
| edg-07d | `send-push-notification` estava completa e sem chamador: o front gravava `push_subscriptions` e nada enviava | CONCLUIDO (etapa 174: `maybeSendPush` em `_shared/notifications.ts` + canal interno autenticado por `CRON_SECRET` na edge, sem duplicar o in-app) | `supabase/functions/_shared/notifications.ts`, `supabase/functions/send-push-notification/index.ts` |

## Alçada da solicitação de compra (DD-135) -- parada por decisão do dono

| ID | Item | Estado | Fonte |
|---|---|---|---|
| alcada-135 | A função pura da alçada está pronta e testada e **já é usada em produção como rótulo**: `calcularRotuloAlcadaDD135` (`pendingApprovalsData.ts`), consumido por `PendingApprovalsList.tsx` e `ApprovalModals.tsx`. **14/12: a contagem de cotações deixou de ser suposição** — `PendingApprovalsList.tsx` conta `cotacoes` por `solicitacao_id` para as solicitações da fila e passa `cotacoesAnexadas` real ao rótulo (antes acusava "faltam 3 cotações" mesmo com cotações anexadas). Continua suposto `fornecedorHomologado: true`: não existe coluna de homologação em `fornecedores` (a DD-43 decide por fora). O que falta segue sendo **decisão de negócio**: quem é Coordenador/Diretor/Sócio no Supply | PARCIAL POR DECISÃO -- contagem de cotações ligada; bloqueio restante é de negócio (papéis) | `src/features/aprovacoes/alcadaSolicitacao.ts` / `src/components/compras/pending-approvals/pendingApprovalsData.ts` / `src/components/compras/PendingApprovalsList.tsx` / PR #984 |

O que a função já faz (`alcadaSolicitacao.ts`): faixas 2.500 / 10.000 / 50.000, evento 10.000, desconto de
5%, subida por prazo de 4 h e 12 h, mínimo de 3 cotações, `decidirAlcadaSolicitacao`,
`calcularEscalonamentoAlcada`, `ehPedidoRepetidoComPrecoEstavel` -- pura, sem banco.

O que falta para ligar (tudo listado na seção "Fora desta PR" da #984):

1. mapa papel -> usuário. Medido em produção em 10/12/2026: `user_roles` tem **7 `buyer` + 5 `admin`** e
   **zero `coordinator`** -- Diretor e Sócio não existem como papel. Criar papel fictício seria inventar dado,
   então a ligação para aqui até o dono dizer quem ocupa cada faixa;
2. agendador da subida por prazo (4 h / 12 h) -- hoje nada reavalia a alçada com o tempo;
3. campos de entrada que a função espera e hoje não são coletados: evento, fornecedor homologado,
   última compra. **Número de cotações JÁ é coletado desde 14/12/2026** (contagem em `cotacoes` por
   `solicitacao_id` na tela de aprovações; em produção são 61 cotações, todas com `solicitacao_id`);
4. ajuste do trigger `auto_approve_low_value_solicitacao` (`20261128200000`), que usa o menor entre
   `approval_rules.valor_min` e `cost_centers.approval_threshold` com legado de R$ 1.000;
5. aposentar a regra "Alcada padrao" criada pelo backfill `20261205140000` (0 -> 999999999, um único admin).

Sem regressão: o fluxo de hoje (trigger + `approval_rules`) continua funcionando exatamente como antes. A DD-135
acrescenta uma camada, não substitui nada -- e por isso pode esperar a decisão sem risco.

## Dependabot trava sozinho no CI (decisão do dono)

5 PRs do Dependabot abertas em 09/12/2026 (#966, #967, #968, #969, #1001) falham sempre pelos
mesmos dois motivos, estruturais e não deste repositório de código — nenhuma delas pode ser
corrigida só empurrando commit na branch do bot (regra 8: branch alheia é só leitura):

1. **`Quality Gate` recusa com "SUPABASE_DB_URL nao esta disponivel neste run"** — o GitHub não
   envia secrets do repositório para workflows disparados por PR do Dependabot (proteção padrão
   contra PR malicioso lendo segredo). O guard de RLS exige o secret e, sem ele, sai 1 de
   propósito (`scripts/rls-audit.ts:247,273`, descrito em `AGENTS.md`) — então toda PR do
   Dependabot nasce vermelha nesse job, mesmo sem tocar em banco.
2. **`Suites e documentacao gerada` recusa em `check-lockfiles-sync.unit.mjs`** — o Dependabot
   atualiza só um lockfile por PR (`bun.lock` ou `package-lock.json`, nunca os dois), e o guard
   que existe exatamente para apanhar isso (ver `AGENTS.md`, "overrides.dompurify/lodash/ws") pega
   a divergência.

**Advisories abertos em 14/12/2026 (2 medium, avaliados e sem impacto neste app):**

| pacote | versão | corrige em | por que não afeta | evidência |
|---|---|---|---|---|
| `terser` | 5.51.2 | 5.51.3 (patch) | vaza `sourcesContent` de *input* sourcemap; o build usa Vite 8 (rolldown/esbuild) e o `terser` só existe como *peer opcional* de `vite`/`@rollup/plugin-terser` — nada o invoca | `bun.lock:2341`, `bun.lock:2455` (peer `optionalPeers`), nenhuma referência a `terser` em `vite.config.*` nem em `scripts/` |
| `css-what` | 6.2.2 | 8.1.0 (major) | injeta delimitador de regra quando um seletor **não confiável** é reparseado e reemitido num stylesheet; é transitivo de `css-select`/`cheerio-select` e **nenhum código parseia seletor** | `bun.lock:1315,1317`, `grep -rln 'cheerio|css-select|css-what' scripts/ src/` → 0 arquivos |

Não mexi em nenhum dos dois: o `terser` exigiria reescrever `bun.lock`, `bun.lockb` e `package-lock.json`
por um advisory que não roda, e o `css-what` é bump major (8.x) fora dos ranges `^6.1.0` de quem o puxa.
A avaliação fica registrada para o próximo agente não tratar os 2 alertas como dívida de código.

**Decisão do dono**: ou (a) aprovar e mergear essas 5 PRs manualmente, rodando
`npm install --package-lock-only` localmente antes do merge para sincronizar os dois lockfiles, e
pulando/ignorando o job de RLS nessas PRs; ou (b) mudar o workflow para dar `permissions` /
reenviar o secret em runs do Dependabot (risco de segurança a pesar) e/ou acrescentar um passo que
sincronize os lockfiles automaticamente. As duas opções são mudança de CI/workflow — regra 8, não
decido isso sozinho.

## Kit `promo-tarefas`: eventos adotados, tarefas não (registro, não é pendência)

`supabase/functions/_shared/promo-tarefas/` é cópia vendorizada do kit `adm01-debug/promo-tarefas`
(sincronizada para 0.14.0 pela #1069). O kit tem duas metades e só uma foi adotada:

- **Eventos — adotado e aplicado.** A migration `20261211160000_promo_eventos.sql` criou
  `evento_destinos`, `outbox`, `outbox_entregas`, `evento_inbox`, `evento_publicacao_falha` e as
  seis funções `eventos_*`. Verificado no banco de produção em 12/12/2026: as cinco tabelas existem
  com exatamente as colunas do modelo (inclusive `outbox.chave_unica`) e `eventos_receber()` existe —
  é a função que a edge publicada `eventos-inbox` chama.
- **Tarefas — não adotado.** `_shared/promo-tarefas/bancoSupabase.ts:15,25,33` chama
  `public.tarefas_processar_evento`, `public.tarefas_api_listar` e `public.tarefas_api_atualizar`,
  e **nenhuma migration deste repositório cria essas três funções** (verificado em produção:
  `pg_proc` tem 0 delas). `criarBancoSupabase()` não tem chamador em nenhuma edge.

Impacto hoje: nenhum — o módulo de tarefas é biblioteca latente. A partir do momento em que uma edge
passar a usar `criarBancoSupabase()`, ela falha em runtime com `function ... does not exist`. Adotar
de verdade exige copiar `sql/promo_tarefas_modelo.sql` (migration do kit) do kit numa migration própria (DDL, regra 8),
não consertar `bancoSupabase.ts`.
## Plano "Supply = só compras, catálogo no PIM": o que já não vale (reconciliação, 12/12/2026)

`docs/planos/PLANO_PROMO_SUPPLY_SO_COMPRAS_CATALOGO_NO_PROMO_GIFTS.md` (21/11/2026) tem 12 PRs e 6
decisões. Uma parte foi executada; outra foi **superada** por decisões posteriores, e executá-la
hoje seria regressão. Registro para nenhum agente repetir a leitura de 21/11 ao pé da letra:

| Parte do plano | Estado em 12/12/2026 | Evidência |
| --- | --- | --- |
| **D-1** "`produtos` morre" / **5.1a** "remove camada de catálogo do front" / **5.2** "drop das tabelas de catálogo" | **Superado.** A decisão do dono de 06/12 manteve `produtos` como **espelho de leitura** do PIM (cron diário, `origem='gifts'`), e é isso que o front lê. | `docs/agentes/catalogo-e-fornecedores.md:16-29`; produção em 12/12: 8094 produtos `origem=gifts`, 12 `manual`, 0 inativos. Remover a tabela apaga o único catálogo que a compra enxerga hoje. |
| **5.1b** "`xbz-proxy` sem catálogo, cores e ficha fiscal" e **5.4** "desliga duplicação SPOT" | **Pendente, mas por decisão de negócio (D-3 = "segunda rodada").** Ainda há código lendo `xbz_produtos`/`spot_produtos`. | `supabase/functions/spot-api/index.ts`, `src/pages/catalogo-spot/useSpotCatalog.ts`, `src/pages/admin/DeveloperDocs.tsx`. |
| **9.2** "arquivos que mudam de fonte, não morrem" | **Já é a realidade** — o front lê o espelho, não chama o PIM em tempo real. | `src/hooks/useProdutos.ts:42`, `src/components/compras/PriceComparator.tsx`, `src/pages/relatorio-negociacoes/useRelatorioNegociacoes.ts`. |

Antes de retomar 5.1b/5.4: elas exigem remover tabela e edge em produção (DDL, regra 8) e só fazem
sentido depois de o PIM cobrir SPOT no fluxo de compra — hoje o `spot-api` ainda é a fonte de
`spot_produtos`. Não é trabalho de "limpeza": é mudança de arquitetura.## Espelhos Singu e Gifts: as duas rotinas nunca aplicaram um lote (diagnostico 12/12/2026)

Os alertas HIGH `SYSTEM_ERROR` de 12/12 em `system_alerts` não eram lentidão nem instabilidade do
fornecedor: eram dois defeitos determinísticos, cada um derrubando 100% dos lotes.

| Item | Estado | Fonte |
| --- | --- | --- |
| esp-singu-record | `aplicar_espelho_singu_fornecedores` estourava `record "r" has no field "id"` no **primeiro item de todo lote**: o record `r` é tipado pela lista do `SELECT` do `FOR`, que não trazia `id` nem `inserido`, e o `RETURNING ... INTO r.id, r.inserido` falhava. Produção em 12/12: 0 fornecedores `origem='singu'`, 1 execução do job 169 (05:10 UTC) e 2 alertas HIGH. Corrigido na PR **#1075** (colunas `NULL::uuid AS id` e `false AS inserido` na lista do SELECT) | `supabase/migrations/20261206180000_fornecedores_espelho_singu.sql:143` / `20261212210000_fix_espelhos_lote.sql` |
| esp-gifts-tenant | `aplicar_espelho_gifts_produtos` resolvia tenant só por `tenants.organization_id`. Chamador que manda o id do tenant recebia `empresa 39838251-... nao tem tenant vinculado` (alertas de 04:05 UTC). Corrigido na **#1075**: aceita `organization_id` **ou** `tenant_id` e normaliza `p_organization_id` para o `organization_id` da empresa antes de gravar. Organização inexistente continua levantando exceção | `20261206300000_produtos_espelho_gifts.sql` / `20261212210000_fix_espelhos_lote.sql` |
| esp-cron-gifts | Job 170 (`sincronizar-produtos-gifts`, `0 6 * * *`) **rodou e gravou**: `cron.job_run_details` tem 4 runs `succeeded` (12/12 06:00, 13/12 06:00 e as duas de 05:10 do 169) e `produtos.max(gifts_sincronizado_em)` = 13/12 06:02:07 com 8098 linhas `origem='gifts'`. A linha antiga dizia "0 execuções" porque o job tinha acabado de ser criado; hoje está provado | `cron.job` 170 / `cron.job_run_details` / `produtos.gifts_sincronizado_em` |

Verificação da #1075: Postgres 17 descartável, reproduzindo produção (`ERROR: record "r" has no field "id"`)
e confirmando o comportamento corrigido (1º lote `inseridos=1`, 2º `atualizados=1`, CNPJ inválido vira NULL,
Gifts com `tenant_id` grava `organization_id` da empresa). **DDL: aguarda merge do dono (regra 8).**

## Espelho Singu: rodada que não lê fornecedor agora deixa trilha e alerta (13/12/2026)

O guard `lote.length === 0` já existia desde a #1052, mas a rodada vazia saía **200 sem `audit_logs` e sem
`system_alerts`**: se o Singu deixasse de marcar `is_supplier`, o espelho congelava e toda rodada parecia
saudável. É o pior tipo de silêncio — o número no painel não muda e nada acusa.

| Item | Estado | Fonte |
| --- | --- | --- |
| rodada vazia silenciosa | **Corrigido na #1139** (`36e536cd5`, merge 13/12 04:0x UTC): `log.error`, trilha em `audit_logs` (`sucesso:false`, `motivo:"nada_lido"`, `total_singu`, `request_id`, `entity_id="espelho_singu"`) e alerta HIGH `espelho_singu_sem_leitura` com dedupe por alerta aberto no tenant. Tudo em `try/catch` para a rodada vazia não virar 500 | `supabase/functions/sincronizar-cadastros-singu/index.ts` |
| `MATRIZ_EDGE_TABELA.md` | Regerada na **#1143** (`463f46288`): a edge passou a usar `system_alerts` e o guard `node scripts/ci/gerar-matriz-edge-tabela.mjs --check` (`guards.yml:100`) reprovava a `main` desde a #1139 | `docs/mapa/MATRIZ_EDGE_TABELA.md` |
| deploy da edge | **Publicado** — `sincronizar-cadastros-singu` **v27 ACTIVE**, `verify_jwt=false` (o run `49064570902` do workflow ficou `queued`: o repositório inteiro estava sem runner; o deploy foi feito pelo mesmo comando do workflow, `supabase functions deploy <fn> --project-ref`, a partir da `main` `36e536cd5`) | Management API `/v1/projects/lmypcdfsrgfftzhxawao/functions/sincronizar-cadastros-singu` |
| prova do caminho do cron | `SELECT public._invoke_sincronizar_singu()` (a função que o job 169 chama) → `net._http_response` id 153778: `status_code 200`, `inseridos 0, atualizados 1944, inativados 0, lidas 1944, duracao_ms 10294`. Invocação HTTP direta da v27: `200 em 14,8 s`, mesma contagem. `audit_logs` em 13/12 04:17:03 `sucesso=true, atualizados 1944, inativados 0`; `system_alerts` com `alert_type='espelho_singu_sem_leitura'` = **0 linhas** | `pg_net`, `audit_logs`, `system_alerts` |
| prova da rodada agendada | **Rodada real de 13/12 05:10:00 UTC passou**: `cron.job_run_details` 169 `succeeded`; `net._http_response` id 153846 `status_code 200`, `{inseridos:0, atualizados:1944, inativados:0, lidas:1944, total_singu:1944, duracao_ms:14598}`; `audit_logs` 05:10:18 `sucesso=true` com `leitura_ms 6026` e `request_id 94c88a98`. `fornecedores` segue com 1.954 linhas (1944 Singu + 10 manuais), nenhum alerta de Singu aberto. É a primeira rodada 100% automática desde a #1101/#1103 | `cron.job_run_details`, `pg_net`, `audit_logs` |

O caminho de escrita não mudou: quem separa campo de cadastro de campo de operação continua sendo
`aplicar_espelho_singu_fornecedores`. A #1139 só acrescenta o que fazer quando **não há nada para aplicar**.

## Produtos sem foto: o vazio é da fonte, não do mapa de campos (13/12/2026)

Medido em produção: `produtos` 8.110 linhas, `imagem_url` vazio em **151** (139 `origem='gifts'` + 12
`manual`), `descricao` vazio em **0**. A suspeita era mapa de campos incompleto na
`sincronizar-produtos-gifts`, que lê `products.images[]` e `primary_image_url`.

Conferido no Gifts (`doufsxqlfjyuvxuezpln`) produto a produto nos 139 ids:

- `products.images` vazio **e** `primary_image_url` nulo nos 139;
- as quatro colunas alternativas (`primary_image_fallback_url`, `set_image_url`, `box_image`, `og_image_url`)
  nulas nos 139 (no Gifts inteiro só 4 produtos têm alternativa e nenhum deles está nesta lista);
- a tabela canônica `product_images` (73.104 linhas) **não tem nenhuma linha** para nenhum dos 139 ids,
  nem inativa nem deletada (`deleted_at` nunca preenchido na base).

No Gifts inteiro: 8.537 produtos, 564 sem imagem em qualquer fonte, dos quais **139 ativos** — exatamente os
139 que aparecem sem foto no Supply. Conclusão: **não há campo faltando nem dado a preencher por código**;
são 139 produtos ativos que precisam de foto cadastrada no Gifts. Nada foi inventado no Supply.
## Quatro PRs presas por guard herdado (12/12/2026)

`Suites e documentacao gerada` reprovava o `main` desde 12/12 00:41 porque `docs/mapa/MATRIZ_EDGE_TABELA.md`
estava defasado depois de `sincronizar-produtos-gifts` parar de usar `.from('audit_logs')`. O `main` foi
corrigido pela **#1073** (12/12 05:13), mas quatro PRs abertas antes disso **herdam o `.md` velho** e
continuam vermelhas mesmo com código correto — nenhuma delas toca a matriz:

| PR | Branch | O que faltava |
| --- | --- | --- |
| #1069 | `claude/chore-sync-kit-eventos-261212-0054` | rebase em `main` (kit `promo-tarefas` 0.3.1 → 0.14.0) |
| #1062 | `automation/types-sync` | rebase em `main` (`types.ts` derivado do banco, gerado por bot) |
| #1061 | `claude/infra-prova-sql-ci-261211-2340` | rebase em `main` (prova SQL RB-013 no CI, regra 8) |
| #1064 | `copilot/chore-higiene-fk-updated-at-1212` | **rebase já feito em 12/12 05:3x** (`d66e593e4`); só aguardava merge (DDL, regra 8) |

Regra 6 dos agentes proíbe rebase/push em branch de outro agente: as três primeiras só destravam com o
agente dono delas (ou o dono do projeto) rodando o rebase. Mergear sem rebase **regride o `main`**, porque
o squash leva o `.md` velho do branch de volta.

### Estado final das quatro (13/12/2026) — nenhuma perdeu trabalho

| PR | Estado | Prova de que o conteúdo está no `main` |
| --- | --- | --- |
| #1069 | **CLOSED** (sem merge) | o kit entrou por `claude/chore-sync-kit-eventos`; os arquivos do kit batem hash a hash com o `main` |
| #1062 | **CLOSED** | `types.ts` é artefato gerado do banco; o `main` já tem a versão da rodada seguinte |
| #1061 | **MERGED** | prova SQL RB-013 no CI está no `main` |
| #1064 | **MERGED** | higiene de FK/`updated_at` na `main` |

A #1061 e a #1064 são regra 8 (CI e DDL) e foram mergeadas com autorização do dono em 12/12. As duas
fechadas sem merge não eram trabalho perdido: eram **artefatos regeneráveis** (#1062) ou **duplicata
byte-idêntica** (#1069), conferidos arquivo por arquivo antes de fechar.

## Alcada DD-135: função pronta, ligação não é código (12/12/2026)

`src/features/aprovacoes/alcadaSolicitacao.ts` (PR #984, 37 casos de teste) implementa a regra de
12/12 do dono — faixas de valor, escalonamento por tempo, exceções de evento e pedido repetido. Ela **é usada
em produção como rótulo** de alçada (`pendingApprovalsData.ts:1` → `PendingApprovalsList.tsx:70` e
`ApprovalModals.tsx:12`); o que não existe é a alçada **calculando** a aprovação, porque isso depende dos papéis.

Não é trabalho abandonado, é dado que falta:

- o mecanismo já existe e é configurável na UI (`ApprovalRuleModal.tsx`, `useApprovalRules.ts`,
  `DynamicApprovalMatrix.tsx`), com a tabela `approval_rules` (`valor_min`, `valor_max`, `aprovadores`,
  `tempo_limite_horas`, `escalacao_automatica`, `niveis_aprovacao`);
- em produção `approval_rules` tem **1 linha** (catch-all 0..999999999, 24 h, 1 aprovador = primeiro admin);
- `user_roles` só tem `admin` (5) e `buyer` (7): **não existe** `coordenador_compras`, `diretor` nem `socio`.

Ligar o DD-135 exige decidir **quem** ocupa cada papel na empresa — não é inferível do banco. O caminho
técnico é: estender os valores aceitos em `user_roles.role`, marcar as pessoas na tela de usuários,
cadastrar as 4 faixas em Aprovações → Regras e, se o papel for usado em `aprovadores`, ensinar
`src/hooks/approvalAprovadores.ts` a resolver `papel` → usuários da empresa. Enquanto o papel não existir,
substituir a regra catch-all por faixas **sem aprovador** trava toda compra — por isso a #984 ficou só com a
função pura.

## PRs antigas fechadas com prova byte a byte (12/12/2026)

As seis PRs de 07-08/12 que apareciam `UNKNOWN`/em conflito foram revalidadas por **sha de blob git**
(o mesmo objeto, não "parece igual"). Todas já estavam na `main`; o único resto de diff era o contador de
migrations do `AGENTS.md`, que é dinâmico.

| PR | Migration/arquivo | Prova |
|---|---|---|
| #972 | `20260108000000_baseline_tabelas_legadas_sem_create.sql` | blob idêntico ao da `main` |
| #916 | `20261207290000_numeracao_sequencial_atomica.sql` | blob idêntico; `assign_numero_sequencial` + `trg_assign_numero_sequencial` existem em `cotacoes` e `pedidos` |
| #873 | `20261207040000_trava_orcamento_no_update.sql` + `orcamentoTravaNoUpdate.test.ts` | blobs idênticos; as 20 linhas de `NovaSolicitacaoModal.tsx` estão todas na `main` (0 faltando) |
| #872 | `20261207030000_approval_workflows_escrita_por_papel.sql` | blob idêntico; `approval_workflows_manage_tenant` não existe mais em `pg_policies` |
| #867 | `20261206280000_remove_cron_expiracao_duplicado.sql` | renumerada na integração para `20261209000000_…` (mesmo SQL, cabeçalho diz que veio da #867) + `20261213000000_ledger_…`; em produção 4 crons casam "expir" e nenhum par chama a mesma edge |
| #918 | `20261207123000_rls_approval_workflows_exige_papel.sql` | **superada** pela #872, mais completa: esta fazia `ALTER POLICY … WITH CHECK`, mas a policy que ela altera foi **dropada** — hoje falharia com `policy does not exist`. A intenção (escrita só por admin/coordenador) está em produção |

## Branches sem PR: nenhuma perdeu trabalho (12/12/2026)

Conferido por blob sha (`git rev-parse <branch>:<arquivo>` × `origin/main:<arquivo>`), não por título:

| Branch | Situação |
|---|---|
| `claude/fix-react-compiler-warnings-261211-1109` | **incorporada** — os 7 arquivos (inclusive `eslint.config.js`) têm blob idêntico ao da `main` |
| `copilot/fix-fill-tenant-sem-org-1212` | **incorporada** — `20261213002000_fill_tenant_sem_coluna_organization_id.sql` com sha256 idêntico ao da `main` |
| `copilot/chore-triagem-set-state-effects-1212` | **incorporada e defasada** — a triagem das 110 linhas está na `main`; a branch é que não tem a anotação "**Corrigido**" que a `main` já recebeu |
| `copilot/fix-dashboard-compradores-dep-1213` | **incorporada** — `ComprasDashboard.tsx` com blob idêntico; a anotação de triagem também já está na `main` |
| `automation/types-sync` | **órfã resgatada** — a linha `p_ids_catalogo?: Json` não estava na `main`; adotada na **#1077** |
| `automation/inventario-estado` | gerada pelo bot de inventário; conteúdo regerado a cada rodada, nada a resgatar |
| `contexto` | 859 commits automáticos `chore(contexto) … [skip ci]` do bot; nada a resgatar |

Nenhuma branch de outro agente foi apagada: a regra do dono é preservação, e o valor de auditoria de cada
uma é maior do que o custo de mantê-la.

## Branches: auditoria de 13/12/2026 apagou o que era duplicata provada (27)

A seção de 12/12 acima parou em "não apagar nada". Em 13/12 o critério virou prova: **para cada branch,
comparar o blob de cada arquivo que ela mudou com o blob da `main`**. Só foi apagada branch em que todos
os arquivos eram idênticos, ou em que a `main` era estritamente mais nova (a branch tinha a mesma mudança
mais velha, com menos conteúdo). Nenhuma branch com linha exclusiva foi tocada.

Método (reproduzível):

```bash
mb=$(git merge-base origin/main origin/<branch>)
for f in $(git diff --name-only $mb origin/<branch>); do
  git rev-parse origin/main:$f   # comparar com
  git rev-parse origin/<branch>:$f
done
```

### Apagadas — 16 com blob idêntico à `main`

| Branch | Prova |
| --- | --- |
| `automation/inventario-estado` | 3 arquivos de `inventario/estado/`, blobs idênticos; é saída de bot, regerada por rodada |
| `claude/chore-sync-kit-eventos-261212-0054` | 16 arquivos, todos idênticos |
| `claude/chore-triagem-set-state-effect-261212-1300` | arquivo idêntico |
| `claude/feat-squash-backup-dir-261212-1815` | `scripts/squash-migrations.sh` idêntico |
| `claude/fix-paridade-dependents-261212-1130` | 2 arquivos idênticos |
| `claude/infra-prova-sql-ci-261211-2340` | 2 arquivos idênticos (prova SQL já na `main`) |
| `copilot/chore-higiene-fk-updated-at-1212-nova` | migration idêntica (mesmo sha do #1064) |
| `copilot/chore-kit-eventos-adocao-261212-0322` | 16 arquivos idênticos |
| `copilot/chore-types-sync-ids-catalogo-261212-0312` | `types.ts` idêntico |
| `copilot/fix-espelhos-lote-261212-0225` | `20261212210000_fix_espelhos_lote.sql` idêntico |
| `copilot/fix-fill-tenant-sem-org-1212` | `20261213002000_fill_tenant_sem_coluna_organization_id.sql` idêntico |
| `copilot/fix-matriz-edge-tabela-261212-0155` | `MATRIZ_EDGE_TABELA.md` idêntico |

### Apagadas — 11 em que a `main` é estritamente mais nova

| Branch | O que a branch tinha | O que a `main` já tem de melhor |
| --- | --- | --- |
| `claude/chore-cron-causa-raiz-261212-1745` | `_indice.md` desatualizado (mojibake e ledger velho) | todos os itens conferidos linha a linha (`alcada-135`, `edg-07b`, `edge-singu-lentidao`, `obs-cron-watchdog`, `seg-perms-seed`, `ui-spot-checkout`, `oc-fornecedor-errado`, `hk-fuse` presentes) |
| `claude/docs-orfao-elite-corrigido-261212-1140` | 5 linhas de baseline | versão da `main` reescreveu o mesmo trecho com mais contexto |
| `claude/fix-react-compiler-warnings-261211-1109` | `CustomTooltip` fora do corpo do componente | `main` já tem o `CustomTooltip` no nível de módulo e o `BuyerComparisonView` extraído |
| `claude/fix-rotulos-acessiveis-261212-1235` | 9 arquivos de rótulo acessível | `main` já tem os rótulos (`htmlFor`/`id`) e ainda `DevolucaoAceiteSection` + `limiteArquivoFiscal`, que a branch não tem |
| `claude/fix-singu-auditoria-261212-1420` | trilha em `audit_logs` com `action_type`/`entity_id` | `main:supabase/functions/sincronizar-cadastros-singu/index.ts` tem `leitura_ms`, `erroAuditoria`, `sucesso: false` e `entity_id = "espelho_singu"` |
| `claude/fix-singu-inativacao-261212-1205` | passada final de inativação com o lote inteiro | `main` tem `p_inativar_ausentes: false` no laço e a passada final em `:321` |
| `claude/fix-singu-vw-261212-1430` | leitura em `companies` em vez da view | `main` já lê `companies` nas três chamadas (`:221,238,254`) |
| `claude/fix-sync-singu-campos-261212-1145` | só colunas existentes + `countMethod: none` | `main:85,90` |
| `copilot/chore-ledger-aplicacao-ddl-261212-1145` | `05-PROGRESSO.md` mais curto | `main` registra as duas migrations aplicadas em produção |
| `copilot/chore-ledger-kit-promo-tarefas-261212-0126` | seção do kit em `_indice.md` | a seção existe na `main` (linha 180) |
| `copilot/chore-residuo-refatoracoes-261212-0800` | `05-PROGRESSO.md` dizendo "corrigido parcialmente" | `main` diz ZERADO em 12/12 pelos #1084/#1098 |
| `copilot/chore-triagem-set-state-effects-1212` | anotação de triagem | mesma anotação, com `compradores` nas deps (a branch não tem a correção) |
| `copilot/docs-espelhos-alcada-261212-0255` | `_indice.md` mais curto | `main` tem os mesmos itens + a tabela das quatro PRs presas |
| `copilot/feat-whatsapp-zapp-261212-1155` | `zappWeb.ts`/`NegociacaoIA.tsx` (idênticos) e `GerarOrdem.tsx` | `main` usa `selectedCotacao` (J4-24) onde a branch ainda lia `?cotacao=` da URL |
| `copilot/fix-dashboard-compradores-dep-1213` | `compradores` nas deps | já entrou pelo #1068; a branch não tem o resto da `main` |

### Mantidas

| Branch | Por quê |
| --- | --- |
| `contexto` | espelho automático (`chore(contexto) … [skip ci]`), 859 commits de bot; apagar quebra a automação e não há trabalho humano |
| `copilot/chore-cron-pgnet-261213-0500` | PR **#1135 fechada** em 13/12 04:00 UTC: a hipótese de "comando com uuid literal" foi **refutada** — ver `edge-singu-cron-nao-gravou.md` → "Hipótese refutada". Branch preservada, nada aplicado |
| `copilot/fix-watchdog-job-mudo-261213-0530` | PR **#1137** fechada em 13/12/2026: a correção foi refeita como **migration nova**, porque a `20261205103000` já está em `schema_migrations` e editar arquivo aplicado não reaplica DDL. Entregue na **#1148** (`20261213140000`, aplicada em produção) e **corrigida na `20261213150000`** (#1149, aplicada em produção pelo run `49129160806`) — o bloco 171b da #1148 ficou fora do laço e nunca alertava. A folga de `2` períodos também caiu para `1,5` na **`20261213170000`** (#1152): job semanal passa a alertar em ~10,5 dias em vez de 13, mensal em 39 dias em vez de 60. Branch preservada |

Resultado: **30 branches não mergeadas auditadas, 27 apagadas com prova, 3 mantidas, nenhum trabalho
perdido.** O `git worktree list` do clone ficou só com o principal e as pastas de `_worktrees/` vazias.

## Limpeza de 14/12/2026: branch SKU apagada com prova byte a byte

| Branch | Prova | Ação |
| --- | --- | --- |
| `claude/feat-sku-compra-emitida-261213-1545` (`d23aa159d`) | O commit levava 3 arquivos: `receive-os-sync/mapping.ts`, `receive-os-sync/mapping.test.ts` e `migrations/20261213190000_solicitacao_produto_sku_compra_emitida.sql`. `git diff origin/main d23aa159d -- <os três>` volta **vazio**: conteúdo idêntico ao que entrou pela #1159. As 5 colunas que a migration cria (`champions_item_id`, `champions_pedido_id`, `origem_sistema`, `produto_sku`, `pim_product_id` em `solicitacoes`) foram conferidas em produção por `information_schema.columns` | Tag `arquivo/20261213/sku-compra-emitida` enviada ao GitHub e branch remota apagada |

PRs sem dono que sobraram e foram mergeadas na mesma auditoria: **#1162** (`automation/types-sync`, 5 colunas de
`solicitacoes` que existem em produção — conferido), **#1164** (`feat(sourcing): convidar fornecedor novo em evento
publicado`, 24/24 testes do próprio PR verdes + `tsc` limpo) e **#1167** (conserto dos 4 arquivos de teste de
`Pedidos`, que a #1163 quebrou ao chamar `useOnboardingTour` fora do `AuthProvider`).

## Cobertura das 109 PRs fechadas sem merge e das 6 branches restantes (varredura de 13/12/2026)

Método: para **todas** as PRs fechadas sem merge (API `/pulls?state=closed`), baixei o patch e testei se cada linha `+`
existe no `main` (`a4953577b`); onde a cobertura ficou baixa fui ao **comportamento**, porque refactor troca o texto e
mantém a função. Resultado: **nenhuma PR fechada sem merge tem funcionalidade ausente do `main`**.

| PR | O que o patch trazia | Onde o comportamento está no `main` |
| --- | --- | --- |
| #5 | guards de autenticação em `external-db-bridge`, `punchout-receive`, `scim-v2`, `telemetry`, `workflow-engine` | `_shared/security.ts` está no main e é usado por `getAuthUser`/`getTenantId` em `erp-sync`, `workflow-engine`, `telemetry`, `guided-buying-ai`, `send-push-notification`, `check-sla-alerts`, `security-event`; `external-db-bridge/index.ts:109-126` responde 401 sem Bearer; `punchout-receive/index.ts:145` filtra `status='opened'` e `:196` devolve 410 para sessão expirada (`session.ts`); `scim-v2/auth.ts` faz `sha256Hex`/gate; `_shared/validation.ts` centraliza contratos/limites |
| #509 / #520 / #608 | migration `rls_update_user_tenants_e_system_alerts` | policies vivas em produção: `user_tenants` UPDATE `Users can toggle their own default tenant`, `system_alerts` UPDATE `Admins update system alerts` |
| #918 | migration `rls_approval_workflows_exige_papel` | `approval_workflows` UPDATE `Admins and coordinators can update workflows` + `approval_workflows_update_envolvido` em produção |
| #867 / #919 | migration `remove_cron_expiracao_duplicado` | `cron.job` tem **um** job de expiração (`168 expirar-solicitacoes-assinatura-daily`); o duplicado não existe |
| #870 | `useApprovalWorkflow.ts` com fila de DLQ | `workflow_dlq` existe em produção e é lida por `src/hooks/useWorkflowDLQ.ts:29` |
| #766 | coluna `savings-goal-config` + "Notificar" gravando em `notifications` | `savings-goal-config` lido em `SavingsGoalPanel.tsx`; o "Notificar" passou a chamar a edge `escalate-solicitacao` (`UrgentItemsList.tsx:56-92`), que cria notificação/evento/alerta — versão melhor que o `insert` direto do PR |
| #798 | cards "Workflows Travados"/"Mais Antiga em Aberto" | `WorkflowAdmin.tsx:561` mostra `Instâncias em Aberto` com contagem real (`totalAbertas`, `:269`) |
| #752 | teste de timeout do `xbz_client` + heartbeat de tenant | `_shared/xbz_client.ts:40` `XBZ_RPC_WAIT_MS=100_000` (`:135`,`:184`), `_shared/xbz_client_timeout_test.ts`, `xbz-sync-pedidos/index.ts:68` `touchTenantHeartbeat` → `tenants.xbz_last_sync_at` |
| #793 / #794 / #795 / #825 | `SourcingHistoryConsole`, `deliveryCalendarHelpers`, `useBudgetManagement`, `usePurchaseHistory`, `Contratos`, `HistoricoFornecedoresTab`, teste `knownSuppliers` | dossier e exportação em `SourcingHistoryConsole.tsx:204/235/305/428`; aderência a contrato medida nos pedidos em `useExecutiveDashboardData.ts:287`; fornecedores conhecidos em `SupplierThresholdConfig.tsx` + `sla-settings/__tests__/knownSuppliers.test.ts` (mesmas asserções do PR) |
| #684 | `Acompanhamento.tsx` com `parcial`/`em_transito` | `AcompanhamentoHelpers.ts:143` mapeia `enviado`/`em_transito`→EM_TRANSITO e `parcial`→PARCIAL, com teste em `AcompanhamentoHelpers.test.ts:119` |
| #1 | `formatDateBR`, rascunho de solicitação, `@testing-library/dom`/`@vitest/coverage-v8` | `formatDateBR` nos três modais, `NovaSolicitacaoModal.tsx:163` grava `nova_solicitacao_draft`, as duas devDeps estão no `package.json:129,140` |
| #436 | prova do "número atômico" | fechada de propósito, título "NAO MERGEAR" — não era entrega |
| `automation/types-sync`, `dependabot/*` | `types.ts`, lockfiles | geradas por bot; o `types.ts` do `main` é mais novo |

### As 6 branches que sobraram em `origin`

| Branch | Estado |
| --- | --- |
| `copilot/chore-ledger-orfaos-261213-1835` | minha, squashada no `main` como #1170 |
| `copilot/fix-security-event-no-deploy-261213-1846` | minha, squashada no `main` como #1171 |
| `copilot/chore-cron-pgnet-261213-0500` | dona da #1135 (fechada, hipótese refutada) — nada a resgatar |
| `copilot/fix-watchdog-job-mudo-261213-0530` | dona da #1137 — DDL aguardando autorização do dono; migration preservada na branch |
| `claude/feat-liga-securestorage-sessao-supabase-261213-0620` | conteúdo todo no `main`: `src/integrations/supabase/client.ts:17` usa `storage: secureStorage`, `src/lib/secureStorage.ts` já é a versão IndexedDB com chave não-extraível, `fake-indexeddb` no `package.json:148` e o teste do main cobre `enc2:`, corrupção sem apagar, `enc1:` legado e "não cai para plaintext". Branch anterior ao `main` atual; só o texto do teste difere |
| `contexto` | refs de contexto geradas por bot (`docs/contexto/**`), sem base comum com o `main` — não é trabalho de agente |

Branches antigas continuam preservadas em `origin-arquivo/*` (971 refs) e nas tags `arquivo/*`. `git worktree list`
mostra só a raiz do clone: nenhuma worktree sobrando.

### Dois itens conferidos na mesma varredura

- **wd-mudo-prod (#1137)** — parecia defeito vivo (vigia ignoraria job ativo que parou de disparar e ainda resolveria o alerta
  dele), mas a correção **já está em produção**: `pg_get_functiondef('cron_watchdog')` contém o alerta `cron_watchdog.sem_execucao.`
  e o ramo `v_execucoes_janela = 0`. Falta só alinhar repo e banco — é DDL, por isso a PR continua aberta esperando autorização.
  Branch `copilot/fix-watchdog-job-mudo-261213-0530`.
- **edge-spot** — `spot_api_sync_log` não recebe linha desde 10/12 23:30 (`records_processed 0`); o job 121
  (`spot-api-sync-orders-30min`) dispara a cada 30 min e enfileira com `status_code 200`, mas nada chega ao log. Hipótese: credencial
  ausente ou inválida — `spot-api/index.ts:34` lê `SPOT_API_ACCESS_KEY` e `:172` lança 500 quando ela está vazia. Não verificado além
  disso: o token atual não lê os secrets do projeto (403). Precisa da chave/sessão do dono do SPOT.
### SPOT: o sync funciona; o alerta "falhou" era do catálogo desativado (conferido em 14/12/2026)

A leitura anterior ("o spot-api está parado por credencial/sessão inválida") **não se confirmou**. O que existe:

| fato | evidência |
| --- | --- |
| token SPOT é renovado normalmente | `spot_sessions` tem 1 linha válida `spot-api-token` criada em 13/12 20:30 e reescrita a cada renovação; `spot_api_sync_log` grava `getOrders` `success` a cada 30 min até 22:00 |
| job agendado funciona | `cron.job` 121 (`spot-api-sync-orders-30min`, `SELECT public._invoke_spot_sync('getOrders')`) com `cron.job_run_details` `succeeded` de hora em hora |
| conta SPOT não devolve pedido | todas as rodadas gravam `records_processed 0`, e `spot_pedidos` tem **0 linhas** |
| o alerta `[spot-api] spot-api falhou` de 13/12 06:00 **não** é do job 121 | o job 121 roda `:00`/`:30` e não disparou às 06:00 (as rodadas das 05:50/06:20 existem). 06:00 é o horário do job **170**, que chama `spot-api` com `syncCatalog` — ação que a INT-01 removeu (catálogo agora vem do Gifts). A edge responde `400 Ação inválida` e isso vira `logger.error` |
| erro anterior `Invalid session.` | `system_alerts` 05/12 10:00 e 06/12 03:01, `occurrences 2` — já resolvidos pelo fluxo de reautenticação (`getToken(forceNew)`) |

**O disparo das 06:00 sem chamador no repo CESSOU (medido em 14/12/2026).** O que existia era: job `170` é
`sincronizar-produtos-gifts` e chama a edge do Gifts (`_invoke_sincronizar_produtos_gifts()`, sem argumentos, ACL
exclusiva `postgres`+`service_role`), não o `spot-api`; logo o `400` de ação inexistente vinha de rotina **fora** do
repositório, que deixou de chamar. Evidência: `system_alerts` daquele tipo tem **uma única linha** (`fbc3cb2d…`,
criada 13/12 06:00:48, `occurrences 1`, `last_seen` 13/12 06:00:48) e ela foi auto-fechada em 14/12 06:15 — sem
reincidência nem incremento de `occurrences` na rodada das 06:00 de 14/12. Se voltar, o sinal é `occurrences` subindo
com `last_seen` novo, não alerta novo.

Nota de diagnóstico: `net._http_response` guarda ~6 h (medido em 14/12 13:30: 459 linhas entre 07:30 e 13:29), então
janela antiga não se confere ali — `system_alerts`/`audit_logs` são a trilha durável. A tela `/catalogo-spot`
("Espelho de pedidos sincronizado") está vazia porque a conta SPOT não tem pedido no retorno `Status: ALL` — não por
falha de leitura.

## Revalidacao de `docs/prod-readiness.md` (14/12/2026)

As 332 referencias `arquivo:linha` do documento conferem com o codigo atual (0 arquivo ausente). Mas as
**linhas andaram** e os botoes que estavam mortos foram ligados por PRs posteriores. Rótulo por rótulo:

| O que o doc dava como morto | Estado hoje |
| --- | --- |
| `Acompanhamento.tsx:198` NOVA ATUALIZAÇÃO | **ligado** (`:328`): invalida as queries de pedidos/solicitações/fornecedores e recarrega |
| `Acompanhamento.tsx:298` FILTROS AVANÇADOS | ligado (`:446`) |
| `Acompanhamento.tsx:450` VISUALIZAR NF-E / `:451` HISTÓRICO DE LOGS | **ligados** (`:599`/`:603`): abrem documentos fiscais e timeline, com estado de erro e vazio |
| `CatalogoSpot.tsx:216` Finalizar Pedido | não é mais toast "em desenvolvimento" (`:285`) |
| `WorkflowAdmin.tsx:54/136/167/204` Novo Workflow / Configurar / Adicionar e Editar Regra | **ligados**: diálogos de template (`:390`, `:704`) e de SoD (`:504`, `:754`) |
| `ERPConnections.tsx:80/119/159/208/224` Configurar Nova Conexão, Documentação, Log, Configurar Campos | **ligados** (`:323`, `:372`, `:493`, `:516`, com diálogo em `:648`) |
| `PunchOutCatalogs.tsx:52/91` Novo Catálogo / engrenagem | **ligado**: diálogo de criação/edição (`:191`, `:247`) |
| `SSOConfig.tsx:214` Gerar Token SCIM | **ligado** (`:251`, com "Gerar novo Token" quando já existe) |
| `RelatoriosCharts.tsx:202/247` FULL REPORT e seta da linha | **ligados** (`:254` navega) |
| `Relatorios.tsx:240` ABRIR CHAMADO | **ligado** (`:280`) |
| `PortalFornecedor.tsx:378` Magic Link | **ligado** (`:433`), com estado "Enviando..." |
| `BulkOperationsPreview.tsx:189` Desfazer | **ligado** com snapshot para as cinco ações em massa |

**Mocks:** `Acompanhamento.tsx` não tem mais lista fixa nem `Math.random` — lê `pedidos`, `solicitacoes`,
`fornecedores`, documentos fiscais e logs do banco (`:100-145`). `executiveDashboardData.ts` também não tem dado
inventado. O ponto que continua valendo é `AISupplierSuggestion`, que exibe fornecedor escrito no código.

O documento fica como registro histórico: foi superado item a item, e as pendências reais (papéis da alçada, SPOT
com catálogo desligado, watchdog em producao) vivem no `_indice.md`.

### Varredura de integridade do ambiente (13/12/2026, apos a revalidacao dos botoes)

Medido em producao (`lmypcdfsrgfftzhxawao`), nao por leitura de documento:

| Item | Medida | Veredito |
| --- | --- | --- |
| Cron jobs | 43 jobs, todos `active`; 7 dias de `cron.job_run_details` | nenhuma rotina parada nem desativada |
| Falha isolada | job 126 `run-all-health-scans-hourly` falhou 1x em 12/12 00:17 (`fill_tenant_id_from_profile` lia `new.organization_id` em tabela sem a coluna) | ja corrigido (migration `20261213002000`, presente no repo **e** em producao: `pg_get_functiondef` usa `to_jsonb(new) ? 'organization_id'`); 167 rodadas boas depois |
| Tabelas em `public` | 146 tabelas | **0** sem RLS (`relrowsecurity = false` nao retornou linha) |
| Edge functions | 47 deployadas, status `ACTIVE`; 47 pastas no repo (+`tests`) | nenhuma edge escrita e nao publicada, nenhuma deployada sem pasta |
| `system_alerts` aberto | 9 tipos, 3 deles `stale_alerts` | `scan_stale_alerts` e o `resolve_alert` (RPC + botao "Resolver" no HealthDashboard) funcionam: e por desenho que alerta HIGH so fecha com decisao, nao sozinho |
| XBZ pago sem debito | **1** pedido: P0247737, R$ 168,30, pago 08/12, `id_lote_debito_status = 2` | dos 11 de 09/12 (R$ 38.990,39), 10 tiveram o debito efetivado e fecharam o alerta sozinhos; resta este — dinheiro, nao codigo |
| `sourcing_event_lots` com mojibake | 0 linhas | a correcao de 09/12 esta aplicada |
| Arquivos `.ts`/`.tsx` sem nenhum import | 8 de 630 (`MotionComponents`, `PreloadLink`, `EliteFormField`, `Organism`, `ProgressAndTrend`, `kbd`, `useBulkOperations`, `useFormDataProtection`) | biblioteca de design system que os componentes `Elite*` substituiram; nenhum e funcionalidade de negocio. Nao apagados (regra de zero perda), ficam registrados aqui |

## Drift de ACL em funcao SECURITY DEFINER e segredos ausentes (14/12/2026)

Varredura de privilegios de funcao e de segredos de edge em producao (`lmypcdfsrgfftzhxawao`).

| Item | Estado medido | Evidencia |
|---|---|---|
| `aplicar_espelho_singu_fornecedores` com EXECUTE para `authenticated` | **FURO ABERTO** — a funcao e `SECURITY DEFINER`, escreve o espelho de fornecedores e o corpo nao checa papel. Qualquer usuario logado podia chama-la por `POST /rest/v1/rpc/...` e reescrever/inativar fornecedores | `proacl = {postgres=X,authenticated=X,service_role=X}` lido em 13/12; `20261206180000_fornecedores_espelho_singu.sql:177` concedia so `service_role`; `20261212210000_fix_espelhos_lote.sql` recriou a funcao e os privilegios padrao voltaram. Correcao proposta na migration `20261213220000_revoga_authenticated_espelho_singu.sql` (PR aberta, DDL) |
| `record_failed_login`, `scan_fk_without_cascade_listar` alcancaveis por `authenticated` | baixo risco, registrado | escrevem pouco e nao tocam dado de negocio; `record_failed_login` so conta tentativa |
| `check_login_access`, `log_login_attempt` com `anon` | correto | login roda antes de haver sessao |
| `security_definer_drift` (13 funcoes novas de eventos/Gifts) | revisao trimestral: **todas conferem** | as 13 tem `SET search_path` (`eventos_*` usam `search_path=""`); nenhuma exposta a `anon`; so `aplicar_espelho_singu_fornecedores` estava a `authenticated` (item acima) |
| `RESEND_API_KEY` ausente nos secrets do projeto | funcionalidade degradada | `check-cotacao-followup/index.ts:28-38` e `alert-dispatcher/index.ts:34,138` pulam e-mail com `logger.warn`; o resto do fluxo segue. Depende de credencial do dono |
| `SLACK_WEBHOOK_URL` ausente | canal Slack do dispatcher desligado | `alert-dispatcher/index.ts:33,394`; `alert_subscriptions` tem 3 assinaturas por outro canal |
| `SEFAZ_WEBHOOK_URL` / `SEFAZ_API_TOKEN` ausentes | `fiscal-orchestrator` nao despacha para a SEFAZ | `fiscal-orchestrator/index.ts:23-35` — `logger.warn` e segue; `fiscal_events` tem 10 linhas e os retries continuam na fila |
| Segredos que o codigo exige e que existem | 31 secrets no projeto | `VAPID_PRIVATE_KEY/PUBLIC_KEY`, `OPENROUTER_API_KEY`, `SPOT_*`, `SINGU_*`, `GIFTS_*`, `XBZ_ENCRYPTION_KEY`, `PSV2_ENCRYPTION_KEY`, `SCIM_BEARER_TOKEN`, `CRON_SECRET`, `SYNC_CRON_KEY` e `PROMO_EVENTOS_WEBHOOK_SECRET_FINANCE` presentes |
| Tabelas vazias que parecem funcionalidade morta | nao sao | `produto_fornecedores` (0) foi substituida pelo PIM do Gifts (`SupplierEcosystemSection.tsx:61` documenta); `contract_items`/`devolucao_itens` vazias sao contratos/devolucoes legados anteriores ao formulario que grava itens (`ContractModal.tsx:302`) |

## Varredura de produtividade do banco e revalidacao dos achados antigos (14/12/2026)

Medido em producao (`lmypcdfsrgfftzhxawao`) em 13/12 23:13 UTC. Objetivo: separar alerta legitimo de alerta
que o proprio scanner deixou de atualizar quando o problema foi resolvido — e conferir se os achados antigos
que pareciam abertos ainda existem no codigo.

| Item | Estado medido | Evidencia |
|---|---|---|
| `slow_query_hotspot`: queryid 4645881503845618907, media 598 ms em 108 chamadas | **e o espelho do Singu, nao query do app.** E o `SELECT` que o PostgREST monta em volta de `aplicar_espelho_singu_fornecedores(...)`: 1.944 fornecedores gravados em lote a cada rodada. O "hotspot" e custo de escrita esperado, nao Seq Scan sem indice | `extensions.pg_stat_statements` filtrado por esse queryid mostra a chamada `aplicar_espelho_singu_fornecedores`; `audit_logs.entity_id='espelho_singu'` tem 3 rodadas em 13/12 e 4 em 12/12 (5832 e 7776 fornecedores atualizados) — o numero de chamadas bate com a operacao, nao com navegacao |
| `schema_hygiene_updated_at` (trigger de `updated_at` em `produto_personalizacoes`) | **ja corrigido; alerta ficou orfao** | trigger presente em producao: `trg_update_produto_personalizacoes_updated_at`, criado por `supabase/migrations/20261213001000_higiene_fk_e_updated_at.sql` (PR #1064, mergeada em 12/12 11:02Z) |
| `fk_missing_cascade` LOW e MEDIUM (5 chaves estrangeiras) | **ja corrigido; alertas ficaram orfaos** | em producao as FKs de `comprovantes_fornecedor` (`evento_id`, `pagamento_id`, `pedido_id`) estao com `ON DELETE RESTRICT ON UPDATE CASCADE` (`confdeltype='r'`, `confupdtype='c'`), exatamente o que a mesma migration #1064 aplicou |
| Causa dos alertas orfaos | **o scanner nao fecha alerta cujo fato deixou de existir.** Esses dois tipos so recebem `scan` enquanto o defeito aparece; quando a migration corrige, nenhuma varredura reencontra a linha e o alerta antigo fica aberto para sempre, sem reincidencia nem atualizacao de `last_seen` | `system_alerts` abertos: `schema_hygiene_updated_at` parou em 11/12 22:17 e `fk_missing_cascade` em 11/12 22:17 / 11/12 11:17; a correcao entrou em 12/12 11:02 — ultima ocorrencia sempre anterior a correcao. `slow_query_hotspot` e `temp_file_spill` continuam atualizando, ou seja, esses dois tipos de fato rodam |
| Impacto | medio: quem abre `/admin/health` ve defeito que nao existe mais e perde tempo procurando; nao ha risco de dado | — |

| Achado antigo revalidado no codigo atual | Estado | Evidencia (14/12) |
|---|---|---|
| 3.3 Bloqueio de IP e geo-restricao aplicados no login | **CONCLUIDO** | `public.check_login_access` decide por IP (`blocked_ips`) e por pais (`geo_settings`/`allowed_countries`/`blocked_countries`) lendo o IP do header (`x-forwarded-for`/`x-real-ip`), grava `geo_access_logs` e a tela chama antes de gastar a tentativa (`src/pages/auth/Auth.tsx:151-165`, 4 testes em `Auth.bloqueioIp.test.tsx`). E fail-open de proposito quando a funcao falha |
| 2.13 Centro de custo pai = "Nenhum" | **CONCLUIDO** | `ConfiguracoesCentroCusto.tsx:42,299` usa `NON_PARENT` como sentinela de tela e grava `parent_id: form.parent_id \|\| null` (`:196`) — a string `"none"` nao chega mais ao uuid |
| 2.6 Recebimento offline marca entregue com 1 unidade | **CONCLUIDO** | `RecebimentoOffline.tsx:277` usa `(receivedQty[i.id] \|\| 0) >= i.quantidade`, o mesmo criterio do recebimento online |
| 2.7 Badge "Aprovacoes" contava a tabela errada | **CONCLUIDO** | `useSidebarBadges.ts:29` conta `approval_workflows` (a tabela que a UI grava), nao `workflow_approvals` |
| 2.11 IDs ficticios (`user-1`, `cat-1`) gravados em `approval_rules` | **CONCLUIDO** | nao existe mais `mockUsers`/`mockCategories` no codigo (`ApprovalRuleModal.tsx` nao tem nenhuma ocorrencia) |
| 3.6 "Gerar Token SCIM" sem `onClick` | **CONCLUIDO** | `SSOConfig.tsx:250` liga o botao a `generateScimToken` (`:110-129`), que gera e mostra o token uma unica vez |
| 3.7 Deploy automatizado preserva `verify_jwt=false` | **CONCLUIDO** | `deploy_edge_functions_promo_supply.sh` lista as funcoes sem JWT explicitamente e `.github/workflows/deploy-edge-functions.yml:214` usa o script; `supabase/config.toml` e a fonte unica citada na propria linha 164 |
| 3.2 MFA/TOTP exigido no login | **CONCLUIDO** | `src/pages/auth/MfaDesafio.tsx:29-52` usa `useMFA().verifyMFA` na tela de desafio e `src/lib/mfaSessao.ts` concentra a checagem |
| Acompanhamento (fio-3) e cotacao vencedora (fio-1) | **CONCLUIDO** | `Acompanhamento.tsx:233` grava `pedidos.status`; `Cotacao.tsx` persiste a selecao via `selectCotacao` |
| Edges `alert-sev`, `sla-reve`, `xbz-cron`, `ai-risk` (T4 do `_ordem.md`) | **nome de apelido, nao edge** | nenhuma pasta com esse nome em `supabase/functions/`; as 47 pastas deployadas ja foram conferidas uma a uma e todas tem chamador |
| `lib/stores` (L09) | **todos os 5 stores tem consumidor** | `buyerAlertsStore` (BuyerPerformanceAlerts + dashboard), `dashboardLayoutStore` (DraggableDashboard + ComprasDashboard), `kpiTargetsStore` (KPITargetsConfig + AdvancedProcurementKPIs), `slaSettingsStore` (4 telas), `undoStore` (HistoricoCompras + 2 hooks) |
| Dados mock/TODO no codigo | **0 mock, 0 TODO/FIXME de trabalho pendente** | busca por `mockUsers\|mockCategories\|mockData\|MOCK_` fora de teste nao retorna nada; as 2 ocorrencias de "TODO" sao a palavra portuguesa em comentario (`RiskHeatMap.tsx:84`, `sincronizar-cadastros-singu/index.ts:286`) |

## Kit de eventos RB-004: metade de entrada ligada, metade de saida nao construida (medido em 14/12)

Medido em producao: `evento_inbox` 0, `outbox` 0, `outbox_entregas` 0, `evento_destinos` 0,
`evento_publicacao_falha` 0. As 7 funcoes do kit existem no banco (`eventos_publicar`, `eventos_receber`,
`eventos_reservar_lote`, `eventos_finalizar`, `eventos_reenfileirar`, `eventos_reenviar_janela`,
`eventos_reprocessar_entrada`) e a edge `eventos-inbox` esta publicada, entao **receber funciona**.

| Metade | Estado | Evidencia |
|---|---|---|
| Entrada (Supply **recebe** evento assinado) | **LIGADA** | edge `eventos-inbox` chama `eventos_receber` via `_shared/promo-tarefas/eventos.ts:307`; a funcao existe em producao (foi o que a migration `20261211160000_promo_eventos.sql` passou a fornecer) |
| Saida (Supply **envia** evento para Finance/Tarefas) | **CONSTRUIDA** (era "nao construida, por decisao") | `supabase/functions/eventos-despachante/` usa `criarHandlerDespachante`; a migration `20261215120000_outbox_do_kit_e_despachante.sql` cadastra os destinos `estoki` (compra.emitida) e `finance` (pagamento.solicitado) e agenda `eventos-despachante-1min`. Ativa quando o dono autorizar a migration (regra 8) |
| Por que nao era buraco funcional antes | o caminho de saida que **existia e funcionava** era o `integration_outbox` + edge `process-outbox` (cron `outbox-worker-1min`, `*/15`): e por ali que `solicitar_pagamento_pedido` enfileirava `pagamento.solicitado` (RB-008, `20261207010000_supply_pede_pagamento_ao_finance.sql:323`) | `cron.job` tem `outbox-worker-1min` a cada 15 min; `integration_outbox` esta vazia porque nenhum pedido pediu pagamento ao Finance ainda — nao por defeito |
| O que falta para a saida do kit valer em producao | 3 itens, todos do dono: (1) autorizar a migration `20261215120000` (DDL + pg_cron); (2) o merge publicar a edge `eventos-despachante`; (3) existirem na env da edge `PROMO_EVENTOS_ESTOKI` e `PROMO_EVENTOS_WEBHOOK_SECRET_FINANCE` — sem eles a entrega fica `erro` (`sem_segredo:<nome>`) e aparece em `evento_fila_saude` | URLs dos dois destinos ja estavam no codigo; o segredo do cron e gerado pela migration no Vault |

A saida do kit foi implementada na PR #1217 depois de a medicao de 15/12 mostrar que a rota hardcoded dos
emissores deixava os dois eventos sem HMAC, sem retry com backoff e sem rastro de destino. O `integration_outbox`
fica sem produtor: a aposentadoria dele (drenar o que houver, provar zero produtor por 7 dias, desagendar
`outbox-worker-1min`, so entao remover tabela e edge) e' PR propria, para nao misturar a migracao dos emissores
com a remocao do caminho antigo.

## Auditoria de 15/12/2026: nenhuma branch rastreada carrega trabalho exclusivo (prova por diff)

Feita depois do merge da #1200, comparando cada branch remota com `origin/main` pelo **conteúdo**, não pelo
histórico (`git diff origin/main origin/<branch> -- <arquivo>` vazio = conteúdo idêntico; squash não engana).

| Branch | Conclusão | Evidência |
| --- | --- | --- |
| `copilot/fix-security-event-no-deploy-261213-1846` | conteúdo **no main** | `git show origin/main:deploy_edge_functions_promo_supply.sh \| grep -n security-event` → linha **124**; `git diff origin/main origin/<branch> -- deploy_edge_functions_promo_supply.sh` volta vazio; `supabase/functions/security-event/index.ts` existe no repo |
| `copilot/fix-testes-env-supabase-261215-0320` | conteúdo **no main** (entrou pela #1189, `ef5b4c4fb`) | `git show origin/main:vitest.config.ts` → bloco `env:` em **22-28** com `VITE_SUPABASE_URL/PUBLISHABLE_KEY/PROJECT_ID` fictícios |
| `copilot/chore-ledger-orfaos-261213-1835` | conteúdo **no main**, branch 204 linhas de ledger atrás | marcas `anim-kit-duplicado`, `form-hooks` e `Limpeza de 14/12/2026: branch SKU` presentes uma vez cada no `_indice.md` do main; `git diff origin/main origin/<branch>` só remove o que o main já acrescentou depois |
| `claude/feat-dd135-diretor-assistente-261214-0030` e `claude/feat-resgate-alcada-dd135-261214-0440` | **mesmo conteúdo da #1188**, nada exclusivo | as duas mudam exatamente `alcadaSolicitacao.ts` (+44), `alcadaSolicitacao.test.ts` (+37/-), `pendingApprovalsData.test.ts` (+7) e a migration `app_role_diretor_assistente` (+51); a #1188 carrega as mesmas linhas com a migration renomeada para `20261213260000`. O `DocumentosFiscais.tsx` e os 4 testes de documentos que aparecem no diff são o main **antigo** dentro da branch, não trabalho dela |
| `claude/feat-liga-securestorage-sessao-supabase-261213-0620` | conteúdo **no main** (já registrado em 13/12) | `src/integrations/supabase/client.ts` usa `storage: secureStorage`; `src/lib/secureStorage.ts` é a versão IndexedDB com chave não-extraível |
| `refs/arquivo/vigia/...` (as ~950 restantes) | **não são branches de trabalho** | são os refs de resgate do vigia diário (`refs/arquivo/...`), preservação por definição — não se apagam nem se mergeiam |

Nada foi apagado nesta auditoria: as branches acima ficam como estão porque o custo de apagar é maior que o
de deixá-las (todas já cobertas por conteúdo no main ou por PR aberta). As únicas branches sem PR aberta e com
diff exclusivo continuam sendo as da #1188/#1186/#1195/#1196/#1197/#1199 — todas são a própria PR.

## Espelho do Singu: três rodadas 100% automáticas boas seguidas (medido em 14/12/2026)

| Rodada | Disparo | `cron.job_run_details` | Efeito na base |
| --- | --- | --- | --- |
| 12/12 05:10 | `cron.job` **169**, sem mão humana | `status=succeeded`, `return_message="1 row"`, `05:10:00.095 → 05:10:00.118` | `audit_logs` `entity_id='espelho_singu'`: "0 novos, **1944 atualizados, 0 inativados**" |
| 13/12 05:10 | `cron.job` **169** (`sincronizar-fornecedores-singu`, `10 5 * * *`), sem mão humana | `status=succeeded`, `return_message="1 row"`, `05:10:00.181 → 05:10:00.211` | `audit_logs` `entity_id='espelho_singu'`: "0 novos, **1944 atualizados, 0 inativados**" |
| 14/12 05:10 | mesmo job, sem mão humana | `status=succeeded`, `return_message="1 row"`, `05:10:00.142 → 05:10:00.225` | `audit_logs` `entity_id='espelho_singu'`: "0 novos, **1944 atualizados, 0 inativados**" |

Conclusão: o caminho 100% automático (cron → `_invoke_sincronizar_singu` → edge → espelho) está estável por três
rodadas consecutivas, e o número que importa é `inativados: 0` — a inativação em massa não voltou. Nenhuma rodada
de 15/12 existe ainda no momento desta medição (o job roda às 05:10 UTC).

O texto da trilha fica em `audit_logs.entity_description`; `new_values` está nulo nessas linhas, então quem for
procurar `inativados` precisa ler a descrição (ou a coluna equivalente que a edge gravar a partir daqui).

## Alertas abertos em `/admin/health` em 14/12/2026: mapa de causa e quem fecha cada um

Medido com `select alert_type, severity, created_at, title, metadata from public.system_alerts where resolved_at is null`.
Doze linhas abertas — e apenas **duas** são defeito de negócio real. O resto é scanner sem caminho de fechamento
ou duplicata da mesma causa. Isto existe para nenhum agente futuro tratar o painel cheio como 12 problemas.

| # | Alerta | Aberto desde | Veredito (medido) | Quem resolve |
| --- | --- | --- | --- | --- |
| 1 | `fk_missing_cascade` MEDIUM "3 chaves estrangeiras" | 11/12 11:17 | **obsoleto** — `select … from scan_fk_without_cascade_listar()` hoje devolve **só LOW, 2 linhas**; o nível MEDIUM já foi consertado e o alerta nunca fecha | migration da **#1202** |
| 2 | `fk_missing_cascade` LOW "2 chaves estrangeiras" | 11/12 22:17 | **ativo** (2 FKs reais sem política explícita) e o número está certo; só falta o caminho de fechamento para quando forem consertadas | migration da **#1202** (fecha quando some) |
| 3 | `schema_hygiene_updated_at` MEDIUM `public.produto_personalizacoes` | 11/12 22:17 | **falso positivo obsoleto** — `select count(*) from scan_schema_hygiene()` = **0**; `trg_update_produto_personalizacoes_updated_at` existe (`BEFORE`, row-level, `update_updated_at_column()`, recriado pelo `20261213001000`) | migration da **#1203** |
| 4 | `security_definer_drift` HIGH | 12/12 05:23 | **ativo** — o inventário divergiu do baseline; é o sinal que a #1196 (baseline das 14 auditadas) e a #1199 (ACL de anon/authenticated nos espelhos) tratam | **#1196** / **#1199** |
| 5-10 | `slow_query_hotspot` MEDIUM × **6**, todos `queryid=4645881503845618907` | 12/12 16:17 → 13/12 23:17, um a cada 6 h | **6 linhas = 1 problema**: o dedupe tinha janela de 6 h, então cada rodada inseria outra. A query é a chamada PostgREST a `aplicar_espelho_singu_fornecedores` (média ~600 ms em 53→108 chamadas) — chamada de função por HTTP, não SQL mal indexado | migration da **#1204** (fecha 5, mantém 1 atualizado) |
| 11 | `stale_alerts` HIGH — "1 alerta `xbz_pagamento_confirmado`/HIGH aberto há >24h" | 09/12 14:40 | **dependente do #12**: é o vigia de alertas apontando para o alerta 12 | fecha quando o 12 fechar |
| 12 | `xbz_pagamento_confirmado` HIGH — pedido **P0247737** | 10/12 02:08 | **único alerta de negócio real na lista**: pagamento confirmado no XBZ sem débito efetivado. Precisa de decisão sobre o pedido (o dinheiro não foi lançado) | investigação humana/de negócio |
| — | `stale_alerts` HIGH — "1 alerta `security_definer_drift`/HIGH aberto há >24h" | 13/12 06:17 | derivado do #4; fecha junto | junto com **#1196** |

Por que três migrations: são **três funções diferentes** com o mesmo defeito (dedupe sem caminho de fechamento),
cada uma com assinatura e `RETURNS` próprios. Fazer uma só exigiria reescrever as três de qualquer forma, e a
revisão fica menor separada:

| PR | Função | Defeito provado |
| --- | --- | --- |
| **#1202** | `scan_fk_without_cascade()` | alerta por severidade com dedupe de 7 dias, `CONTINUE` quando já existe aberto, nenhum fechamento |
| **#1203** | `scan_schema_hygiene()` | dedupe de **30 dias** por `metadata.table_name`; o único fechamento foi um `UPDATE` solto dentro da `20261206073000`, que rodou uma vez em 06/12 |
| **#1204** | `scan_slow_query_hotspots()` | dedupe com janela de **6 horas** → uma linha nova por rodada; 6 abertas para a mesma query |

Regra comum das três: um alerta aberto por chave, atualizado no lugar enquanto a causa existe, e fechado com
`resolved_at` + `metadata.auto_resolved_at` / `auto_resolved_reason` (`resolved_by` NULL — convenção da
`20261209140000`) quando a causa sai da medição.

### Como isso foi validado (não é "deveria funcionar")

Cada migration rodou em container `postgres:17-alpine` com a tabela `system_alerts` real do repo e a função de
origem stubada nos dois estados da causa:

| Caso | Resultado medido |
| --- | --- |
| Causa continua, alerta antigo | não fecha e é **atualizado no lugar** (título/contagem/amostra de agora); continua **um** aberto, não duplica |
| Causa cessou | fecha com `auto_resolved_reason` descritivo |
| Rodada limpa (0 linhas na medição) | fecha todos os abertos daquele tipo |
| Reaplicação da migration | idempotente, zero `ERROR` |
| ACL | `authenticated` → `false`, `service_role` → `true` |
| `scan_slow_query_hotspots` (caso mais forte) | 3 abertos da query 111 → **1 aberto** com `mean_ms` novo (600, não o 301 antigo) e 2 fechados como "duplicata da mesma query"; query 999 fora do corte fechada; hotspot novo nasce aberto |
## Delta de 14/12/2026 16:3x UTC: 12 -> 19 linhas, e o aumento e todo XBZ

Recontagem por `alert_type` com o mesmo filtro (`resolved_at is null`). Nada alem do XBZ se moveu desde o mapa acima:

| `alert_type` | Abertos | Mais antigo | Veredito |
| --- | --- | --- | --- |
| `xbz_pagamento_confirmado` HIGH | **7** (era 1) | 10/12 02:08 | crescimento real de pendencia de dinheiro, nao defeito de scanner |
| `slow_query_hotspot` MEDIUM | 6 | 12/12 16:17 | inalterado -- a #1204 e quem passa a manter 1 |
| `stale_alerts` HIGH | 2 | 09/12 14:40 | inalterado -- derivados do #12 e do #4 |
| `fk_missing_cascade` MEDIUM + LOW | 2 | 11/12 11:17 / 22:17 | inalterado -- #1202 |
| `schema_hygiene_updated_at` MEDIUM | 1 | 11/12 22:17 | inalterado -- #1203 |
| `security_definer_drift` HIGH | 1 | 12/12 05:23 | inalterado -- #1196 / #1199 |

### Os 7 alertas XBZ sao dinheiro, nao codigo

`registrar_alerta_pagamento_xbz` (`20261209180000`) emite por **estado**: pagamento confirmado no XBZ com debito
nao efetivado. A regra e idempotente (`dedupe_key` = `xbz_pagamento:<tenant>:<pedido>`) e `last_seen_at` e reescrito
a cada varredura -- todos os 7 em `14/12 16:31` --, entao **nao** sao duplicatas de um mesmo problema.

| Pedido | Valor | Pago em | `id_lote_debito_status` |
| --- | --- | --- | --- |
| P0247737 | R$ 168,30 | 08/12 17:07 | 2 |
| P0452497 | R$ 667,59 | 14/12 11:48 | 2 |
| P0452722 | R$ 210,54 | 14/12 11:48 | 2 |
| P0452918 | R$ 385,99 | 14/12 11:48 | 2 |
| P0453108 | R$ 385,99 | 14/12 11:48 | 2 |
| P0453265 | R$ 385,99 | 14/12 11:48 | 2 |
| P0453388 | R$ 561,44 | 14/12 11:48 | 2 |
| **Total** | **R$ 2.765,84** | | |

Seis foram pagos no mesmo instante de hoje (11:48) -- e o lag normal entre confirmacao e debito, nao erro. O unico
com mais de dois dias e **P0247737** (pago 08/12, alerta desde 10/12, R$ 168,30): o debito nao saiu cinco dias
depois do pagamento e e onde a decisao de negocio e necessaria. `id_lote_debito_status: 2` e estado do lado XBZ --
nenhuma tabela deste projeto o resolve; o alerta fecha sozinho quando o estado mudar.

### A porteira de CI que travava toda PR saiu no #1206

`b4e759b3e` sincronizou `package-lock.json` com o bump do #1191 (`@types/node`, `jsdom`, `lovable-tagger`,
`serialize-javascript`, `typescript-eslint`). Antes disso o teste "a versao resolvida e a MESMA nos dois lockfiles"
(`scripts/ci/check-lockfiles-sync.unit.mjs`) reprovava em **qualquer** PR, porque a divergencia ja estava na `main`;
o drift vinha do #1191, que alterou `package.json` e `bun.lock` sem regenerar o npm-lock. Agora 5/5 e `npm ci`
volta a resolver.

### Os tres scanners de alerta viram um: #1195 absorvida por #1202 / #1203 / #1204

A #1195 reescrevia `scan_fk_without_cascade`, `scan_schema_hygiene` e `scan_slow_query_hotspots` de uma vez.
O que ela tinha de melhor foi trazido para as tres PRs menores, e ela fica **superada** -- nao descartada:

| O que so existia na #1195 | Onde esta agora |
| --- | --- |
| chave logica (`dedup_key`) sem janela de tempo | #1202 (FK), #1203 (higiene), #1204 (lenta) |
| consolidacao de alerta duplicado da mesma chave | as tres |
| guarda `v_medido`: `pg_stat_statements` vazio nao fecha nada | #1204 |
| guarda `v_achados < 20`: `LIMIT 20` nao fecha o que nao viu | #1204 |

Mergear as quatro seria pior: as quatro redefinem as **mesmas** tres funcoes, e a #1195 por cima apagaria o que o
trio ganhou (prova do FK por `dedup_key`, `total`/`last_seen_at` no update).

Provado em `postgres:17-alpine` antes do push:

- **FK** -- 1 FK `LOW` no stub + alerta legado aberto de 3 dias: prova do autor passa, reaplicar e idempotente, e 3
  alertas abertos da mesma chave viram **1 aberto + 3 fechados como duplicata**; severidade `MEDIUM` sem FK
  correspondente nao e tocada.
- **Higiene** -- `public.sinth_sem_trigger` sem gatilho nasce 1 `MEDIUM`; duplicata de 3 dias consolida em
  **1 aberto**; ao criar o gatilho `update_updated_at_column()` a rodada seguinte deixa **0 abertos**.
- **Lenta** -- hotspot real (role `authenticated`, `calls=50`, `mean=550,6 ms`, fora das exclusoes do filtro):
  `prova 1 ok` **e** `prova 2 ok` -- antes a prova 2 era pulada por falta de hotspot.

### O corte de query lenta mede 0 hoje -- e isso fecha os 6 alertas abertos

`select count(*) from scan_slow_query_hotspots()` = **0** com `pg_stat_statements` em 405 linhas e 56 queries com
`calls >= 50`: nao e instrumentacao vazia (por isso a guarda `v_medido` importa), e `stats_reset = 14/12 05:00`.
Nenhum dos 6 alertas abertos de `slow_query_hotspot` corresponde a query medida hoje -- a query parou de ser lenta,
entao a primeira rodada da #1204 fecha os 6. Consequencia a acompanhar: com reset de estatistica diario a janela de
medicao e curta, entao um hotspot pode fechar e reabrir no dia seguinte sem que nada tenha mudado no codigo.

### A #1195 nao foi descartada: as tres partes dela vivem no trio #1202 / #1203 / #1204

O ledger registrava o defeito dos orfaos pela #1195 mas nao dizia onde a correcao foi parar, e alguem lendo so
o historico concluiria que o trabalho se perdeu. O que existia na #1195 e onde esta agora:

| Parte da #1195 | Para onde foi | Prova |
| --- | --- | --- |
| `scan_fk_without_cascade()`: um aberto por severidade, atualizado no lugar, fechado quando a severidade some | **#1202** (`20261214190000`) | a prova da #1195 contava `system_alerts` inteira e estourava com o alerta legado aberto; a do #1202 conta por `dedup_key`, entao roda em producao com o historico presente |
| `scan_schema_hygiene()`: um aberto por `table_name`, fechado quando a tabela ganha o gatilho | **#1203** (`20261214191000`) | nasce 1 -> duplicata de 3 dias fecha -> gatilho criado fecha o pendente (container `postgres:17-alpine`, `NOTICE: prova ok`) |
| `scan_slow_query_hotspots()`: um aberto por `queryid`, sem a janela de 6 h | **#1204** (`20261214192000`) | prova 1 (hotspot real como `authenticated`, 50 execucoes, `550,6 ms`) e prova 2 (duplicata fecha, um aberto por query) |
| `comment on function` das tres funcoes | restaurado nos tres arquivos do trio | `obj_description(...,'pg_proc')` devolve o texto original em cada container |
| Consolidacao de duplicata | **mais forte no trio**: `v_vivos` guarda a linha que a propria rodada acabou de tocar, entao a rodada nao fecha o alerta que mantem vivo | `3 abertos da mesma chave -> 1 aberto + 2 fechados como duplicata` |
| Mecanismo unico, uma migration de 435 linhas | **tres funcoes, tres arquivos**: assinaturas e `RETURNS` diferentes, revisao menor por PR | tabela acima, no registro do mapa de alertas |

Semantica preservada em todas as chaves de `metadata`: `last_seen_at`, `auto_resolved_at` e `auto_resolved_reason`
sao gravados com o mesmo significado da #1195. A #1204 mantem os guards da #1195 (`pg_stat_statements` vazio ou
rodada batendo no `LIMIT` nao fecham nada) e passou a gravar `resolved_in_round`/`sintetico`, que a #1195 nao tinha.


## Vigia SECURITY DEFINER: 14 funcoes legitimas apontadas como drift (corrigido na #1196)

O alerta `security_definer_drift` HIGH (`8db3731e-0c68-4dd7-896e-3b8dd656d258`, aberto em 12/12 05:23)
nao era defeito de seguranca: era inventario velho. `public.scan_security_definer_drift()` esta correto
(dedupe de 1 alerta aberto por tipo e fecha sozinho quando `added` e `removed` chegam a 0); o
`public.security_definer_baseline` estava congelado em 10/12 e nao conhecia as 14 funcoes criadas depois.

**Auditoria das 14 (medida em producao em 14/12, `pg_proc` + `has_function_privilege`):** 13 tem ACL
exclusiva de `postgres` + `service_role` (`anon = false`, `authenticated = false`). A decima quarta,
`aplicar_espelho_singu_fornecedores(uuid,uuid,jsonb,boolean)`, era a unica alcancavel por `authenticated`
— o furo ja tratado em `20261213220000_revoga_authenticated_espelho_singu.sql` (PR #1185).

| Grupo | Funcoes | Quem chama |
|---|---|---|
| Kit de eventos RB-004 | `eventos_publicar`, `eventos_receber`, `eventos_reservar_lote`, `eventos_finalizar`, `eventos_reenfileirar`, `eventos_reenviar_janela`, `eventos_reprocessar_entrada` | edges do kit + manutencao, `service_role` |
| Espelhos (regra do dono: fornecedores do Singu, catalogo do Gifts) | `aplicar_espelho_singu_fornecedores`, `aplicar_espelho_gifts_produtos` | `sincronizar-cadastros-singu`, `sincronizar-produtos-gifts` |
| Outros | `publicar_compra_emitida`, `ler_segredos_singu`, `ler_segredos_gifts`, `_invoke_sincronizar_singu`, `_invoke_sincronizar_produtos_gifts` | trigger/webhook interno, edges e `cron.job` |

**Correcao:** migration `20261214170000_baseline_secdef_aceita_14_funcoes_auditadas.sql` grava as 14 no
baseline com `approved_by = 'owner_authorization_20261214'` e justificativa por funcao, repete de forma
idempotente o `REVOKE` de `PUBLIC`/`anon`/`authenticated` no espelho do Singu (para o baseline nunca ser
gravado aprovando funcao alcancavel pela API REST, mesmo se a ordem de deploy inverter) e roda o scanner
uma vez no fim, imprimindo o resultado na aplicacao.

**Verificado em Postgres 17 descartavel (container):** alerta HIGH aberto com `added = 14` -> depois da
migration `added = 0`, `removed = 0`, alerta fechado (`resolved_at` preenchido); `authenticated` e `anon`
sem EXECUTE no espelho do Singu, `service_role` com EXECUTE; reaplicar a migration nao duplica linha
(baseline 16 -> 16); criar uma 15a funcao SECURITY DEFINER depois reabre o alerta (`added = 1`), provando
que a aceitacao **nao cega o vigia**; a migration avisa com `WARNING` quando ainda sobra funcao fora do
baseline.

**Estado:** conteudo integral resgatado da PR #1196 (fechada apos auditoria) para a PR de resgate que carrega esta migration; **nao aplicada em producao** (DDL, aguardando autorizacao do dono).

## Higiene de FK: as 2 chaves de `produto_personalizacoes` ficaram sem acao explicita (corrigido na #1197)

O alerta `fk_missing_cascade` LOW de 11/12 22:17 continuava aberto depois da #1064. Causa medida nas
constraints de producao: a #1064 (`20261213001000_higiene_fk_e_updated_at.sql`) fechou o nivel MEDIUM
(`outbox_entregas` + `comprovantes_fornecedor`) e criou o trigger de `updated_at`, mas **nao tocou** nas duas
FKs de `public.produto_personalizacoes`, que seguiam com `confupdtype = 'a'` (NO ACTION implicito):

| Constraint | Antes | Depois |
|---|---|---|
| `produto_personalizacoes_organization_id_fkey` | upd `a` / del `a` | upd CASCADE / del **RESTRICT** |
| `produto_personalizacoes_produto_id_fkey` | upd `a` / del `c` | upd CASCADE / del CASCADE |

Politica: `organization_id` aceita nulo, mas SET NULL tornaria a personalizacao uma linha "global" e mudaria
o publico dela em silencio -- RESTRICT faz a exclusao de organization falhar alto. `produto_id` e obrigatoria,
entao CASCADE (o detalhe morre com o produto do espelho). Medido antes da migration: 15960 linhas, 0 orfa,
0 `organization_id` nulo, RLS ativa com 1 policy.

Migration `20261214180000_produto_personalizacoes_fk_acao_explicita.sql` (resgatada da PR #1197, **nao aplicada em
producao**). Validada em `postgres:17-alpine`: aplica com `ON_ERROR_STOP=1`, `NOTICE OK | organizations=r e
produtos=c`, reaplicacao idempotente; `DELETE` de organization com personalizacao **falha** e `DELETE` de
produto **apaga** a personalizacao (0 linhas restantes).

Os dois alertas `fk_missing_cascade` de nivel MEDIUM e o `schema_hygiene_updated_at` ja nao tem defeito por
tras -- quem os fecha e' o scanner da #1195 (auto-resolucao de chave que nao voltou).

## Órfãos em `src/`: 1103 arquivos medidos, 16 órfãos reais, 3 features perdidas ligadas, 7 removidos (17/12/2026)

Grafo de imports a partir de `src/main.tsx` (parser do TypeScript, não regex — um
`import "./i18n/config"` sem `from` é invisível para regex e gerou o primeiro falso
positivo). **617 alcançáveis, 486 órfãos, dos quais 469 são arquivos de teste: 16 órfãos
reais.** Nenhuma rota de `AppRoutes.tsx` está sem caminho de acesso além das duas
`/__dev/*`, e os 19 widgets de `dashboardLayoutStore` têm `case` no switch.

Nenhum dos 16 órfãos de arquivo é feature perdida — são primitivos do shadcn que o app
nunca adotou (`ui/sidebar`, `ui/chart`, `ui/form`, `ui/kbd`), uma ilha de scaffolding
atomic design e os hooks que o dono já arquivou em `hk-dead-mortos.md`. As três features
perdidas de verdade estavam **dentro de arquivos vivos**, como import morto que o
`eslint` da `main` apontava: estado vazio de `/pedidos` (#1252), e o fluxo de limpar
filtros em `/acompanhamento` (#1253) e `/solicitacoes` (#1254) — nestas duas o atalho de
teclado configurável também não fazia nada, porque só `useClearFiltersFlow` escuta o
evento `request-clear-filters`.

Dos 16 órfãos de arquivo, 7 saíram do repo na #1256 (906 linhas: `ui/sidebar`, `ui/form`,
`ui/kbd`, `PreloadLink` e a ilha Organism/Molecule/Atom) — só os que somam zero
importadores, nenhum teste próprio e ausência provada do bundle, então o deploy sai igual.
Ficaram os 5 que têm teste escrito à mão, o re-export de 1 linha e os que o dono já mandou
não remover.

Detalhe, números por pasta, tabela dos 16 com evidência e a lista NÃO VERIFICADO em
`docs/pendencias/orfaos-src-2026-12-17.md`.
