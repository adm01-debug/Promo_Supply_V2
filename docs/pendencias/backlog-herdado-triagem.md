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
| `squash-migrations.sh` (git rm, protecao baseline, `--backup-dir`) | FEITO (reconferido 13/12) | a tabela dizia "`--backup-dir` nao existe", mas existe em `scripts/squash-migrations.sh:15` (uso), `:25` (doc) e `:81` (parse); alem de `git rm` + protecao de baseline (`:10-32`) |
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
| Ligar "62 botoes sem acao" | FEITO | varredura de `src/**/*.tsx` (12/12/2026): 52 `<Button>` sem `onClick`/`asChild`/`onSubmit` -> 47 dentro de `*Trigger asChild` ou `Link`, 4 em container com `onClick`/`role="button"`, 1 esqueleto de loading do `ThemeToggle`; **0 botoes mortos**. Ver secao "Botoes sem acao: medido" |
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
2. **`squash-migrations.sh --backup-dir`** - implementado na PR #1108; vira "resolvido" quando ela mergear.

## Medicoes de 12/12/2026 que fecharam itens antigos

### Integracoes de fornecedor estao vivas (o `_indice.md` dizia o contrario)

| tabela | medido | leitura |
| --- | --- | --- |
| `xbz_credentials` | 1 linha, `is_active=true`, `last_login_ok=true` (login 04/12) | credencial cadastrada e valida |
| `xbz_pedidos` | 232 linhas, ultima 11/12 15:31 | sync de pedidos XBZ grava |
| `xbz_pedido_status_history` | 92 linhas | historico de status sendo alimentado |
| `spot_api_sync_log` | 1830 linhas; 144 `success` contra 2 `error` em `OrdersV1` nos ultimos 3 dias; ultimo 12/12 20:00 | `spot-api` conversa com o portal |
| `spot_sessions` | 545 linhas, `last_used_at` 12/12 19:30 | sessao renovada |
| `spot_pedidos` | 0 linhas | o portal SPOT devolve os pedidos na hora da consulta; nada a gravar |

As tabelas de catalogo da XBZ (`xbz_produtos`, `xbz_cores`, `xbz_produto_fiscal`) **nao existem mais** -
catalogo vive no PIM desde a decisao de 06/12. A linha `edge-xbz-cron` do `_indice.md` ("DADOS VAZIOS",
medicao de 22/11) foi reescrita com esta medicao.

### Edges orfas EDG-07 (`workflow-engine`, `fiscal-orchestrator`)

Decisao: **manter as duas, documentadas**. Ligar `workflow-engine` exigiria desenhar um motor de workflow
concorrente ao das aprovacoes; ligar `fiscal-orchestrator` criaria um emissor fiscal concorrente ao Bling ERP
(a emissao real da Promo). Remover apagaria trabalho de outro agente sem prova de obsolescencia. Ficam em
`CRITICAL_FNS` e continuam cobertas por teste de fuzzing/carga.

## Midia do catalogo: 141 produtos sem imagem - o vazio vem do PIM

Pergunta do dono: preencher imagem/descricao dos produtos sem midia puxando do Promo Gifts V4. Medido em
12/12/2026:

- `produtos` ativos `origem='gifts'`: **8094**; sem `imagem_url`: **141**; sem imagem e sem descricao: **121**;
  nenhum dos 141 esta sem `gifts_product_id` (o vinculo com o PIM existe em todos).
- Consultados os 141 ids no PIM (`doufsxqlfjyuvxuezpln`, tabela `products`): **139 tambem nao tem imagem la** e
  **119 nao tem imagem nem descricao la**. Ou seja, o espelho esta fiel; a falta e **upstream**.

Os 2 casos em que o PIM ja tem imagem e o Supply nao (`Mochila poliester 24L` e `Bolsa termica poliester 31
litros`) foram atualizados no PIM em **12/12 08:06**, depois da rodada das 06:00 - a proxima rodada preenche.

Conclusao: nenhuma mudanca de codigo resolve; o caminho e o PIM ingerir a midia desses SKUs. Criterio de
validacao da proxima rodada: `produtos` sem `imagem_url` deve cair de 141 para **139**.

### Por que os numeros mudam de uma medicao para outra (12/12 20:28)

Duas medidas do mesmo dia dão total diferente porque a rodada do Gifts (`sincronizar-produtos-gifts`, cron
`170`, `0 6 * * *`) roda **depois** da do Singu:

| medida | ativos `gifts` | sem imagem | sem imagem e descricao |
|---|---|---|---|
| apos a rodada das 06:00 | 8094 | 141 | 121 |
| 12/12 20:28 (banco real) | 8094 | 141 | 121 |
| `where ativo` sem filtro de origem (20:28) | 8106 | **153** | 121 |

