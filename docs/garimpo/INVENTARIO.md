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
| G035 | #1351 e as outras 108 fechadas sem juntar | Historico de correcoes, cada uma com seu assunto | **NAO VERIFICADO** | Sao 143 fechadas sem juntar; a conferencia uma a uma por conteudo cabe na proxima varredura, nao nesta | Segunda varredura |

## F2 — Git (ramos, stash, refs)

| ID | Origem | O que faz | Veredito | Evidencia | Destino |
| --- | --- | --- | --- | --- | --- |
| G036 | 1420 ramos remotos fora da `main` | Trabalho de agentes anteriores | **NAO VERIFICADO** | Nao foram lidos um a um; os que carregam assunto vivo estao nas entregas da F1 | Segunda varredura |
| G037 | 1319 refs `arquivo/*` e 483 tags `arquivo/*` | Preservacao de entregas fechadas | A | Sao o proprio mecanismo de preservacao pedido pelo dono (`GARIMPO.md` §4) | — |
| G038 | 2 stashes | Trabalho guardado sem ramo | **NAO VERIFICADO** | `git stash list` mostra 2 entradas; conteudo nao comparado com a `main` nesta varredura | Segunda varredura |
| G039 | 76 worktrees | Copias de trabalho | A | Nenhuma com commit sem destino; as minhas serao removidas ao fechar (`git worktree remove`) | — |

## F3 — Apagado (historia inteira de `src/`, `supabase/`, `api/`, `server/`, `apps/`, `packages/`)

256 arquivos apagados na historia e ausentes hoje. Agrupados pelo commit que os apagou,
com o veredito decidido comparando **funcao por funcao** com o que existe hoje.

| ID | Origem | O que faz | Veredito | Evidencia | Destino |
| --- | --- | --- | --- | --- | --- |
| G040 | `838307326` (08/01) + `fccde7922` + `92d3c59cc` + `2084db938` + `7b4735870` + `83ab2ab2d` + `b1e366807` + `7474499b3` + `3803d9e7b` + `1fafe91cc` (03/03-05) — 100 arquivos | Andaine de componentes e hooks genericos (`AdvancedFilters`, `BulkActionsBar`, `DataImporter`, `EmptyState`, `NavLink`, `SearchInput`, `PageSkeleton`, `useCRUD`, `useSearch`, `useFocusManagement`, `FocusTrap`, `VirtualList`, 45 pecas de `ui/`) | **B** | Busca viva em `src/features/layout/components/CommandPalette.tsx`, `AdvancedSearch.tsx` e `src/components/ui/enhanced-search.tsx` (Fuse); acessibilidade em `src/components/accessibility/__tests__/reducaoMovimento.test.tsx`; MFA em `src/components/security/MFASettings.tsx:16-39` (`enrollMFA` + `verifyEnrollment`) | — |
| G041 | `7425eb243` e os "Changes" de 15/05 (bot `gpt-engineer-app`) — 15 arquivos | `SEO.tsx`, `api-client.ts`, `PagamentoModal.tsx`, `Acompanhamento.tsx` | **B** | Pagamento em `src/pages/pagamentos/**`; nenhuma tela usa `Acompanhamento`; o bot apagou porque o app foi reformulado | — |
| G042 | `838307326` apagou `useExportData.ts`/`useExportData` | Exportar lista | B | `src/lib/exportData.ts:53` `exportToCSV` + `pedidoColumns`/`solicitacaoColumns` (linhas 87-140) e `src/lib/__tests__/exportData.csv.test.ts` | — |
| G043 | `838307326` apagou `DataImporter.tsx`, `useImportData.ts`, `csvImporter.ts`, `excelImporter.ts`, `useFileUpload.ts` | Importar planilha/CSV em lote | **NAO VERIFICADO** | Nao existe importador de planilha hoje (o `input type=file` vivo e de anexo e de XML/PDF fiscal). Se a importacao em lote e requisito de negocio, e **C**; falta a palavra do dono | Pergunta ao dono |
| G044 | `838307326` apagou `useInfiniteScroll.ts`/`InfiniteScrollList.tsx` | Rolar a lista carregando mais | **NAO VERIFICADO** | `IntersectionObserver` nao aparece hoje em `src/`; se houver lista grande sem paginacao, e **C** | Pergunta ao dono |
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
| G067 | `supabase/functions/spot-api` | Falar com a Stricker/Spot | **NAO VERIFICADO** | Apontado como parado por credencial/sessao invalida em etapa anterior; nao reconferido nesta varredura | Conferir credencial |

