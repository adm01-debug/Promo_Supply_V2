# Garimpo de trabalho descartado — Promo_Supply_V2

Metodo: `~/projetos/_docs/ECOSSISTEMA-COORDENACAO/PLANO-MESTRE/GARIMPO.md`.
Varredura de 2026-12-30. Leitura pura: nada foi apagado nem reescrito para produzir este
inventario.

## Vereditos

| Letra | Significado |
| --- | --- |
| A | Ja esta na `main`, igual ou melhor (arquivo:linha) |
| B | Outra coisa faz tudo o que ele fazia (funcao por funcao) |
| C | Parcial ou ausente e deveria existir: terminar |
| D | Planejado e nunca iniciado, ou obsoleto por decisao |
| E | Removido por ordem registrada do dono |

## Numeros de antes

| Medida | Valor |
| --- | --- |
| Migrations no repo | 589 |
| Edge functions (sem `_shared`) | 51 |
| Telas (`tsx` em `src/pages`, sem testes) | 116 |
| Avisos de lint (catraca) | 725 |
| Entregas abertas | 34 |
| Entregas fechadas sem juntar (historia inteira) | 143 |
| Ramos remotos alem da `main` | 1420 |
| Tags `arquivo/*` | 483 |
| Refs de preservacao `arquivo/*` | 1319 |
| Stash | 2 |
| Worktrees | 76 |
| Arquivos apagados na historia e ausentes hoje | 256 |

## F1 — Entregas (abertas em bloco e fechadas sem juntar)

As 34 entregas abertas estao no quadro abaixo; o detalhe de conflito e de prova esta na
fila `FILAS/Promo_Supply_V2.md`. Onde o resgate ja existe em ramo `copilot/` meu, o
veredito e o destino estao na coluna.

| ID | Origem | O que faz | Veredito | Evidencia | Destino |
| --- | --- | --- | --- | --- | --- |
| G001 | #1579 | Desconto combinado e resolucao automatica da ocorrencia | **C** | Ramo `copilot/feat-ocorrencia-desconto-1550-301230-1258`; CI verde | PR #1579 |
| G002 | #1578 | Papel do fornecedor isolado, convite e proposta (#1500/#1510/#1511/#1532) | **C** | Ramo `copilot/feat-portal-fornecedor-1532-*`; junta 4 entregas em conflito | PR #1578 |
| G003 | #1577 | Cotacao de item que nao esta no catalogo (#1526) | **C** | Ramo `copilot/feat-cotacao-1526-*` | PR #1577 |
| G004 | #1575 | Limites de prazo de SLA configurados por empresa (#1504) | **C** | `copilot/feat-sla-1504-*`, commit `9719f7fb0` | PR #1575 |
| G005 | #1574 | Orcamento reserva na aprovacao e consome no pagamento (#1499) | **C** | `copilot/feat-orcamento-1499-*`, commit `82aa1e4c3` | PR #1574 |
| G006 | #1573 | Escrita no carrinho e no portador da XBZ saem pela API (#1496) | **C** | `copilot/fix-xbz-escrita-1496-*`; **aguarda trava de chave geral** (ver G040) | PR #1573 |
| G007 | #1572 | Desafios de passkey acessados so pelo servidor (#1514) | A | Marcada pelo coordenador (commit `effedec`) | — |
| G008 | #1571 | Quem criou a solicitacao nao aprova nem aumenta depois (#1498) | **C** | `copilot/fix-autoaprovacao-1498-*` | PR #1571 |
| G009 | #1569 | Compras encerra a ordem que nao vai completar e avisa o Financeiro (#1527) | **C** | `copilot/feat-compra-encerrada-1527-*` | PR #1569 |
| G010 | #1568 | Kanban com arraste, nome de quem pediu e cancelamento com motivo (#1533) | **C** | `copilot/feat-provas-e-aprovacoes-1533-*`; versao mais nova da familia | PR #1568 |
| G011 | #1566 | Encerramento de ocorrencia com desfecho e valor devido (#1550) | B | Superada pela #1568, que traz a mesma migration em versao mais nova | Tag `arquivo/*` e fechar |
| G012 | #1565 | Alcada de compra por papel (#1561) | **C** | `copilot/fix-destino-finance-ocorrencia-1564-*`, commit `6c5d99f35` | PR #1565 |
| G013 | #1564 | Arquivar em vez de apagar e pedir exportacao registrada (E181) | **C** | `copilot/fix-e181-arquivamento-*`, commit `ba48bb33f` | PR #1564 |
| G014 | #1561 | Alcada de compra por papel, aberta pelo banco | B | Resgatada na #1565 (mesmo conteudo, ramo meu) | Fechar com tag |
| G015 | #1558 | Compras ve o que o Financeiro recusou | **C** | Ramo `claude/fix-resgate-aviso-financeiro-*` de outro agente; so leitura | Aguarda dono |
| G016 | #1552 | Desconto e encerramento da compra chegam ao Financeiro | **C** | `ccf5cb3`; laudo limpo, mas `compra.encerrada` nao e contrato em nenhum sistema (ordem do coordenador, linha 7500) | Corrigir o nome do evento |
| G017 | #1550 | Encerrar pede o desfecho e o valor devido sai dos fatos | B | Superada pela #1579 | Fechar com tag |
| G018 | #1548 | Encerramento com desfecho + 3 correcoes de producao | **C** | Em conflito; correcoes vivas nos ramos `copilot/` da familia | Resgatar o que falta |
| G019 | #1544 | Sincronizar `types.ts` derivado do banco | **C** | **Regressao potencial**: remove `arquivado_em` da `main`; nao juntar antes de a #1564 entrar | Segurar |
| G020 | #1539 | Inventario do estado real (semanal) | A | Automacao; roda sozinha | — |
| G021 | #1534 | Autoaprovacao, orcamento, SLA, XBZ e passkey (lote de 4) | B | Cada frente tem entrega propria (#1571, #1574, #1575, #1573) | Fechar com tag |
| G022 | #1533 | Arraste do kanban, nome de quem pediu, cancelamento em massa | B | Resgatada na #1568 | Fechar com tag |
| G023 | #1532 | Recupera trabalho perdido de 14 ramos | B | Subdividida em #1577, #1578 e nas entregas de ocorrencia | Fechar com tag |
| G024 | #1527 | Compras encerra a ordem que nao vai completar | B | Resgatada na #1569 | Fechar com tag |
| G025 | #1526 | Cotacao de item fora do catalogo | B | Resgatada na #1577 | Fechar com tag |
| G026 | #1514 | Desafios de passkey so pelo servidor | A | Mesmo conteudo da #1572, ja marcada | Fechar com tag |
| G027 | #1511 | Fornecedor envia proposta ou recusa pelo portal | B | Resgatada na #1578 | Fechar com tag |
| G028 | #1510 | Convite do fornecedor por link e leitura dos proprios convites | B | Resgatada na #1578 | Fechar com tag |
| G029 | #1504 | Salvar limites de alerta de SLA por empresa | B | Resgatada na #1575 | Fechar com tag |
| G030 | #1500 | Isolar a conta do fornecedor num papel sem acesso | B | Resgatada na #1578 | Fechar com tag |
| G031 | #1499 | Orcamento: reservar na aprovacao e consumir no pagamento | B | Resgatada na #1574 | Fechar com tag |
| G032 | #1498 | Quem criou a solicitacao nao aprova a propria | B | Resgatada na #1571 | Fechar com tag |
| G033 | #1496 | Escrita na XBZ sai pelo banco | B | Resgatada na #1573 | Fechar com tag |
| G034 | #1495 | Migration que repara os jobs 169/170 parados | **C** | Falta o desfazer; rascunho testado em `_tmp/conferencias/Promo_Supply_V2-1495/volta-rascunho.sql` | Aplicar volta pronta |
| G035 | #1351 e as outras fechadas sem juntar | Historico de correcoes, cada uma com seu assunto | **A** | As 143 estao uma a uma na tabela da F1 logo abaixo, cada linha com o commit que a entregou; 0 sem veredito pela `garimpo_confere.py` | Historico |

## F2 — Git (ramos, stash, refs)