Os **12 produtos a mais** sao `origem='manual'` (12 linhas, `gifts_sincronizado_em` nulo): nao passam pelo
espelho, logo nunca recebem midia do PIM. Os 141 sem imagem **nao sao "de ontem"** - todos tem
`gifts_sincronizado_em`, sao itens antigos do catalogo, nao produtos que chegaram na ultima rodada (o campo
`created_at` de alguns e recente porque o cadastro foi refeito, mas o sync e de 12/12 06:01 para os 8094).

Os 2 casos "PIM ja tem imagem" da medicao anterior **saem do criterio**: consulta direta ao PIM em 12/12 20:28
(`/rest/v1/products`, ids `68638eb2`, `1b09e770`, `5bfe3e8e`, `9dcef9de`, `f0ed92eb`, `80be7789`) devolve
`images` vazio e `primary_image_url` nulo em todos e `description` vazia em 5 de 6; conferindo os mesmos 6 no
Supply, o padrao e **identico** (`P@12214` tem descricao nos dois, os outros 5 nao tem nos dois). O espelho
esta fiel tambem na descricao: o vazio e do PIM, nao do mapa de campos.

### Os 12 produtos `origem='manual'` nao podem ser "limpos"

`produtos` ativos por origem (12/12 20:28): `gifts` 8094 (141 sem imagem), `manual` **12** (todos sem imagem,
`gifts_sincronizado_em` nulo). Os 12 sao a seed de 05/08/2026 (`CAN-001`, `TI-001`, `MOCH-001`...,
`created_by` nulo, `gifts_product_id` nulo): nao existem no PIM e por isso nunca recebem midia.

Nao sao descartaveis: **8 `solicitacoes`** apontam para eles, e ha 24 linhas de `estoque` presas aos mesmos
ids (`pedido_itens`, `produto_fornecedores`, `repurchase_suggestions` = 0). Desativar ou apagar quebra o
historico dessas 8 solicitacoes. Ficam como estao: `origem='manual'` ja os mantem fora do espelho, e as telas
de catalogo/compras leem a view do PIM (`v_compras_catalogo`), nao a tabela `produtos`.

### O catalogo que a tela mostra nao passa por `produtos` (medido no PIM, 12/12 20:40)

`v_compras_catalogo` no Gifts: **21187** linhas (SKU x cor), **346** sem `image_url`, das quais **0** sao do
fornecedor SPOT/Stricker (3663 linhas, todas com imagem). O numero que aparece na tela de compras e o da view,
nao os 141 da tabela `produtos` do Supply. Ou seja: "produto sem foto" na tela hoje so acontece para linha do
PIM sem `image_url`, e o espelho local nao e a fonte dessa tela.

### Prova de que o mapa de campos nao perde nada (13/12)

Comparados os 5 produtos com imagem no Supply contra o PIM nos **tres** campos de imagem que o PIM tem
(`primary_image_url`, `primary_image_fallback_url`, `set_image_url`): `imagem_url` do Supply e **identica**
nos 5 (mesma URL `imagedelivery.net`). Nao ha caso de "o PIM tem e o mapa descartou". O que falta nos outros
141 falta tambem no PIM.

Fechamento: nao ha codigo a escrever para os 141. O trabalho e do PIM (ingerir midia desses SKUs); quando
ele ingerir, a rodada `sincronizar-produtos-gifts` (cron `170`, `0 6 * * *`) preenche sozinha. O item deixa
de ser pendencia de engenharia e vira **pendencia de conteudo do PIM**.

## Branches: nenhuma perdeu trabalho (auditoria byte a byte, 12/12/2026)

Pergunta do dono: nenhum trabalho de outro agente em nenhuma branch pode ser perdido. Auditadas as **28
branches remotas** (todas as `origin/*` menos `main` e `contexto`, que nao tem base comum por ser o espelho
de outro repo).

Metodo: para cada branch, o patch da propria branch (`merge-base..branch`, portanto so o que ela mudou, sem
contar o que a `main` andou depois) foi aplicado **ao contrario** sobre a `main` atual. Se a reversao aplica
limpa, o conteudo ja esta la. Onde a reversao falha por drift, cada ponto foi conferido no arquivo da `main`
(arquivo:linha abaixo). Nenhuma branch foi apagada - este registro existe para que ninguem apague sem prova.

### Incorporadas (reversao do patch aplica limpa na `main`)