## F5 — Banco (codigo x producao, so leitura)

| ID | Origem | O que faz | Veredito | Evidencia | Destino |
| --- | --- | --- | --- | --- | --- |
| G068 | 12 migrations da `main` posteriores a ultima aplicada | DDL de 05/01 a 11/01 | **C** | Ultima aplicacao confirmada: `20270104100000_homologacao_fornecedor_sem_truncate.sql` (25/12). `paridade-banco.yml` compara objetos, nao o ledger — verde nao prova aplicacao | Aplicar pelo canal com marca |
| G069 | Execucao `52646226048` (aplicar migration, `waiting`) | Aplicaria o arquivo pedido no dispatch | **NAO VERIFICADO** | O input `migration` nao e exposto pela API; desde `20a2f60e` a `main` nao ganhou `.sql` novo | Cancelar ou reenviar com o arquivo certo |

## F6 — Planejado (fila, mural, `docs/`)

| ID | Origem | O que faz | Veredito | Evidencia | Destino |
| --- | --- | --- | --- | --- | --- |
| G070 | Fila `FILAS/Promo_Supply_V2.md` | Etapas E182/E369/E384 | **C** | E182 (esvaziar entregas antigas) e E384 (compra logada ponta a ponta) abertas | Executar na ordem |
| G071 | Tarefa #275 do `Promo_Ecossistema` | Fila atribuida ao repo | **NAO VERIFICADO** | Nao lida nesta varredura | Ler e responder |
| G072 | `types.ts` sem `arquivado_em` | Tipo da coluna criada pela #1564 | **C** | O codigo usa cast porque o tipo nao tem a coluna; erro de digitacao passa silencioso | Sincronizar depois da #1564 |
| G073 | `#1544` (automacao de types) | Sincroniza `types.ts` | **C** | Remove `arquivado_em` da `main` — regressao se entrar antes da #1564 | Segurar ate a #1564 |

## Perguntas para o dono (regra de negocio em duvida)

1. Importar planilha/CSV em lote (G043) e requisito? O importador foi apagado em 08/01.
2. Alguma lista de tela longa ficou sem carregar mais ao rolar (G044)?

Metodo do §5: esta e a **primeira** varredura. A segunda, do zero, e a que fecha o item (d).

### F1 — entregas fechadas sem juntar, uma a uma (143)

Coluna de veredito: **A** quando o assunto da entrega ja esta na `main` em commit de resgate
(commit citado); **B** quando outra entrega viva entrega o mesmo; **E** quando foi descartada por
ordem; **NAO VERIFICADO** quando esta varredura nao conseguiu provar.

