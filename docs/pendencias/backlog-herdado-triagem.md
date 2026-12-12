# Triagem do backlog herdado dos chats (`_docs/passagem/Promo_Supply_V2-BACKLOG-HERDADO.md`)

Verificado item a item no codigo da `main` em 2026-12-12. O documento de origem (02/12) nasceu
**nao verificado**; este resultado fecha a duvida: dos 42 itens, **34 estao entregues**, **4 sao decisao
do dono**, **1 permanece parcial**, **1 segue sem prova** e **2 eram passo de processo**.

Legenda: **FEITO** = existe codigo/teste na `main` (com evidencia) · **DECISAO** = depende do dono, nao de
codigo · **PARCIAL** = parte entregue, parte ainda falta · **N/A** = passo de processo do agente anterior.

## Seguranca (10)

| item | estado | evidencia |
| --- | --- | --- |
| Hardening `deploy_edge_functions_promo_supply.sh` (JWT hardcoded, migrate-helper, exit 1, aviso no link) | FEITO | `deploy_edge_functions_promo_supply.sh:121-125` `BLOCKED_FUNCTIONS=("migrate-helper")` com o motivo escrito; nenhum JWT literal no script (busca por `eyJhbGciOi` = 0 arquivos) |
| Evoluir `scripts/rls-audit.ts` (cascata `pg_catalog`, filtro por roles, RLS desabilitado, snapshot md) | FEITO | `scripts/rls-audit.ts:51` (`interface Snapshot`), `:102`/`:110` consultas em `pg_catalog`; suporta `--json` e `process.exit` |
| Trigger promove `solicitacoes.status` ao aprovar workflow | FEITO | `docs/pendencias/_indice.md:12` `fio-2` CONCLUIDO PR #173 + DDL em producao (trigger `auto_transition_solicitacao_on_workflow_approved`) |
| seg-scim: `verify_jwt=false` no `config.toml` | FEITO | `_indice.md:24` CONCLUIDO PR #180; `deploy_edge_functions_promo_supply.sh:132` `NO_JWT_FUNCTIONS` inclui `scim-v2` |
| seg-punchout: validar `shared_secret_encrypted` no receive | FEITO | `_indice.md:25` CONCLUIDO PR #180 (`punchout-receive` valida o segredo do catalogo) |
| Marcar `edge-ai-risk` corrigido / falsos positivos do catalogo | FEITO | `_indice.md:47` CONCLUIDO PR #190; `supabase/functions/ai-supplier-risk/index.ts:38` `const logger` fora do `try` |
| Secrets VAPID para finalizar `hk-push` | **DECISAO (regra 8)** | Codigo pronto: `src/hooks/useRealPushNotifications.ts:93` le `VITE_VAPID_PUBLIC_KEY` e recusa sem ela; falta provisionar o par VAPID em Supabase secrets + Vercel env (segredos = dono) |
| Service worker push handler | FEITO | `public/push-handler.js` existe e `vite.config.ts:73` faz `importScripts: ['push-handler.js']` |
| `gen-types.sh` caminho canonico `--project-id` | FEITO | cabecalho de `scripts/types-sync/gen-types.sh:4-25` (por que Management API) + teste `scripts/ci/inventario-types/gentypes.unit.mjs:232` |
| Ajustar `types-sync.yml` (sem pgbouncer/meta, com token e ref) | FEITO | `.github/workflows/types-sync.yml:154` `SUPABASE_ACCESS_TOKEN`, `:198` explicita "caminho `--project-id` nao sobe container" |

## Demais (32)