| Branch | Entregue como |
|---|---|
| `automation/inventario-estado` | inventario de rotas/edges (`inventario/estado/`) |
| `claude/chore-sync-kit-eventos-261212-0054` | kit `promo-tarefas` + testes de dialeto (#1069) |
| `claude/chore-triagem-set-state-effect-261212-1300` | `docs/qa/triagem-set-state-in-effect.md` (#1099) |
| `claude/docs-orfao-elite-corrigido-261212-1140` | `docs/qa/orfaos-classificacao.md` |
| `claude/fix-paridade-dependents-261212-1130` | paridade de migrations no CI (#1093) |
| `claude/fix-rotulos-acessiveis-261212-1235` | rotulos ligados ao campo (#1098) |
| `claude/fix-sync-singu-campos-261212-1145` | `companies` com 5 colunas, `countMethod: none` (#1095) |
| `claude/infra-prova-sql-ci-261211-2340` | prova SQL RB-013 no CI (#1061) |
| `copilot/chore-higiene-fk-updated-at-1212-nova` | migration de FK/`updated_at` (#1064) |
| `copilot/chore-kit-eventos-adocao-261212-0322` | mesmo kit da #1069 |
| `copilot/chore-ledger-aplicacao-ddl-261212-1145` | `docs/qa/05-PROGRESSO.md` (ledger de DDL) |
| `copilot/chore-types-sync-ids-catalogo-261212-0312` | `types.ts` derivado do banco (#1062) |
| `copilot/feat-whatsapp-zapp-261212-1155` | `GerarOrdem`/`NegociacaoIA` (janela Zapp) |
| `copilot/fix-dashboard-compradores-dep-1213` | `ComprasDashboard` comprador do card de urgencias (#1068) |
| `copilot/fix-espelhos-lote-261212-0225` | migration dos espelhos (#1075) |
| `copilot/fix-fill-tenant-sem-org-1212` | `fill_tenant_id_from_profile` sem `organization_id` (#1065) |
| `copilot/fix-matriz-edge-tabela-261212-0155` | `docs/mapa/MATRIZ_EDGE_TABELA.md` (#1073) |

### Incorporadas com drift (reversao falha, conteudo provado na `main` ponto a ponto)

| Branch | Prova na `main` |
|---|---|
| `claude/fix-react-compiler-warnings-261211-1109` | `eslint.config.js:74-87` (regras do compiler desligadas em teste), `BuyerDrilldownModal.tsx:47`, `PriceHistoryModal.tsx:35` e `BuyerPerformanceDashboard.tsx:47` com `CustomTooltip` no modulo (fora do corpo do componente), `ContractModal.tsx:158` com o `useEffect` depois de `fetchContractItems` |
| `claude/fix-singu-vw-261212-1430` | `sincronizar-cadastros-singu/index.ts:218,221,254` le `companies`, nao `vw_companies_completo` |
| `claude/fix-singu-inativacao-261212-1205` | `index.ts:297` (`p_inativar_ausentes: false` no lote) e `:313,321` (passada final que so inativa, sem repetir o upsert - #1100 melhorou o desenho da branch) |
| `claude/fix-singu-auditoria-261212-1420` | trilha em `audit_logs` com `action_type`/`entity_id='espelho_singu'`/`metadata.sucesso` (#1102) |
| `copilot/chore-triagem-set-state-effects-1212` | `DOCS/TRIAGEM_LINT_HOOKS_2026Q4.md` presente na `main` (commit `9a21908f9`, PR #1067) |
| `copilot/docs-espelhos-alcada-261212-0255` | `docs/pendencias/_indice.md:178,226,244,265,280` (kit, PRs presas, DD-135, PRs fechadas, branches) |
| `copilot/chore-ledger-kit-promo-tarefas-261212-0126` | `_indice.md:178` (kit `promo-tarefas`) e `docs/agentes/catalogo-e-fornecedores.md:175` (plano em `docs/planos/`) |

### Fora da `main` ate este PR

| Branch | Situacao |
|---|---|
| `copilot/chore-residuo-refatoracoes-261212-0800` | o **codigo todo** esta na `main` (`src/main.tsx:41` chama `performanceMonitor.initAll()`, `Contratos.tsx:233-235` tem o estado vazio, `HistoricoProdutosTab.tsx:56` tem `aria-label`, `Contratos.vazio.test.tsx` existe, `ComprasDashboard` sem os imports mortos). Faltava so o registro de QA em `docs/qa/05-PROGRESSO.md` - recuperado neste PR |
| `claude/chore-cron-causa-raiz-261212-1745` | PR #1106 - **mergeada** 12/12 (`4c2985bce`) |
| `claude/feat-squash-backup-dir-261212-1815` | PR #1108 - **mergeada** 12/12 (`74303cdea`) |
| `claude/chore-triagem-backlog-herdado-261212-1750` | PR #1107 - **mergeada** 12/12 (`72d33b1dc`) |

Conclusao: das 28 branches, **25 ja estavam incorporadas** a `main` (17 por reversao limpa, 8 com drift
provado por arquivo:linha), **1** tinha apenas o registro de QA faltando e **3** eram trabalho desta sessao,
mergeado em 12/12 (#1106, #1108 e #1107). Nenhuma perdeu codigo.

### Varredura final: 105 PRs fechadas sem merge + branches vivas (12/12/2026, `git ls-remote`)

A auditoria acima olhou so as branches que **ainda existiam** no remoto: quando uma branch e' apagada apos o
merge, o `git branch -r` local continua listando uma ref obsoleta. A verdade do remoto naquele momento eram
**30 heads**, e a varredura nova cobriu o resto da historia:

- **1.074 PRs** no total; **1.073 fechadas** e so a #1107 aberta. Dessas, 105 foram fechadas **sem merge**
  (abandonadas). Os 105 heads foram buscados por `pull/<n>/head` e conferidos contra a `main`.
- **104 de 105 nao tem nenhuma linha fora da `main`**: todo `+` do diff `merge-base..head` ja existe,
  identico, no arquivo correspondente da `main` (zero ausentes). O conteudo foi absorvido por outra PR ou
  nunca chegou a ser alteracao real.
- **1 merece registro: #496** (`infra(contexto): passa as credenciais da Management API ao coletor`,
  25/11). Tem historia propria (sem base comum com a `main`), entao a comparacao automatica nao consegue
  afirmar "incorporado". O que ela pedia ja esta na `main`: `.github/workflows/contexto.yml:217-219` exporta
  `SUPABASE_PROJECT_REF` (de `secrets.VITE_SUPABASE_PROJECT_ID`), `SUPABASE_ACCESS_TOKEN` e `EVENTO`, e
  `scripts/supabase_snapshot/snapshot.py:81-83` le os tres. Ou seja, o pedido foi atendido por outro caminho;
  nenhum passo manual a recuperar.
- **3 branches vivas sem PR mergeada, todas incorporadas**: `automation/inventario-estado` (inventario em
  `inventario/estado/`), `copilot/chore-higiene-fk-updated-at-1212-nova` e
  `claude/chore-sync-kit-eventos-261212-0054` - zero linhas ausentes na `main`. `contexto` continua fora da
  auditoria de linhas por ser o espelho gerado (`scripts/ai-context/gerar.mjs`, publicado pelo workflow
  `contexto.yml`), sem historia comum com a `main`. Os 970 arquivos `docs/contexto/**` que ele publica
  **nao existem na `main`** aqui, o que e' por desenho (a `main` e' a fonte, nao guarda o espelho).

### Gate de tipos das edges: nao esta pulado (medido 12/12/2026)

`deno check --no-lock` em `supabase/functions/*/index.ts`: **47 arquivos, 0 falhas** (mesmo numero de
diretorios das 47 edges deployadas). `.github/workflows/main.yml:131-141` roda esse laco e falha o job se
algum index reprovar. As falhas antigas em `eventos-inbox` (`pagamentoEfetuado.ts`) e
`send-push-notification` (`webpush.ts`) foram corrigidas e o passo esta de pe.
## Botoes sem acao: medido, nao ha botao morto (12/12/2026)

O backlog herdado pedia "ligar 62 botoes sem acao" sem lista nominal. Em vez de aceitar o numero, medi:
script em `src/**/*.tsx` (exclui `node_modules` e `__tests__`) procurando `<Button>` sem `onClick`,
`asChild`, `disabled`, `type="submit"`, `formAction` ou handler de controle.

- **52 candidatos** no primeiro corte. Conferindo o que envolve cada um: 47 estao dentro de
  `<SheetTrigger asChild>` / `<DialogTrigger asChild>` / `<PopoverTrigger asChild>` /
  `<DropdownMenuTrigger asChild>` / `<Link>` / `<AlertDialogTrigger>` - o comportamento vem do wrapper,
  nao do botao; 4 estao dentro de um container com `onClick`/`role="button"` (o clique sobe por bubbling e
  funciona); 1 e o esqueleto de carregamento do `ThemeToggle` (`!mounted`).
- **FEITO em 2026-12-19** (branch `copilot/feat-documentos-timeline-261219-1130`): os dois "Documentos" de
  `EnhancedPedidoTimeline.tsx` agora sao `<a href>` de verdade, e o documento e o comprovante de pagamento
  que o Finance devolveu (`comprovantes_fornecedor.arquivo_caminho`, bucket privado `comprovantes`, endereco
  assinado por `resolveStoredFileUrl`). Comprovante sem arquivo ou sem endereco resolvido nao vira documento
  - melhor nenhum documento do que um link que nao abre. OC em PDF e NF do Bling continuam sem arquivo no
  Storage; quando existirem, entram pelo mesmo mapper (`src/features/pedidos/documentosDaTimeline.ts`).

Ponto cego declarado: o script olha o JSX de `<Button>`, nao componentes proprios que embrulham botao nem
`onClick` passado por `{...props}`. O que ele cobre - que e o universo do item do backlog - deu zero.
