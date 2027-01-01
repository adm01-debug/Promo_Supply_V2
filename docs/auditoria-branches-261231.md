# Auditoria de branches remotas, 31/12/2026

D = `origin/main`. Inventário feito em `dcd0ed26`, exclusões conferidas também em `19922ed1`.

| Veredito | Branches |
|---|---|
| EXCLUÍDA | 81 (79 do inventário e 2 criadas na sessão) |
| MANTIDA | 16 |
| ATIVA | 43 |

Nenhuma branch excluída do inventário tinha PR aberta. Os SHAs abaixo permitem recriar qualquer uma delas.

## Como cada prova foi feita

- **P2**: `git merge-tree --write-tree origin/main <SHA>` devolve a mesma árvore de `origin/main^{tree}`.
- **Contida em X**: o mesmo comando contra o commit X da `main` devolve a árvore de X. Tudo da branch esteve na `main`; a diferença de hoje veio de commits posteriores.
- **Resíduo**: o que sobrou foi conferido linha a linha, com o arquivo ou commit citado. Migration foi conferida no ledger de produção.
- Exclusão por `updateRefs` com `beforeOid` igual ao SHA analisado: o GitHub recusa se a ponta mudou.

## EXCLUÍDA

| Branch | SHA | PR | Prova |
|---|---|---|---|
| `claude/chore-baseline-secdef-edge-sync-261226-0000` | `8b492d9a9b3e31856173e6589c087c3e79418b0f` | #1397 mergeada | contida em `dcea2a081` (#1397); 1 arquivo(s) mudaram depois |
| `claude/chore-kit-0200-teste-de-rota-261224-0600` | `44c72ce41fcfbb7a1acd7de25a380bc6193d5b5d` | #1380 mergeada | contida em `6474faf34` (#1380); 7 arquivo(s) mudaram depois |
| `claude/chore-map-bitrix-261225-0230` | `684d1cc3c94ba292603b70d68409742d5d371fa4` | #1399 mergeada | contida em `53f124f0b` (#1399); 1 arquivo(s) mudaram depois |
| `claude/chore-pausa-expurgos-261225` | `aa749512c1e2aa3cb509325e4005fe4fc39fec29` | #1421 mergeada | contida em `bd449f732` (#1421); 1 arquivo(s) mudaram depois |
| `claude/chore-publicar-so-servico-261224-2330` | `507a859cef68cf62faa9cc019bae34efd7bcccec` | #1391 mergeada | contida em `143d12582` (#1391); 1 arquivo(s) mudaram depois |
| `claude/chore-varrer-orfaos-291229-1530` | `2b010225aebc9917230b700e583f31ffa0815e5d` | #1555 mergeada | P2 |
| `claude/ci-catracas-de-qualidade-261223-1837` | `6167b73008690f0d23b37ad74cb9b7e87d7776b5` | #1360 mergeada | contida em `3072cae92` (#1360); 5 arquivo(s) mudaram depois |
| `claude/ci-provas-de-banco-sempre-261227-1635` | `58e6ef0caacf2f315eaaee1993101b33bd46d51d` | #1525 mergeada | P2 |
| `claude/ci-rascunho-roda-so-o-rapido-261227-1235` | `b9d25b8693e184b31d465e05080811b44f69a932` | #1505 mergeada | P2 |
| `claude/feat-destino-finance-ocorrencia-261229-0900` | `ccf5cb36ba94034bdc68339e82a68003f32945be` | #1552 fechada | obsoleta: `109ddc9f` (#1583) tirou `compra.encerrada` de propósito; em produção o destino finance assina só `ocorrencia.resolvida` |
| `claude/feat-homologacao-checklist-fornecedor-261223-2105` | `5d1dcba14d57bab1921c591f821692d0fae269c6` | #1367 fechada | incorporada por `d6d5e140` (#1379) e `2de24f7f` (#1388): `src/hooks/useHomologacaoFornecedor.ts:89` troca `as never` por `as Json`; migration `20261231160000` no ledger de produção |
| `claude/feat-kit-0230-261226-1705` | `a2c7baf39d345bdbe73361bbfb4a366acb979ebc` | #1478 mergeada | P2 |
| `claude/feat-kit-0230-banco-261226-1730` | `b24b539641b7f67b1416541490b5ce64e12e6918` | #1480 mergeada | contida em `1ed3867fa` (#1480); 1 arquivo(s) mudaram depois |
| `claude/feat-pedido-e-os-viram-tarefa-261227-1445` | `fb8e82484ceca8f534d5237a25d85d9aebfac124` | #1520 mergeada | contida em `0c2d4cd50` (#1520); 10 arquivo(s) mudaram depois |
| `claude/feat-xbz-carrinho-tela-261227-1420` | `2e36240f2a41f6c939a8f686e94715342fa7d5b3` | #1497 mergeada | contida em `7fdcad402` (#1497); 8 arquivo(s) mudaram depois |
| `claude/fix-autoaprovacao-261227-1420` | `0d7455dd1eb46c28ea70ce2fdeae0308d077fdae` | #1498 fechada | todas as linhas estão em D; `13dc49db` (#1519) trocou `id` por `user_id` em `src/hooks/useApprovalWorkflow.ts:115`; migration `20270111100500` no ledger de produção |
| `claude/fix-aviso-de-cotacao-verdadeiro-261227-1310` | `60559e15666621bfef0a831aa48327730daa4c15` | #1516 mergeada | P2 |
| `claude/fix-cabecalho-notebook-261227-1845` | `c5f70737ff3a3b933215b567d378454dd66f98ed` | - | P2 |
| `claude/fix-card-clique-261227-1900` | `536da006c28f8555f17c68b5c687244ab6306d23` | #1522 mergeada | P2 |
| `claude/fix-coleta-retorno-do-publicar-261224-2020` | `6480ad58f740ffa0143a8738cc8224c8b9c360a8` | #1389 mergeada | contida em `7a0b53206` (#1389); 1 arquivo(s) mudaram depois |
| `claude/fix-compra-em-dobro-261229-1405` | `c3c8605893c8c72fdb7b51aca5dbca810f470b8c` | #1562 fechada, #1559 mergeada | P2 |
| `claude/fix-desfazer-massa-261227-1745` | `5782f6dedcaeda9178e87683693185958642cde3` | #1517 mergeada | contida em `0f404df3c` (#1517); 5 arquivo(s) mudaram depois |
| `claude/fix-destrava-migration-170000-261224-1320` | `0795c5cd355dd98443d898e569d0de21b2861324` | #1383 mergeada | contida em `3538ddeb2` (#1383); 1 arquivo(s) mudaram depois |
| `claude/fix-e098-csv-injection-291229-1545` | `9ec67f5940d3ac5d5b4dfe0db407e75b8a5d325e` | #1556 mergeada | P2 |
| `claude/fix-evento-entra-carimbado-261227-1515` | `f589f00d7b3091cac4917ee3ddc44eca9770e9b4` | #1521 mergeada | contida em `324d74655` (#1521); 3 arquivo(s) mudaram depois |
| `claude/fix-girar-tela-261227-1845` | `f47fc441fe73d76d3f85b284397b51b865efe61c` | - | P2 |
| `claude/fix-item-sem-gravacao-261227-1545` | `bc5263f2c60f8e2a1ed207b8a4f2ffe993ac42b3` | - | contida em `9e009a69a` (#1545); 7 arquivo(s) mudaram depois |
| `claude/fix-nome-auditoria-xbz-261227-1845` | `7f020ff700f76e65cbed1210f77506aa47b9dd5b` | - | P2 |
| `claude/fix-orcamento-centavos-edicao-261223-1252` | `cbfd15137d6d85457757e0fee9c9bb5d18f96d29` | #1348 mergeada | P2 |
| `claude/fix-pausa-compra-xbz-261227-1800` | `c9f9729751d3c5b95717dcc64b192abb3b4d969b` | #1529 mergeada | P2 |
| `claude/fix-prazo-dia-certo-rebase-291229-1600` | `727f8b54669a9466d9f48c9f5f8fb1fff7b6037c` | - | só 1 linha difere: `contratoCamposRotulos.test.tsx:78` ganhou o tipo em `3ae26805` (#1553) |
| `claude/fix-prazo-no-dia-certo-261229-1040` | `66e4df6addf462d48fad1fb097b47a6d242aa456` | #1553 mergeada | P2 |
| `claude/fix-pss-leitura-unica-261225-0230` | `58c36069ead9efac77a61056c52394f264a761a8` | #1398 mergeada | contida em `1d71a24a6` (#1398); 1 arquivo(s) mudaram depois |
| `claude/fix-receptor-quantidade-vazia-261229-0745` | `22c944dfdf99004b390d348a32da659704eb2f8f` | #1549 mergeada | P2 |
| `claude/fix-saldo-aplica-em-producao-261228-1645` | `99b866629c20732815b867bc868937ff25806035` | #1540 mergeada | contida em `da3c084dd` (#1540); 3 arquivo(s) mudaram depois |
| `claude/fix-saldo-so-com-mercadoria-aprovada-261227-1625` | `8e058536ef8a089be0548738cc207a4f476d25b9` | #1524 mergeada | contida em `d2ead27a9` (#1524); 4 arquivo(s) mudaram depois |
| `claude/fix-scanner-fecha-alerta-261225-1855` | `5e9edfc4d369263568d24825d12f0bbef1118f1a` | #1393 mergeada | contida em `3881673d7` (#1393); 1 arquivo(s) mudaram depois |
| `claude/fix-scim-filtro-261227-1640` | `5058b3dc519ba90b9374c77b375a4a73f5986299` | #1513 mergeada | P2 |
| `claude/fix-spot-registros-processados-291229-1430` | `c3578c58c211d38261bca30c0b20cec027297ec4` | #1554 mergeada | P2 |
| `claude/fix-titulo-urgencias-261227-1845` | `ce8f980e14b24c7676b7292fcc57f9be8550bb88` | - | P2 |
| `claude/fix-webauthn-register-exige-login-261229-0815` | `9ad032b886b49626fbe67d93944f15d60212c8a9` | #1551 mergeada | P2 |
| `claude/fix-xbz-carrinho-atualiza-261227-1845` | `b858c86918326d6f5df09177a117e0c021f177fb` | - | todas as linhas em D (`2528b8ed`); D só acrescenta a pausa de compra em `XbzCarrinhoTab.tsx:38` |
| `claude/fix-xbz-tela-261227-1800` | `ae777187142a45d2c53d2825c7dd62ebc8ba2824` | #1523 mergeada | contida em `63c1e8123` (#1523); 4 arquivo(s) mudaram depois |
| `claude/infra-fila-ci-261226-1735` | `71c140536fb135c1141af85fdbbb9b363c8af2dc` | #1475 mergeada | contida em `c86e6a9a4` (#1475); 1 arquivo(s) mudaram depois |
| `claude/infra-vercel-sem-previa-261226-1838` | `acca7b54984b44a2837ce7a9d358fa5ac16d8fdf` | #1479 mergeada | P2 |
| `claude/perf-indices-queries-lentas-261225-2300` | `bc3f90b2259ca2c97717542825801de9bba4aa14` | #1396 fechada | só o `ledger.json` difere, com as linhas já em D; migration idêntica e `20270101100000` no ledger de produção |
| `copilot/chore-consolida-tags-arquivo-26127-1530` | `39306b0af5cbcd88b9a0cb4560e1aa1656a1c177` | #1507 mergeada | P2 |
| `copilot/chore-e024-remove-hoc-permissao-261225-1100` | `c420c83d0dae479b9d0cd3893e09d4ce3a3f0e78` | #1418 mergeada | P2 |
| `copilot/chore-e188-seguranca-orfa-26126-1940` | `2d5a041298d66990b235fc0a1b12a15ed6fbbb13` | #1476 mergeada | contida em `e199c0619` (#1476); 1 arquivo(s) mudaram depois |
| `copilot/chore-execucao-plano-200-261225-1200` | `4828b14fee8a9a3867024214c09f2965c6776f97` | #1417 mergeada | 18 linhas tinham sumido em `46b1df16`; devolvidas na #1597 (`19922ed1`), depois P2 |
| `copilot/chore-manifesto-tags-261225-1000` | `86d594046673cb9ea59130e19f23ab271111fb3e` | #1414 mergeada | P2 |
| `copilot/chore-preserva-diag-resgate-26122-1000` | `dd5ec066bbebaeaa2c2c2ed36cb68a8aa3645b8a` | #1413 mergeada | P2 |
| `copilot/docs-atlas-e179-e187-26126-1600` | `f4c4d7eb176dcf952e0bc56785b43d48a8471da0` | #1471 mergeada | P2 |
| `copilot/docs-prova-bitrix-261225-1100` | `b6261e75f151508a146885aa16e91f854e623e7e` | #1416 mergeada | P2 |
| `copilot/docs-seguranca-backup-honestos-26126-1515` | `59b65c008b9a3bb1a05054778a0418bc0e244859` | #1470 mergeada | contida em `c11197fae` (#1470); 1 arquivo(s) mudaram depois |
| `copilot/feat-e054-fast-track-alcada-26122-1035` | `b0a30d602950b67b2c12dd4d6ceca82e3eab6296` | #1461 mergeada | P2 |
| `copilot/fila-161-261226-1314` | `c6899c68ec5a74756e18552e9ef30625be621051` | #1469 mergeada | contida em `6d492879c` (#1469); 4 arquivo(s) mudaram depois |
| `copilot/fila-205-261226-1634` | `aa7206832b098d4f8d09d6fbb724ede84a6ff402` | - | substituída por `939cd077` (#1481) e `3ae26805` (#1553): `isPastDay` e `differenceInCalendarDays` no lugar de `isPast` e `differenceInDays` |
| `copilot/fila-205-261226-1752` | `ed7ed4a841335eb586fe54bbb73f15714801fde0` | #1481 mergeada | contida em `939cd0773` (#1481); 13 arquivo(s) mudaram depois |
| `copilot/fila-221-261227-0121` | `dbeb271dfc8cf25b379f7aed84e73b1caaf95727` | #1509 mergeada | contida em `4ee49428f` (#1509); 6 arquivo(s) mudaram depois |
| `copilot/fix-buyer-le-tenant-26122-0800` | `3df3accf771c64cb6c0f016d19c062b5905d4b4d` | #1404 fechada | só o `ledger.json` difere, com as linhas já em D; `20270104090000` no ledger de produção |
| `copilot/fix-dependency-health-coldstart-26126-2115` | `be37aaae7b973be6c7ab24b2a43fb6518e361daf` | #1477 mergeada | P2 |
| `copilot/fix-e016-jwt-gateway-261225-1200` | `79544d4ade699ea98d1de50c81b331cc38147fc9` | #1420 mergeada | contida em `8398be13e` (#1420); 1 arquivo(s) mudaram depois |
| `copilot/fix-e017-menu-papeis-261225-1130` | `2d4ac77bd3c16201209d08e62cace2451842b54e` | #1419 mergeada | P2 |
| `copilot/fix-e030-e031-e034-dado-real-261225-1000` | `4c9d8e229f950008238b20eb6d365d00b41c5f82` | #1422 mergeada | P2 |
| `copilot/fix-e032-e033-e036-dado-real-261225-1200` | `4981717d2cc946533744d7f75b6d5e24fa2e94cd` | #1423 mergeada | contida em `f42a1ac67` (#1423); 1 arquivo(s) mudaram depois |
| `copilot/fix-e052-filtro-avancado-26123-0100` | `cbd4c18e5dd3d3976b28e025c03cf9fa6c1cafe8` | #1449 mergeada | contida em `707835a71` (#1449); 6 arquivo(s) mudaram depois |
| `copilot/fix-fiscal-events-servidor-26126-1850` | `8c5442bd23c5bf59334eced65cb97f344a2dbf1e` | #1473 fechada | mesma migration em D com outro carimbo: `20270110110000_fiscal_events_somente_servidor.sql`; em produção `authenticated` não grava e a policy de escrita não existe |
| `copilot/fix-fiscal-honesto-26126-1840` | `417ffe558b76ca674d0c7e029d5361fa7d6a8c6a` | #1472 mergeada | contida em `75cf93440` (#1472); 1 arquivo(s) mudaram depois |
| `copilot/fix-notifica-cascata-26127-2130` | `b4575c937dd0545d4eefb4ae6b45b6eb7358a2f1` | #1493 mergeada | P2 |
| `copilot/fix-temp-alert-26122-1100` | `fb6f085cc458b296a93ec244064d1744f0a39180` | #1408 fechada | só o `ledger.json` difere, com as linhas já em D; `20270105100000` no ledger de produção |
| `copilot/fix-truncate-homologacao-26122-1000` | `f9d2e81a24b889dbc8ff16c778c5be67b6d48c41` | #1407 fechada | só o `ledger.json` difere, com as linhas já em D; `20270104100000` no ledger de produção |
| `copilot/perf-indice-fornecedores-261225-1030` | `3ee883c2553f81e2e3fe3a25b4fed128cd24698d` | #1415 mergeada | contida em `c41f2f43c` (#1415); 1 arquivo(s) mudaram depois |
| `fix/resolve-1357` | `ff801ba0a9e5aed87eb0f4c8b8aea33a4d367449` | - | P2 |
| `resgate/20261223/claude/chore-aplicar-migrations-qa-261124-1612-a5f5608` | `a5f5608719c72e602d0a28b3350ebadc18a61309` | - | sonda temporária; consultas em `supabase/diagnostico/sonda_estado_banco.sql`, canal antigo descartado de propósito em `supabase/diagnostico/LEIA-ME.md` |
| `resgate/20261223/claude/chore-smoke-edges-negocio-261121-1526-7aa6f4d` | `7aa6f4dda7f5d7b8ab7442f62d21b16942bfca91` | #1369 fechada | blob `1a20c9fa` idêntico em `supabase/diagnostico/` (`e70c3b0a`, #1413) |
| `resgate/20261223/claude/chore-sonda-paridade-migrations-261124-1604-9571ff2` | `9571ff2c312775b73678e3379070912442624125` | - | sonda temporária; consultas em `supabase/diagnostico/sonda_estado_banco.sql`, canal antigo descartado de propósito em `supabase/diagnostico/LEIA-ME.md` |
| `resgate/20261223/claude/diag-migrations-aplicadas-261126-2115-88ee6c7` | `88ee6c70a2e9078136117ae029cbdeff22881a93` | #1370 fechada | blobs `ee8103fd` e `6ba88ca8` idênticos em `supabase/diagnostico/` (`e70c3b0a`, #1413) |
| `resgate/20261223/claude/diag-orcamento-261126-2210-f5ae583` | `f5ae583abfc2c0f7446836123860bc80c7b5837c` | #1371 fechada | blob `96a852de` idêntico em `supabase/diagnostico/` (`e70c3b0a`, #1413) |
| `claude/fix-plano-200-status-perdido-261231-1150` | `789f0082bce0006e9d507e8384fcd43ac7ee9a31` | #1597 mergeada | criada nesta sessão; P2 depois do merge |
| `claude/chore-auditoria-branches-261231-1225` | ponta da PR deste relatório | PR deste relatório | criada nesta sessão; excluída depois do merge, com P2 |

## MANTIDA

O conteúdo falta na `main` e é grande ou traz DDL. A porcentagem diz quanto do que falta já está numa PR aberta. Nenhuma das migrations citadas consta no ledger de produção.

| Branch | SHA | PR | O que falta |
|---|---|---|---|
| 1. `claude/chore-inventario-301231-1210` | `516d7b1ce` | - | faltam 253 linhas em 3 arquivos; já em PR aberta: #1539 100%. Arquivos gerados em `inventario/estado/` |
| 2. `claude/feat-aviso-recusado-pelo-financeiro-261229-1105` | `8e761165b` | - | faltam 3997 linhas em 32 arquivos; já em PR aberta: #1550 90%, #1568 88%, #1548 83%. DDL: 20270111180000, 20270111190000, 20270111200000 |
| 3. `claude/feat-compra-encerrada-261227-1700` | `146382828` | #1527 fechada | faltam 1601 linhas em 12 arquivos; já em PR aberta: #1568 99%, #1550 99%, #1534 99%. DDL: 20270111180000 |
| 4. `claude/feat-lote-banco-aberto-rebase-291229-1700` | `a3d3dd943` | - | faltam 9332 linhas em 111 arquivos; já em PR aberta: #1533 65%, #1532 64%, #1568 64%. DDL: 20270111090000, 20270111100000, 20270111110000, 20270111130000, 20270111180000, 20270111190000 |
| 5. `claude/feat-ocorrencia-integracao-rebase-291229-1630` | `76020a9bf` | - | faltam 3383 linhas em 16 arquivos; já em PR aberta: #1548 100%, #1550 97%, #1568 96%. DDL: 20270111180000, 20270111190000 |
| 6. `claude/feat-ocorrencia-resolvida-261227-1730` | `f2bb24a16` | - | faltam 3257 linhas em 20 arquivos; já em PR aberta: #1550 96%, #1568 95%, #1534 94%. DDL: 20270111180000, 20270111190000 |
| 7. `claude/feat-ocorrencia-resolvida-281228-2230` | `8cedd2717` | #1547 fechada | faltam 3209 linhas em 20 arquivos; já em PR aberta: #1534 96%, #1532 96%, #1533 96%. DDL: 20270111180000, 20270111190000 |
| 8. `claude/feat-orcamento-reserva-consumo-261227-1420` | `90767badb` | #1499 fechada | faltam 2441 linhas em 21 arquivos; já em PR aberta: #1589 95%. DDL: 20270111110000 |
| 9. `claude/feat-portal-isolamento-261227-1420` | `1fc2847f6` | #1500 fechada | faltam 1121 linhas em 22 arquivos; já em PR aberta: #1596 99%, #1590 99%, #1510 99%. DDL: 20270111120000 |
| 10. `claude/feat-portal-proposta-261227-1600` | `015074868` | #1511 fechada | faltam 4917 linhas em 61 arquivos; já em PR aberta: #1596 100%, #1590 100%, #1510 68%. DDL: 20270111120000, 20270111140000, 20270111150000 |
| 11. `claude/fix-xbz-escrita-261227-1420` | `69a7d7abe` | #1496 fechada | faltam 794 linhas em 11 arquivos; já em PR aberta: #1588 100%. DDL: 20270111090000 |
| 12. `copilot/resgate-ocorrencia-261230` | `60d224578` | - | faltam 1563 linhas em 3 arquivos (migration, rollback e teste de 20270111190000); já em PR aberta: #1548 99%, #1568 99%, #1550 99% |
| 13. `copilot/resgate-ocorrencia-stash-261230` | `3b9d85b0c` | - | faltam 3416 linhas em 20 arquivos; já em PR aberta: #1550 99%, #1568 97%, #1548 92%. DDL: 20270111180000, 20270111190000 |
| 14. `dependabot/bun/desenvolvimento-2aa7a84387` | `b80167770` | #1537 fechada | bot: `bun.lock` e `package.json`, sem portar |
| 15. `dependabot/bun/producao-minor-patch-3cc7d86095` | `6ae41b210` | #1536 fechada | bot: `bun.lock` e `package.json`, sem portar |
| 16. `dependabot/bun/react-i18next-18.0.5` | `73a70174b` | #1538 fechada | bot: `bun.lock` e `package.json`, sem portar |

### Arquivos que faltam, por branch

O número é o da branch na tabela acima.

- **1**: `inventario/estado/` banco.json, edges.json, rotas.json
- **2**: `src/components/pedidos/` AvisosRecusadosPeloFinanceiro.tsx; `src/components/pedidos/__tests__/` avisosRecusadosPeloFinanceiro.test.tsx; `src/hooks/` useAvisosRecusados.ts; `src/pages/admin/` alertRunbooks.ts; `supabase/functions/eventos-inbox/` avisoRecusado.ts, avisoRecusado_test.ts, index.ts; `supabase/migrations/` 20270111200000_aviso_recusado_pelo_financeiro.sql; `supabase/rollbacks/` 20270111200000_revert_aviso_recusado_pelo_financeiro.sql; `supabase/tests/sql/` aviso_recusado.test.sql
- **2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13**: `supabase/migrations/` ledger.json
- **2, 3, 4, 5, 6, 7, 13**: `src/hooks/` usePedidoOcorrencias.ts, useSituacaoDaCompra.ts; `supabase/migrations/` 20270111180000_compra_encerrada_e_quantidade.sql; `supabase/rollbacks/` 20270111180000_revert_compra_encerrada_e_quantidade.sql; `supabase/tests/sql/` compra_encerrada.stub.sql, compra_encerrada.test.sql, triagem_ok.sh
- **2, 3, 4, 6, 7, 13**: `src/components/pedidos/` SituacaoDaCompra.tsx, TriagemRecebimentoCard.tsx; `src/components/pedidos/__tests__/` situacaoDaCompra.test.tsx; `src/pages/pedidos/` PedidoDetailsDialog.tsx; `src/pages/pedidos/__tests__/` previsaoProducaoTela.test.tsx
- **2, 4, 5, 6, 7, 13**: `src/components/pedidos/` OcorrenciasFornecedorPedido.tsx; `src/components/pedidos/__tests__/` ocorrenciasFornecedorPedido.test.tsx; `src/hooks/__tests__/` usePedidoOcorrencias.test.tsx; `supabase/migrations/` 20270111190000_ocorrencia_resolvida.sql; `supabase/rollbacks/` 20270111190000_revert_ocorrencia_resolvida.sql; `supabase/tests/sql/` ocorrencia_resolvida.stub.sql, ocorrencia_resolvida.test.sql
- **2, 5**: `supabase/tests/sql/` ocorrencia_ao_mesmo_tempo.sql, ocorrencia_qualquer_ordem.test.sql
- **2, 6, 7, 13**: `supabase/functions/eventos-inbox/` ocorrenciaAberta.ts
- **4**: `./` package-lock.json; `src/features/aprovacoes/__tests__/` pedidoProprioTelas.test.tsx; `src/lib/__tests__/` orcamentoLiberaComprometido.test.ts; `src/pages/catalogo-xbz/` XbzCarrinhoTab.tsx, XbzCatalogoTab.tsx; `src/pages/cotacao/` CotacoesComerciais.tsx; `src/stores/` slaSettingsStore.ts; `src/stores/__tests__/` slaSettingsStore.test.ts; `supabase/migrations/` 20270111100000_cron_repara_comando_estatico.sql, 20270111130000_sla_config_por_empresa.sql; `supabase/rollbacks/` 20270111100000_revert_cron_repara_comando_estatico.sql, 20270111110000_revert_orcamento_reserva_consumo.sql, 20270111130000_revert_sla_config_por_empresa.sql
- **4, 8**: `src/components/compras/` NovaSolicitacaoModal.tsx; `src/components/pedidos/` SolicitarPagamentoDialog.tsx; `src/components/pedidos/__tests__/` pedirPagamentoBotao.test.tsx; `src/features/aprovacoes/` decidirSolicitacao.ts; `src/features/cotacoes/hooks/` useCotacoes.ts; `src/features/cotacoes/hooks/__tests__/` useCotacoes.escrita.test.tsx; `src/hooks/` useApprovalWorkflow.ts; `src/hooks/__tests__/` useApprovalWorkflow.escrita.test.tsx; `src/lib/` motivoOrcamento.ts; `src/pages/configuracoes/` ConfiguracoesCentroCusto.tsx, ExtratoCentroCustoDialog.tsx; `src/pages/configuracoes/__tests__/` centroCustoExtratoExclusao.test.tsx; `src/pages/orcamentos/` Orcamentos.tsx; `supabase/migrations/` 20270111110000_orcamento_reserva_na_aprovacao_consumo_no_pagamento.sql; `supabase/tests/sql/` orcamento_reserva_consumo.sh, orcamento_reserva_consumo.stub.sql, orcamento_reserva_consumo.test.sql
- **4, 9, 10**: `docs/mapa/` MATRIZ_EDGE_TABELA.md; `supabase/functions/_shared/` sessao_interna.test.ts, sessao_interna.ts; `supabase/functions/ai-demand-prediction/` index.ts; `supabase/functions/ai-negotiation/` index.ts; `supabase/functions/ai-supplier-risk/` index.ts; `supabase/functions/ai-supplier-suggestion/` index.ts; `supabase/functions/check-sla-alerts/` index.ts; `supabase/functions/dependency-health/` index.ts; `supabase/functions/escalate-solicitacao/` index.ts; `supabase/functions/external-db-bridge/` index.ts; `supabase/functions/process-invoice-idp/` index.ts; `supabase/functions/process-solicitacao-neural/` index.ts; `supabase/functions/scim-v2/` index.ts, portal.test.ts, portal.ts
- **4, 10**: `./` deploy_edge_functions_promo_supply.sh; `src/components/ui/__tests__/` card.cliques.test.tsx; `src/features/auth/__tests__/` ProtectedRoute.test.tsx, useAuth.portal.test.tsx; `src/features/auth/components/` ProtectedRoute.tsx; `src/features/auth/hooks/` useAuth.tsx; `src/hooks/` usePortalConvites.ts, useSourcingWorkflow.ts; `src/hooks/__tests__/` useSourcingWorkflow.reabrirConvite.test.tsx; `src/pages/portal/` FormularioProposta.tsx, PortalConvite.tsx, PortalConvites.tsx, PortalEntrar.tsx, PortalShell.tsx, rotulos.ts; `src/pages/portal-fornecedor/` ConvitesDeSourcing.tsx, PortalFornecedor.tsx; `src/pages/portal-fornecedor/__tests__/` PortalFornecedor.convite.test.tsx; `src/pages/portal/__tests__/` portal.test.tsx; `src/pages/sourcing/` AcessoPortalCard.tsx, ComparativoLotes.tsx, QuestionarioRFxTab.tsx, RFxDetails.tsx, RespostasDaProposta.tsx; `src/pages/sourcing/__tests__/` AcessoPortalCard.test.tsx, RFxDetails.comparativoLotes.test.tsx, RFxDetails.editarEvento.test.tsx, RFxDetails.workflow.test.tsx; `src/routes/` AppRoutes.tsx; `supabase/` config.toml; `supabase/functions/_shared/` contracts.ts, contratos_edges.test.ts; `supabase/functions/portal-fornecedor-convite/` acoes.ts, acoes_test.ts, index.ts
- **4, 11**: `DOCS/INTEGRACOES/` XBZ.md; `docs/agentes/` servicos-externos.md; `supabase/functions/_shared/` xbz_carrinho.ts, xbz_client.ts, xbz_client_escrita_test.ts; `supabase/functions/xbz-proxy/` index.ts; `supabase/migrations/` 20270111090000_xbz_api_write.sql; `supabase/rollbacks/` 20270111090000_revert_xbz_api_write.sql; `supabase/tests/sql/` xbz_api_write.sh, xbz_api_write.stub.sql, xbz_api_write.test.sql
- **8**: `docs/agentes/` regras-dominio.md, secdef-classificacao.md; `src/components/compras/dashboard/` UrgencyDetailsSheet.tsx; `src/features/aprovacoes/__tests__/` decidirSolicitacao.test.ts
- **9, 10**: `scripts/` rls-audit.ts; `scripts/ci/` scripts-operacionais.unit.mjs; `supabase/migrations/` 20270111120000_portal_fornecedor_isolamento.sql; `supabase/tests/sql/` portal_isolamento.sh, portal_isolamento.stub.sql, portal_isolamento.test.sql
- **10**: `supabase/migrations/` 20270111140000_portal_fornecedor_leitura.sql, 20270111150000_portal_fornecedor_proposta.sql; `supabase/tests/sql/` portal_leitura.test.sql, portal_proposta.test.sql

## ATIVA

Último commit há menos de 24h no inventário. Não foram tocadas.

| Branch | SHA | PR |
|---|---|---|
| `automation/inventario-estado` | `002b1c624` | #1539 aberta |
| `claude/feat-alcada-por-papel-261229-1425` | `1d1da329c` | #1561 aberta |
| `claude/feat-cotacao-fora-do-catalogo-261227-1600` | `e39bf5647` | #1526 aberta |
| `claude/feat-curadoria-trabalho-perdido-271227-2350` | `9b3e3ed54` | #1532 aberta |
| `claude/feat-lote-banco-aberto-281227-1000` | `e49dec191` | #1534 aberta |
| `claude/feat-ocorrencia-integracao-301230-0050` | `b068b5e0b` | #1548 aberta |
| `claude/feat-ocorrencia-resolvida-261229-0755` | `5ded2b792` | #1550 aberta |
| `claude/feat-portal-convite-261227-1600` | `911e65d28` | #1510 aberta |
| `claude/fix-provas-e-aprovacoes-281227-0900` | `a55a8961f` | #1533 aberta |
| `claude/fix-resgate-aviso-financeiro-291229-1815` | `788288c60` | #1558 aberta |
| `contexto` | `7c6b2ed21` | - |
| `copilot/diag-1533-311231` | `5cab56e67` | - |
| `copilot/feat-alcada-por-papel-1561-301231-0430` | `ccd442a88` | #1591 aberta |
| `copilot/feat-compra-encerrada-1527-301230-1126` | `72384904e` | #1569 aberta |
| `copilot/feat-e369-teste-alcada-311231` | `aae3bec62` | #1595 aberta |
| `copilot/feat-ocorrencia-desconto-1550-301230-1258` | `5dd4b802f` | #1579 aberta |
| `copilot/feat-ocorrencia-resolvida-1550-301230-1013` | `3ccd650bf` | #1566 aberta |
| `copilot/feat-orcamento-1499-301230-1258` | `82aa1e4c3` | #1574 fechada |
| `copilot/feat-orcamento-1499-301231-0230` | `62d63f46c` | #1589 aberta |
| `copilot/feat-portal-fornecedor-1532-301230-1258` | `a6b7405f8` | #1578 aberta |
| `copilot/feat-portal-proposta-1511-301231-0330` | `115664c95` | #1590 aberta |
| `copilot/feat-provas-e-aprovacoes-1533-301230-1058` | `859060ec2` | #1568 aberta |
| `copilot/feat-sla-1504-301230-1258` | `9bdba2869` | #1575 mergeada |
| `copilot/feat-xbz-escrita-1496-301231-0200` | `f0bc2aab5` | #1588 aberta |
| `copilot/fix-1495-cron-310100-0030` | `3a0a44fb9` | - |
| `copilot/fix-1495-rebase-301230-2215` | `e99919884` | #1582 fechada |
| `copilot/fix-1498-sod-e-escalacao-301230-0300` | `70c906b03` | #1587 mergeada |
| `copilot/fix-1526-pedidos-do-orcamento-301231-0110` | `f4d4d9931` | - |
| `copilot/fix-1534-311231` | `fc3bca9bf` | - |
| `copilot/fix-1552-contrato-301230-2235` | `8758d7da5` | #1583 mergeada |
| `copilot/fix-1558-aviso-recusado-310100-0040` | `bc1b24fc1` | - |
| `copilot/fix-e181-arquivamento-26` | `aa9d2d2e` | versão mais nova da #1564: autor do arquivamento sempre do usuário logado, sem execução anônima, e desfazer que recusa havendo registro arquivado. Mergear a #1564 sem isso perde a correção |
| `copilot/fix-1569-ordem-301230-2340` | `fd75a8812` | - |
| `copilot/fix-1571-autoaprovacao-301230-2255` | `0c6008290` | #1585 mergeada |
| `copilot/fix-autoaprovacao-1498-301230-1258` | `a2a601e79` | #1571 fechada |
| `copilot/fix-cron-comando-estatico-26127-2150` | `5f622b6e3` | #1495 aberta |
| `copilot/fix-destino-finance-ocorrencia-1564-301230-0945` | `6c5d99f35` | #1565 fechada |
| `copilot/fix-e181-arquivamento-26` | `aa9d2d2e4` | - |
| `copilot/fix-e181-arquivamento-261230-1200` | `430bc3269` | #1564 aberta |
| `copilot/fix-orcamento-1589-301231-0200` | `ef4fa3847` | - |
| `copilot/fix-portal-1590-301231-0215` | `e70809e0d` | - |
| `copilot/fix-testes-sql-portal-311231` | `f3340d15a` | #1596 aberta |
| `copilot/fix-xbz-escrita-1496-301230-1258` | `5e04410a9` | #1573 fechada |

## Anotado, sem corrigir

- **Deploy da Vercel bloqueado**: o último deploy concluído é o de `0f404df3` (27/12). A partir de `d29c5e71` nenhum commit da `main` tem deploy concluído, e o status traz "Deployment was blocked". Em 31/12, `https://promo-supply-v2.vercel.app` responde 503 `DEPLOYMENT_PAUSED`. Causa no painel não verificada: o acesso ao time respondeu 403.
- `46b1df16` (#1424) também voltou E045, E046, E047 e E048 para `liberada` em `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`; a #1425 as tinha concluído.
- As mesmas entregas (ocorrência, portal, orçamento) estão repetidas em várias PRs abertas, com DDL aguardando o dono.
- O remoto tem 591 `refs/autosave/*` e 1.213 `refs/arquivo/*`. Não são branches e não foram tocadas.

## Segunda conferência, 31/12/2026

Pergunta: o que foi descartado (81 branches excluídas e 7 PRs repetidas fechadas) levou junto trabalho de outro agente, mesmo parcial? Base: `22a619f5`.

**Como foi feita.** Cada linha acrescentada pelas branches excluídas foi procurada na `main` inteira. Depois, o histórico da `main` foi varrido atrás de PR que apagou o que outra tinha acabado de entregar.

**Excluídas e fechadas.** Os commits das 81 continuam recuperáveis pelos SHAs acima. Nenhuma funcionalidade se perdeu nelas: o que não está igual na `main` foi trocado por versão posterior.

**Trabalho perdido por PR que passou por cima de outra** (anterior à limpeza):

| O que sumiu | Entregue em | Apagado por | Situação |
|---|---|---|---|
| Cartões do topo de Solicitações com o total do banco (E051) | #1440 `345416db` | #1449 `707835a7` | falta na `main`; pronta em `claude/fix-e051-indicadores-total-real-261231-1550` (`e8ef1c34`), sem PR porque a #1564 aberta altera `Solicitacoes.tsx` |
| Abertura, itens e aprovações no histórico do pedido | #789 `ef612b53` | #819 `eeb20ff5` | falta na `main`; pronta em `claude/fix-historico-do-pedido-261231-1550` (`77728c2f`), sem PR porque #1532, #1533, #1534, #1558 e #1568 abertas alteram `PedidoDetailsDialog.tsx` |
| Mês clicado no gráfico do histórico | #790 `9d094671` | #819 | voltou na #857 |
| Aviso de que a assinatura não era gravada | `1bf5c1b1` | #819 | resolvido na #901: a assinatura passou a ser gravada |
| Aviso de que o ERP não sincronizava | #654 `d391dd76` | #819 | resolvido: a tela descreve o comportamento atual (#1488) |

As duas branches prontas foram testadas e não criam conflito novo com essas PRs. Não apagar.

**Banco.** As 218 funções com mais de uma versão nas migrations foram comparadas por script. Em dez uma versão desfez outra; nove foram troca intencional (corpo relido em produção ou motivo escrito na migration). Uma foi perda: a subida do kit (`20270110100000`) tirou `tarefas-varrer-prazos` de `promo_tarefas_agenda_saude`, e o robô ficou sem vigilância. Correção em `20270113100000`.

**Remoções.** Nenhuma rota sumiu desde 15/11. Os 19 arquivos removidos de `src/` e das edges saíram em commits cujo título diz a remoção ou a troca.

**Entregue pela metade.** `src/pages/cotacao/PedidosDoOrcamento.tsx` está na `main`, com teste, mas nenhuma tela o usa. A ligação em `CotacoesComerciais.tsx` está na #1526, aberta.

**Branches sem PR com trabalho próprio: não apagar.**

| Branch | SHA | O que só existe nela |
|---|---|---|
| `copilot/fix-ci-1595-311231` | `e3710101` | recusa gerar ordem sem solicitação antes de enviar ao banco, com teste de tela |
| `copilot/fix-1564-arquivar-310100-0100` | `06ea3653` | arquivo de desfazer do arquivamento, que a #1564 não tem |
| `copilot/fix-destino-finance-ocorrencia-1564-301230-0945` | `6c5d99f3` | `workflowSemRegraVaiParaDLQ.test.ts` adaptado à alçada por papel |
| `copilot/fix-ci-1589-311231` | `806aec12` | registro no razão do saldo antigo sem documento |