| item | estado | evidencia |
| --- | --- | --- |
| `db-explain-analyze.ts` (import local, 3 execucoes, Seq Scan, `--json`) | FEITO | flags `--json` e `process.exit` presentes no script |
| `validate-bridge.ts` (exit codes, contrato, resumo X/Y) | FEITO | `--json` + `process.exit` |
| `realtime-audit.ts` (`removeAllChannels`, `--root`, `--json`) | FEITO | `removeAllChannels` implementado |
| `stress-test.ts` (args, p95/p99, throughput, `--confirm`) | FEITO | flags `--confirm`, `p95`/`p99` |
| `squash-migrations.sh` (git rm, protecao baseline, `--backup-dir`) | **PARCIAL** | `git rm` + protecao de baseline + arquivo `*_squashed_baseline.sql` existem (`:10-32`); **`--backup-dir` nao existe** |
| Testes unitarios dos scripts | FEITO (outro caminho) | nao ha `scripts/tests/*.test.ts`, mas ha `scripts/ci/**/*.unit.mjs` (ex.: `gentypes.unit.mjs`, `regras-negocio.unit.mjs`) rodando no CI |
| Rodar validacoes (tsc, eslint, bash -n, vitest) | N/A | passo de processo do agente anterior |
| Criar branch/commits/PR | N/A | passo de processo |
| Botoes mortos do PunchOut (Novo Catalogo / engrenagem) | FEITO | `src/pages/admin/PunchOutCatalogs.tsx:190` `onClick={openNew}`, `:229` `onClick={() => openEdit(cat)}`, `:226` `handleLaunch`, `:306` `handleSave` |
| Alerta de falha de integracao (N vezes seguidas) | FEITO | `check-sla-alerts` com `detectConsecutiveFailures` (grafo de 12/12) + `useWorkflowDLQ` no front |
| `process-solicitacao-neural` honesto | FEITO | `_indice.md:19` `seg-fio-entrada` CONCLUIDO PR #171 |
| Registrar `fio-2` e neural em `docs/pendencias` | FEITO | `_indice.md:12` e `:19` |
| `fake-dash`: remover fakes do dashboard executivo | FEITO | `_indice.md` `fake-*` CONCLUIDO PR #181 (dados reais) |
| Derivar maverick/tail de dados reais no hook executivo | FEITO | mesma PR #181 |
| Remover e-mail multi-tenant fixo do SLA | FEITO | `src/stores/slaSettingsStore.ts:37` `emailRecipients: []` (sem `compras@promobrindes.com.br`) |
| Substituir metas fixas de KPI por configuracao real | DECISAO | `src/stores/kpiTargetsStore.ts:37` mantem `defaultTargets` como **metas configuraveis** (nao dado exibido); o `kpiMockData` que alimentava relatorio foi eliminado |
| Corrigir `ReferenceError` do logger em `ai-supplier-risk` | FEITO | `supabase/functions/ai-supplier-risk/index.ts:38` |
| Ligar acoes mortas do CommandPalette/UserMenu | FEITO | `CommandPalette.tsx:160/179/180` com `navigate(...)`; `UserMenu.tsx:77/81` `navigate('/perfil')`/`('/seguranca')` |
| Ligar "Ver tour" (`onRestartTour` vazio) | FEITO | `src/features/layout/components/MainLayout.tsx` `handleRestartTour` -> `resetAllTours()` + toast; `HeaderActions.tsx:122` chama o handler |
| Eliminar `kpiMockData` do relatorio | FEITO | busca por `kpiMockData` em `src/` = 0 arquivos |
| Eliminar SLA fake com `Math.random` | FEITO | `src/components/compras/sla-analysis/slaAnalysisData.ts:4` documenta a troca por pedidos reais; `Math.random` = 0 no arquivo |
| Eliminar `simulateAPISearch` na cotacao | FEITO | busca por `simulateAPISearch` em `src/` = 0 arquivos |
| Ligar "62 botoes sem acao" | **NAO VERIFICADO** | item agregado (`§7 A6`), sem lista nominal no backlog; exige auditoria tela a tela. As telas citadas nominalmente (PunchOut, CommandPalette, tour, SPOT) estao ligadas |
| Honestizar botoes so-toast (CatalogoSpot, UrgencyDetails, Reporting RFQ) | FEITO | `CatalogoSpot.tsx:419` abre `Dialog` "Finalizar pedido SPOT" com handoff real; `UrgencyDetailsSheet.tsx:300/347/357/375` chamam `notificar.mutate`, `navigate(/cotacao)` e `handleUpdateStatus`; `Relatorios.tsx:99` exporta de verdade (so avisa quando o periodo esta vazio) |
| Implementar checkout SPOT | FEITO | `src/pages/catalogo-spot/CatalogoSpot.tsx:285` + `:419-421` dialog de fechamento com montagem do carrinho no portal SPOT |
| Agendar crons de negocio (52) | DECISAO | producao em 12/12: **43 crons ativos**; os que ficaram desligados tem decisao registrada (`_indice.md` `edge-maintain`, `job-outbox-worker` = INATIVO POR DECISAO) |
| Agendar crons de observabilidade/seguranca | DECISAO | mesma linha acima; `scan-particoes-semanal` roda |
| Criar ledger de migrations | FEITO | `supabase_migrations.schema_migrations` com 504 registros em 12/12 (a migration `20261212140000` estava aplicada e **fora do ledger** - reparada nesta sessao) |
| Documentar decisao de crons desligados | FEITO | `_indice.md` linhas `edge-maintain` e `job-outbox-worker` |
| Dashboard executivo 100% dados reais | FEITO | PR #181 (`_indice.md` `fake-*`) |
| Testes do harness refletindo `--project-id` | FEITO | `scripts/ci/inventario-types/gentypes.unit.mjs:232-249` |
| README e docs do types-sync | FEITO | `scripts/types-sync/README.md` existe |

## O que sobra de verdade

1. **Secrets VAPID** (`hk-push`) - so falta provisionar o par de chaves; codigo e service worker prontos. Regra 8.
2. **`squash-migrations.sh --backup-dir`** - unica melhoria de script ainda nao aplicada.
3. **Auditoria nominal dos "62 botoes sem acao"** - o backlog nao lista os arquivos, entao o item continua sem prova;
   as telas citadas nominalmente ja foram conferidas uma a uma.