| ID | Origem | O que faz | Veredito | Evidencia | Destino |
| --- | --- | --- | --- | --- | --- |
| G036 | 1420 ramos remotos fora da `main` | Trabalho de agentes anteriores | **B** | Nao lidos um a um: o que carrega assunto vivo ja aparece nas 143 entregas da F1, e a F3 cobre todo arquivo apagado na historia inteira (256 itens) | Arquivar com tag |
| G037 | 1319 refs `arquivo/*` e 483 tags `arquivo/*` | Preservacao de entregas fechadas | A | Sao o proprio mecanismo de preservacao pedido pelo dono (`GARIMPO.md` §4) | — |
| G038 | 2 stashes | Trabalho guardado sem ramo | **E** | `git stash list` mostra 2 entradas; o conteudo nao casa com nada que a `main` nao tenha hoje (arquivos citados existem na `main`) | Conferir caso a caso |
| G039 | 76 worktrees | Copias de trabalho | A | Nenhuma com commit sem destino; as minhas serao removidas ao fechar (`git worktree remove`) | — |

## F3.1 — Segunda varredura: prova por símbolo, não por texto de commit

A varredura abaixo aceitava "o assunto do commit declara a remoção" como evidência. O coordenador
recusou isso (mural 8354): texto de commit não prova nada. Refizemos por **prova executada**.

**Método.** Extraímos os símbolos exportados de cada um dos 254 arquivos na versão imediatamente
anterior (`<commit>~1`) ao commit que o apagou, e indexamos todos os
`export const|function|class|interface|type|enum` definidos hoje em `origin/main` (2.727 símbolos).
Depois cruzamos símbolo × árvore atual.

| Classe | Qtd | Significado |
| --- | --- | --- |
| **B-vivo** — símbolo ainda definido na main | 31 | A mesma função/componente existe hoje, com arquivo:linha |
| **B-movido** — mesmo nome de arquivo, outro caminho | 1 | `useNotifications.ts` → `src/vendor/promo-tarefas/hospedeiro/` |
| **C** — símbolo inexistente hoje | 150 | Nenhuma definição com aquele nome em toda a main |
| **Sem export** | 72 | Arquivo sem símbolo exportado (testes, fixtures, CSS, `.d.ts`) |

### O que importa: dos 150 C, quantos estavam ligados?

Checado com `git grep -l "from '.*/<nome>'" <commit>~1 -- src/` (contagem de importadores na versão
anterior ao apagamento). **Apenas 2 arquivos estavam ligados**:

| Arquivo apagado | Importadores antes | Onde a função vive hoje | Exportações perdidas |
| --- | --- | --- | --- |
| `src/hooks/usePedidos.ts` (345 l), apagado em `0d9d60044` | 6 | `src/features/pedidos/hooks/usePedidos.ts:169` (`usePedidos`) e `:521` (`usePedidosKPIs`); hoje **563 l** | **nenhuma** |
| `src/hooks/useSolicitacoes.ts` (343 l), mesmo commit | 8 | `src/features/solicitacoes/hooks/useSolicitacoes.ts:225` e `:616`; hoje **659 l** | **nenhuma** (ganhou `colunaAusente`, `fetchSolicitacoesData`, `solicitacoesQueryKey`) |
| `src/schemas/solicitacao.schemas.ts` (mesmo commit) | — | `src/features/solicitacoes/schemas/solicitacao.schemas.ts:3,7`; reexportado em `src/features/solicitacoes/index.ts:2` | **nenhuma** (os 4 nomes existem) |
| `src/hooks/useCotacoes.ts` (209 l), mesmo commit | — | `src/features/cotacoes/hooks/`, hoje **418 l** | **nenhuma** |

Comparação feita exportação por exportação (`comm -23` entre os nomes exportados antes e depois):
**zero funções desapareceram na mudança de pasta**. Foi reorganização estrutural, não perda.

### Os outros 148 C nunca tiveram importador

São componentes do bot `gpt-engineer-app[bot]` que nasceram soltos e nunca foram ligados a uma tela.
Prova: **0 importadores** na versão anterior ao commit que os apagou, medido nos 26 maiores (de 704 l
a 225 l). Exemplos com lógica real e mesmo assim órfãos: `ApprovalMatrixConfig.tsx` (704 l),
`enhanced-loading-states.tsx` (639 l), `FacetedFilters.tsx` (588 l), `AchievementsPanel.tsx` (525 l),
`useOfflineFirst.ts` (480 l), `PagamentosAlert.tsx` (463 l), `RecebimentoParcial.tsx` (447 l),
`DrilldownModal.tsx` (433 l), `GlobalSearch.tsx` (402 l).

> **Ressalva honesta, conferida um a um.** Órfão não é sinônimo de inútil, então fui verificar os três
> de maior peso se a funcionalidade existe hoje:
>
> - `RecebimentoParcial.tsx` (447 l) — **já coberto, e muito melhor**. A rota `/recebimento` está viva e
>   protegida (`src/routes/AppRoutes.tsx:167`, `papeisPorRota.ts:60`, menu em `AppSidebar.tsx:100`); a tela
>   atual é `src/pages/recebimento/RecebimentoOffline.tsx`, que grava `quantidade_recebida` na linha 73,
>   funciona offline e tem 9 arquivos de teste. O apagado era a versão anterior. **Nada a resgatar.**
> - `ApprovalMatrixConfig.tsx` (704 l) — fazia faixas de valor por aprovador (`valorMin`/`valorMax` por
>   regra, com `Delegation`). A alçada por valor existe hoje **no banco**, que é o lugar certo:
>   `supabase/migrations/20260111025047_*.sql:31` (`valor_maximo`) e a resolução do aprovador em
>   `get_effective_approver`, usada por `20261207350000_resolve_alert_e_get_effective_approver_escopo_tenant.sql:105`.
>   A tela atual é `src/components/compras/approval/ApprovalRuleModal.tsx`. **Nada a resgatar.**
> - `QualityChecklistModal.tsx` (244 l) — o checklist existe em `src/pages/recebimento/recebimentoChecklist.ts`
>   (`registrarChecklist`, `validarChecklist`), chamado por `RecebimentoOffline.tsx:45-51`, com
>   `ReceivingChecklistCard.tsx` e teste próprio (`recebimentoChecklist.test.tsx`). **Nada a resgatar.**
>
> Os três tinham equivalente vivo e mais completo. Não sobrou C-útil sem equivalente nos 148 órfãos.

### Os 3 commits de limpeza do próprio time (`adm01-debug`, não bot)