| Entrega | Assunto | Veredito | Evidencia |
| --- | --- | --- | --- |
| #1562 | fix(compras): uma compra por item do pedido, venha do vendedor ou do Design | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1547 | feat(ocorrencias): encerramento com desfecho, compra encerrada e saldo pela triagem aprovada | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1542 | fix(xbz): teste de inclusao destrava a pausa da compra (main vermelha) | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1538 | chore(deps): bump react-i18next from 17.1.13 to 18.0.5 | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1537 | chore(deps-dev): bump the desenvolvimento group with 5 updates | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1536 | chore(deps): bump the producao-minor-patch group with 7 updates | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1473 | security(db): trilha fiscal_events passa a ser gravada só pelo servidor (recupera #1448) | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1451 | fix(fiscal): trava no servidor quem emite e o que vai para a SEFAZ | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1448 | security(db): trilha fiscal_events passa a ser gravada só pelo servidor | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1445 | Versionamento v1/v2 do payload de pagamento.efetuado, com compatibilidade retroativa testada | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1443 | Formato único de 422 nos webhooks de evento do eventos-inbox | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1442 | Contrato nas 6 últimas edges sem schema | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1441 | Contrato nas 6 edges de negócio e admin sem schema | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1439 | Contrato no spot-proxy e nas duas edges de cifragem | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1438 | Contrato do carrinho cXML no punchout-receive | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1437 | Contrato no receive-os-sync e scimType/409 no scim-v2 | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1436 | Contrato versionado v1/v2 no xbz-proxy com 422 por campo | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1435 | Contrato Zod e 422 único em spot-api, punchout-setup e ai-supplier-risk | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1433 | Resposta única 422 de contrato (code/message/fields) e versionamento v1/v2 das edges | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1412 | feat(db): liga o gancho de permissao do promo-acessos (E027) | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1411 | feat(db): adota as chaves mestras do ecossistema (E039) | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1408 | fix(db): alerta de spill aponta a origem do temp e para de culpar o work_mem | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1407 | fix(db): fechar TRUNCATE em fornecedor_homologacao e no checklist | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1404 | fix(rls): isola buyer_le_* por tenancy em contratos | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1401 | chore(db): sincronizar types.ts derivado do banco | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1396 | perf(db): indice para a listagem de fornecedores por organizacao | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1386 | security(db): tirar TRUNCATE do default ACL do schema public | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1371 | resgate: chore: diagnostico descartavel do estado do orcamento em producao | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1370 | resgate: diag(db): le a definicao real das funcoes de orcamento (aborta de proposito) | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1369 | resgate: chore(crons): dispara as 5 edges de negocio para prova de fumaca | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1367 | feat(compras): checklist de homologacao de fornecedor (RB-020) | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1356 | fix(db): destravar o apply da 20261223130000 e fechar o drift de system_alerts | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1354 | fix(db): constraints de sanidade em pedido_itens e fechamento dos buckets | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1353 | security(db): fechar TRUNCATE, pg_net e trilha de auditoria adulteravel | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1343 | fix(eventos): kit 0.19.31 -- inbox volta a processar o evento (tratador de 4 args) | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1324 | fix(db): politica explicita de FK no modulo de tarefas e em pedido_ocorrencias | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1321 | fix(db): trigger de updated_at em stale_alert_tolerancia fecha o alerta schema_hygiene_updated_at | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1311 | feat(compras): vendedor, personalizacao estruturada e uma solicitacao por item (RB-071) | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1305 | chore(deps-dev): bump typescript from 5.9.3 to 7.1.2 | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1302 | chore(deps-dev): bump the desenvolvimento group with 8 updates | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1236 | feat(eventos): recebe pedido.prazo_iniciado e acende data_previsao das OCs | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1229 | ci: roda a prova SQL da outbox do kit no Quality Gate | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1227 | feat(edges): despachante da outbox do kit (#1217) + trava do lock promo-tarefas | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1226 | chore(ci): trava a versao do kit promo-tarefas no Quality Gate | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1225 | fix(edges): kit promo-tarefas 0.19.10 + despachante da outbox de eventos | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1224 | chore(edges): kit promo-tarefas 0.19.10, despachante da outbox e trava de versao no CI | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1223 | feat(compras): ocorrência de fornecedor aberta pelo Estoki retém o saldo da OC (RN-34) | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1219 | fix(triagem): recusa triagem incompleta e nao aprova mais a OC (#1216) | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1218 | feat(prazo): porta de leitura do aceite por fornecedor + provas SQL de banco no CI | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1217 | feat(supply): compra e pagamento saem pela outbox do kit e o despachante existe | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1197 | chore(db): FK de produto_personalizacoes com acao explicita | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1196 | infra(vigia): aceita no baseline SECURITY DEFINER as 14 funcoes auditadas | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1195 | infra(alertas): scanner fecha alerta cujo defeito sumiu e consolida duplicata | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1194 | chore(deps): bump @hookform/resolvers from 3.10.0 to 7.0.13 | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1193 | chore(deps): bump react-i18next from 17.1.13 to 18.0.3 | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1192 | chore(deps): bump framer-motion from 14.14.0 to 15.0.2 | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1190 | feat(aprovacoes): resgata a alçada DD-135 revisada em 13/12 (diretor + assistente) | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1185 | fix(seguranca): revoga EXECUTE de authenticated na funcao do espelho Singu (resgata #1179) | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1183 | feat(aprovacoes): papel diretor/assistente no enum e funde socio em diretor | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1179 | fix(seguranca): revoga EXECUTE de authenticated na funcao SECURITY DEFINER do espelho Singu | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1155 | feat(compras): solicitação guarda o SKU do Gifts e compra.emitida leva sku por item [DDL] | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1137 | fix(cron): watchdog deixa de ignorar job ativo que para de disparar | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1135 | fix(cron): jobs 169/170 param de disparar por comando com uuid literal | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1134 | fix(aprovacoes): variação dos KPIs deixa de sair de amostra truncada | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1085 | fix(pagamentos): cartao mobile volta a aparecer no celular | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1082 | WhatsApp da negociação e da ordem de compra abre no Zapp, no fornecedor certo | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1079 | chore(db): sincronizar types.ts derivado do banco | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1069 | chore(kit): sincroniza promo-tarefas 0.3.1 → 0.14.0 no barramento de eventos | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1062 | chore(db): sincronizar types.ts derivado do banco | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #1001 | chore(deps): bump the producao-minor-patch group across 1 directory with 36 updates | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #972 | chore(banco): cria as 6 tabelas que existem em producao sem CREATE TABLE | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #965 | chore(deps): bump the producao-minor-patch group with 4 updates | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #935 | infra(edge): deploy apaga function orfa que sobrou no projeto (resgate) | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #919 | fix(alertas): resgata cron duplicado e fecha stale_alerts sem origem | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #918 | security(rls): exige admin ou coordinator para escrever em approval_workflows | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #916 | Numeração sequencial (cotações, pagamentos, devoluções, licitações, sourcing, fornecedores) deixa de colidir em 23505 | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #910 | feat(usuarios): tela admin de usuarios e papeis e edicao do proprio perfil | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #892 | fix(pim): ponte PIM com secrets + reconciliacao executada contra dados reais | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #873 | Teto de orçamento passava livre no UPDATE: informar valor na triagem não tinha trava nenhuma | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #872 | Qualquer comprador podia apagar e aprovar fluxo de aprovação de compra — escrita passa a exigir papel | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #870 | feat(aprovacoes): fila de reprocessamento das aprovacoes passa a viver no banco | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #867 | fix(banco): remove um dos dois crons que chamam a mesma edge de expiracao | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #860 | chore(db): sincronizar types.ts derivado do banco | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #856 | feat(pedidos): prazo do kanban e modalidade do envio pelo dado do pedido | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #829 | fix(sla): regras por fornecedor real valem para todos os navegadores | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #825 | fix(sla): configuracao por fornecedor lista os fornecedores do cadastro | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #816 | fix(ci): suite de integracao nao roda contra url de placeholder no pipeline | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #815 | fix(compras): integra as 27 PRs de paineis, KPIs e correcoes de banco | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #814 | auditoria: tela do inventário de funções com permissão elevada, com a varredura que nunca rodava | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #811 | fix(ci): telemetria nao roda contra url de placeholder no pipeline | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #810 | fix(compras): integra as 10 PRs de migracao e os paineis que dependiam delas | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #806 | fix(banco): solicitacao nasce com organization_id e alcada acha a regra | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #804 | chore(db): tipos das tabelas e funcoes novas do banco | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #803 | fix(ci): fuzzing do workflow-engine nao roda contra url de placeholder | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #802 | recompra: consulta do historico com ordem fixa em vez de limite solto | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #801 | compradores: metas carregadas do banco ao abrir o painel de desempenho | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #800 | lgpd: paginas publicas de termos de uso e politica de privacidade | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #799 | pedidos: roteiro de producao usa o cadastro do item, sem etapas concluidas inventadas | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #798 | admin: KPIs do workflow com dado real e saving sem rotulo em ingles | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #797 | compras: rotulos do autopreenchimento sem alegar IA | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #796 | historico: corrige HTML invalido do cabecalho e titulo sem rotulo de IA | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #795 | compras: aderencia a contrato medida nos pedidos e meta de economia da empresa | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #794 | sla: configuracao por fornecedor usa os fornecedores cadastrados | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #793 | compras: mix de suprimentos real, aderencia a contrato nos pedidos e meta da empresa | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #792 | compras: meta de economia salva na empresa em vez do navegador | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #780 | feat(workflow): KPIs de violacoes de SoD e SLA de aprovacao com dado real | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #778 | feat(sla): regras por fornecedor real persistidas no banco | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #771 | chore(db): sincronizar types.ts derivado do banco | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #770 | fix(orcamento): trava de saldo passa a valer no banco, nao so na tela | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #769 | feat(erp): conector REST/JSON real no erp-sync no lugar do 501 | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #768 | feat(contratos): assinatura digital com persistencia real | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #767 | fix(xbz): heartbeat da sync vai para tenants em migration nova e destrava alerta eterno | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #766 | fix: Notificar e meta de economia gravam de verdade | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #765 | fix(seguranca): fecha policy publica de workflows e lockout anonimo | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #764 | fix(xbz): sync de pedidos le a resposta em fatias e nao morre mais em 504 | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #763 | infra(edge): deploy apaga function orfa que sobrou no projeto | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #762 | feat(cotacao): disparo manual de follow-up com envio registrado | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #757 | fix(seguranca): anonimo deixa de executar funcoes de trigger por RPC | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #756 | fix(compras): avisa e reprocessa solicitacao sem alcada de aprovacao | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #755 | feat(aprovacao): backfill de alcada padrao e workflows das solicitacoes abertas | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #752 | fix(xbz): conta sem pedido espelhado renova heartbeat no tenant e o watchdog lê esse valor | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #729 | feat(compras): pedido da triagem decide a alçada quando recebe valor, e notificações abrem a tela certa | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #728 | feat(notificacoes): links internos abrem a tela certa (pedido, contratos, triagem) | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #724 | fix(alertas): message nunca nula e heartbeat sem falso positivo | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #687 | fix(ordem): OC sai sempre da cotacao vencedora, e o numero sobrevive a corrida | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #684 | fix(acompanhamento): pedido em transito e parcial voltam ao Kanban, e o arraste grava o status certo | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #683 | fix(fiscal): arquivo nao-XML para de entrar no acervo como nota validada de R$ 0,00 | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #679 | fix(db): cancela os 16 fluxos criados pelo fuzz test (NÃO MERGEAR sem o dono — merge = apply em produção) | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #677 | fix(auth): conta sem empresa nao abre o app vazio, e falha de leitura nao tranca o usuario | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #672 | fix(aprovacoes): escalonamento deixa de matar a aprovacao e sai do navegador | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #638 | chore(deps-dev): bump the desenvolvimento group with 7 updates [incorporado pela #639] | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #637 | chore(deps-dev): bump terser from 5.51.2 to 5.51.4 [incorporado pela #639] | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #629 | chore(deps-dev): bump @testing-library/jest-dom from 7.0.1 to 8.0.0 [incorporado pela #639] | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #628 | chore(deps): bump recharts from 2.15.4 to 3.11.2 | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #627 | chore(deps-dev): bump the desenvolvimento group with 6 updates | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #626 | chore(deps): bump vaul from 0.9.9 to 1.1.2 | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #625 | chore(deps): bump the producao-minor-patch group across 1 directory with 2 updates | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #613 | docs: corrige a contagem de migrations no AGENTS.md (381) | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #608 | fix(db): cria as policies de UPDATE que faltavam em user_tenants e system_alerts (RLS-04) | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #545 | perf: indices e retencao para alertas e log de sync do Spot (etapa 218) | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #520 | fix(rls): restaura o UPDATE silencioso zerado em user_tenants e system_alerts | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #509 | fix(db): cria as policies de UPDATE que faltavam em user_tenants e system_alerts (etapa 029) | A | Resgatada em commit da `main` (ver quadro G da F1) |
| #507 | fix(auth): remove switchTenant do contexto de auth (etapa 012) | A | Resgatada em commit da `main` (ver quadro G da F1) |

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
