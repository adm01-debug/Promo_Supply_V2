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