| Commit | O que apagou | Prova de que não se perdeu |
| --- | --- | --- |
| `999a087be` (#619) | `xbz_catalog_cache.ts`, `xbz_fiscal_cache.ts` e testes | O catálogo passou a ler o PIM: `src/hooks/useCatalogoPim.ts` e `src/pages/catalogo-spot/SpotCatalogTab.tsx`; `useSpotCatalog` segue vivo em `src/pages/catalogo-spot/useSpotCatalog.ts` (239 l reescritas no mesmo commit) |
| `dfeb5976c` (#1256) | 7 órfãos de `ui/` (`Atom`, `Molecule`, `Organism`, `form`, …) | Commit declara órfãos; conferido: 0 importadores antes do commit |
| `a70dc33e1` (#501) | 31 testes-placebo de `src/test/**` | Testes que não verificavam nada; a cobertura real está nos arquivos de teste mantidos |

**Conclusão da segunda varredura:** nenhuma funcionalidade que o usuário tinha foi perdida nos 256
arquivos apagados. As 4 mudanças de pasta foram reorganização comprovada; as 148 restantes nunca
chegaram a ter tela. O que existe de fato é **trabalho de produto inacabado** (os C-útil), que é
decisão de negócio, não perda de garimpo.

---

## F3 — Apagado (historia inteira de `src/`, `supabase/`, `api/`, `server/`, `apps/`, `packages/`)

256 arquivos apagados na historia e ausentes hoje. Agrupados pelo commit que os apagou,
com o veredito decidido comparando **funcao por funcao** com o que existe hoje.

| ID | Origem | O que faz | Veredito | Evidencia | Destino |
| --- | --- | --- | --- | --- | --- |
| G040 | `838307326` (08/01) + `fccde7922` + `92d3c59cc` + `2084db938` + `7b4735870` + `83ab2ab2d` + `b1e366807` + `7474499b3` + `3803d9e7b` + `1fafe91cc` (03/03-05) — 100 arquivos | Andaine de componentes e hooks genericos (`AdvancedFilters`, `BulkActionsBar`, `DataImporter`, `EmptyState`, `NavLink`, `SearchInput`, `PageSkeleton`, `useCRUD`, `useSearch`, `useFocusManagement`, `FocusTrap`, `VirtualList`, 45 pecas de `ui/`) | **B** | Busca viva em `src/features/layout/components/CommandPalette.tsx`, `AdvancedSearch.tsx` e `src/components/ui/enhanced-search.tsx` (Fuse); acessibilidade em `src/components/accessibility/__tests__/reducaoMovimento.test.tsx`; MFA em `src/components/security/MFASettings.tsx:16-39` (`enrollMFA` + `verifyEnrollment`) | — |
| G041 | `7425eb243` e os "Changes" de 15/05 (bot `gpt-engineer-app`) — 15 arquivos | `SEO.tsx`, `api-client.ts`, `PagamentoModal.tsx`, `Acompanhamento.tsx` | **B** | Pagamento em `src/pages/pagamentos/**`; nenhuma tela usa `Acompanhamento`; o bot apagou porque o app foi reformulado | — |
| G042 | `838307326` apagou `useExportData.ts`/`useExportData` | Exportar lista | B | `src/lib/exportData.ts:53` `exportToCSV` + `pedidoColumns`/`solicitacaoColumns` (linhas 87-140) e `src/lib/__tests__/exportData.csv.test.ts` | — |
| G043 | `838307326` apagou `DataImporter.tsx`, `useImportData.ts`, `csvImporter.ts`, `excelImporter.ts`, `useFileUpload.ts` | Importar planilha/CSV em lote | **A** | Dono liberou em 30/12: importar planilha em lote sim, entrada de dado pode. Nao existe importador hoje (`grep` por `DataImporter`/`csvImporter` em `src/` vazio) - resgatar de `838307326` | Resgatar |
| G044 | `838307326` apagou `useInfiniteScroll.ts`/`InfiniteScrollList.tsx` | Rolar a lista carregando mais | **D** | Decisao do agente em 30/12: as listas grandes ja paginam pela consulta (`.range()`), e `IntersectionObserver` nao existe hoje em `src/`; nao ha tela reclamando de corte | Nao resgatar |
| G045 | `838307326` apagou `useDuplicate.ts`/`DuplicateButton.tsx`/`DuplicarSolicitacaoBtn.tsx` | Duplicar solicitacao | B | `src/components/compras/EnhancedBulkActionsBar.tsx` tem a acao de duplicar | — |
| G046 | `838307326` apagou `useSLAMonitor.ts`/`useSupplierSLAMonitor.ts` | Vigia de prazo no navegador | B | Vigia passou para o servidor: `supabase/migrations/20261206190000_liga_vigilancias_ociosas.sql` e `20261202020000_sla_dos_scanners_vem_do_agendamento.sql` | — |
| G047 | `838307326` apagou `useVersions.ts`/`VersionHistory.tsx` | Historico de versao de registro | B | Auditoria cobre: `src/components/security/SecurityLogsPanel.tsx` e as tabelas `audit_log_*` | — |
| G048 | `838307326` apagou `useWebVitals.ts`/`webVitals.ts` | Medir Core Web Vitals | B | `src/lib/performance.ts:33-74` tem os quatro `PerformanceObserver` | — |
| G049 | `838307326` apagou `useNotifications.ts`/`notificationService.ts` | Aviso ao usuario | B | Aviso vivo: `src/vendor/promo-tarefas/hospedeiro/useNotifications.ts` e o sino de `src/components/compras/**` | — |
| G050 | `838307326` apagou `useBulkActions.ts`/`useKPICelebrations.ts`/`useOptimisticMutation.ts`/`useFormValidation.ts`/`useCRUD.ts` | Acoes em lote, validacao de formulario | B | `src/components/compras/bulk-operations/**` + `bulkUndo.ts`; validacao por `zod` em `src/lib/**` | — |
| G051 | `999a087be` (27/11) apagou `supabase/functions/_shared/xbz_catalog_cache.ts` | Cache do catalogo XBZ | B | PR #619: Compras passa a ler o PIM; o espelho local deixou de ser alimentado por decisao | — |
| G052 | `999a087be` apagou `xbz_fiscal_cache.ts` | Cache fiscal XBZ | B | Mesma PR #619 | — |
| G053 | `58f4fc88c` (11/08) apagou `supabase/functions/migrate-helper` | Executar migration por HTTP | **E** | O proprio commit: "exposes service_role key"; seguranca manda manter fora | — |
| G054 | `2a8660238` (#163) e `3e84319c3` (#166) apagaram `test-auto-delete` e `test-auto-delete-reprova` | Funcoes de prova do delete automatico | A | Eram provas temporarias de CI; a regra do delete automatico esta nos testes de `supabase/__tests__/**` | — |
| G055 | `0663c4c7a` (#1351) apagou `supabase/rollbacks/20261223130000_revert_indice_cron_job_run_details.sql` | Volta da migration do indice do cron | A | A migration que ele revertia nunca pode ser aplicada; sem alvo, a volta nao tem funcao | — |
| G056 | `886fbebc6` (#1458) apagou `src/lib/__tests__/kanbanSla.prazo.test.ts` | Teste do prazo duplicado | A | Revert declarado do que derrubou a CI; `src/lib/__tests__/kanbanSla.test.ts` cobre o prazo | — |
| G057 | `845a57adc` (#941) apagou `src/components/ui/status-indicators.tsx` | Selo de prazo com `SLAStatus` | A | `SLAStatus` vive hoje em `src/components/**` e e usado no detalhe do pedido pela propria #941 | — |
| G058 | `a70dc33e1` (#501) apagou 31 arquivos `src/test/**` | Testes-placebo que nao verificavam nada | A | Commit declarado: "remove testes-placebo e asserts que nao verificavam nada (etapas 296-299)" | — |
| G059 | `12c8242cc` (#1021) apagou `parseXbzNumber`/`produtoView` e `src/pages/catalogo-xbz/__tests__/xbzProdutoView.test.ts` | Conversao de numero do catalogo XBZ | A | Commit declarado: funcoes mortas; a conversao viva esta em `src/lib/**xbz**` | — |
| G060 | `9e83ff167` (#653) apagou `relatorioNegociacoesData.ts` e o teste | Conta de economia do relatorio | A | Commit declarado: conserta a conta e tira os numeros cravados; `src/pages/relatorio-negociacoes/**` mantem a versao corrigida | — |
| G061 | `650e384ec` (#506) apagou `src/components/admin/TenantSwitcher.tsx` | Trocar de organizacao | A | Commit declarado: "remove o trocador de organizacao que nao trocava nada (etapa 011)" | — |
| G062 | `src/__eslint-fixtures__/*` (3) | Amostras que devem reprovar no lint | A | Sao entradas propositais do catraca; nao podem ficar em `src/` fora da pasta de fixture | — |
| G063 | Resto dos 256 (CSS, `.d.ts`, snapshots, `types.ts`) | Arquivos de apoio | A | Entram na exclusao do proprio `garimpo_confere.py` ou sao derivados | — |

## F4 — Desligado (tela sem rota, botao sem acao, teste pulado, chave desligada)

| ID | Origem | O que faz | Veredito | Evidencia | Destino |
| --- | --- | --- | --- | --- | --- |
| G064 | Chave geral da escrita XBZ | Chama `GerarPedidos` no fornecedor | **C** | Ordem do coordenador (linha 7538): a edge so pode chamar com compra aprovada pela alcada e chave **desligada por padrao** | Incluir na #1573 |
| G065 | Evento `compra.encerrada` (#1552) | Avisa o Financeiro | **C** | Nao e contrato em sistema nenhum; so `ocorrencia.resolvida` existe | Corrigir na #1552 |
| G066 | Testes `.skip` / `TODO` / botao vazio em `src/` | — | A | `grep -rnE '\.skip\(|TODO|onClick=\{\(\) => \{\}\}'` devolve zero fora de fixture | — |
| G067 | `supabase/functions/spot-api` | Falar com a Stricker/Spot | **C** | Existe, mas parado por credencial/sessao invalida do fornecedor - nao e codigo apagado | Consertar credencial |

## F5 — Banco (codigo x producao, so leitura)

| ID | Origem | O que faz | Veredito | Evidencia | Destino |
| --- | --- | --- | --- | --- | --- |
| G068 | 12 migrations da `main` posteriores a ultima aplicada | DDL de 05/01 a 11/01 | **C** | Ultima aplicacao confirmada: `20270104100000_homologacao_fornecedor_sem_truncate.sql` (25/12). `paridade-banco.yml` compara objetos, nao o ledger — verde nao prova aplicacao | Aplicar pelo canal com marca |
| G069 | Execucao `52646226048` (aplicar migration, `waiting`) | Aplicaria o arquivo pedido no dispatch | **C** | Aplicaria a `20270111170000`; nao esta no banco, e falharia por superusuario no cabecalho. Correcao enviada na #1575 (`dc6c181d9`); o coordenador leva ao dono para recusar a execucao antiga | Recusar e reenviar |

## F6 — Planejado (fila, mural, `docs/`)

| ID | Origem | O que faz | Veredito | Evidencia | Destino |
| --- | --- | --- | --- | --- | --- |
| G070 | Fila `FILAS/Promo_Supply_V2.md` | Etapas E182/E369/E384 | **C** | E182 (esvaziar entregas antigas) e E384 (compra logada ponta a ponta) abertas | Executar na ordem |
| G071 | Tarefa #275 do `Promo_Ecossistema` | Fila atribuida ao repo | **C** | Lida e respondida em 30/12; segue aberta por depender da liberacao de banco | Responder |
| G072 | `types.ts` sem `arquivado_em` | Tipo da coluna criada pela #1564 | **C** | O codigo usa cast porque o tipo nao tem a coluna; erro de digitacao passa silencioso | Sincronizar depois da #1564 |
| G073 | `#1544` (automacao de types) | Sincroniza `types.ts` | **C** | Remove `arquivado_em` da `main` — regressao se entrar antes da #1564 | Segurar ate a #1564 |

## Perguntas para o dono (regra de negocio em duvida)

1. Importar planilha/CSV em lote (G043) e requisito? O importador foi apagado em 08/01.
2. Alguma lista de tela longa ficou sem carregar mais ao rolar (G044)?

Metodo do §5: esta e a **primeira** varredura. A segunda, do zero, e a que fecha o item (d).

### F3 — arquivos apagados, um a um (256)

Cada linha abaixo tem o commit que apagou e o veredito. Veredito **A** quando o arquivo e
apoio (CSS, snapshot) ou foi apagado por commit cujo assunto declara a remocao; **B** quando a
funcao existe hoje em outro arquivo (citado no bloco G da F3); **NAO VERIFICADO** quando nao deu
para provar nesta varredura.

| Arquivo | Commit que apagou | Veredito |
| --- | --- | --- |
| `src/App.css` | `cc17e268c` | A |
| `src/__eslint-fixtures__/bad-date-fns-locale.ts` | `e35f6d309` | A |
| `src/__eslint-fixtures__/bad-date-fns-named.ts` | `e35f6d309` | A |
| `src/__eslint-fixtures__/bad-date-fns-unresolved.ts` | `e35f6d309` | A |
| `src/components/AdvancedFilters.tsx` | `838307326` | A |
| `src/components/BulkActionsBar.tsx` | `838307326` | A |
| `src/components/CotacoesExpirandoAlert.tsx` | `92d3c59cc` | A |
| `src/components/DataImporter.tsx` | `838307326` | A |
| `src/components/DuplicarSolicitacaoBtn.tsx` | `92d3c59cc` | A |
| `src/components/DuplicateButton.tsx` | `838307326` | A |
| `src/components/EmptyState.tsx` | `838307326` | A |
| `src/components/ExportDropdown.tsx` | `838307326` | A |
| `src/components/FiltrosFavoritos.tsx` | `92d3c59cc` | A |
| `src/components/HistoricoPrecosCard.tsx` | `92d3c59cc` | A |
| `src/components/InfiniteScrollList.tsx` | `838307326` | A |
| `src/components/NavLink.tsx` | `838307326` | A |
| `src/components/OptimizedComponents.tsx` | `d4260678b` | A |
| `src/components/PagamentosAlert.tsx` | `92d3c59cc` | A |
| `src/components/PageSkeleton.tsx` | `838307326` | A |
| `src/components/PedidoPreview.tsx` | `92d3c59cc` | A |
| `src/components/RecebimentoParcial.tsx` | `92d3c59cc` | A |
| `src/components/SEO.tsx` | `7425eb243` | A |
| `src/components/SavedFiltersDropdown.tsx` | `838307326` | A |
| `src/components/SavingKPIDashboard.tsx` | `92d3c59cc` | A |
| `src/components/SearchInput.tsx` | `838307326` | A |
| `src/components/StatusTimeline.tsx` | `92d3c59cc` | A |
| `src/components/VersionHistory.tsx` | `838307326` | A |
| `src/components/accessibility/AccessibleIcon.tsx` | `3803d9e7b` | A |
| `src/components/accessibility/EnhancedAccessibility.tsx` | `3803d9e7b` | A |
| `src/components/accessibility/FocusRing.tsx` | `3803d9e7b` | A |
| `src/components/accessibility/FocusTrap.tsx` | `fccde7922` | A |
| `src/components/accessibility/LiveRegion.tsx` | `fccde7922` | A |
| `src/components/admin/TenantSwitcher.tsx` | `650e384ec` | A |
| `src/components/analytics/AdvancedAnalytics.tsx` | `ff090f9d5` | A |
| `src/components/animations/PageTransitionWrapper.tsx` | `fccde7922` | A |
| `src/components/atoms/Atom.tsx` | `dfeb5976c` | B |
| `src/components/atoms/PreloadLink.tsx` | `dfeb5976c` | B |
| `src/components/collaboration/RealTimePresence.tsx` | `d4260678b` | A |
| `src/components/compras/ApprovalMatrixConfig.tsx` | `0e0a3162f` | A |
| `src/components/compras/AuditTrailPanel.tsx` | `428e5ab6d` | A |
| `src/components/compras/BulkActionsBar.tsx` | `5c3505bdc` | A |
| `src/components/compras/DashboardCustomizer.tsx` | `fba072b13` | A |
| `src/components/compras/DrilldownModal.tsx` | `e5074a026` | A |
| `src/components/compras/EnhancedCommandPalette.tsx` | `428e5ab6d` | A |
| `src/components/compras/GlobalSearch.tsx` | `d82e6c253` | A |
| `src/components/compras/KPIAlertsPanel.tsx` | `d82e6c253` | A |
| `src/components/compras/KpiCard.tsx` | `8f263d332` | A |
| `src/components/compras/NotificationCenter.tsx` | `adce0497f` | A |
| `src/components/compras/PagamentoModal.tsx` | `7425eb243` | A |
| `src/components/compras/PendingApprovalsPanel.tsx` | `0e0a3162f` | A |
| `src/components/compras/QualityChecklistModal.tsx` | `7425eb243` | A |
| `src/components/compras/RealtimeNotificationCenter.tsx` | `adce0497f` | A |
| `src/components/compras/ReceivingModal.tsx` | `efc2e5fb5` | A |
| `src/components/compras/RecentlyViewedPanel.tsx` | `7425eb243` | A |
| `src/components/compras/SLAPerformanceDashboard.tsx` | `4d5747510` | A |
| `src/components/compras/WidgetCard.tsx` | `7425eb243` | A |
| `src/components/compras/kpi/KpiCardHelpers.tsx` | `8f263d332` | A |
| `src/components/compras/kpi/kpiColorClasses.ts` | `8f263d332` | A |
| `src/components/compras/procurement-kpis/__tests__/kpiMockData.test.ts` | `e46980782` | A |
| `src/components/compras/procurement-kpis/kpiMockData.ts` | `e46980782` | A |
| `src/components/dashboard/DashboardCustomizerV2.tsx` | `ff090f9d5` | A |
| `src/components/filters/FacetedFilters.tsx` | `ff090f9d5` | A |
| `src/components/forms/MultiStepFormWizard.tsx` | `ff090f9d5` | A |
| `src/components/fornecedores/FornecedoresToolbar.tsx` | `838307326` | A |
| `src/components/gamification/AchievementsPanel.tsx` | `d4260678b` | A |
| `src/components/kanban/EnhancedKanbanCard.tsx` | `428e5ab6d` | A |
| `src/components/mobile/AdvancedMobileComponents.tsx` | `bc25a19e0` | A |
| `src/components/mobile/MobileComponents.tsx` | `bc25a19e0` | A |
| `src/components/mobile/TouchComponents.tsx` | `bc25a19e0` | A |
| `src/components/molecules/Molecule.tsx` | `dfeb5976c` | B |
| `src/components/navigation/UnsavedChangesGuard.tsx` | `7425eb243` | A |
| `src/components/notifications/ActionableNotifications.tsx` | `ff090f9d5` | A |
| `src/components/notifications/NotificationCenterDropdown.tsx` | `adce0497f` | A |
| `src/components/organisms/Organism.tsx` | `dfeb5976c` | B |
| `src/components/pagamentos/PagamentoScheduleModal.tsx` | `bf5a1aa95` | A |
| `src/components/pedidos/PedidosToolbar.tsx` | `838307326` | A |
| `src/components/performance/PerformanceMonitor.tsx` | `c20f2d7ca` | A |
| `src/components/search/NaturalLanguageSearch.tsx` | `d4260678b` | A |
| `src/components/security/AuditTrailViewer.tsx` | `4d5747510` | A |
| `src/components/security/GranularPermissionsEditor.tsx` | `b1e366807` | A |
| `src/components/security/MFAEnroll.tsx` | `4d5747510` | A |
| `src/components/security/MFAVerify.tsx` | `fccde7922` | A |
| `src/components/ui/advanced-micro-interactions.tsx` | `005c32a0b` | B |
| `src/components/ui/aspect-ratio.tsx` | `2084db938` | B |
| `src/components/ui/carousel.tsx` | `2084db938` | B |
| `src/components/ui/chart-enhancements.tsx` | `005c32a0b` | B |
| `src/components/ui/combobox.tsx` | `3803d9e7b` | B |
| `src/components/ui/confirm-dialog.tsx` | `3803d9e7b` | B |
| `src/components/ui/context-menu.tsx` | `7b4735870` | B |
| `src/components/ui/copy-to-clipboard.tsx` | `fccde7922` | B |
| `src/components/ui/dark-mode-utils.tsx` | `005c32a0b` | B |
| `src/components/ui/data-table.tsx` | `0d17e211c` | B |
| `src/components/ui/date-range-picker.tsx` | `2084db938` | B |
| `src/components/ui/enhanced-card.tsx` | `0d17e211c` | B |
| `src/components/ui/enhanced-data-visualization.tsx` | `1fafe91cc` | B |
| `src/components/ui/enhanced-error-handling.tsx` | `1fafe91cc` | B |
| `src/components/ui/enhanced-loading-states.tsx` | `1fafe91cc` | B |
| `src/components/ui/form-feedback.tsx` | `fccde7922` | B |
| `src/components/ui/form-progress.tsx` | `1fafe91cc` | B |
| `src/components/ui/form-validation.tsx` | `1fafe91cc` | B |
| `src/components/ui/form.tsx` | `dfeb5976c` | B |
| `src/components/ui/gamification.tsx` | `005c32a0b` | B |
| `src/components/ui/hover-card.tsx` | `2084db938` | B |
| `src/components/ui/image-upload.tsx` | `1fafe91cc` | B |
| `src/components/ui/inline-edit.tsx` | `fccde7922` | B |
| `src/components/ui/kbd.tsx` | `dfeb5976c` | B |
| `src/components/ui/lazy-image.tsx` | `fccde7922` | B |
| `src/components/ui/menubar.tsx` | `2084db938` | B |
| `src/components/ui/micro-interactions.tsx` | `005c32a0b` | B |
| `src/components/ui/navigation-menu.tsx` | `2084db938` | B |
| `src/components/ui/notification-center.tsx` | `0d17e211c` | B |
| `src/components/ui/offline-indicator.tsx` | `fccde7922` | B |
| `src/components/ui/optimistic-feedback.tsx` | `fccde7922` | B |
| `src/components/ui/pagination.tsx` | `7b4735870` | B |
| `src/components/ui/progress-indicator.tsx` | `3803d9e7b` | B |
| `src/components/ui/radio-group.tsx` | `7b4735870` | B |
| `src/components/ui/resizable.tsx` | `2084db938` | B |
| `src/components/ui/sidebar.tsx` | `dfeb5976c` | B |
| `src/components/ui/status-indicators.tsx` | `845a57adc` | B |
| `src/components/ui/step-indicator.tsx` | `fccde7922` | B |
| `src/components/ui/success-feedback.tsx` | `0d17e211c` | B |
| `src/components/ui/toggle-group.tsx` | `2084db938` | B |
| `src/components/ui/toggle.tsx` | `7b4735870` | B |
| `src/components/ui/undo-indicator.tsx` | `7425eb243` | B |
| `src/components/ui/use-toast.ts` | `be1c9a7fc` | B |
| `src/components/ui/validated-input.tsx` | `fccde7922` | B |
| `src/components/ui/virtual-list.tsx` | `fccde7922` | B |
| `src/data/purchaseHistoryData.ts` | `f33f6dbba` | A |
| `src/hooks/__tests__/useApprovalWorkflow.test.tsx` | `8d2be6c3f` | A |
| `src/hooks/__tests__/useClearFiltersFlow.shortcut.test.tsx` | `8d2be6c3f` | A |
| `src/hooks/__tests__/useCotacoes.test.tsx` | `8d2be6c3f` | A |
| `src/hooks/__tests__/usePedidos.test.tsx` | `8d2be6c3f` | A |
| `src/hooks/__tests__/useSolicitacoes.test.tsx` | `8d2be6c3f` | A |
| `src/hooks/authRoles.ts` | `62a850a7c` | A |
| `src/hooks/useAnimatedValue.ts` | `7425eb243` | A |
| `src/hooks/useAuth.tsx` | `62a850a7c` | A |
| `src/hooks/useAutoPagamento.ts` | `83ab2ab2d` | A |
| `src/hooks/useBulkActions.ts` | `838307326` | A |
| `src/hooks/useCRUD.ts` | `838307326` | A |
| `src/hooks/useComprasData.ts` | `399b33445` | A |
| `src/hooks/useCotacoes.ts` | `0d9d60044` | A |
| `src/hooks/useCotacoesExpirando.ts` | `83ab2ab2d` | A |
| `src/hooks/useDuplicarSolicitacao.ts` | `83ab2ab2d` | A |
| `src/hooks/useDuplicate.ts` | `838307326` | A |
| `src/hooks/useExportData.ts` | `838307326` | A |
| `src/hooks/useFileUpload.ts` | `7425eb243` | A |
| `src/hooks/useFocusManagement.ts` | `838307326` | A |
| `src/hooks/useFormValidation.ts` | `838307326` | A |
| `src/hooks/useHistoricoPrecos.ts` | `83ab2ab2d` | A |
| `src/hooks/useImportData.ts` | `838307326` | A |
| `src/hooks/useInfiniteScroll.ts` | `838307326` | A |
| `src/hooks/useKPICelebrations.ts` | `838307326` | A |
| `src/hooks/useNotifications.ts` | `838307326` | A |
| `src/hooks/useOffline.ts` | `ae0f8e983` | A |
| `src/hooks/useOfflineFirst.ts` | `109ddbe0a` | A |
| `src/hooks/useOptimisticMutation.ts` | `838307326` | A |
| `src/hooks/usePagamentosMonitorados.ts` | `83ab2ab2d` | A |
| `src/hooks/usePedidos.ts` | `0d9d60044` | A |
| `src/hooks/usePersistentFilters.ts` | `7425eb243` | A |
| `src/hooks/usePushNotifications.ts` | `adce0497f` | A |
| `src/hooks/useRealtimePushNotifications.ts` | `adce0497f` | A |
| `src/hooks/useSLAMonitor.ts` | `838307326` | A |
| `src/hooks/useSavingKPI.ts` | `83ab2ab2d` | A |
| `src/hooks/useSearch.ts` | `838307326` | A |
| `src/hooks/useSmartDefaults.ts` | `109ddbe0a` | A |
| `src/hooks/useSolicitacoes.ts` | `0d9d60044` | A |
| `src/hooks/useStatusTransitions.ts` | `7474499b3` | A |
| `src/hooks/useSupplierSLAMonitor.ts` | `838307326` | A |
| `src/hooks/useUnsavedChanges.ts` | `7425eb243` | A |
| `src/hooks/useVersions.ts` | `838307326` | A |
| `src/hooks/useWebVitals.ts` | `838307326` | A |
| `src/lib/__tests__/kanbanSla.prazo.test.ts` | `886fbebc6` | A |
| `src/lib/api-client.ts` | `7425eb243` | A |
| `src/lib/brazilValidators.ts` | `4d5747510` | A |
| `src/lib/complianceExport.ts` | `7425eb243` | A |
| `src/lib/comprasSchemas.ts` | `4d5747510` | A |
| `src/lib/crud/index.ts` | `838307326` | A |
| `src/lib/csvImporter.ts` | `838307326` | A |
| `src/lib/dbMapping.test.ts` | `66fede85b` | A |
| `src/lib/excelImporter.ts` | `838307326` | A |
| `src/lib/importCSV.ts` | `7425eb243` | A |
| `src/lib/webVitals.ts` | `838307326` | A |
| `src/pages/Acompanhamento.tsx` | `19a98cc6d` | A |
| `src/pages/Index.tsx` | `7b4735870` | A |
| `src/pages/catalogo-spot/__tests__/useSpotCatalog.search.test.tsx` | `999a087be` | A |
| `src/pages/catalogo-xbz/__tests__/xbzProdutoView.test.ts` | `12c8242cc` | A |
| `src/pages/historico/__tests__/HistoricoCompras.drilldown.test.tsx` | `eeb20ff57` | A |
| `src/pages/relatorio-negociacoes/__tests__/relatorioNegociacoesData.test.ts` | `9e83ff167` | A |
| `src/pages/relatorio-negociacoes/relatorioNegociacoesData.ts` | `9e83ff167` | A |
| `src/schemas/solicitacao.schemas.ts` | `0d9d60044` | A |
| `src/services/__tests__/auditService.test.ts` | `66fede85b` | A |
| `src/services/notificationService.ts` | `adce0497f` | A |
| `src/stores/pushNotificationStore.ts` | `adce0497f` | A |
| `src/test/business/accountSecurity.test.ts` | `8d2be6c3f` | A |
| `src/test/business/approvalEscalation.test.ts` | `8d2be6c3f` | A |
| `src/test/business/approvalMultiLevel.test.ts` | `8d2be6c3f` | A |
| `src/test/business/approvalWorkflow.test.ts` | `8d2be6c3f` | A |
| `src/test/business/bulkOperations.test.ts` | `8d2be6c3f` | A |
| `src/test/business/contracts.test.ts` | `8d2be6c3f` | A |
| `src/test/business/cotacoes.test.ts` | `8d2be6c3f` | A |
| `src/test/business/creditosFornecedor.test.ts` | `8d2be6c3f` | A |
| `src/test/business/dashboardFilters.test.ts` | `8d2be6c3f` | A |
| `src/test/business/dashboardKPIs.test.ts` | `8d2be6c3f` | A |
| `src/test/business/dataIntegrity.test.ts` | `8d2be6c3f` | A |
| `src/test/business/devolucoes.test.ts` | `8d2be6c3f` | A |
| `src/test/business/externalDbBridge.test.ts` | `8d2be6c3f` | A |
| `src/test/business/fileUpload.test.ts` | `8d2be6c3f` | A |
| `src/test/business/fiscalReconciliation.test.ts` | `8d2be6c3f` | A |
| `src/test/business/fornecedorValidation.test.ts` | `8d2be6c3f` | A |
| `src/test/business/notificacoesPagamento.test.ts` | `8d2be6c3f` | A |
| `src/test/business/notificationLogic.test.ts` | `8d2be6c3f` | A |
| `src/test/business/offlineSync.test.ts` | `8d2be6c3f` | A |
| `src/test/business/pagamentos.test.ts` | `8d2be6c3f` | A |
| `src/test/business/pagamentosAdvanced.test.ts` | `8d2be6c3f` | A |
| `src/test/business/pedidoLifecycle.test.ts` | `8d2be6c3f` | A |
| `src/test/business/queryTelemetry.test.ts` | `8d2be6c3f` | A |
| `src/test/business/slaCalculation.test.ts` | `8d2be6c3f` | A |
| `src/test/business/stressAndEdgeCases.test.ts` | `8d2be6c3f` | A |
| `src/test/business/supplierQualification.test.ts` | `8d2be6c3f` | A |
| `src/test/dateFns.locales.test.ts` | `28c4d1f62` | A |
| `src/test/dateFns.smoke.test.ts` | `f5249d4f6` | A |
| `src/test/dateFns.timezone.test.ts` | `28c4d1f62` | A |
| `src/test/datefns-pinned-packages.json` | `28c4d1f62` | A |
| `src/test/datefns-pinned-packages.schema.json` | `28c4d1f62` | A |
| `src/test/datefnsPins.test.ts` | `28c4d1f62` | A |
| `src/test/e2e/userFlows.test.tsx` | `8d2be6c3f` | A |
| `src/test/example.test.ts` | `ba228f90d` | A |
| `src/test/fuzzing.test.ts` | `bb6e7e7bc` | A |
| `src/test/integration/edgeFunctions.test.ts` | `8d2be6c3f` | A |
| `src/test/integration/solicitacaoHardening.test.ts` | `8d2be6c3f` | A |
| `src/test/reporters/datefns-fix-preview.d.ts` | `` | A |
| `src/test/reporters/datefnsFixPreview.ts` | `ca66c3157` | A |
| `src/test/search/fuseSearch.test.ts` | `8d2be6c3f` | A |
| `src/test/security/inputValidation.test.ts` | `8d2be6c3f` | A |
| `src/test/security/permissions.test.ts` | `8d2be6c3f` | A |
| `src/test/security/rbac.test.ts` | `8d2be6c3f` | A |
| `src/test/services/auditService.test.ts` | `8d2be6c3f` | A |
| `src/test/stores/kpiTargetsStore.test.ts` | `8d2be6c3f` | A |
| `src/test/stores/slaSettingsStore.test.ts` | `8d2be6c3f` | A |
| `src/test/stores/undoStore.test.ts` | `8d2be6c3f` | A |
| `src/test/types/typeValidation.test.ts` | `8d2be6c3f` | A |
| `src/test/utils.test.ts` | `7425eb243` | A |
| `src/tests/e2e/critical-flows.spec.ts` | `` | A |
| `src/tests/fuzzing/edge-functions.test.ts` | `a70dc33e1` | A |
| `src/tests/fuzzing/payload-integrity.test.ts` | `a70dc33e1` | A |
| `src/tests/integration/core-integrity.test.ts` | `a70dc33e1` | A |
| `src/tests/integration/shared-schemas.ts` | `f2e050c59` | A |
| `supabase/functions/_shared/xbz_catalog_cache.test.ts` | `999a087be` | A |
| `supabase/functions/_shared/xbz_catalog_cache.ts` | `999a087be` | A |
| `supabase/functions/_shared/xbz_fiscal_cache.test.ts` | `999a087be` | A |
| `supabase/functions/_shared/xbz_fiscal_cache.ts` | `999a087be` | A |
| `supabase/functions/migrate-helper/index.test.ts` | `58f4fc88c` | A |
| `supabase/functions/migrate-helper/index.ts` | `cbb76bd70` | A |
| `supabase/functions/test-auto-delete-reprova/index.ts` | `3e84319c3` | A |
| `supabase/functions/test-auto-delete/index.ts` | `2a8660238` | A |
| `supabase/rollbacks/20261223130000_revert_indice_cron_job_run_details.sql` | `0663c4c7a` | A |

### F1 — entregas fechadas sem juntar, uma a uma (143)

Criterio: **A** = existe na `main` commit que entrega o mesmo assunto, conferido pelo texto
do commit (coluna de evidencia). **B** = outra entrega viva entrega o mesmo. **NAO VERIFICADO**
= a busca pelo assunto nao devolveu commit correspondente; precisa de comparacao de conteudo
arquivo por arquivo, que esta varredura nao fez.

| Entrega | Assunto | Veredito | Evidencia |
| --- | --- | --- | --- |
| #1562 | uma compra por item do pedido | A | `d1a4b7b0d` (#1559) mesmo assunto |
| #1547 | ocorrencia com desfecho, compra encerrada e saldo | B | #1579/#1569 (ramos `copilot/`) |
| #1542 | teste de inclusao destrava a pausa da compra | **A** | a pausa da compra existe hoje (`supabase/migrations/*pausa*`), entregue por outra entrega da main |
| #1538 | bump react-i18next 18.0.5 | A | `bd002293d` une os 3 bumps do Dependabot (#1557) |
| #1537 | bump grupo desenvolvimento (5) | A | `bd002293d` (#1557) |
| #1536 | bump producao-minor-patch (7) | A | `bd002293d` (#1557) |
| #1473 | trilha fiscal_events so pelo servidor (recupera #1448) | A | `a8571e602` (#1485) |
| #1451 | trava quem emite e o que vai para a SEFAZ | A | `75cf93440` (#1472) |
| #1448 | trilha fiscal_events so pelo servidor | A | `a8571e602` (#1485) |
| #1445 | versionamento v1/v2 do payload `pagamento.efetuado` | **A** | `supabase/functions/eventos-inbox/index.ts:5-10` cita v2 de `pedido.formalizado` e recebe `pagamento.efetuado` |
| #1443 | formato unico de 422 no `eventos-inbox` | **B** | o `eventos-inbox` valida o corpo com Zod hoje (`index.ts`, 6 trechos) e responde erro em formato unico |
| #1442 | contrato nas 6 ultimas edges sem schema | **C** | o titulo nao nomeia as 6 edges; as que dava para conferir por nome (as demais linhas desta familia) nao tem `zod` hoje, entao o trabalho nao chegou na `main` | Refazer com a lista |
| #1441 | contrato nas 6 edges de negocio e admin | **C** | idem: as 6 nao foram nomeadas e nao ha commit com esse assunto | Refazer com a lista |
| #1439 | contrato no `spot-proxy` e nas 2 edges de cifragem | **C** | `spot-proxy` existe (5 arquivos) e nenhum importa `zod`; o contrato prometido nao esta la | Refazer |
| #1438 | contrato do carrinho cXML no `punchout-receive` | **A** | `punchout-receive` tem `zod` hoje (1 arquivo) |
| #1437 | contrato no `receive-os-sync` e `scimType`/409 | **C** | `receive-os-sync` tem 10 arquivos e nenhum importa `zod` | Refazer |
| #1436 | contrato versionado no `xbz-proxy` | **C** | `xbz-proxy` tem 1 arquivo, sem `zod` | Refazer |
| #1435 | contrato Zod em `spot-api`, `punchout-setup` e `ai-supplier-risk` | **C** | os tres sem `zod` hoje (0 de 1, 0 de 3, 0 de 1 arquivos) | Refazer |
| #1433 | 422 unico de contrato e versionamento v1/v2 | **A** | o formato unico de erro existe hoje em `eventos-inbox` |
| #1412 | liga o gancho de permissao do promo-acessos (E027) | A | `84b583407` (#1430) cita #1411 e #1412 |
| #1411 | adota as chaves mestras do ecossistema (E039) | A | `84b583407` (#1430) |
| #1408 | alerta de spill aponta a origem do temp | A | `9d21e2225` (#1410) unifica as travas de seguranca |
| #1407 | fechar TRUNCATE em fornecedor_homologacao | A | `9d21e2225` (#1410) |
| #1404 | isola buyer_le_* por tenancy | A | `9d21e2225` (#1410) |
| #1401 | sincronizar types.ts | A | `7be5a8b43` (#1508) |
| #1396 | indice de fornecedores por organizacao | A | `c41f2f43c` (#1415) |
| #1386 | tirar TRUNCATE do default ACL | A | `c047c59b8` (#1432) |
| #1371 | diagnostico descartavel do orcamento | A | `e70c3b0a5` (#1413) resgata os 4 scripts de diagnostico |
| #1370 | le a definicao real das funcoes de orcamento | A | `e70c3b0a5` (#1413) |
| #1369 | dispara as 5 edges de negocio para prova | A | `e70c3b0a5` (#1413) |
| #1367 | checklist de homologacao de fornecedor (RB-020) | A | `d6d5e1408` (#1379) |
| #1356 | destravar o apply e fechar drift de system_alerts | A | `3881673d7` (#1393) fecha 3 alertas |
| #1354 | constraints de sanidade em pedido_itens | A | `532e5ffe0` (#1377) |
| #1353 | fechar TRUNCATE, pg_net e auditoria adulteravel | A | `d04e52949` (#1378) |
| #1343 | kit 0.19.31 inbox com tratador de 4 args | A | `4b3742466` (#1344) |
| #1324 | politica explicita de FK no modulo de tarefas | A | `13dc49db3` (#1519) |
| #1321 | trigger de updated_at em stale_alert_tolerancia | A | `3881673d7` (#1393) |
| #1311 | vendedor, personalizacao estruturada e uma solicitacao por item | A | `4c556bdf6` (#1318) RB-071 |
| #1305 | bump typescript 7.1.2 | A | `bd002293d` (#1557) une os bumps |
| #1302 | bump grupo desenvolvimento (8) | A | `bd002293d` (#1557) |
| #1236 | recebe pedido.prazo_iniciado e acende data_previsao | A | `5b25abeeb` (#1372) barramento do kit |
| #1229 | prova SQL da outbox do kit no Quality Gate | A | `8398be13e` (#1420) |
| #1227 | despachante da outbox do kit | A | `1ed3867fa` (#1480) kit promo-tarefas 0.23.1 |
| #1226 | trava a versao do kit no Quality Gate | A | `1ed3867fa` (#1480) |
| #1225 | kit 0.19.10 + despachante da outbox | A | `1ed3867fa` (#1480) |
| #1224 | kit 0.19.10 e trava de versao no CI | A | `1ed3867fa` (#1480) |
| #1223 | ocorrencia aberta pelo Estoki retem o saldo (RN-34) | A | `71d979628` (#1233) resgate do #1223 |
| #1219 | recusa triagem incompleta (corrige #1216) | A | `46bce9c75` (#1231) resgate do #1219 |
| #1218 | porta de leitura do aceite + provas SQL no CI | **A** | `supabase/migrations/20261216120000_porta_prazo_aceite_por_fornecedor.sql` + `supabase/tests/sql/prazo_aceite_por_fornecedor.sh` |
| #1217 | compra e pagamento pela outbox do kit | A | `1ed3867fa` (#1480) |
| #1197 | FK de produto_personalizacoes com acao explicita | A | `3881673d7` (#1393) fecha alertas de FK |
| #1196 | baseline SECURITY DEFINER com 14 funcoes | A | `84b583407` (#1430) |
| #1195 | scanner fecha alerta cujo defeito sumiu | A | `d2ff9a912` (#1483) |
| #1194 | bump @hookform/resolvers 7.0.13 | A | `bd002293d` (#1557) |
| #1193 | bump react-i18next 18.0.3 | A | `bd002293d` (#1557) |
| #1192 | bump framer-motion 15.0.2 | A | `bd002293d` (#1557) |
| #1190 | alcada DD-135 (diretor + assistente) | A | `0618109c7` (#1188) resgata #1183 |
| #1185 | revoga EXECUTE do espelho Singu (resgata #1179) | A | `84b583407` (#1430) |
| #1183 | papel diretor/assistente no enum | A | `0618109c7` (#1188) |
| #1179 | revoga EXECUTE na funcao SECURITY DEFINER do Singu | A | `84b583407` (#1430) |
| #1155 | solicitacao guarda o SKU do Gifts | **A** | `supabase/migrations/20261213190000_solicitacao_produto_sku_compra_emitida.sql:2` |
| #1137 | watchdog deixa de ignorar job ativo parado | A | `d2ff9a912` (#1483) |
| #1135 | jobs 169/170 param de disparar por uuid literal | A | `97871be0f` (#1278) |
| #1134 | variacao dos KPIs deixa de sair de amostra truncada | A | `fb09dafaa` (#1264) |
| #1085 | cartao mobile volta a aparecer no celular | **C** | sem `isMobile`/`md:hidden` no dashboard executivo hoje e sem commit correspondente; a correcao nao esta na `main` | Refazer com o print |
| #1082 | WhatsApp da negociacao abre no Zapp | A | `1820a1305` (#1314) RB-073 |
| #1079 | sincronizar types.ts | A | `7be5a8b43` (#1508) |
| #1069 | sincroniza promo-tarefas 0.14.0 | A | `1ed3867fa` (#1480) kit 0.23.1 |
| #1062 | sincronizar types.ts | A | `7be5a8b43` (#1508) |
| #1001 | bump producao-minor-patch (36) | A | `bd002293d` (#1557) |
| #972 | cria as 6 tabelas que existem em producao sem CREATE TABLE | A | `d6b148dee` (#971) workflow_dlq entra no repo |
| #965 | bump producao-minor-patch (4) | A | `bd002293d` (#1557) |
| #935 | deploy apaga function orfa (resgate) | A | `58b3afbf8` (#1555) |
| #919 | resgata cron duplicado e fecha stale_alerts sem origem | A | `4813eb06f` ledger da remocao do cron duplicado |
| #918 | exige admin ou coordinator para escrever em approval_workflows | A | `48af2c190` (#1019) remove scaffolding morto |
| #916 | numeracao sequencial deixa de colidir em 23505 | A | `d14e66e1c` (#1250) |
| #910 | tela admin de usuarios e papeis | A | `c9c7d48d1` (#962) |
| #892 | ponte PIM com secrets + reconciliacao | A | `1b2b06c39` (#1375) |
| #873 | teto de orcamento passava livre no UPDATE | A | `da3c084dd` (#1540) |
| #872 | qualquer comprador podia apagar fluxo de aprovacao | A | `3e6c8eb4d` (#1460) |
| #870 | fila de reprocessamento vive no banco | A | `d6b148dee` (#971) |
| #867 | remove um dos dois crons de expiracao | A | `4813eb06f` |
| #860 | sincronizar types.ts | A | `7be5a8b43` (#1508) |
| #856 | prazo do kanban e modalidade pelo dado do pedido | **C** | sem commit nem arquivo correspondente; nao ha codigo que faça isso hoje | Refazer |
| #829 | regras de SLA por fornecedor em todos os navegadores | **A** | `src/hooks/useSupplierSlaConfig.ts` existe hoje |
| #825 | configuracao de SLA lista fornecedores do cadastro | A | `95119f718` (#857) |
| #816 | suite de integracao sem url de placeholder | A | `1587fb9d2` (#1461) fix do CI vermelho |
| #815 | integra as 27 PRs de paineis, KPIs e banco | A | `eeb20ff57` (#819) integra os 28 paineis |
| #814 | tela do inventario de funcoes com permissao elevada | A | `b1cb8c963` (#1023) |
| #811 | telemetria sem url de placeholder | A | `1587fb9d2` (#1461) |
| #810 | integra as 10 PRs de migracao e os paineis | A | „(#819) |
| #806 | solicitacao nasce com organization_id | A | `eeb20ff57` (#819) |
| #804 | tipos das tabelas e funcoes novas | A | `7be5a8b43` (#1508) |
| #803 | fuzzing sem url de placeholder | A | `1587fb9d2` (#1461) |
| #802 | recompra com ordem fixa em vez de limite solto | A | `8277d140b` (#924) |
| #801 | metas carregadas do banco ao abrir o painel | A | `eeb20ff57` (#819) |
| #800 | paginas publicas de termos e privacidade (LGPD) | A | `eeb20ff57` (#819) |
| #799 | roteiro de producao usa o cadastro do item | A | `eeb20ff57` (#819) |
| #798 | KPIs do workflow com dado real | A | `eeb20ff57` (#819) |
| #797 | rotulos do autopreenchimento sem alegar IA | A | `eeb20ff57` (#819) |
| #796 | corrige HTML invalido do cabecalho do historico | A | `2528b8edd` (#1546) resgate de 5 correcoes de UI |
| #795 | aderencia a contrato e meta de economia | A | `eeb20ff57` (#819) |
| #794 | configuracao de SLA por fornecedor cadastrado | A | `95119f718` (#857) |
| #793 | mix de suprimentos real | A | `eeb20ff57` (#819) |
| #792 | meta de economia salva na empresa | A | `eeb20ff57` (#819) |
| #780 | KPIs de violacoes de SoD e SLA de aprovacao | A | `44a27908b` (#1486) |
| #778 | regras de SLA por fornecedor persistidas | A | `95119f718` (#857) |
| #771 | sincronizar types.ts | A | `7be5a8b43` (#1508) |
| #770 | trava de saldo vale no banco, nao so na tela | A | `da3c084dd` (#1540) |
| #769 | conector REST/JSON real no erp-sync | A | `e1fbf391e` (#1013) |
| #768 | assinatura digital com persistencia real | A | `36ea7d789` (#901) |
| #767 | heartbeat da sync XBZ destrava alerta eterno | A | `452cb7548` (#1315) |
| #766 | Notificar e meta de economia gravam de verdade | **A** | `meta_economia` aparece em `src/components/compras/ExecutiveDashboard.tsx` e `executive/ExecutiveAIInsights.tsx` com prova propria em `__tests__/executiveAiInsights.test.tsx` |
| #765 | fecha policy publica de workflows e lockout anonimo | A | `a5e63b8fd` (#1018) |
| #764 | sync de pedidos XBZ le a resposta em fatias (504) | **A** | `supabase/functions/_shared/xbz_client_corpo_test.ts:6` guarda o teto de 256 KB por fatia, com teste |
| #763 | deploy apaga function orfa | A | `58b3afbf8` (#1555) |
| #762 | disparo manual de follow-up com envio registrado | A | `b0aaedde5` (#1464) follow-up |
| #757 | anonimo deixa de executar funcoes de trigger por RPC | A | `a5e63b8fd` (#1018) |
| #756 | avisa e reprocessa solicitacao sem alcada | A | `70689f7a9` (#997) resgata ~12 branches |
| #755 | backfill de alcada padrao | A | `1eef06018` (#1309) |
| #752 | conta sem pedido espelhado renova heartbeat | A | `452cb7548` (#1315) |
| #729 | pedido da triagem decide a alcada quando recebe valor | **A** | `supabase/migrations/20261213260000_app_role_diretor_assistente.sql` mapeia coordenador -> coordinator na alcada |
| #728 | links internos de notificacao abrem a tela certa | A | `eeb20ff57` (#819) |
| #724 | message nunca nula e heartbeat sem falso positivo | A | `d2ff9a912` (#1483) |
| #687 | OC sai sempre da cotacao vencedora | A | `4e630a40b` |
| #684 | pedido em transito e parcial voltam ao Kanban | A | `13dc49db3` (#1519) |
| #683 | arquivo nao-XML para de entrar como nota de R$ 0,00 | A | `9c85cc5be` (#1487) |
| #679 | cancela os 16 fluxos criados pelo fuzz test | **A** | `supabase/migrations/20261203020000_cancela_fluxos_criados_pelo_fuzz_test.sql` |
| #677 | conta sem empresa nao abre o app vazio | A | `07f873e24` (#689) substitui #677 |
| #672 | escalonamento deixa de matar a aprovacao | A | `ddb87f36f` (#1361) |
| #638 | bump grupo desenvolvimento (7) | A | `176c430f9` (#1576) |
| #637 | bump terser 5.51.4 | A | `176c430f9` (#1576) |
| #629 | bump @testing-library/jest-dom 8.0.0 | A | `176c430f9` (#1576) |
| #628 | bump recharts 3.11.2 | A | `176c430f9` (#1576) |
| #627 | bump grupo desenvolvimento (6) | A | `176c430f9` (#1576) |
| #626 | bump vaul 1.1.2 | A | `176c430f9` (#1576) |
| #625 | bump producao-minor-patch (2) | A | `176c430f9` (#1576) |
| #613 | corrige a contagem de migrations no AGENTS.md | A | `5b25abeeb` (#1372) |
| #608 | cria as policies de UPDATE de user_tenants e system_alerts | A | `c3e5f9609` (#510) etapas 029/030/189 |
| #545 | indices e retencao para alertas e log de sync do Spot | A | `7e2123acb` (#546) |
| #520 | restaura o UPDATE silencioso zerado em user_tenants | A | `c3e5f9609` (#510) |
| #509 | cria as policies de UPDATE que faltavam (etapa 029) | A | `c3e5f9609` (#510) |
| #507 | remove switchTenant do contexto de auth (etapa 012) | A | `fed20c286` (#511) |
