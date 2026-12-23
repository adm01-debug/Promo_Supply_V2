# AUDITORIA DE DESIGN — Promo Supply V2

Commit auditado: `b3e41c2` · 23/12/2026 · 784 arquivos, 149.625 linhas (sem testes nem tipos gerados) · 63 rotas · 263 componentes compartilhados.
Arquivos irmãos: [`PADRAO-ALVO.md`](PADRAO-ALVO.md) (o padrão decidido) e [`PLANO-150.md`](PLANO-150.md) (as etapas).

**Sumário:** [1 Resumo para o dono](#1-resumo-para-o-dono) · [2 O que importa neste sistema](#2-o-que-importa-neste-sistema) · [3 Linha de base](#3-linha-de-base) · [4 Inventário](#4-inventário) · [5 Espaços vazios e quebras](#5-espaços-vazios-e-quebras) · [6 Percurso das tarefas e achados por tela](#6-percurso-das-tarefas-e-achados-por-tela) · [7 Cobertura](#7-cobertura) · [8 Fora de escopo e não verificado](#8-fora-de-escopo-e-não-verificado) · [Anexos A a C](#anexo-a--estados-acessibilidade-e-navegação)

---

## 1. Resumo para o dono

O sistema funciona e tem uma base visual boa. O que cansa quem usa é a **proporção**: títulos, cartões e enfeites ocupam a tela, e a lista de trabalho fica lá embaixo. Em um notebook comum (1366 × 768), nenhuma das 27 telas com tabela mostra 8 linhas sem rolar, e 9 não mostram nenhuma.

### Nota por assunto

| Assunto | Nota | O número que sustenta |
|---|---|---|
| Tamanho e proporção | 3 | 28 telas de trabalho com título acima de 28 px; 1.013 textos menores que 12 px |
| Espaço vazio e posição | 3 | 0 de 27 telas com tabela mostram 8 linhas em 1366 px; o Painel de Compras reserva 64.185 px de altura e usa 17.475 |
| Quebras de design | 3 | o cabeçalho passa da borda em 56 de 56 telas internas; no notebook, o menu do usuário some |
| Letras (tamanho, peso, caixa) | 5 | 72% dos tamanhos e 70% dos pesos no padrão; 898 usos de caixa alta |
| Cor e contraste | 4 | 62% das cores vêm do padrão; 1.490 usos de branco, preto ou cinza fixo em texto, fundo ou borda não mudam com o tema e somem no claro |
| Espaçamento | 7 | 88% a 92% dos valores no padrão |
| Forma (cantos, sombras) | 5 | 20 cantos e 63 sombras diferentes; o padrão usa 4 e 3 |
| Peças da tela (botão, cartão, selo) | 4 | 62% dos cartões e dos selos e 36% dos botões são ajustados à mão; 178 cartões de número em 38 formatos |
| Carregando, vazio e erro | 4 | 33 de 61 telas não avisam quando a leitura falha; 6 afirmam algo falso |
| Navegação e nomes | 2 | 5 de 48 telas têm o mesmo nome no menu, na trilha e no título |
| Celular | 4 | 3 das 27 telas com tabela viram cartão no celular; as outras rolam para o lado |
| Acessibilidade | 5 | 79% dos campos têm rótulo; 94 botões só com ícone não têm nome para leitor de tela |
| Movimento | 5 | já respeita quem pede menos animação; só 22% das durações no padrão |
| Textos e formatos | 5 | 95% com acento e 91% sem inglês; 0 de 32 campos de dinheiro com máscara |

**Média: 4,2.** A nota mede distância até o padrão-alvo, não a utilidade do sistema. Critério: 0 a 3 atrapalha o trabalho diário, 4 a 6 funciona com esforço, 7 a 10 está no padrão.

### Os 10 piores problemas

| # | O que acontece | Onde |
|---|---|---|
| 1 | No notebook, o sino e o menu do usuário (perfil, sair) ficam fora da tela, sem como alcançar | `src/features/layout/components/MainLayout.tsx:103`, `src/features/layout/components/HeaderActions.tsx:136` |
| 2 | O Painel de Compras tem cerca de 73% de espaço em branco: todo bloco ganha a altura do maior | `src/components/compras/DraggableDashboard.tsx:419` |
| 3 | Pedidos, Pagamentos, Fornecedores, Relatórios e Histórico abrem sem nenhuma linha à vista | `src/pages/pagamentos/Pagamentos.tsx:180`, `src/pages/pedidos/Pedidos.tsx:314` |
| 4 | Na escolha do fornecedor, os botões cobrem preço e prazo, e o prazo aparece como "UNDEFINED DIAS" | `src/components/compras/RankingCotacoes.tsx:412`, `src/components/compras/StrategicQuoteTable.tsx:61` |
| 5 | As quatro abas de Aprovações aparecem só com ícone, sem nome, em qualquer tela | `src/pages/aprovacoes/Aprovacoes.tsx:169` |
| 6 | A janela Nova Solicitação não rola no notebook: o botão Próximo quase some | `src/components/compras/NovaSolicitacaoModal.tsx:633` |
| 7 | No tema claro, títulos, valores e botões somem (branco no branco) | `src/pages/solicitacoes/Solicitacoes.tsx:396`, `src/pages/cotacao/Cotacao.tsx:453` |
| 8 | Quando a leitura falha, o Recebimento diz "Todos os pedidos foram recebidos" | `src/pages/recebimento/RecebimentoOffline.tsx:701` |
| 9 | O menu diz um nome e a tela diz outro: Cotações abre "Quotation Cockpit", Fornecedores abre "Rede de Parceiros" | `src/features/layout/components/AppSidebar.tsx:95`, `src/pages/fornecedores/Fornecedores.tsx:229` |
| 10 | Quatro botões flutuantes disputam o canto da tela e cobrem filtro, menu da linha e uns aos outros | `src/features/layout/components/QuickActionsFAB.tsx:118`, `src/components/navigation/BackToTop.tsx:41` |

### O que a equipe vai perceber depois

- Abrir Pedidos, Pagamentos ou Fornecedores e já ver as linhas, sem rolar.
- Encontrar sino, perfil e sair no lugar de sempre, em qualquer tela.
- Ler preço, prazo e fornecedor sem botão por cima, e saber qual é a ação principal.
- Ver o mesmo nome no menu, no título e na aba do navegador, em português.
- Usar o tema claro sem texto sumindo e o celular sem rolar para o lado.
- Quando algo falhar, ler o que aconteceu e tocar em "Tentar de novo".

---

## 2. O que importa neste sistema

### 2.1 Referências externas usadas

| Fonte | O que foi aproveitado |
|---|---|
| [SAP Fiori — densidade](https://www.sap.com/design-system/fiori-design-web/v1-136/foundations/visual/cozy-compact) | ERP com mouse e teclado usa densidade compacta (linha de 32 px); toque usa 44 px; o tamanho da letra não muda entre as duas; não misturar as densidades na mesma tela |
| [IBM Carbon — tabela de dados](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/specifications) | linhas de 24, 32, 40, 48 ou 64 px; cabeçalho e texto de 14 px; título de 20 px; 16 px entre colunas |

Conclusão para este sistema: ferramenta de trabalho o dia inteiro, em notebook, com muitos registros. Vale a densidade compacta no computador, a linha à vista na primeira tela e o toque de 44 px só no celular (galpão e aprovação na rua).

### 2.2 Para que serve

| Item | Resposta | Evidência |
|---|---|---|
| Função | Compras B2B de ponta a ponta: solicitação → cotação → aprovação → ordem de compra → acompanhamento → recebimento → devolução; pagamento é só consulta e pedido de pagamento | menu em src/features/layout/components/AppSidebar.tsx:88-119; "tela somente leitura do status vindo do Finance" em src/pages/pagamentos/Pagamentos.tsx:69-70 |
| Tipo de uso | ERP interno, uso contínuo por equipe pequena (12 usuários em 02/12/2026) | docs/agentes/regras-dominio.md:47 |
| Volume que manda no layout | 292 solicitações (valor nulo em 284, data nula em 283); 1.944 fornecedores | src/pages/solicitacoes/Solicitacoes.tsx:229-230; docs/pendencias/_indice.md:257 |
| Tamanho | 63 rotas de produto (65 `<Route path>` menos 2 `/__dev`), 48 itens de menu em 6 seções | src/routes/AppRoutes.tsx:102-205; src/features/layout/components/AppSidebar.tsx:79-167 |
| Regra de negócio escrita por humano no contexto | nada encontrado (`ctx/docs/contexto/regras/manual` só tem README e TEMPLATE) | listagem da pasta |

### 2.3 Perfis reais e acesso

`hasRole` deixa admin passar em tudo; rota sem `requiredRole` só exige login (src/features/auth/components/ProtectedRoute.tsx:126-128). Listas em src/routes/papeisPorRota.ts:16-33.

| Perfil | Entra em | Não entra em | Observação |
|---|---|---|---|
| admin | as 63 | — | único que vê Auditoria e `/admin/*` (src/routes/papeisPorRota.ts:21) |
| coordinator | Ordem, Financeiro, Contrato, Aprovação, Orçamento, Licitação | `/auditoria`, `/admin/*`, portal | perfil que aprova (src/routes/papeisPorRota.ts:19) |
| finance | igual ao coordinator menos `/licitacoes` | idem + licitações | src/routes/papeisPorRota.ts:16-22 |
| buyer | Ordem, Financeiro, Contrato | `/aprovacoes`, `/orcamentos`, `/licitacoes`, admin | perfil que mais tempo passa no sistema (dono do fio solicitação → recebimento) |
| diretor, assistente, viewer | só as 8 rotas abertas: `/compras`, `/solicitacoes`, `/seguranca`, `/kanban`, `/catalogo-produtos`, `/estoque`, `/perfil`, `/configuracoes-centro-custo` | todo o resto | nenhum dos três aparece em src/routes/papeisPorRota.ts:16-33. Diretor e assistente são aprovadores na alçada (src/features/aprovacoes/alcadaSolicitacao.ts:17-20), mas `/aprovacoes` os barra; zero usuário com papel diretor (src/features/aprovacoes/alcadaSolicitacao.ts:235). Ver "Fora de escopo" |
| supplier | portal + as 8 abertas | todo o resto | src/routes/papeisPorRota.ts:33; src/routes/AppRoutes.tsx:185 |

### 2.4 Onde é usado

| Contexto | Evidência | Peso |
|---|---|---|
| Notebook de escritório (1366×768) | tabelas largas, arrastar em kanban, atalhos de teclado (src/hooks/useKeyboardShortcuts.ts:48), menu fixo de 256 px (src/features/layout/components/AppSidebar.tsx:400), conteúdo até 1600 px (src/features/layout/components/MainLayout.tsx:194) | principal |
| Monitor grande (1920) | mesmo layout; só 9 classes `xl:`/`2xl:` no `src` | secundário |
| Celular, no galpão | Recebimento com fila local e sincronização (src/pages/recebimento/RecebimentoOffline.tsx:468-585; src/pages/recebimento/recebimentoHelpers.ts:101), cartão arrastável (src/components/mobile/SwipeableListItem.tsx:139), barra inferior (src/components/mobile/BottomNavigation.tsx:58-71) | principal para `/recebimento` |
| Celular, na rua | PWA instalável, retrato (vite.config.ts:34-46; src/components/pwa/PWAInstallPrompt.tsx:44), push (vite.config.ts:73) | aprovação e consulta de pedido |
| Troca tabela → cartão no celular | só 3 páginas usam `useIsMobile`: src/pages/pedidos/Pedidos.tsx:90, src/pages/fornecedores/Fornecedores.tsx:68, src/pages/pagamentos/Pagamentos.tsx:64 | as demais tabelas rolam na horizontal |

### 2.5 Tarefas frequentes por perfil, passo a passo

Frequência é **inferida** do fluxo e do volume; não há telemetria de uso consultada (NÃO VERIFICADO).

#### 2.5.1 Buyer (comprador)

| # | Tarefa | Passos (tela → ação → tela) |
|---|---|---|
| B1 | Abrir o dia e achar o que está atrasado | `/compras` → faixa de urgência e bloco de urgentes (src/pages/dashboard/ComprasDashboard.tsx:255-286) → "VER TUDO" (:263) → `/solicitacoes` |
| B2 | Criar solicitação | `/solicitacoes` → "Nova Solicitação" (src/components/compras/NovaSolicitacaoModal.tsx:624) → 4 passos (:70-74) → "PRÓXIMO" (:765) → "FINALIZAR SOLICITAÇÃO" (:769-777) → aviso com número (:442) → `/solicitacoes` |
| B3 | Cotar | `/solicitacoes` → trocar para "LIST" (src/pages/solicitacoes/Solicitacoes.tsx:449) → "Quote Now" no cartão (src/components/compras/SolicitacaoCard.tsx:75) → `/cotacao?id=` → "ADD QUOTE" (src/pages/cotacao/Cotacao.tsx:462-464) ou "PEDIR PELO ZAPP" (:465-472) → salvar no modal (src/components/compras/CotacaoManualModal.tsx:357) |
| B4 | Comparar e escolher fornecedor | `/cotacao?id=` → três cartões de sugestão (src/components/compras/StrategicQuoteTable.tsx:123-137) ou ranking → "SELECT" (src/components/compras/RankingCotacoes.tsx:389-407) → justificativa quando não é a primeira (:101-108) → "Confirm Selection" (:521-527) → aviso (src/features/cotacoes/hooks/useCotacoes.ts:249-251) |
| B5 | Gerar ordem de compra | `/solicitacoes` → "LIST" → "Generate PO" (src/components/compras/SolicitacaoCard.tsx:83) → `/gerar-ordem?solicitacao=` → frete e desconto (src/pages/gerar-ordem/GerarOrdem.tsx:715, :734) → "Finalizar e Salvar OC" (:810-826) → `/acompanhamento` (:443) |
| B6 | Cobrar e acompanhar entrega | `/acompanhamento` → cartões de prazo (src/pages/acompanhamento/Acompanhamento.tsx:375-409) → item urgente (:433-448) → diálogo (:590) |
| B7 | Pedir pagamento, liberar coleta, mudar status | `/pedidos` → linha (src/pages/pedidos/Pedidos.tsx:434) → diálogo → rodapé (src/pages/pedidos/PedidoDetailsDialog.tsx:823-825) ou menu do ícone de raio (:431-455) |
| B8 | Receber mercadoria | `/recebimento` → cartão do pedido (src/pages/recebimento/RecebimentoOffline.tsx:711-717) → quantidades (src/pages/recebimento/ReceivingFormView.tsx:121-167) → "Registrar Recebimento" (:307-314) |

#### 2.5.2 Coordinator (aprova)

| # | Tarefa | Passos |
|---|---|---|
| C1 | Aprovar | menu, última seção "Admin" → "Aprovações" (src/features/layout/components/AppSidebar.tsx:145-149) → `/aprovacoes`, aba 1 (src/pages/aprovacoes/Aprovacoes.tsx:167) → "Aprovar" (src/components/compras/PendingApprovalsList.tsx:595) → diálogo de detalhe → confirmar (src/components/compras/pending-approvals/ApprovalModals.tsx:182-184) → aviso (src/hooks/useApprovalWorkflow.ts:478) |
| C2 | Rejeitar com motivo | idem → "Rejeitar" (src/components/compras/PendingApprovalsList.tsx:598) → motivo → confirmar (src/components/compras/pending-approvals/ApprovalModals.tsx:74-76) → aviso (src/hooks/useApprovalWorkflow.ts:548) |
| C3 | Ver gargalo do fluxo | `/kanban` → mover com botão no cartão (src/pages/kanban/KanbanWorkflow.tsx:214-223) |
| C4 | Conferir fornecedor | `/fornecedores` → busca (src/pages/fornecedores/Fornecedores.tsx:282) → linha (:369) → modal |
| C5 | Orçamento do departamento | `/orcamentos` → "Novo Orçamento" (src/pages/orcamentos/Orcamentos.tsx:137) ou editar (:328) |
| C6 | Relatório | `/relatorios` → período (src/pages/relatorios/Relatorios.tsx:213) → exportar (:224) |

#### 2.5.3 Finance

| # | Tarefa | Passos |
|---|---|---|
| F1 | Ver o que vence e o que venceu | `/pagamentos` → aba Pendentes → linha (src/pages/pagamentos/Pagamentos.tsx:274) → modal com abas (src/components/pagamentos/PagamentoDetailModal.tsx:242-245) |
| F2 | Copiar dado para pagar | modal → "Detalhes" → ícone copiar (src/components/pagamentos/PagamentoDetailModal.tsx:287) |
| F3 | Abater crédito de devolução | modal → "Créditos" (:245) → aplicar (:408) |
| F4 | Conciliar NF-e | `/documentos-fiscais` → conciliar na linha (src/pages/documentos/DocumentosFiscais.tsx:499) ou revisar (:493) → aviso (:261) |
| F5 | Aprovar | igual a C1 |
| F6 | Vencimento de contrato | `/contratos` → tabela (src/pages/contratos/Contratos.tsx:220) → ação da linha (:277, :290) |

#### 2.5.4 Admin, supplier e consulta

| Perfil | Tarefas | Passos |
|---|---|---|
| admin | A1 dar papel; A2 bloquear pessoa; A3 atualizar câmbio; A4 olhar saúde; A5 auditar | `/admin/usuarios` → papel e ativo na linha (src/pages/admin/Usuarios.tsx:66, :75) · `/admin/cambio` · `/admin/health` · `/auditoria` → exportar (src/pages/auditoria/Auditoria.tsx:119) |
| supplier | S1 ver pedidos; S2 ver cotações; S3 ver contratos; S4 convite de sourcing | `/portal-fornecedor` → escolher fornecedor (src/pages/portal-fornecedor/PortalFornecedor.tsx:110-141) → aba Pedidos (:268), Cotações (:271), Contratos (:274), Sourcing (:277, sem lista) |
| diretor, assistente, viewer | V1 criar ou ver solicitação; V2 ver kanban; V3 consultar catálogo; V4 consultar estoque | igual a B2 · `/kanban` · `/catalogo-produtos` · `/estoque` |

### 2.6 Em cada tela de tarefa: o que se procura primeiro e a ação principal

| Tela | Procura primeiro | Onde está hoje | Ação principal | Onde está hoje | Ordem certa? |
|---|---|---|---|---|---|
| `/compras` | o que exige ação hoje | faixa no topo (y≈120 (medido)); bloco de urgentes em src/pages/dashboard/ComprasDashboard.tsx:255 | abrir o item | link `VER TUDO` :263 | parcial: título em y=381 e clima ocupam a primeira dobra |
| `/solicitacoes` | status e prazo da minha solicitação | abaixo de KPIs, IAAdvisor, PlanningConsole e filtros (src/pages/solicitacoes/Solicitacoes.tsx:457-530) | Nova Solicitação | :452, canto direito | ação sim; informação não |
| `/cotacao` (escolha) | número e título | lista :967-992 | clicar na linha | :970 | sim |
| `/cotacao/:id` | preço total e prazo por fornecedor | cartões (src/components/compras/StrategicQuoteTable.tsx:123); ranking só em src/pages/cotacao/Cotacao.tsx:585 | escolher | "SELECT", contorno cinza (src/components/compras/RankingCotacoes.tsx:390-407) | não |
| `/gerar-ordem` | total e fornecedor | resumo lateral :754-758 | Finalizar e Salvar OC | :810 | sim, a melhor das telas de tarefa |
| `/aprovacoes` | valor, solicitante, prazo | mesma linha, mesmo peso (src/components/compras/PendingApprovalsList.tsx:547-560) | Aprovar | :595 | parcial |
| `/pedidos` | número, fornecedor, status, prazo | primeira linha em y=799 (medido) | abrir pedido | linha :434 | não: botão mais forte é Exportar (src/pages/pedidos/Pedidos.tsx:308) |
| `/pagamentos` | vencidos e de hoje | alerta no topo; tabela em y=1664 (medido) | abrir pagamento | linha :274 | não: botão mais forte é Atualizar (src/pages/pagamentos/Pagamentos.tsx:174) |
| `/acompanhamento` | atrasados | cartões :375 e faixa :422 | abrir detalhe | olho invisível até passar o mouse :529 | informação sim; ação não |
| `/recebimento` | pedido na mão | busca + lista, primeiro cartão em y≈370 no celular (medido) | registrar | rodapé do formulário, não fixo :303-316 | lista sim; formulário não |
| `/fornecedores` | nome ou CNPJ | busca em y≈754 (medido) | abrir cadastro | linha :369 | não |
| `/documentos-fiscais` | NF sem pedido | tabela em y=621 (medido) | conciliar | :499 | parcial |
| `/estoque` | item crítico | tabela em y=473 (medido) | movimentar | ícone sem texto :285-288 | parcial |

### 2.7 As 63 rotas

Frequência inferida (posição no fluxo, papéis que entram, volume citado). Peso 5 = tela do fio diário; 4 = apoio direto do fio; 3 = semanal; 2 = eventual; 1 = técnica ou de uso único. T = trabalho, V = vitrine.

| # | Rota | src/routes/AppRoutes.tsx | Página (src/pages/) | Tipo | Perfil | Frequência e motivo | T/V | Peso |
|---|---|---|---|---|---|---|---|---|
| 1 | `/auth` | :102 | src/pages/auth/Auth.tsx | formulário | público | alta: porta de entrada, 1 vez por dia por pessoa | V | 2 |
| 2 | `/auth/nova-senha` | :108 | src/pages/auth/Auth.tsx | formulário | público | baixa: só troca de senha | V | 1 |
| 3 | `/termos` | :113 | src/pages/legal/Legal.tsx | vitrine | público | baixa: texto legal | V | 1 |
| 4 | `/privacidade` | :119 | src/pages/legal/Legal.tsx | vitrine | público | baixa: texto legal | V | 1 |
| 5 | `/` | :127 | (redireciona para /compras) | — | qualquer logado | alta: entrada; sem tela própria | V | 1 |
| 6 | `/compras` | :128 | src/pages/dashboard/ComprasDashboard.tsx | painel operacional | qualquer logado | alta: tela inicial de todos os papéis | T | 5 |
| 7 | `/cotacao/comercial` | :129 | src/pages/cotacao/CotacoesComerciais.tsx | lista/tabela + formulário | admin, coordinator, buyer, finance | baixa: sem item de menu, entrada só no rodapé da escolha | T | 2 |
| 8 | `/cotacao` | :130 | src/pages/cotacao/Cotacao.tsx | lista/tabela | admin, coordinator, buyer, finance | alta: passo obrigatório do fio principal | T | 5 |
| 9 | `/cotacao/:id` | :131 | src/pages/cotacao/Cotacao.tsx | detalhe | admin, coordinator, buyer, finance | alta: onde se compara e decide | T | 5 |
| 10 | `/solicitacoes` | :132 | src/pages/solicitacoes/Solicitacoes.tsx | lista/tabela (kanban e cartões) | qualquer logado | alta: 292 registros; origem do fluxo; aberta a todos | T | 5 |
| 11 | `/pedidos` | :133 | src/pages/pedidos/Pedidos.tsx | lista/tabela | admin, coordinator, buyer, finance | alta: centro das ações pós-compra | T | 5 |
| 12 | `/pagamentos` | :134 | src/pages/pagamentos/Pagamentos.tsx | lista/tabela | admin, coordinator, buyer, finance | média: só leitura; consulta de vencimento | T | 4 |
| 13 | `/fornecedores` | :135 | src/pages/fornecedores/Fornecedores.tsx | lista/tabela | admin, coordinator, buyer, finance | média: 1.944 registros; consulta durante a cotação | T | 4 |
| 14 | `/acompanhamento` | :136 | src/pages/acompanhamento/Acompanhamento.tsx | painel operacional | admin, coordinator, buyer, finance | alta: cobrança diária de prazo | T | 5 |
| 15 | `/gerar-ordem` | :137 | src/pages/gerar-ordem/GerarOrdem.tsx | formulário | admin, coordinator, buyer, finance | alta: 1 vez por compra; sem item de menu | T | 4 |
| 16 | `/relatorios` | :138 | src/pages/relatorios/Relatorios.tsx | painel analítico | admin, coordinator, buyer, finance | média: consulta periódica | T | 3 |
| 17 | `/relatorios/negociacoes` | :139 | src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx | painel analítico | admin, coordinator, buyer, finance | baixa: consulta periódica | T | 2 |
| 18 | `/aprovacoes` | :140 | src/pages/aprovacoes/Aprovacoes.tsx | lista/tabela (fila) | admin, coordinator, finance | alta: trava o fluxo; prazo de 4 h na alçada | T | 5 |
| 19 | `/supplier-performance` | :141 | src/pages/fornecedores/SupplierPerformance.tsx | painel analítico | admin, coordinator, buyer, finance | baixa: avaliação eventual | T | 2 |
| 20 | `/dashboard-executivo` | :142 | src/pages/dashboard/DashboardExecutivo.tsx | painel analítico | admin, coordinator, buyer, finance | média: 2º item do menu | T | 3 |
| 21 | `/buyer-performance` | :143 | src/pages/buyer/BuyerPerformanceDashboard.tsx | painel analítico | admin, coordinator, buyer, finance | baixa: avaliação eventual | T | 2 |
| 22 | `/historico-compras` | :144 | src/pages/historico/HistoricoCompras.tsx | lista/tabela | admin, coordinator, buyer, finance | média: preço passado na negociação | T | 3 |
| 23 | `/contratos` | :145 | src/pages/contratos/Contratos.tsx | lista/tabela | admin, coordinator, buyer, finance | média: vencimento e valor | T | 3 |
| 24 | `/compliance` | :146 | src/pages/compliance/ComplianceDashboard.tsx | painel analítico | admin, coordinator, buyer, finance | baixa: conferência eventual | T | 2 |
| 25 | `/auditoria` | :147 | src/pages/auditoria/Auditoria.tsx | lista/tabela | admin | baixa: só admin, por incidente | T | 2 |
| 26 | `/seguranca` | :148 | src/pages/seguranca/Seguranca.tsx | configuração | qualquer logado | baixa: senha, passkey, sessões | T | 2 |
| 27 | `/catalogo-spot` | :149 | src/pages/catalogo-spot/CatalogoSpot.tsx | catálogo | admin, coordinator, buyer, finance | média: carrinho e pedido no fornecedor | T | 3 |
| 28 | `/catalogo-xbz` | :150 | src/pages/catalogo-xbz/CatalogoXbz.tsx | catálogo | admin, coordinator, buyer, finance | média: pedido no fornecedor; vazia sem credencial | T | 3 |
| 29 | `/qualificacao-fornecedores` | :152 | src/pages/qualificacao/QualificacaoFornecedores.tsx | lista/tabela | admin, coordinator, buyer, finance | baixa: entrada de fornecedor | T | 2 |
| 30 | `/orcamentos` | :153 | src/pages/orcamentos/Orcamentos.tsx | configuração (cartões) | admin, coordinator, finance | baixa: abertura de período | T | 2 |
| 31 | `/negociacao-ia` | :154 | src/pages/negociacao-ia/NegociacaoIA.tsx | formulário + resultado | admin, coordinator, buyer, finance | média: apoio à cotação | T | 2 |
| 32 | `/kanban` | :155 | src/pages/kanban/KanbanWorkflow.tsx | painel operacional | qualquer logado | média: repete o kanban de solicitações | T | 3 |
| 33 | `/tarefas` | :156 | src/pages/tarefas/Tarefas.tsx | painel operacional | admin, coordinator, buyer, finance | média: código de src/vendor/promo-tarefas | T | 2 |
| 34 | `/documentos-fiscais` | :157 | src/pages/documentos/DocumentosFiscais.tsx | lista/tabela | admin, coordinator, buyer, finance | média: conciliação por nota | T | 4 |
| 35 | `/recompra-inteligente` | :158 | src/pages/recompra/RecompraInteligente.tsx | lista/tabela | admin, coordinator, buyer, finance | média: sugestão periódica | T | 3 |
| 36 | `/devolucoes` | :159 | src/pages/devolucoes/Devolucoes.tsx | lista/tabela | admin, coordinator, buyer, finance | média: exceção do recebimento | T | 3 |
| 37 | `/catalogo-produtos` | :160 | src/pages/catalogo-produtos/CatalogoProdutos.tsx | catálogo | qualquer logado | média: consulta aberta a todos | T | 3 |
| 38 | `/estoque` | :161 | src/pages/estoque/GestaoEstoque.tsx | lista/tabela | qualquer logado | média: consulta aberta a todos | T | 3 |
| 39 | `/sourcing` | :162 | src/pages/sourcing/Sourcing.tsx | lista/tabela (cartões) | admin, coordinator, buyer, finance | baixa: evento de compra grande | T | 2 |
| 40 | `/sourcing/novo` | :163 | src/pages/sourcing/RFxCreate.tsx | formulário | admin, coordinator, buyer, finance | baixa: idem | T | 2 |
| 41 | `/sourcing/:id` | :164 | src/pages/sourcing/RFxDetails.tsx | detalhe | admin, coordinator, buyer, finance | baixa: idem | T | 2 |
| 42 | `/sourcing/:id/auction` | :165 | src/pages/sourcing/AuctionRoom.tsx | painel operacional | admin, coordinator, buyer, finance | baixa: leilão, tempo real | T | 2 |
| 43 | `/licitacoes` | :166 | src/pages/licitacoes/Licitacoes.tsx | lista/tabela | admin, coordinator | baixa: 2 papéis | T | 2 |
| 44 | `/recebimento` | :167 | src/pages/recebimento/RecebimentoOffline.tsx | lista + formulário | admin, coordinator, buyer, finance | alta: toda entrega; celular e offline | T | 5 |
| 45 | `/admin/telemetria` | :168 | src/pages/admin-telemetria/AdminTelemetria.tsx | painel analítico | admin | baixa: técnica | T | 1 |
| 46 | `/admin/dependency-health` | :169 | src/pages/admin/DependencyHealth.tsx | painel analítico | admin | baixa: técnica | T | 1 |
| 47 | `/admin/usuarios` | :170 | src/pages/admin/Usuarios.tsx | lista/tabela | admin | média: entrada e saída de pessoas | T | 2 |
| 48 | `/perfil` | :171 | src/pages/perfil/MeuPerfil.tsx | configuração | qualquer logado | baixa: dados próprios; fora do menu lateral | T | 1 |
| 49 | `/admin/sso` | :172 | src/pages/admin/SSOConfig.tsx | configuração | admin | baixa: configura 1 vez | T | 1 |
| 50 | `/admin/scim-log` | :173 | src/pages/admin/ScimProvisioningLog.tsx | lista/tabela | admin | baixa: técnica | T | 1 |
| 51 | `/admin/punchout` | :174 | src/pages/admin/PunchOutCatalogs.tsx | configuração | admin | baixa: configura 1 vez | T | 1 |
| 52 | `/admin/erp` | :175 | src/pages/admin/ERPConnections.tsx | configuração | admin | baixa: técnica | T | 1 |
| 53 | `/admin/fiscal` | :176 | src/pages/admin/FiscalDashboard.tsx | painel analítico | admin | baixa: conferência | T | 1 |
| 54 | `/admin/sourcing-pipeline` | :177 | src/pages/admin/SourcingPipeline.tsx | lista/tabela | admin | baixa: técnica | T | 1 |
| 55 | `/admin/workflows` | :178 | src/pages/admin/WorkflowAdmin.tsx | configuração | admin | baixa: regra de aprovação | T | 2 |
| 56 | `/admin/docs` | :179 | src/pages/admin/DeveloperDocs.tsx | configuração (documentação) | admin | baixa: técnica | T | 1 |
| 57 | `/admin/storage-migration` | :180 | src/pages/admin/StorageMigration.tsx | configuração | admin | baixa: uso único | T | 1 |
| 58 | `/admin/health` | :181 | src/pages/admin/HealthDashboard.tsx | painel operacional | admin | baixa: por incidente | T | 2 |
| 59 | `/admin/health/alerts/:id` | :182 | src/pages/admin/AlertDetail.tsx | detalhe | admin | baixa: por incidente | T | 1 |
| 60 | `/admin/cambio` | :183 | src/pages/admin/CambioCotacoes.tsx | lista/tabela | admin | média: atualização de cotação de moeda | T | 2 |
| 61 | `/portal-fornecedor` | :185 | src/pages/portal-fornecedor/PortalFornecedor.tsx | detalhe (abas) | admin, supplier | baixa: papel supplier existe só no front (src/features/auth/types/authRoles.ts) | V | 2 |
| 62 | `/configuracoes-centro-custo` | :186 | src/pages/configuracoes/ConfiguracoesCentroCusto.tsx | configuração | qualquer logado | baixa: abertura de período | T | 2 |
| 63 | `*` | :205 | src/pages/NotFound.tsx | vitrine | público | baixa: erro de endereço | V | 1 |

Por peso: 5 = 8 · 4 = 4 · 3 = 11 · 2 = 23 · 1 = 17. Por frequência: alta 11, média 18, baixa 34.

Resumo: trabalho 56 · vitrine 7 (`/auth`, `/auth/nova-senha`, `/termos`, `/privacidade`, `/`, `*`, `/portal-fornecedor` como área externa de consulta). Pelo briefing, tela de trabalho tem teto de título de 28 px.

---

## 3. Linha de base

Percentual dos usos que já estão dentro do [`PADRAO-ALVO.md`](PADRAO-ALVO.md). É o número que mede o progresso: refazer a contagem depois de cada onda.

| Dimensão | No padrão | Total | % | O que conta como padrão |
|---|---|---|---|---|
| Tamanho de texto | 2.986 | 4.169 | 72% | 12, 14, 16, 18 e 24 px |
| Peso | 1.781 | 2.545 | 70% | 400, 500, 600 e 700 |
| Espaço entre letras | — | 806 | 16% | normal ou levemente negativo em título |
| Respiro interno (padding) | — | 3.085 | 88% | escala 4-8-12-16-24-32-48-64 |
| Distância entre itens (gap) | — | 3.965 | 92% | idem |
| Margem | — | 1.577 | 92% | idem |
| Raio de canto | — | 1.751 | 72% | 10, 12, 16 px, redondo e reto |
| Sombra | — | 391 | 46% | pequena, média e grande |
| Duração de animação | — | 140 | 22% | 150, 200 e 250 ms |
| Cor vinda de token | 6.741 | 10.812 | 62% | o resto: 2.606 de paleta crua, 959 de branco ou preto, 98 arbitrárias, 180 em hexadecimal e 228 em rgb ou hsl |
| Mesmo nome no menu, na trilha e no título | 5 | 48 | 10% | nomes idênticos |
| Nome próprio na aba do navegador | 1 | 52 | 2% | título por tela |
| Textos sem inglês | 7.916 | 8.673 | 91% | fora identificador técnico |
| Textos com acento | 8.786 | 9.241 | 95% | grafia correta |
| Avisos de erro sem mensagem técnica | 415 | 558 | 74% | frase que orienta |
| Datas e números com `pt-BR` | 154 | 163 | 94% | idioma informado |
| Percentual e decimal com vírgula | 24 | 145 | 17% | sem ponto decimal |
| Campo com rótulo | 423 | 538 | 79% | rótulo ligado ao campo |
| Botão só com ícone e com nome | 73 | 167 | 44% | nome para leitor de tela |
| CNPJ, CPF e telefone com máscara | 3 | 7 | 43% | formata ao digitar |
| Campo de dinheiro com máscara | 0 | 32 | 0% | `R$ 1.234,56` |
| Rotas que avisam erro e deixam tentar de novo | 11 | 55 | 20% | aviso e botão |

As contagens de texto e forma leem as classes do código; onde o total mistura prefixo de tela ou variante, a coluna "No padrão" fica com "—".

---

## 4. Inventário

### 4.1 Base técnica

- Vite, React e TypeScript, Tailwind v4 com `tailwind.config.ts`, componentes shadcn/Radix em `src/components/ui`, ícones de uma só biblioteca (lucide-react).
- Tamanho dos ícones (2.156 usos diretos, sem vendor e testes): 16 px 1.027 · 20 px 363 · 12 px 322 · 14 px 158 · 24 px 92 · 48 px 68 · 32 px 42 · 28 px 19 · outros 65. Espessura própria: 1 uso.
- Marca e avatar: não há imagem de logo nas telas, só um ícone em caixa colorida, com 4 medidas: 36 px no menu (`src/features/layout/components/AppSidebar.tsx:405`), 40 px no login do celular (`src/pages/auth/Auth.tsx:272`), 44 px no login do computador (`src/pages/auth/AuthBranding.tsx:26`) e 64 px no carregamento (`src/pages/auth/Auth.tsx:241`). O avatar padrão tem 40 px (`src/components/ui/avatar.tsx:12`); no menu do usuário tem 32 px (`src/features/layout/components/UserMenu.tsx:38`).
- Larguras de quebra: `md` 313 usos, `sm` 310, `lg` 156, `xl` 1; `container` tem 1400 px próprio (`tailwind.config.ts:19`).
- Cores e medidas em `src/styles/tokens.css:1`; regras gerais em `src/styles/base.css:8`; ordem de carga em `src/index.css:9`.
- Letras: Plus Jakarta Sans (interface) e Outfit (títulos), carregadas em `index.html:31` nos pesos 400 a 700, com `display=swap` (o texto aparece antes de a letra chegar) e reserva `system-ui, sans-serif` (`tailwind.config.ts:25`). O código pede 800 e 900 em 764 pontos: o navegador engrossa a letra artificialmente.
- Telas em `src/routes/AppRoutes.tsx:102`; moldura (menu e cabeçalho) em `src/features/layout/components/MainLayout.tsx:103`.

### 4.2 Valores por item

| Item | Valores distintos | Usos | Mais usados | Onde se concentra |
|---|---|---|---|---|
| Tamanho de texto | 19 | 4.169 | `xs` 1449 · `sm` 1080 · `[10px]` 721 · `lg` 199 · `2xl` 195 · `[9px]` 169 · `xl` 86 · `base` 63 | `src/components/compras/SourcingHistoryConsole.tsx` (125) · `src/pages/admin/DependencyHealth.tsx` (97) · `src/pages/historico/HistoricoSourcingTab.tsx` (61) |
| Tamanho de texto que muda com a largura | 9 | 25 | `sm:2xl` 9 · `sm:sm` 6 · `sm:xs` 2 · `md:3xl` 2 · `md:4xl` 2 · `sm:3xl` 1 · `md:sm` 1 · `md:2xl` 1 | `src/pages/aprovacoes/Aprovacoes.tsx` (9) · `src/components/ui/page-header-extras.tsx` (4) · `src/styles/base.css` (4) |
| Tamanho escrito direto no elemento | 10 | 85 | `fontSize:10` 28 · `fontSize:11` 23 · `fontSize:12` 16 · `fontSize:'10px'` 7 · `fontSize:'12px'` 5 · `fontSize:9` 2 · `fontSize:number` 1 · `fontSize:100` 1 | `src/components/compras/TrendAnalysisCharts.tsx` (9) · `src/components/admin/telemetry/TelemetryCharts.tsx` (7) · `src/pages/buyer/BuyerPerformanceDashboard.tsx` (7) |
| Peso | 6 | 2.545 | `black` 756 · `bold` 750 · `medium` 661 · `semibold` 339 · `normal` 31 · `extrabold` 8 | `src/components/compras/SourcingHistoryConsole.tsx` (87) · `src/pages/pedidos/PedidoDetailsDialog.tsx` (52) · `src/pages/historico/HistoricoSourcingTab.tsx` (51) |
| Altura de linha | 5 | 130 | `relaxed` 54 · `none` 45 · `tight` 21 · `snug` 9 · `[1.1]` 1 | `src/pages/negociacao-ia/NegociacaoIA.tsx` (6) · `src/pages/cotacao/Cotacao.tsx` (5) · `src/components/compras/RankingCotacoes.tsx` (4) |
| Espaço entre letras | 14 | 806 | `widest` 416 · `tight` 129 · `[0.2em]` 109 · `wider` 64 · `tighter` 58 · `[0.15em]` 8 · `wide` 8 · `[0.3em]` 6 | `src/pages/pedidos/PedidoDetailsDialog.tsx` (45) · `src/components/compras/RankingCotacoes.tsx` (34) · `src/pages/cotacao/Cotacao.tsx` (30) |
| Caixa alta | 1 | 898 | `uppercase` 898 | `src/pages/pedidos/PedidoDetailsDialog.tsx` (46) · `src/components/compras/SourcingHistoryConsole.tsx` (36) · `src/pages/acompanhamento/Acompanhamento.tsx` (35) |
| Família de letra | 3 | 290 | `mono` 286 · `display` 2 · `sans` 2 | `src/pages/admin/DependencyHealth.tsx` (63) · `src/components/admin/InstallReportHelp.tsx` (31) · `src/components/admin/InstallReportPanel.tsx` (14) |
| Respiro interno | 22 | 3.085 | `4` 599 · `2` 593 · `3` 583 · `6` 311 · `8` 254 · `1` 195 · `1.5` 114 · `0` 102 | `src/pages/admin/HealthDashboard.tsx` (120) · `src/components/compras/SourcingHistoryConsole.tsx` (62) · `src/pages/admin/ScanRunsSlaCard.tsx` (56) |
| Distância entre itens | 12 | 3.965 | `2` 1481 · `4` 683 · `3` 599 · `1` 561 · `6` 263 · `1.5` 214 · `0.5` 48 · `8` 41 | `src/components/compras/SourcingHistoryConsole.tsx` (86) · `src/components/ui/skeletons/DomainSkeletons.tsx` (75) · `src/pages/admin/DependencyHealth.tsx` (73) |
| Margem | 19 | 1.577 | `2` 518 · `1` 440 · `4` 171 · `3` 131 · `6` 109 · `0.5` 63 · `1.5` 46 · `8` 41 | `src/components/compras/SourcingHistoryConsole.tsx` (53) · `src/components/compras/DigitalSignature.tsx` (32) · `src/pages/pedidos/PedidoDetailsDialog.tsx` (31) |
| Altura fixa | 64 | 3.652 | `4` 1196 · `5` 453 · `3` 414 · `12` 194 · `3.5` 189 · `10` 187 · `8` 168 · `6` 166 | `src/components/ui/skeletons/DomainSkeletons.tsx` (118) · `src/components/compras/SourcingHistoryConsole.tsx` (94) · `src/pages/admin/DependencyHealth.tsx` (55) |
| Largura máxima | 54 | 229 | `max-w-2xl` 27 · `max-w-lg` 16 · `max-w-md` 16 · `max-w-4xl` 14 · `max-w-[200px]` 14 · `max-w-xs` 12 · `max-w-[150px]` 10 · `max-w-sm` 8 | `src/pages/admin/ERPConnections.tsx` (6) · `src/vendor/promo-tarefas/components/tasks/list/taskRowCells.tsx` (6) · `src/components/ui/dialog.tsx` (5) |
| Raio de canto | 20 | 1.751 | `lg` 396 · `full` 359 · `xl` 323 · `md` 171 · `2xl` 170 · `DEFAULT` 123 · `[2.5rem]` 51 · `[2rem]` 47 | `src/components/ui/skeletons/DomainSkeletons.tsx` (68) · `src/pages/pedidos/PedidoDetailsDialog.tsx` (39) · `src/pages/acompanhamento/Acompanhamento.tsx` (39) |
| Sombra | 63 | 391 | `lg` 90 · `2xl` 79 · `sm` 62 · `inner` 30 · `md` 27 · `xl` 26 · `[0_20px_50px_rgba(0,0,0,0.3)]` 6 · `[0_0_8px_rgba(139,92,246,0.5)]` 3 | `src/pages/historico/HistoricoCompras.tsx` (18) · `src/styles/utilities.css` (12) · `src/pages/negociacao-ia/NegociacaoIA.tsx` (11) |
| Camada (z-index) | 14 | 124 | `10` 57 · `50` 38 · `20` 7 · `30` 5 · `40` 4 · `[100]` 2 · `[9998]` 2 · `[9999]` 2 | `src/components/pwa/PWAInstallPrompt.tsx` (4) · `src/components/mobile/MobileRefreshWrapper.tsx` (4) · `src/pages/cotacao/Cotacao.tsx` (4) |
| Duração | 6 | 140 | `300` 56 · `500` 40 · `200` 26 · `1000` 7 · `700` 6 · `150` 5 | `src/components/compras/SourcingHistoryConsole.tsx` (10) · `src/styles/components.css` (10) · `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx` (8) |
| Curva de animação | 6 | 52 | `out` 27 · `in-out` 19 · `[cubic-bezier(0.23,1,0.32,1)]` 2 · `in` 2 · `[0.16,1,0.3,1]` 1 · `[cubic-bezier(0.4,0,0.2,1)]` 1 | `src/styles/animations.css` (35) · `src/styles/components.css` (6) · `src/features/layout/components/MainLayout.tsx` (2) |
| Transição em tudo | 1 | 215 | `transition-all` 215 | `src/components/compras/SourcingHistoryConsole.tsx` (9) · `src/pages/pedidos/PedidoDetailsDialog.tsx` (9) · `src/features/layout/components/chat/ChatArea.tsx` (7) |
| Animações | 53 | 385 | `spin` 156 · `pulse` 87 · `in` 40 · `out` 13 · `fade-in` 11 · `ping` 7 · `bounce` 6 · `shimmer` 4 | `src/styles/animations.css` (44) · `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx` (11) · `src/pages/auth/Auth.tsx` (10) |
| Desfoque | 15 | 186 | `backdrop-blur-2xl` 46 · `backdrop-blur-xl` 40 · `backdrop-blur-3xl` 40 · `backdrop-blur-sm` 28 · `backdrop-blur-md` 13 · `blur-3xl` 3 · `blur-scale` 3 · `blur-[80px]` 2 | `src/pages/pedidos/PedidoDetailsDialog.tsx` (11) · `src/pages/relatorios/RelatoriosCharts.tsx` (7) · `src/pages/cotacao/Cotacao.tsx` (6) |
| Degradê | 6 | 107 | `bg-gradient-to-r` 60 · `bg-gradient-to-br` 34 · `bg-gradient-to-b` 8 · `bg-gradient-to-tr` 2 · `bg-gradient-to-t` 2 · `bg-gradient-to-l` 1 | `src/pages/auth/Auth.tsx` (6) · `src/components/compras/PurchaseClimateWidget.tsx` (5) · `src/pages/negociacao-ia/NegociacaoIA.tsx` (5) |
| Cor em token | 18 | 6.741 | `muted` 2514 · `primary` 1052 · `destructive` 771 · `success` 520 · `warning` 430 · `border` 415 · `foreground` 356 · `background` 179 | `src/components/compras/SourcingHistoryConsole.tsx` (211) · `src/components/ui/empty-state-illustrations.tsx` (106) · `src/pages/acompanhamento/Acompanhamento.tsx` (96) |
| Cor de paleta crua | 269 | 2.606 | `text-zinc-500` 256 · `text-violet-400` 138 · `bg-violet-500` 117 · `bg-emerald-500` 106 · `text-emerald-400` 106 · `text-zinc-400` 97 · `bg-amber-500` 86 · `text-rose-400` 74 | `src/pages/pedidos/PedidoDetailsDialog.tsx` (115) · `src/components/compras/RankingCotacoes.tsx` (90) · `src/components/compras/SolicitacaoCard.tsx` (77) |
| Branco e preto fixos | 39 | 959 | `text-white` 246 · `border-white/5` 192 · `border-white/10` 130 · `bg-white/5` 97 · `bg-white/[0.02]` 83 · `bg-white/[0.03]` 66 · `bg-white/10` 23 · `bg-white/[0.05]` 22 | `src/pages/pedidos/PedidoDetailsDialog.tsx` (76) · `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx` (51) · `src/components/compras/RankingCotacoes.tsx` (40) |
| Cor arbitrária | 23 | 98 | `#0a0a0f` 35 · `hsl(var(--destructive-text))` 17 · `hsl(var(--warning-text))` 14 · `#05020a` 8 · `hsl(var(--success))` 6 · `hsl(var(--success)/0.05)` 1 · `hsl(var(--success)/0.2)` 1 · `#0a0a0c` 1 | `src/vendor/promo-tarefas/lib/avatar-colors.ts` (14) · `src/components/ui/floating-input.tsx` (8) · `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx` (4) |
| Cor em hexadecimal | 41 | 180 | `#0a0a0f` 36 · `#10b981` 27 · `#8b5cf6` 16 · `#fff` 10 · `#05020a` 8 · `#ef4444` 7 · `#d946ef` 7 · `#3b82f6` 6 | `src/components/compras/TrendAnalysisCharts.tsx` (22) · `src/components/compras/executive/ExecutiveChartsRow.tsx` (15) · `src/components/compras/SourcingHistoryConsole.tsx` (10) |
| Cor em rgb ou hsl | 116 | 228 | `hsl(142, 76%, 36%)` 16 · `hsl(221, 83%, 53%)` 10 · `hsl(262, 83%, 58%)` 8 · `hsl(0, 84%, 60%)` 7 · `rgba(0,0,0,0.3)` 7 · `rgba(139,92,246,0.5)` 7 · `rgba(255,255,255,0.05)` 7 · `hsl(0 0% 100% / 0.03)` 7 | `src/components/ui/chart.tsx` (36) · `src/styles/components.css` (25) · `src/vendor/promo-tarefas/lib/avatar-colors.ts` (14) |
| Opacidade no texto | 14 | 57 | `text-muted-foreground/30` 12 · `text-muted-foreground/70` 9 · `text-muted-foreground/50` 8 · `text-muted-foreground/60` 7 · `text-primary/70` 4 · `text-foreground/90` 4 · `text-muted-foreground/40` 3 · `text-muted-foreground/80` 2 | `src/components/onboarding/OnboardingTour.tsx` (7) · `src/pages/negociacao-ia/NegociacaoIA.tsx` (4) · `src/components/compras/SourcingIntelligenceWidget.tsx` (3) |
| Estilo direto no elemento | 1 | 76 | `style` 76 | `src/components/onboarding/OnboardingTour.tsx` (4) · `src/components/ui/empty-state-illustrations.tsx` (3) · `src/components/compras/SLABySupplierAnalysis.tsx` (3) |
| `!important` | 1 | 33 | `!important` 33 | `src/components/accessibility/AccessibilityStyles.tsx` (14) · `src/styles/utilities.css` (11) · `src/styles/components.css` (4) |
| Contorno removido | 3 | 64 | `focus-visible:outline-none` 33 · `outline-none` 16 · `focus:outline-none` 15 | `src/components/ui/dropdown-menu.tsx` (4) · `src/styles/utilities.css` (3) · `src/vendor/promo-tarefas/components/tasks/shared/RemindChip.tsx` (3) |
| Corte de conteúdo | 2 | 194 | `overflow-hidden` 191 · `overflow-x-hidden` 3 | `src/pages/negociacao-ia/NegociacaoIA.tsx` (8) · `src/components/compras/SourcingHistoryConsole.tsx` (7) · `src/pages/cotacao/Cotacao.tsx` (6) |

### 4.3 Os 30 maiores textos

| # | px | Classe | Onde | Conteúdo |
|---|---|---|---|---|
| 1 | 96 | `text-8xl` | `src/pages/NotFound.tsx:33` | 404 |
| 2 | 48 | `text-5xl` | `src/pages/auth/AuthBranding.tsx:40` | Gerencie suas compras com{' ' |
| 3 | 36 | `text-4xl` | `src/components/compras/PurchaseClimateWidget.tsx:260` | Math.round(climateData.overallScore) |
| 4 | 36 | `text-4xl` | `src/components/compras/SupplierRiskAnalysis.tsx:257` | analysis.overallScore |
| 5 | 36 | `text-4xl` | `src/components/compras/SupplierScorecard.tsx:106` | item.val |
| 6 | 36 | `text-4xl` | `src/components/ui/celebration.tsx:195` | initial={{ y: 20, opacity: 0 |
| 7 | 36 | `text-4xl` | `src/pages/admin/DeveloperDocs.tsx:283` | Documentação Técnica |
| 8 | 36 | `text-4xl` | `src/pages/cotacao/Cotacao.tsx:453` | Quotation Cockpit |
| 9 | 36 | `text-4xl` | `src/pages/cotacao/Cotacao.tsx:929` | Quotation Cockpit |
| 10 | 36 | `text-4xl` | `src/pages/fornecedores/Fornecedores.tsx:229` | Rede de Parceiros |
| 11 | 36 | `text-4xl` | `src/pages/fornecedores/SupplierPerformance.tsx:36` | Intelligence Hub |
| 12 | 36 | `text-4xl` | `src/pages/pedidos/PedidoDetailsDialog.tsx:795` | formatCurrency(pedido.valor_total) |
| 13 | 36 | `text-4xl` | `src/pages/pedidos/Pedidos.tsx:294` | Central de Pedidos |
| 14 | 36 | `text-4xl` | `src/pages/solicitacoes/Solicitacoes.tsx:396` | Fluxo de Compras |
| 15 | 36 | `text-4xl` | `src/styles/base.css:47` | h1 { @apply text-3xl md:text-4xl; |
| 16 | 30 | `text-3xl` | `src/components/compras/AdvancedProcurementKPIs.tsx:214` | kpiData.procurementROI.current}x |
| 17 | 30 | `text-3xl` | `src/components/compras/AdvancedProcurementKPIs.tsx:241` | kpiData.maverickSpend.percentage}% |
| 18 | 30 | `text-3xl` | `src/components/compras/AdvancedProcurementKPIs.tsx:268` | kpiData.contractCompliance.percentage}% |
| 19 | 30 | `text-3xl` | `src/components/compras/AdvancedProcurementKPIs.tsx:300` | formatCurrencyCompact(kpiData.costAvoidance.total) |
| 20 | 30 | `text-3xl` | `src/components/compras/EnhancedKpiCard.tsx:119` | animate ?  : formatValue(value) |
| 21 | 30 | `text-3xl` | `src/components/compras/ExecutiveDashboard.tsx:239` | Executive Dashboard |
| 22 | 30 | `text-3xl` | `src/components/compras/RiskHeatMap.tsx:159` | item.count |
| 23 | 30 | `text-3xl` | `src/components/compras/SLADistributionChart.tsx:276` | total |
| 24 | 30 | `text-3xl` | `src/components/compras/SavingsGoalPanel.tsx:204` | formatCurrency(economiaAtual) |
| 25 | 30 | `text-3xl` | `src/components/compras/SourcingHistoryConsole.tsx:287` | Console de Sourcing |
| 26 | 30 | `text-3xl` | `src/components/compras/SupplierRankingPanel.tsx:251` | topPerformer?.overallScore.toFixed(1)} PTS |
| 27 | 30 | `text-3xl` | `src/components/compras/SupplierRankingPanel.tsx:256` | avgScore.toFixed(1)} PTS |
| 28 | 30 | `text-3xl` | `src/components/compras/SupplierScorecard.tsx:174` | supplier.overallScore |
| 29 | 30 | `text-3xl` | `src/components/compras/executive/ExecutiveMetricCard.tsx:104` | formatValue(value) |
| 30 | 30 | `text-3xl` | `src/components/ui/celebration.tsx:195` | initial={{ y: 20, opacity: 0 |

Ao todo são 66 usos de texto com 30 px ou mais; fora da vitrine (login, termos, privacidade, não encontrada) o padrão aceita 24 px.

Os que faltam na tabela, todos `text-3xl` (30 px), em tela de trabalho: `src/components/ui/page-header-extras.tsx:363`, `src/components/ui/page-header.tsx:119`, `src/pages/acompanhamento/Acompanhamento.tsx:335`, `src/pages/admin-telemetria/AdminTelemetria.tsx:205,209,213`, `src/pages/admin/DependencyHealth.tsx:793`, `src/pages/admin/DeveloperDocs.tsx:347`, `src/pages/admin/ERPConnections.tsx:313`, `src/pages/admin/FiscalDashboard.tsx:89`, `src/pages/admin/SSOConfig.tsx:144`, `src/pages/admin/SourcingPipeline.tsx:87`, `src/pages/admin/StorageMigration.tsx:94,100`, `src/pages/admin/Usuarios.tsx:131`, `src/pages/admin/WorkflowAdmin.tsx:380`, `src/pages/buyer/BuyerPerformanceDashboard.tsx:493`, `src/pages/catalogo-spot/CatalogoSpot.tsx:131`, `src/pages/catalogo-xbz/XbzNetworkPanel.tsx:95`, `src/pages/contratos/Contratos.tsx:131`, `src/pages/dashboard/ComprasDashboard.tsx:330`, `src/pages/estoque/GestaoEstoque.tsx:145,157,169,181`, `src/pages/historico/HistoricoCompras.tsx:292`, `src/pages/pagamentos/Pagamentos.tsx:161`, `src/pages/pedidos/PedidoDetailsDialog.tsx:390`, `src/pages/perfil/MeuPerfil.tsx:78`, `src/pages/relatorios/Relatorios.tsx:203`, `src/pages/seguranca/Seguranca.tsx:38`, `src/pages/sourcing/AuctionRoom.tsx:155`, `src/styles/base.css:48`. Os outros são vitrine (`src/pages/auth/Auth.tsx:280`, `src/pages/legal/Legal.tsx:125`) ou só a definição do tamanho (`src/styles/tokens.css:19,20`).

### 4.4 Medidas por tela

Medido em 1366 × 768, tema escuro, menu aberto, com dados de teste. "1ª linha" é a distância do topo até o primeiro registro da tabela; as colunas de estouro e corte contam só o que é próprio da tela (fora cabeçalho, menu e botões flutuantes), no formato *passam da borda / cortados*. "–" quer dizer que a tela não tem tabela.

| Rota | Título px | Razão título ÷ corpo 14 | 1ª linha (px) | Linhas na dobra | Altura da linha | Textos < 12 px | Estouro/corte 375 | 1366 | 1920 | Extremo 1366 |
|---|---|---|---|---|---|---|---|---|---|---|
| `/acompanhamento` | 30 | 2,1 | – | – | – | 315 | 0/1 | 0/1 | 0/1 | 0/1 |
| `/admin/cambio` | 24 | 1,7 | 361 | 7 | 53 | 24 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/admin/dependency-health` | 24 | 1,7 | 1044 | 0 | 55 | 24 | 0/1 | 0/0 | 4/0 | não medido |
| `/admin/docs` | 36 | 2,6 | – | – | – | 24 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/admin/erp` | 30 | 2,1 | 572 | 2 | 97 | 174 | 0/1 | 0/1 | 0/1 | 0/1 |
| `/admin/fiscal` | 30 | 2,1 | 523 | 4 | 56 | 24 | 0/1 | 0/1 | 0/0 | 0/1 |
| `/admin/health` | 24 | 1,7 | 886 | 0 | 40 | 44 | 0/2 | 0/2 | 0/1 | não medido |
| `/admin/health/alerts/:al` | 24 | 1,7 | – | – | – | 26 | 0/2 | 5/0 | 8/0 | 5/0 |
| `/admin/punchout` | 24 | 1,7 | 361 | 3 | 105 | 24 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/admin/scim-log` | 24 | 1,7 | 534 | 4 | 56 | 24 | 0/1 | 0/1 | 0/0 | 0/1 |
| `/admin/sourcing-pipeline` | 30 | 2,1 | 603 | 1 | 113 | 54 | 0/0 | 0/0 | 2/0 | 0/0 |
| `/admin/sso` | 30 | 2,1 | – | – | – | 27 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/admin/storage-migration` | 24 | 1,7 | 445 | 5 | 53 | 24 | 0/0 | 0/0 | 4/0 | 0/0 |
| `/admin/telemetria` | 24 | 1,7 | 1528 | 0 | 57 | 221 | 0/8 | 0/2 | 0/1 | 0/2 |
| `/admin/usuarios` | 30 | 2,1 | 474 | 4 | 73 | 24 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/admin/workflows` | 30 | 2,1 | 611 | 2 | 69 | 24 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/aprovacoes` | 24 | 1,7 | – | – | – | 173 | 0/0 | 0/0 | não medido | 0/0 |
| `/auditoria` | 24 | 1,7 | 536 | 1 | 69 | 24 | 0/1 | 0/1 | 0/0 | 0/1 |
| `/auth` | 20 | 1,4 | – | – | – | 4 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/auth/nova-senha` | 18 | 1,3 | – | – | – | 0 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/buyer-performance` | 24 | 1,7 | – | – | – | 33 | 0/4 | 0/4 | 0/4 | 0/2 |
| `/catalogo-produtos` | 30 | 2,1 | – | – | – | 23 | 0/1 | 0/1 | 0/0 | 0/1 |
| `/catalogo-spot` | 30 | 2,1 | – | – | – | 23 | 0/1 | 0/0 | 2/0 | 0/0 |
| `/catalogo-xbz` | 24 | 1,7 | – | – | – | 23 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/compliance` | 24 | 1,7 | 487 | 4 | 69 | 23 | 0/4 | 0/0 | 0/0 | 0/0 |
| `/compras` | 30 | 2,1 | 44250 | 0 | 91 | 522 | 0/14 | 6/2 | 0/6 | 6/2 |
| `/configuracoes-centro-custo` | 24 | 1,7 | 334 | 5 | 77 | 53 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/contratos` | 30 | 2,1 | 527 | 2 | 113 | 92 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/cotacao` | 36 | 2,6 | – | – | – | 87 | 0/12 | 0/0 | 0/0 | 0/0 |
| `/cotacao/:cot` | 36 | 2,6 | – | – | – | 441 | 0/1 | 0/12 | 2/1 | 0/12 |
| `/cotacao/comercial` | 24 | 1,7 | – | – | – | 24 | 0/9 | 0/0 | 2/0 | 0/1 |
| `/dashboard-executivo` | 30 | 2,1 | – | – | – | 277 | 0/15 | 0/8 | 0/0 | 0/5 |
| `/devolucoes` | 24 | 1,7 | 590 | 2 | 73 | 30 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/documentos-fiscais` | 24 | 1,7 | 621 | 1 | 93 | 23 | 0/0 | 0/0 | 2/0 | 0/0 |
| `/estoque` | 30 | 2,1 | 473 | 3 | 77 | 23 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/fornecedores` | 36 | 2,6 | 991 | 0 | 88 | 127 | 0/4 | 0/0 | 0/0 | 0/0 |
| `/gerar-ordem` | 24 | 1,7 | – | – | – | 23 | 0/2 | 0/1 | 0/0 | 0/1 |
| `/historico-compras` | 30 | 2,1 | 1094 | 0 | 81 | 157 | 0/10 | 0/0 | 0/0 | 0/0 |
| `/kanban` | 24 | 1,7 | – | – | – | 168 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/licitacoes` | 30 | 2,1 | 427 | 5 | 65 | 31 | 0/3 | 0/3 | 0/0 | 0/1 |
| `/negociacao-ia` | 24 | 1,7 | – | – | – | 87 | 0/0 | 0/0 | 0/0 | 0/1 |
| `/orcamentos` | 24 | 1,7 | – | – | – | 57 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/pagamentos` | 30 | 2,1 | 1664 | 0 | 81 | 194 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/pedidos` | 36 | 2,6 | 799 | 0 | 91 | 166 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/perfil` | 30 | 2,1 | – | – | – | 23 | 0/1 | 0/0 | 0/0 | 0/0 |
| `/portal-fornecedor` | 30 | 2,1 | – | – | – | 53 | 0/0 | 0/0 | 0/0 | 0/1 |
| `/privacidade` | 30 | 2,1 | – | – | – | 0 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/qualificacao-fornecedores` | 24 | 1,7 | – | – | – | 113 | 0/12 | 0/0 | 0/0 | 0/1 |
| `/recebimento` | 30 | 2,1 | – | – | – | 23 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/recompra-inteligente` | 24 | 1,7 | 485 | 2 | 133 | 23 | 0/0 | 0/0 | 2/0 | 0/0 |
| `/relatorios` | 30 | 2,1 | 1172 | 0 | 81 | 95 | 0/2 | 0/1 | 0/1 | 0/1 |
| `/relatorios/negociacoes` | sem h1 | – | – | – | – | 24 | 0/2 | 3/0 | 7/0 | 3/0 |
| `/rota-inexistente` | 96 | 6,9 | – | – | – | 0 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/seguranca` | 30 | 2,1 | – | – | – | 23 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/solicitacoes` | 36 | 2,6 | – | – | – | 304 | 0/1 | 0/1 | 0/1 | 0/1 |
| `/sourcing` | 24 | 1,7 | – | – | – | 53 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/sourcing/:src` | 24 | 1,7 | – | – | – | 25 | 0/0 | 0/0 | 2/0 | 0/0 |
| `/sourcing/:src/auction` | 24 | 1,7 | – | – | – | 103 | 0/7 | 3/7 | 7/7 | 3/2 |
| `/sourcing/novo` | 24 | 1,7 | – | – | – | 24 | 0/0 | 0/0 | 0/0 | 0/0 |
| `/supplier-performance` | 36 | 2,6 | – | – | – | 75 | 0/0 | 3/0 | 7/0 | 3/0 |
| `/tarefas` | 16 | 1,1 | – | – | – | 23 | 0/13 | 0/7 | 0/5 | 0/7 |
| `/termos` | 30 | 2,1 | – | – | – | 0 | 0/0 | 0/0 | 0/0 | 0/0 |

### 4.5 Contraste

Calculado por script (WCAG 2.1). ✗ não atinge o mínimo.

| Par | Claro | Escuro | Mínimo |
|---|---|---|---|
| foreground / background | 18.78 | 17.71 | 4.5 |
| foreground / card | 20.16 | 16.46 | 4.5 |
| muted-foreground / background | 5.04 | 5.40 | 4.5 |
| muted-foreground / card | 5.41 | 5.02 | 4.5 |
| muted-foreground / muted | 4.93 | 4.29 ✗ | 4.5 |
| primary / background | 5.28 | 4.82 | 4.5 |
| primary / card | 5.67 | 4.48 ✗ | 4.5 |
| primary-foreground / primary | 5.67 | 4.03 ✗ | 4.5 |
| accent-foreground / accent | 8.25 | 10.35 | 4.5 |
| destructive / background | 3.52 ✗ | 4.82 | 4.5 |
| destructive / card | 3.78 ✗ | 4.48 ✗ | 4.5 |
| destructive-foreground / destructive | 3.78 ✗ | 4.03 ✗ | 4.5 |
| success / background | 2.14 ✗ | 8.66 | 4.5 |
| success / card | 2.30 ✗ | 8.05 | 4.5 |
| success-foreground / success | 2.30 ✗ | 2.24 ✗ | 4.5 |
| warning / background | 1.99 ✗ | 11.22 | 4.5 |
| warning / card | 2.14 ✗ | 10.43 | 4.5 |
| warning-foreground / warning | 9.82 | 9.63 | 4.5 |
| info / background | 2.66 ✗ | 9.09 | 4.5 |
| info / card | 2.85 ✗ | 8.45 | 4.5 |
| info-foreground / info | 2.85 ✗ | 2.14 ✗ | 4.5 |
| secondary-foreground / secondary | 18.37 | 13.87 | 4.5 |
| text-white / background | 1.07 ✗ | 19.44 | 4.5 |
| text-zinc-400 / background | 2.44 ✗ | 7.41 | 4.5 |
| text-zinc-500 / background | 4.50 ✗ | 4.03 ✗ | 4.5 |
| text-zinc-600 / background | 7.19 | 2.52 ✗ | 4.5 |
| text-zinc-700 / background | 9.73 | 1.86 ✗ | 4.5 |
| text-violet-400 / background | 2.66 ✗ | 6.82 | 4.5 |
| text-violet-600 / background | 5.49 | 3.30 ✗ | 4.5 |
| text-zinc-400 / card | 2.62 ✗ | 6.89 | 4.5 |
| text-zinc-500 / card | 4.83 | 3.74 ✗ | 4.5 |
| text-zinc-600 / card | 7.72 | 2.34 ✗ | 4.5 |
| text-zinc-700 / card | 10.44 | 1.73 ✗ | 4.5 |
| text-violet-400 / card | 2.85 ✗ | 6.34 | 4.5 |
| text-violet-600 / card | 5.89 | 3.06 ✗ | 4.5 |
| border (borda de controle) / background | 1.15 ✗ | 1.26 ✗ | 3 |
| input (borda de controle) / background | 1.15 ✗ | 1.19 ✗ | 3 |
| border-white/10 / background | 1.01 ✗ | 1.27 ✗ | 3 |
| ring / background | 5.28 | 4.82 | 3 |
| muted-foreground/60 / background | 2.37 ✗ | 2.65 ✗ | 4.5 |
| muted-foreground/50 / background | 2.01 ✗ | 2.19 ✗ | 4.5 |
| muted-foreground/40 / background | 1.72 ✗ | 1.81 ✗ | 4.5 |
| success sobre success/10 | 2.11 ✗ | 6.89 | 4.5 |
| warning sobre warning/10 | 1.98 ✗ | 8.65 | 4.5 |
| destructive sobre destructive/10 | 3.32 ✗ | 4.11 ✗ | 4.5 |
| info sobre info/10 | 2.57 ✗ | 7.19 | 4.5 |
| chart-1 / card | 5.67 | 5.84 | 3 |
| chart-2 / card | 2.85 ✗ | 9.69 | 3 |
| chart-3 / card | 2.30 ✗ | 9.73 | 3 |
| chart-4 / card | 1.98 ✗ | 11.20 | 3 |
| chart-5 / card | 3.53 | 6.42 | 3 |

### 4.6 Quadro-resumo de duplicatas

Onde ler o detalhe: §3 = 7.2 · §4 = Anexo B.1 · §5 = Anexo B.2 · §6 = Anexo B.3 · §7 = Anexo B.4 · §8 = Anexo B.5 · §9 = Anexo B.6.

| Grupo | Variantes medidas | Quem usa | Único proposto (predominante) |
|---|---|---|---|
| Botão | `Button` 781 usos/210 arq · `EliteButton` 43/13 arq · nativos 60 (`<button>`+`motion.button`) · 16 `role="button"` | ver §4 | `Button` (`src/components/ui/button.tsx:8`): 781 de 884 (88%) |
| Select | `SelectTrigger` 153 · `<select>` nativo 7 | §5 | `Select` (`src/components/ui/select.tsx:20`) |
| Input | `Input` 236 · nativos fora de `ui/` listados em §5 · `FloatingInput` 1 importador | §5 | `Input` (`src/components/ui/input.tsx:11`) |
| Tabela | `Table` 91 usos/73 arq · `<table>` cru 18 | §5 | `Table` (`src/components/ui/table.tsx:49`) |
| Modal/painel | `Dialog` 105 · `AlertDialog` 23 · `Sheet` 5 · `Drawer` 1 · camadas `fixed` à mão 17 | §5 | `Dialog`; lateral = `Sheet` |
| Cartão de número | 178 cartões em 63 arq · 10 componentes nomeados · 38 combinações padding+raio+número+peso | §6 | anatomia do `StatCard` (`src/features/aprovacoes/components/ApprovalStats.tsx:54`): `p-4`, número `text-2xl font-bold`, rótulo `text-xs` |
| Cabeçalho de página | `PageHeader` 5 rotas · `<h1>` à mão 56 rotas · vendor 1 · sem título 1 (+1 tela de dev) | §7 | `PageHeader` (`src/components/ui/page-header.tsx:119`) travado em 24px |
| Estado vazio | `IllustratedEmptyState` 16 usos reais · texto solto 212 em 138 arq (54 com respiro próprio) · `EmptyState` local · `SearchEmptyState` | §8 | `IllustratedEmptyState size="sm"` (bloco) e uma linha `text-sm` em tabela |
| Esqueleto | `Skeleton` 139 usos/62 arq · `ShimmerSkeleton` 168 usos em 2 arq · 25 esqueletos nomeados (6 usados) · 2 `DashboardSkeleton` | §8 | `Skeleton` (`src/components/ui/skeleton.tsx:12`) |
| Paginação | 5 telas, 4 desenhos, 0 componente | §8 | modelo de `src/pages/catalogo-produtos/CatalogoProdutos.tsx:345-377` |
| Status→cor | 50 mapas/switches em 45 arq (vendor +6) | §9 | `StatusIndicator` + `statusConfigs` (`src/components/ui/indicators/StatusIndicator.tsx:21`), usado hoje por 1 arquivo |
| Gráfico | 62 `ResponsiveContainer` em 32 arq · 10 `CustomTooltip` · `src/components/ui/chart.tsx` órfão | §8 | `ChartContainer`/`ChartTooltip` de `src/components/ui/chart.tsx` (oficial, hoje sem uso) |
| Breadcrumb | 4 formas (2 montadas ao mesmo tempo no layout) | §8 | `src/features/layout/components/Breadcrumbs.tsx:51` (usa `ui/breadcrumb`) |
| Busca no topo | 2 entradas lado a lado ≥768px: `AdvancedSearch` e botão "Buscar…" do Command Palette | §8 | 1 campo só (`src/features/layout/components/MainLayout.tsx:183`) |
| Toast | 3 sistemas montados: `Toaster` (shadcn), `Sonner`, `UndoToastContainer` | §8 | `@/lib/feedbackToast` (sonner), 118 de 144 arquivos |
| Linha do tempo | 4 componentes: PedidoTimeline, EnhancedPedidoTimeline, StatusTimeline, QualificationHistoryTimeline | §3 | `timelineConfig` (`src/components/compras/timeline/timelineConfig.ts:29`) como fonte única |

### 4.7 Forma: valor → token proposto

A última coluna é a primeira proposta do levantamento e **não vale para executar**. Valem os nomes e valores do `PADRAO-ALVO.md` (A4 e C3): cantos `rounded-md` 10, `rounded-lg` 12, `rounded-xl` 16 e `rounded-full`; sombras `shadow-sm`, `shadow-md` e `shadow-lg`; camadas `z-base` 0, `z-sticky` 10, `z-header` 30, `z-sidebar` 40, `z-overlay` 50, `z-toast` 60, `z-tooltip` 70 e `z-skip` 80; durações 150, 200 e 250 ms; curva `cubic-bezier(0.4, 0, 0.2, 1)`.

#### 4.7.1 Raios · 20 valores distintos, 1.751 ocorrências 

| Hoje | Próprio | Vendor | Exemplo | Token proposto |
|---|---|---|---|---|
| `rounded` (4px) | 86 | 37 | `src/components/admin/telemetry/SystemAlertsView.tsx:137` | `radius-sm` 8px |
| `rounded-sm` (8px) | 16 | 2 | `src/components/ui/dropdown-menu.tsx:28` | `radius-sm` 8px |
| `[2px]` `[4px]` `[0.25rem]` | 3 | 1 | `src/components/ui/chart.tsx:299` | `radius-sm` 8px (manter `[2px]` só na legenda do gráfico) |
| `rounded-md` (10px) | 142 | 29 | `src/components/admin/DateFnsUsagePanel.tsx:80` | `radius-md` 12px |
| `[10px]` | 1 | 3 | `src/components/ui/drawer.tsx:34` | `radius-md` 12px |
| `rounded-lg` (12px) | 373 | 23 | `src/components/auditoria/SecurityDefinerPanel.tsx:190` | `radius-md` 12px (botão, campo, select, item) |
| `rounded-xl` (16px) | 305 | 18 | `src/components/ui/page-header-extras.tsx:72` | `radius-lg` 16px (cartão, modal, popover) |
| `[1.25rem]` (20px) | 1 | 0 | `src/pages/cotacao/Cotacao.tsx:534` | `radius-lg` |
| `rounded-2xl` (20px) | 169 | 1 | `src/components/ui/page-header-extras.tsx:342` | `radius-lg` |
| `[14px]` | 0 | 9 | — | `radius-lg` (vendor) |
| `rounded-3xl` (24px) | 45 | 0 | `src/components/compras/SourcingIntelligenceWidget.tsx:96` | `radius-lg` |
| `[1.5rem]` (24px) | 10 | 0 | `src/components/compras/BulkPlanningConsole.tsx:421` | `radius-lg` |
| `[28px]` | 2 | 0 | `src/pages/auth/Auth.tsx:289` | `radius-lg` |
| `[2rem]` (32px) | 47 | 0 | `src/components/compras/IAAdvisor.tsx:21` | `radius-lg` |
| `[2.5rem]` (40px) | 51 | 0 | `src/components/ui/card.tsx:6` | `radius-lg` (muda na base: `src/components/ui/card.tsx:6`) |
| `rounded-full` | 330 | 29 | `src/components/admin/DependencyHealthBadge.tsx:135` | `radius-full` (badge, avatar, ponto, barra) |
| `rounded-none` | 16 | 0 | `src/components/compras/SupplierInteractionLog.tsx:73` | 0 |
| `[inherit]` | 2 | 0 | `src/components/ui/scroll-area.tsx:11` | manter |

Na mesma linha de formulário convivem 3 raios e 3 alturas: `Input` 48px/raio 20 (`src/components/ui/input.tsx:11`), `Select` 40px/raio 10 (`src/components/ui/select.tsx:20`), `Button` 44px/raio 16 (`src/components/ui/button.tsx:20`), `Textarea` raio 10 (`src/components/ui/textarea.tsx:11`).

#### 4.7.2 Sombras · 63 valores distintos, 391 ocorrências

| Hoje | Próprio | Vendor | Exemplo | Token proposto |
|---|---|---|---|---|
| `shadow-sm` | 62 | 0 | `src/components/ui/tabs.tsx:30` | `elev-1` (cartão) |
| `shadow-md` | 27 | 0 | `src/components/ui/tooltip.tsx:21` | `elev-2` (popover, hover) |
| `shadow-lg` | 90 | 0 | `src/components/admin/telemetry/SystemAlertsView.tsx:71` | `elev-2` |
| `shadow-xl` | 26 | 0 | `src/components/ui/chart.tsx:265` | `elev-3` (modal, painel) |
| `shadow-2xl` (fora dos tokens: config só define até `xl`, tailwind.config.ts:194-205) | 79 | 0 | `src/components/ui/enhanced-search.tsx:285` | cartão → `elev-1`; modal → `elev-3` |
| `shadow-inner` | 30 | 0 | `src/components/compras/SourcingIntelligenceWidget.tsx:85` | remover |
| arbitrárias `[…]` (49 valores) | 58 | 3 | `src/components/ui/button.tsx:12` | pretas → `elev-2/3`; brilhos coloridos → remover |
| `glow*` e `elevation-1/2/3` (`src/styles/utilities.css:71-83`) | 14 | 0 | `src/styles/utilities.css:71` | `elevation-*` vira a definição dos tokens; `glow*` sai |
| `shadow-none` | 2 | 0 | `src/components/compras/executive/ExecutivePendingActions.tsx:20` | 0 |

#### 4.7.3 Z-index · 14 valores distintos, 124 ocorrências

| Hoje | Próprio | Vendor | Exemplo | Token proposto |
|---|---|---|---|---|
| `z-0` | 1 | 0 | `src/components/layout/EliteBackground.tsx:3` | `z-base` 0 |
| `z-10` | 54 | 3 | `src/components/ui/page-header-extras.tsx:349` | `z-raised` 10 |
| `z-20` | 6 | 1 | `src/components/ui/calendar.tsx:35` | `z-sticky` 20 |
| `z-30` | 5 | 0 | `src/features/layout/components/MainLayout.tsx:117` | `z-header` 30 |
| `z-40` | 4 | 0 | `src/components/mobile/BottomNavigation.tsx:113` | `z-nav` 40 |
| `z-50` | 38 | 0 | `src/components/ui/tooltip.tsx:21` | dividir: flutuantes `z-float` 45, `z-overlay` 50 (dialog/sheet), `z-popover` 60 (menu, tooltip) |
| `z-[100]` | 2 | 0 | `src/components/ui/toast.tsx:17` | `z-toast` 70 |
| `z-[1000]` `z-[1001]` | 2 | 0 | `src/components/navigation/NavigationProgressBar.tsx:59` | `z-progress` 80 |
| `z-[2000]` | 1 | 0 | `src/components/pwa/PWAInstallPrompt.tsx:99` | `z-toast` 70 |
| `z-[9998]` `z-[9999]` `z-[10000]` `z-[10001]` | 7 | 0 | `src/components/accessibility/SkipLinks.tsx:54` | `z-tour` 90 (tour e links de salto) |

O convite de instalar app fica em `z-[2000]` (`src/components/pwa/PWAInstallPrompt.tsx:99`), acima de todo modal (`z-50`).

#### 4.7.4 Movimento · CSS: 6 durações/140 usos, 6 curvas/52 usos, `transition-all` 215

| Hoje | Próprio | Vendor | Exemplo | Token proposto |
|---|---|---|---|---|
| 150ms | 4 | 1 | `src/features/layout/components/search/SearchResultsList.tsx:112` | `motion-fast` 150ms |
| 200ms | 26 | 0 | `src/components/ui/enhanced-search.tsx:228` | `motion-base` 200ms |
| 300ms | 56 | 0 | `src/components/ui/button.tsx:8` | `motion-base` 200ms (base do botão: `src/components/ui/button.tsx:8`) |
| 500ms | 40 | 0 | `src/components/ui/sheet.tsx:32` | `motion-slow` 250ms (base do cartão: `src/components/ui/card.tsx:6`) |
| 700ms | 6 | 0 | `src/components/pwa/PWAInstallPrompt.tsx:99` | `motion-slow` 250ms |
| 1000ms | 7 | 0 | `src/components/ui/input-otp.tsx:44` | `motion-slow` 250ms; laço de carregamento fica |

| Curva | Próprio | Vendor | Exemplo | Token proposto |
|---|---|---|---|---|
| `ease-out` | 27 | 0 | `src/components/ui/interactive-card.tsx:21` | `ease-standard` = ease-out (predominante) |
| `ease-in-out` | 19 | 0 | `src/components/ui/sheet.tsx:32` | `ease-standard` |
| `ease-in` | 2 | 0 | `src/styles/animations.css:37` | `ease-standard` |
| `cubic-bezier(0.23,1,0.32,1)` | 2 | 0 | `src/features/layout/components/MainLayout.tsx:128` | `ease-standard` |
| `[0.16,1,0.3,1]` | 1 | 0 | `src/components/pwa/PWAInstallPrompt.tsx:99` | `ease-standard` |
| `cubic-bezier(0.4,0,0.2,1)` | 1 | 0 | `src/features/layout/components/AppSidebar.tsx:399` | `ease-standard` |

Framer Motion (`grep -rhoE "\bduration: ?[0-9.]+" src --include=*.tsx --include=*.ts --exclude-dir=__tests__ --exclude-dir=vendor | sort | uniq -c`; o padrão também pega 5 durações de toast em ms, ≥4000): 0.3s 38 · 0.2s 34 · 0.4s 33 · 0.5s 18 · 2s 17 · 1.5s 12 · 1s 12 · 0.6s 6. Molas `type: "spring"`: 34. Curvas em JS: `easeOut` 21, `easeInOut` 10, `linear` 10, `circOut` 5, 3 bézier. Toda página que usa `ElitePageWrapper` (12) entra com 400ms (`src/components/organisms/ElitePageWrapper.tsx:19`).

A barra lateral anima em 300ms/`(0.4,0,0.2,1)` (`src/features/layout/components/AppSidebar.tsx:399`) e o conteúdo que a acompanha em 500ms/`(0.23,1,0.32,1)` (`src/features/layout/components/MainLayout.tsx:137`): os dois saem de sincronia ao recolher.

### 4.8 Layout

#### 4.8.1 Medidas do layout

| Peça | Valor | Local |
|---|---|---|
| Barra lateral | 256px aberta / 68px recolhida | `src/features/layout/components/AppSidebar.tsx:396-399` |
| Recuo do conteúdo | `md:ml-64` / `md:ml-[68px]` | `src/features/layout/components/MainLayout.tsx:138` |
| Menu do celular | 288px (`w-72`): 32px mais largo que o do desktop | `src/features/layout/components/MainLayout.tsx:128` |
| Cabeçalho | 64px, 80px ≥768px | `src/features/layout/components/MainLayout.tsx:140` |
| Área útil | `max-w-[1600px]`, `p-4 md:p-8` | `src/features/layout/components/MainLayout.tsx:194` |
| `container` do Tailwind | 1400px, padding 32px | tailwind.config.ts:15-20 |

#### 4.8.2 Telas que repetem margem

| Tela | Local | Classe | Largura | Padding lateral total ≥768px |
|---|---|---|---|---|
| Detalhe do alerta | `src/pages/admin/AlertDetail.tsx:233` | `p-6 max-w-5xl` | 1024 | 56px |
| Dependências | `src/pages/admin/DependencyHealth.tsx:393`, `src/pages/admin/DependencyHealth.tsx:404`, `src/pages/admin/DependencyHealth.tsx:430` | `container p-6` | 1400 | 56px |
| Docs | `src/pages/admin/DeveloperDocs.tsx:275` | `container py-8 max-w-6xl` | 1152 | 64px |
| ERP | `src/pages/admin/ERPConnections.tsx:310` | `p-6 max-w-7xl` | 1280 | 56px |
| Saúde | `src/pages/admin/HealthDashboard.tsx:407` | `container p-6` | 1400 | 56px |
| SSO | `src/pages/admin/SSOConfig.tsx:141` | `container p-6 max-w-5xl` | 1024 | 56px |
| Migração de storage | `src/pages/admin/StorageMigration.tsx:73` | `container p-6` | 1400 | 56px |
| Usuários | `src/pages/admin/Usuarios.tsx:128` | `p-6 max-w-7xl` | 1280 | 56px |
| Telemetria | `src/pages/admin-telemetria/AdminTelemetria.tsx:152` | `p-6 max-w-7xl` | 1280 | 56px |
| Cotações comerciais | `src/pages/cotacao/CotacoesComerciais.tsx:143` | `container p-4 md:p-6` | 1400 | 56px |
| Meu perfil | `src/pages/perfil/MeuPerfil.tsx:70`, `src/pages/perfil/MeuPerfil.tsx:77` | `p-6 max-w-2xl` | 672 | 56px |
| Recebimento | `src/pages/recebimento/RecebimentoOffline.tsx:604` | `p-4 md:p-6 max-w-4xl` | 896 | 56px |
| Novo RFx | `src/pages/sourcing/RFxCreate.tsx:421` | `max-w-4xl pb-20` | 896 | 32px |
| Compliance | `src/pages/compliance/ComplianceDashboard.tsx:66` | `p-6` | — | 56px |
| Catálogo Spot | `src/pages/catalogo-spot/CatalogoSpot.tsx:127` | `p-6` | — | 56px |
| Negociação IA | `src/pages/negociacao-ia/NegociacaoIA.tsx:238` | `p-4 md:p-6` | — | 56px |
| Kanban | `src/pages/kanban/KanbanWorkflow.tsx:141` | `p-4 md:p-6` | — | 56px |
| Documentos fiscais | `src/pages/documentos/DocumentosFiscais.tsx:365` | `p-4 md:p-6` | — | 56px |
| Recompra | `src/pages/recompra/RecompraInteligente.tsx:209` | `p-4 md:p-6` | — | 56px |
| SCIM | `src/pages/admin/ScimProvisioningLog.tsx:82` | `p-4 md:p-6` | — | 56px |
| Punchout | `src/pages/admin/PunchOutCatalogs.tsx:184` | `p-6` | — | 56px |
| Câmbio | `src/pages/admin/CambioCotacoes.tsx:175` | `p-6` | — | 56px |

**21 telas** somam o próprio padding ao do layout (32+24=56px por lado; no celular 16+16 a 16+24) e **13** redefinem a largura, em 6 larguras (672, 896, 1024, 1152, 1280, 1400). As demais usam só os 32px. Proposta: tirar padding e `container` da raiz da tela; duas larguras nomeadas: `page` (1600) e `page-form` (896). Fora do layout e correto: `src/pages/legal/Legal.tsx:98` (`max-w-3xl`).

#### 4.8.3 Larguras de modal

| Classe em `DialogContent` | Qtd | Exemplo | → `size` |
|---|---|---|---|
| nenhuma (512px) | 34 | `src/components/ui/dialog.tsx:32` | `md` (valor padrão) |
| `max-w-lg` / `sm:max-w-lg` | 13 + 7 | redundante com a base | `md` |
| `max-w-md` / `sm:max-w-md` / `sm:max-w-[425px]` | 3 + 6 + 2 | `src/pages/estoque/GestaoEstoque.tsx:320`, `src/pages/estoque/GestaoEstoque.tsx:426` | `sm` |
| `max-w-xl` / `sm:max-w-xl` / `sm:max-w-[550px]` | 1 + 2 + 1 | `src/features/layout/components/SLASettingsPanel.tsx:121` | `md` |
| `max-w-2xl` / `sm:max-w-2xl` | 17 + 1 | `src/pages/catalogo-produtos/CatalogoProdutos.tsx:379` | `md` |
| `max-w-3xl` / `sm:max-w-[760px]` | 4 + 1 | `src/pages/estoque/GestaoEstoque.tsx:365` | `lg` |
| `max-w-4xl` | 9 | — | `lg` |
| `max-w-5xl` | 2 | `src/components/compras/PriceComparator.tsx:343`, `src/components/compras/PriceHistoryModal.tsx:110` | `xl` |
| `max-w-6xl` / `max-w-7xl` | 1 + 1 | `src/components/compras/ComparadorCotacoes.tsx:372`, `src/components/compras/VisualComparadorCotacoes.tsx:286` | `xl` |

105 `DialogContent`: 71 ajustam largura por classe e **0 usam a prop `size`**, que já existe (`src/components/ui/dialog.tsx:30-36`). Altura máxima: 90vh 24, 85vh 9, 80vh 3, 95vh 1, `min(600px,85vh)` 1. Padding base 24px, raio base `sm:rounded-lg` (`src/components/ui/dialog.tsx:47`).

Overrides que não funcionam (confirmado em `twMerge` e no CSS compilado):

| Escrito | Resultado | Local |
|---|---|---|
| `rounded-[2.5rem]` 7× e `rounded-3xl` 4× em `DialogContent` | acima de 640px vale `sm:rounded-lg` da base = 12px | `src/components/compras/BulkOperationsPreview.tsx:270`, `src/components/ui/dialog.tsx:47` |
| `w-[400px] sm:w-[540px]` em `SheetContent` | trava em 384px por `sm:max-w-sm` da base | `src/components/compras/FiltrosAvancados.tsx:150`, `src/components/ui/sheet.tsx:41` |

Painéis laterais (`SheetContent` 5): 384 efetivo (`src/components/compras/FiltrosAvancados.tsx:150`), 320 (`src/components/accessibility/AdvancedAccessibility.tsx:293`), 448 (`src/components/compras/dashboard/UrgencyDetailsSheet.tsx:204`), 576 (`src/components/compras/SourcingHistoryConsole.tsx:606`), 896 (`src/pages/solicitacoes/Solicitacoes.tsx:418`). Popovers: `w-56/64/72/80/96/[400px]`. Rótulo de fechar em inglês, "Close", para leitor de tela: `src/components/ui/dialog.tsx:56`, `src/components/ui/sheet.tsx:62`.

---

## 5. Espaços vazios e quebras

Medido com dados de teste em 375, 1366 e 1920 px, no tema escuro; "Tema claro" foi visto em 1366. "Dobra" é o que aparece sem rolar. "ok" quer dizer visto e sem problema próprio da tela.

**Comum a todas as telas internas (não se repete na tabela).** O cabeçalho passa da borda nas 56 telas internas: 662 px em 1366, 108 em 1920 e 18 em 375, medidos em `/pedidos`; em 1366 o sino, os prazos e o menu do usuário ficam fora da tela (`src/features/layout/components/MainLayout.tsx:103`, `src/features/layout/components/MainLayout.tsx:140`, `src/features/layout/components/HeaderActions.tsx:31`). Os botões flutuantes ficam uns sobre os outros e cobrem a última coluna das tabelas e, em 375, os cartões (`src/features/layout/components/QuickActionsFAB.tsx:118`, `src/features/layout/components/SupplierChat.tsx:259`, `src/features/layout/components/GuidedBuyingAssistant.tsx:41`, `src/components/navigation/BackToTop.tsx:41`). O botão de acessibilidade cobre "Sair da conta" no menu e "Voltar" na barra do celular (`src/components/accessibility/AdvancedAccessibility.tsx:287`). Por causa da ordem do CSS, as linhas de borda saem brancas no tema escuro e pretas no claro. No tema claro, títulos de cartão e botões de contorno ficam brancos sobre branco (`src/components/ui/card.tsx:22`, `src/components/ui/button.tsx:14`); a coluna "Tema claro" cita o que some em cada tela.

| Rota | Vazio em 1366 | Vazio em 1920 | Quebra em 375 | Quebra em 1366 | Quebra em 1920 | Conteúdo extremo | Tema claro | Evidência |
|---|---|---|---|---|---|---|---|---|
| `/auth` | ok: duas colunas equilibradas, tudo cabe em 769 px | espaço largo entre as duas colunas, aceitável | ok: sem sobreposição | ok | ok | não se aplica | grave: 7 elementos brancos sobre fundo claro, inclusive Google e Passkey | `src/pages/auth/AuthBranding.tsx:40` |
| `/auth/nova-senha` | ok: cartão de 420 px centrado | ok: cartão centrado | ok | ok | ok | não se aplica | ignora o tema: fundo escuro fixo | `src/pages/auth/Auth.tsx:547` |
| `/termos` | coluna de 768 px centrada; linha longa para letra de 14 px | igual, com laterais livres | as 2 abas quebram linha; botão de acessibilidade cobre o item 3 | ok | ok | não se aplica | ignora o tema: fundo escuro fixo | `src/pages/legal/Legal.tsx:97` |
| `/privacidade` | coluna de 768 px centrada; última linha em 962 px | igual, com laterais livres | as 2 abas quebram linha; botão de acessibilidade cobre texto | ok | ok | não se aplica | ignora o tema: fundo escuro fixo | `src/pages/legal/Legal.tsx:97`, `src/pages/legal/Legal.tsx:121` |
| `/` | não se aplica: só redireciona para `/compras` | não se aplica | não se aplica | não se aplica | não se aplica | não se aplica | não se aplica | `src/routes/AppRoutes.tsx:127` |
| `/compras` | blocos usam 3 de 4 colunas; alerta de 551 px ao lado de ranking de 3.271 px | igual, e vazio no topo entre título e clima | clima passa da borda (370 px em painel que acaba em 359) | título do item urgente com 0 px; botão de Insights e calendário cortados | 6 textos cortados; indicadores à vista | 250 fornecedores: página de 457.969 px e 263 textos cortados | título do clima some | `src/stores/dashboardLayoutStore.ts:40`, `src/components/compras/UrgentItemsList.tsx:193`, `src/components/compras/SupplierRankingPanel.tsx:260` |
| `/cotacao/comercial` | cartão de 1 proposta esticado a 680 px, com 198 de conteúdo | igual: cartão esticado | fornecedor cortado; "NOVA COTAÇÃO" encosta nas bordas | ok | ok | nome do item em 9 linhas (20 em 375); página de 36.773 px em 375 | ok: legível | `src/pages/cotacao/CotacoesComerciais.tsx:323`, `src/pages/cotacao/CotacoesComerciais.tsx:375` |
| `/cotacao` | cerca de 700 px vazios entre nome e valor em cada linha | cerca de 1.200 px vazios em cada linha | número em 3 linhas, selo sobre o valor, nome com 13 letras | ok | ok | 375: sobra "Aquisição e…" do nome | nome da solicitação quase invisível | `src/pages/cotacao/Cotacao.tsx:974`, `src/pages/cotacao/Cotacao.tsx:979` |
| `/cotacao/:id` | coluna direita acaba em ~1.450 px e deixa ~9.000 vazios | igual abaixo da dobra | "Editar" e "Em análise" saem do cartão; página de 22.245 px | botões sobre os números em 18 de 18 propostas; título em 3 linhas | botões sobre os números em 18 de 18 propostas | valor de 9 dígitos espreme o selo; página inteira NÃO VERIFICADO VISUALMENTE (travou) | título, dados do pedido e botões de contorno somem | `src/components/compras/RankingCotacoes.tsx:388`, `src/pages/cotacao/Cotacao.tsx:568`, `src/components/compras/StrategicQuoteTable.tsx:61` |
| `/solicitacoes` | ~280 px sem nada à direita do Planning Console; 1º dado em 1.477 px | igual, com vazio maior; 0 solicitações na dobra | Nova Solicitação de x=354 a 402; "Abrir cotação" até x=432 | selo RASCUNHO cobre o botão; "Meus itens" cortado; Ações da gaveta Regras fora | selo RASCUNHO cobre o botão; "Filtros salvos" cortado | indicador com 11 dígitos encosta na borda | título, valores dos indicadores e "Planning Console" somem | `src/components/compras/NovaSolicitacaoModal.tsx:628`, `src/components/compras/BulkPlanningConsole.tsx:256`, `src/pages/solicitacoes/Solicitacoes.tsx:491` |
| `/pedidos` | 40 px entre seções; 1ª linha em 799 px, 0 pedidos na dobra | colunas largas com pouco texto; 4 linhas | título em 2 linhas; 5 indicadores empilhados antes da lista | número, selo e "Todos os Fornecedores" em 2 linhas | ok | nome em 5 linhas; figura do fornecedor esmagada para ~16 px | título, números e seletores somem; 166 falhas de contraste | `src/pages/pedidos/Pedidos.tsx:450`, `src/pages/pedidos/Pedidos.tsx:456`, `src/pages/pedidos/Pedidos.tsx:294` |
| `/pagamentos` | 1ª linha em 1.664 px, 0 linhas; linha de vazio com 507 px | igual: 0 linhas | 3 botões cortados; indicadores de 480 a 1.990 px | "R$ 140.346,00" pede 199 px em cartão de 154; aba Créditos sobre o aviso | ok; ainda 0 linhas | código em 2 linhas, linha de 103 px; nome longo sai do cartão | valores e títulos dos cartões somem | `src/components/pagamentos/PagamentoAdvancedKPIs.tsx:92`, `src/components/pagamentos/PagamentoDetailModal.tsx:241`, `src/pages/pagamentos/Pagamentos.tsx:319` |
| `/fornecedores` | cartão de IA de 240 px abre buraco ao lado do título; filtro em 2 linhas | igual; 1ª linha em 973 px, 1 linha | cartão de IA com 170 px; WhatsApp e botões cortados | "Análise de Risco" 100 de 162 px; "Comparar Preços" 105 de 171 | os mesmos 2 botões cortados | nome de 80 letras quebra a linha, sem dica | título, números, "Categorias" e texto digitado somem | `src/pages/fornecedores/Fornecedores.tsx:223`, `src/pages/fornecedores/Fornecedores.tsx:327`, `src/pages/fornecedores/Fornecedores.tsx:377` |
| `/acompanhamento` | 250 a 500 px livres ao lado de produto cortado em 150 px | 1 cartão e parte do 2º na dobra | última etapa cortada; número urgente em 3 linhas; botão do topo cortado | kanban: cartão de 435 px em coluna de 194 | kanban: cartão de 435 px em coluna de 292 | descrição sem limite: cartão de 558 px, página de 145 mil px | "NOVA ATUALIZAÇÃO" e "Filtros Avançados" somem | `src/pages/acompanhamento/Acompanhamento.tsx:445`, `src/components/compras/KanbanBoard.tsx:247`, `src/pages/acompanhamento/Acompanhamento.tsx:527` |
| `/gerar-ordem` | ~540 px livres abaixo do resumo ao rolar | vazio abaixo do resumo à direita | "Gerar Mensagem Automática" cortado dos dois lados; 2 botões cortados | e-mail encosta no WhatsApp | ok | e-mail longo cobre WhatsApp e Tipo; total muito longo sai do cartão | legível; texto de frete e desconto quase some | `src/pages/gerar-ordem/GerarOrdem.tsx:559`, `src/pages/gerar-ordem/GerarOrdem.tsx:610`, `src/pages/gerar-ordem/GerarOrdem.tsx:685` |
| `/relatorios` | cartão Relatórios Customizados com ~620 px; tabela em 1.172 px, 0 linhas | tabela em 1.157 px, 0 linhas | abas rolam sem indicação, a 1ª fica escondida; 10.464 px | rótulos sem a 1ª letra; matriz em metade do cartão | abas internas NÃO VERIFICADO VISUALMENTE; Visão Geral ok | eixo do gráfico cortado; linhas de 169 px | CSV, Full Report e Abrir Chamado somem | `src/pages/relatorios/RelatoriosCharts.tsx:140`, `src/components/compras/executive/KraljicMatrix.tsx:151`, `src/components/compras/AdvancedProcurementKPIs.tsx:445` |
| `/relatorios/negociacoes` | ~480 px vazios sob a rosca | igual | empilha bem; botões de comprador com 94 a 110 px | período cortado em "Últimos 6…" | ok | legenda cobre título e rosca; eixo cortado e sem R$ | Exportar some | `src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx:121`, `src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx:272`, `src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx:376` |
| `/aprovacoes` | histórico com 643 px vazios; com 30 falhas a fila começa em 2.385 px | painel de falhas ocupa a dobra | 4 abas só com ícone; aviso cobre a tela | 4 abas só com ícone; "Ações" da aba Regras cortado (1.018 em 994 px) | 4 abas só com ícone | página de 73.540 px, sem paginação | legível; abas sem nome; "Tentar" do painel de falhas some | `src/pages/aprovacoes/Aprovacoes.tsx:169`, `src/components/compras/DynamicApprovalMatrix.tsx:130`, `src/components/compras/approval/WorkflowDLQPanel.tsx:56` |
| `/supplier-performance` | aba Alertas: caixa de 250 px e o resto da tela vazio | igual; 3 itens à vista | abas só com ícone; 2º filtro sai da barra; "Defect Rate" cortado | ok | ok | nome cortado em 150 px, sem dica | título, seletores, números e nomes somem | `src/components/compras/SupplierAlertsPanel.tsx:176`, `src/components/compras/SupplierScorecard.tsx:82`, `src/components/compras/RiskHeatMap.tsx:202` |
| `/dashboard-executivo` | matriz Kraljic de 450 px em cartão de 1.046 | vazio à direita na consola de lotes; indicadores com alturas desiguais | Exportar começa em 384 px, fora da tela; seletor até 429 px | só 3 de 20 lotes, sem rolagem; nomes dos gráficos sem a 1ª letra | ok nos cortes medidos (0) | 282 textos cortados; valores perdem o fim | quase todo texto branco sobre branco | `src/components/compras/BulkPlanningConsole.tsx:256`, `src/components/compras/executive/ExecutiveMetricCard.tsx:104`, `src/components/compras/executive/KraljicMatrix.tsx:151` |
| `/buyer-performance` | direita do cartão de perfil vazia | igual; ações em 1 faixa | nome do comprador e radar cortados | eixos do radar e nome do fornecedor (140 px) cortados | ok | nomes de categoria sobrepostos no eixo | Exportar e Alertas somem | `src/pages/buyer/BuyerPerformanceDashboard.tsx:375`, `src/pages/buyer/BuyerPerformanceDashboard.tsx:424`, `src/pages/buyer/BuyerPerformanceDashboard.tsx:397` |
| `/historico-compras` | gráfico de 180 px com 1 ponto; painel lateral de 700 px | tabela em 965 px, 1 linha | nomes das 6 abas sobrepostos; 1ª linha em 2.121 px | selo do pedido sobreposto; cartões de produto e botão Filtros cortados | abas internas NÃO VERIFICADO VISUALMENTE; Sourcing ok | linha de 273 px (497 em 375); Volume Total cortado | legível; "Filtrar por período" apagado | `src/pages/historico/HistoricoSourcingTab.tsx:252`, `src/pages/historico/HistoricoSourcingTab.tsx:161`, `src/pages/historico/HistoricoCompras.tsx:468` |
| `/contratos` | linha de 113 px porque 2 botões invisíveis empilham | 4 linhas; muito espaço em cada uma | 2 botões cortados; 1ª linha em 1.017 px; valor fora da tela | ok nos cortes; ações empilhadas | ok | título em 3 linhas; figura do fornecedor encolhe | "Assinatura digital" some | `src/pages/contratos/Contratos.tsx:272`, `src/pages/contratos/Contratos.tsx:141`, `src/pages/contratos/Contratos.tsx:258` |
| `/compliance` | margem dobrada; uma linha inteira só para o seletor de ordem | 8 linhas, ok | 4 abas escritas umas sobre as outras; valores fora da tela | "Total Penalidades" encosta no ícone (0 px) | ok | linha de 129 px, 2 visíveis; 9 dígitos cortados | ok: legível | `src/pages/compliance/ComplianceDashboard.tsx:139`, `src/pages/compliance/ComplianceDashboard.tsx:109`, `src/pages/compliance/ComplianceDashboard.tsx:66` |
| `/auditoria` | 3 painéis técnicos antes do título; trilha em ~1.977 px, 0 linhas | igual: painéis antes do título | 3 botões cortados | "Verificar agora" cortado | ok: botões inteiros | página de 30.668 px (171.515 em 375) | títulos dos 3 painéis somem | `src/components/auditoria/AuditIntegrityPanel.tsx:51`, `src/pages/auditoria/Auditoria.tsx:54` |
| `/seguranca` | alinhada; bloco de 17 abas ocupa o topo | 17 abas em 2 linhas, ok | 17 abas só com ícone, sem nome | botão da aba Segredos cortado dos dois lados | Notificações ok; demais abas NÃO VERIFICADO VISUALMENTE | Notificações ok; demais abas NÃO VERIFICADO VISUALMENTE | título "Notificações push" some; demais abas NÃO VERIFICADO VISUALMENTE | `src/pages/seguranca/Seguranca.tsx:138`, `src/pages/seguranca/Seguranca.tsx:141`, `src/components/security/SecretRotationPanel.tsx:225` |
| `/catalogo-spot` | painel de 334 px com um quadro de 220; produtos em 956 px | só o topo dos cartões na dobra | título espremido; "Reconectar" fora da tela; contador escondido | "Quantidade (mínimo 50)" em 2 linhas | ok | página de 20.789 px; sem outra quebra registrada | títulos dos cartões e "Reconectar" somem | `src/pages/catalogo-spot/SpotSyncPanel.tsx:106`, `src/pages/catalogo-spot/CatalogoSpot.tsx:129`, `src/pages/catalogo-spot/SpotCatalogTab.tsx:283` |
| `/catalogo-xbz` | sem credencial, 60% da tela vazia: aceitável | sem credencial, 75% vazia; com credencial NÃO VERIFICADO VISUALMENTE | "Credenciais" fora da tela; abas Auditoria e portador cortadas | com credencial: "Recarrega" cortado; linha do espelho de até 153 px | ok sem credencial | sem mudança sem credencial | "Testar conexão" e título do cartão somem | `src/pages/catalogo-xbz/CatalogoXbz.tsx:59`, `src/pages/catalogo-xbz/XbzEspelhoTab.tsx:65`, `src/pages/catalogo-xbz/CatalogoXbz.tsx:113` |
| `/qualificacao-fornecedores` | metade direita de cada cartão vazia | pior: barra de nota fica com 192 px | nome "Metalúrgi…"; contagens e abas fora da tela | ok | ok | 250 itens sem paginação: 50.162 px | ok: legível | `src/pages/qualificacao/QualificacaoFornecedores.tsx:277`, `src/pages/qualificacao/QualificacaoFornecedores.tsx:240`, `src/pages/qualificacao/QualificacaoFornecedores.tsx:213` |
| `/orcamentos` | 1º orçamento em 810 px, depois de gráficos de 394 px | 762 px vazios no meio de cada linha | valor passa 30 px do cartão | 4º indicador 20 px mais alto que os outros | ok: 3 cartões | valor alto passa do cartão; página de 33.055 px, sem busca | legível; legenda "Disponível" do gráfico some | `src/pages/orcamentos/Orcamentos.tsx:211`, `src/pages/orcamentos/Orcamentos.tsx:308`, `src/pages/orcamentos/Orcamentos.tsx:240` |
| `/negociacao-ia` | ~1.250 px vazios à esquerda (532 contra 1.788) | igual | botão cortado dos dois lados: "AR ESTRATÉGIA DE NEGOC" | ok | ok | títulos do histórico cortados | títulos dos cartões somem | `src/pages/negociacao-ia/NegociacaoIA.tsx:266`, `src/pages/negociacao-ia/NegociacaoIA.tsx:368` |
| `/kanban` | título 36 px mais baixo por margem dobrada | 5 de 7 colunas inteiras | 1 coluna; botão de atualizar cortado (x 360 a 404) | 3 de 7 colunas inteiras | ok | título em 2 linhas, sem quebra | legível; botões de mover apagados | `src/pages/kanban/KanbanWorkflow.tsx:141`, `src/pages/kanban/KanbanWorkflow.tsx:142` |
| `/tarefas` | 318 px vazios à esquerda dos filtros | filtros sobem para a linha das abas | todos os apoios cortados; 311 de 375 px úteis | "TODOS OS CONTATOS" 225 px em 168; 2 de 5 apoios cortados | só o filtro de contatos cortado | com tarefas NÃO VERIFICADO VISUALMENTE | aba "Lista" e filtro de contatos somem | `src/vendor/promo-tarefas/components/tasks/TasksModule.tsx:430`, `src/vendor/promo-tarefas/components/tasks/shared/ModeSwitcher.tsx:59` |
| `/documentos-fiscais` | margem dobrada de 24 px; 1ª linha em 621 px, 1 linha | 7 linhas de 69 px | busca com 79 px; tabela de 1.126 px em caixa de 245 | "Manifestar" fora, "Revisar" cortado, número em 3 linhas | ok | 1366: sobra "ARQU" e "REVI"; 1920 cabe | títulos dos cartões e botão Importar XML somem | `src/pages/documentos/DocumentosFiscais.tsx:481`, `src/pages/documentos/DocumentosFiscais.tsx:504`, `src/pages/documentos/DocumentosFiscais.tsx:430` |
| `/recompra-inteligente` | margem dobrada; produto em 112 px quebra em 5 linhas | ok: 9 linhas | ações começam em 811 px; "GERAR SUGESTÕ" cortado | ok nos cortes; linha de 133 px | ok | linha de 173 px, 1 visível | título do cartão some | `src/pages/recompra/RecompraInteligente.tsx:209`, `src/pages/recompra/RecompraInteligente.tsx:294`, `src/pages/recompra/RecompraInteligente.tsx:312` |
| `/devolucoes` | indicadores de 167 a 205 px antes da lista; 2 linhas | 7 linhas | botão do topo cortado; status e valor fora da tela | valor encosta na borda; detalhe de 2.486 px sem rolagem | ok | motivo sem limite: linha de 313 px (833 em 375) | ok: legível | `src/pages/devolucoes/Devolucoes.tsx:73`, `src/pages/devolucoes/DevolucoesModals.tsx:376`, `src/pages/devolucoes/Devolucoes.tsx:150` |
| `/catalogo-produtos` | muito branco no cartão de 410 px; 0 cartões inteiros | só 3 colunas | 1º produto em 949 px | nome comum já cortado | ok | nome cortado, sem dica | botão de lista some | `src/pages/catalogo-produtos/CatalogoProdutos.tsx:235`, `src/pages/catalogo-produtos/CatalogoProdutos.tsx:258`, `src/pages/catalogo-produtos/CatalogoProdutos.tsx:135` |
| `/estoque` | caixa fixa de 600 px: ~470 vazios sem itens | 7 linhas | saldo, mínimo e ações fora da caixa, que não rola | formulário vaza 20 px da janela; extrato mostra 6 de 30 | ok | linha de 109 px, 2 visíveis | "Filtros Avançados" some | `src/pages/estoque/GestaoEstoque.tsx:214`, `src/pages/estoque/GestaoEstoque.tsx:384`, `src/pages/estoque/GestaoEstoque.tsx:426` |
| `/sourcing` | meio de cada cartão vazio; busca usa 448 de 1.046 px | igual; 4 cartões | Novo Evento, valor e Ver Detalhes cortados; número em 3 linhas | ok | ok | cabe; em 375 cada cartão passa de 300 px | Ver Detalhes fica cinza fraco | `src/pages/sourcing/Sourcing.tsx:109`, `src/pages/sourcing/Sourcing.tsx:162` |
| `/sourcing/novo` | pouco; no passo 2 os botões ficam em ~835 px | laterais livres (896 px), correto | Próximo Passo cortado, sobra "NTERIO"; critério com ~50 px | ok | ok | ok, também em 1920 | texto da data de fechamento some | `src/pages/sourcing/RFxCreate.tsx:771`, `src/pages/sourcing/RFxCreate.tsx:534` |
| `/sourcing/:id` | cartão de datas esticado (~1.000 px) | igual: cartão de datas esticado | Questionário e Comparativo fora da tela, sem rolagem | ok | ok | critério em 3 linhas (2 em 1920), sem corte | Iniciar Recebimento e Encerrar e Avaliar somem | `src/pages/sourcing/RFxDetails.tsx:182`, `src/pages/sourcing/RFxDetails.tsx:163` |
| `/sourcing/:id/auction` | pouco | pouco | nome em destaque invisível; título e relógio apertados | valor por cima do nome e fora da borda | alguns nomes cortados; valor cabe | 1366: valores passam da borda; 375: relógio cortado | tempo restante some; valores passam da borda do cartão | `src/pages/sourcing/AuctionRoom.tsx:348`, `src/pages/sourcing/AuctionRoom.tsx:344`, `src/pages/sourcing/AuctionRoom.tsx:132` |
| `/licitacoes` | espaço livre ao lado de título cortado em 200 px | coluna de ações larga; 10 linhas | 1 linha; status pela metade, ações fora | número em 2 linhas; título cortado | ok | Valor Estimado encosta na borda; em 1920 título com reticências | ok: legível | `src/pages/licitacoes/Licitacoes.tsx:181`, `src/pages/licitacoes/Licitacoes.tsx:182` |
| `/recebimento` | ok: ~3,7 cartões, 1º em 362 px | 848 px de conteúdo, 408 livres de cada lado: intencional | "Tudo" vira "TU"; "/ 150" em 2 linhas; botões de 32 px | ok; "Registrar" a 2.399 px do topo | ok | nome em 4 linhas esmaga a figura | legível; campo de busca sem contorno | `src/pages/recebimento/ReceivingFormView.tsx:117`, `src/pages/recebimento/ReceivingFormView.tsx:303`, `src/pages/recebimento/RecebimentoOffline.tsx:735` |
| `/admin/telemetria` | margem dobrada: começa em 312 px; 0 linhas | preso em 1.280 px; 0 linhas | abas passam da tela; 1ª linha em 2.536 px | 2 textos cortados | 1 texto cortado | 2 textos cortados; sem outra quebra registrada | CSV, PDF, Limpar e Atualizar somem | `src/pages/admin-telemetria/AdminTelemetria.tsx:243`, `src/pages/admin-telemetria/AdminTelemetria.tsx:205` |
| `/admin/dependency-health` | margem dobrada (312 px); 1ª linha em 1.044 px | manual ocupa metade da dobra; 3 linhas | "Atualizar agora" sai da tela; endereço passa do cartão | ok | ok | NÃO VERIFICADO VISUALMENTE (a tela caiu com os dados de teste) | botões do topo e título do manual somem | `src/pages/admin/DependencyHealth.tsx:495` |
| `/admin/usuarios` | margem dobrada: começa em 312 px; 4 linhas | preso em 1.280 px; 9 linhas | botão do topo cortado; 1ª linha em 738 px | ok | ok | nome longo empurra "Último acesso" e "Editar" para fora | título do cartão e Atualizar somem | `src/pages/admin/Usuarios.tsx:230`, `src/pages/admin/Usuarios.tsx:131` |
| `/perfil` | ok: 500 a 1.123 px, bom para formulário | coluna de ~620 px central, vazio dos lados: intencional | e-mail cortado | ok | ok | nome longo rola dentro do campo | e-mail e texto digitado somem | `src/pages/perfil/MeuPerfil.tsx:85` |
| `/admin/sso` | começa em 323 px | coluna de 1.024 px; metade de baixo vazia | campo do endereço cortado | ok | ok | sem mudança | "SAML 2.0", "Status do SSO", endereço e botão de chave somem | `src/pages/admin/SSOConfig.tsx:147` |
| `/admin/scim-log` | vazio sem registro; 4 linhas na dobra | 8 a 10 linhas, ok | botão do topo cortado; 1ª linha em 986 px | 1 texto cortado | ok | e-mail sem corte empurra Status e Erro; 1920 NÃO VERIFICADO VISUALMENTE | título, datas e "Limpar filtros" somem | `src/pages/admin/ScimProvisioningLog.tsx:194`, `src/pages/admin/ScimProvisioningLog.tsx:95` |
| `/admin/punchout` | margem dobrada (312 px); 3 linhas | 10 linhas, ok | botão do topo cortado; 1ª linha em 485 px | ação em 2 linhas; botão de sessões cortado | ok | linha de 113 px, 3 visíveis | título e "Testar setup" somem | `src/pages/admin/PunchOutCatalogs.tsx:225`, `src/pages/admin/PunchOutSessionsPanel.tsx:119` |
| `/admin/erp` | margem dobrada: começa em 312 px; 2 linhas | preso em 1.280 px, ~200 livres de cada lado; 5 linhas | botão cortado dos dois lados; 1ª linha em 1.036 px | botão cortado dos dois lados; Ações fora do cartão | botão continua cortado | sem mudança: linha de 97 px, 2 visíveis | títulos e "Sync forn." somem | `src/pages/admin/ERPConnections.tsx:322`, `src/pages/admin/ERPConnections.tsx:411` |
| `/admin/fiscal` | alinhada; 4 linhas | ocupa a largura; 10 linhas | selos viram ovais; 1ª linha em 1.133 px | 1 texto cortado | ok | sem mudança: linha de 56 px, 4 visíveis | rótulos dos cartões e título da tabela somem | `src/pages/admin/FiscalDashboard.tsx:130`, `src/pages/admin/FiscalDashboard.tsx:94` |
| `/admin/sourcing-pipeline` | alinhada; tabelas lado a lado, 1 linha | 7 linhas de 77 px; selo "Realizado" encosta à direita | botões fora da tela; 1ª linha em 1.281 px | coluna Ações fora do cartão | ok | linha de 193 px, 0 linhas; 1920 NÃO VERIFICADO VISUALMENTE | títulos e botão "Registrar saving" somem | `src/pages/admin/SourcingPipeline.tsx:162`, `src/pages/admin/SourcingPipeline.tsx:87` |
| `/admin/workflows` | 2 dos 4 cartões com a metade de baixo vazia | igual; 7 linhas | "Novo workflow" fora da tela; abas passam da tela | ok | ok | linha de 105 px, 1 visível | rótulos dos cartões e "Logs de auditoria" somem | `src/pages/admin/WorkflowAdmin.tsx:395`, `src/pages/admin/WorkflowAdmin.tsx:444` |
| `/admin/docs` | começa em 320 px; coluna do guia | preso em 1.152 px, laterais vazias | "Copiar path" cortado sobre o título; abas abreviadas | texto do guia cortado à direita; tabela crua | texto cortado; "Navegação rápida" corta nomes | sem mudança | título do guia e subtítulos somem | `src/pages/admin/DeveloperDocs.tsx:344`, `src/pages/admin/DeveloperDocs.tsx:62`, `src/pages/admin/DeveloperDocs.tsx:113` |
| `/admin/storage-migration` | margem dobrada (312 px); 5 linhas | 8 linhas, ok | "Executar migração" cortado; 1ª linha em 824 px | ok | ok | nome em 3 linhas; número sem milhar ("790120") | legível; Atualizar some | `src/pages/admin/StorageMigration.tsx:161`, `src/pages/admin/StorageMigration.tsx:94` |
| `/admin/health` | margem dobrada (312 px); ação no fim de 16.236 px | gráfico vazio; 1ª linha em 870 px | Atualizar cortado; 1ª linha em 1.326 px | 2 textos cortados | 1 texto cortado | NÃO VERIFICADO VISUALMENTE (a tela caiu com os dados de teste) | legível; título do gráfico some | `src/pages/admin/HealthDashboard.tsx:705`, `src/pages/admin/HealthDashboard.tsx:439` |
| `/admin/health/alerts/:id` | começa em 323 px | coluna de 1.024 px, laterais vazias | "Abrir" sai do cartão | 5 textos passam da borda | 8 textos passam da borda | sem mudança além das medidas normais | títulos "VALOR 2" e "Runbook" somem | `src/pages/admin/AlertDetail.tsx:388`, `src/pages/admin/AlertDetail.tsx:238` |
| `/admin/cambio` | margem dobrada (312 px); cotações abaixo de moedas | 13 linhas, ok | "Nova cotação" cortado | ok | ok | linha de 73 px, 5 visíveis | título "Moedas" some | `src/pages/admin/CambioCotacoes.tsx:190`, `src/pages/admin/CambioCotacoes.tsx:232` |
| `/portal-fornecedor` | ok: 12 cartões; painel com 6 linhas | muito espaço à direita nos cartões; 21 cartões | volume cortado; abas Contratos e Sourcing fora; número em 3 linhas | ok | ok | 250 cartões sem paginação: 10.200 px (30.144 em 375) | legível; campo de busca perde a borda | `src/pages/portal-fornecedor/PortalFornecedor.tsx:135`, `src/pages/portal-fornecedor/PortalFornecedor.tsx:215`, `src/pages/portal-fornecedor/PortalFornecedor.tsx:267` |
| `/configuracoes-centro-custo` | valores à esquerda; 1ª linha em 334 px, 5 linhas | 9 linhas; busca de até 1.500 px | 3 de 7 colunas; linha de 107 px | ok | ok | linha de 107 px (187 em 375); 1920 NÃO VERIFICADO VISUALMENTE | ok: legível | `src/pages/configuracoes/ConfiguracoesCentroCusto.tsx:328`, `src/pages/configuracoes/ConfiguracoesCentroCusto.tsx:367`, `src/pages/configuracoes/ConfiguracoesCentroCusto.tsx:344` |
| `*` (página não encontrada) | ok: bloco centrado | ok: bloco centrado | ok | ok | ok | não se aplica | ignora o tema: fundo escuro fixo | `src/pages/NotFound.tsx:16`, `src/pages/NotFound.tsx:33` |

---

## 6. Percurso das tarefas e achados por tela

### 6.1 Percurso passo a passo

P1 sabe o que fazer · P2 enxerga onde clicar · P3 entende o controle · P4 vê que deu certo.

#### 6.1.1 Moldura (vale para todos os passos)

| ID | P1 | P2 | P3 | P4 | Causa visual do "não" | Evidência |
|---|---|---|---|---|---|---|
| M1 | — | **não** | — | — | cabeçalho estoura à direita em 56 de 56 telas internas: 435 a 902 px em 1366 e 95 a 348 px em 1920; como o corte é escondido, sino, prazos e menu do usuário (perfil, sair) ficam fora da tela em 1366 (medido). Medido como admin; o selo de CI, só do admin (src/components/admin/DependencyHealthBadge.tsx:116), responde por cerca de 116 px: em 1366 estoura para todos os perfis | src/features/layout/components/HeaderActions.tsx:28, :55, :136-143; src/features/layout/components/MainLayout.tsx:140-190 |
| M2 | — | **não** | **não** | — | duas buscas lado a lado com o mesmo atalho | src/features/layout/components/MainLayout.tsx:183; src/features/layout/components/HeaderActions.tsx:29-46 |
| M3 | — | **não** | — | — | três bolhas de 56 a 80 px no canto inferior direito cobrem última coluna, filtro e, em 375, os cartões (x 175 a 295, y 612 a 732) (medido) | src/features/layout/components/QuickActionsFAB.tsx:118; src/features/layout/components/SupplierChat.tsx:259; src/features/layout/components/GuidedBuyingAssistant.tsx:41 |
| M4 | — | **não** | — | — | botão de acessibilidade cobre "Sair da conta" no menu e "Voltar" na barra do celular (medido) | src/components/accessibility/AdvancedAccessibility.tsx:287 |
| M5 | — | **não** | — | — | Aprovações é o 33º item, na última seção "Admin"; e não existe na barra do celular, nem Recebimento | src/features/layout/components/AppSidebar.tsx:149; src/components/mobile/BottomNavigation.tsx:58-71 |
| M6 | **não** | — | **não** | — | barra do celular não filtra papel: diretor, assistente, viewer e supplier tocam em Pedidos e Fornec. e caem em "Acesso restrito" | src/components/mobile/BottomNavigation.tsx:58-63; src/features/auth/components/ProtectedRoute.tsx:126-128 |
| M7 | — | — | **não** | — | ícone de engrenagem para Acompanhamento; lupa para Cotações; mesmo martelo para Sourcing e Licitações | src/components/mobile/BottomNavigation.tsx:70; src/features/layout/components/AppSidebar.tsx:95, :112-113 |
| M8 | **não** | — | — | — | nome do menu ≠ título da tela (Anexo B.4) | ver Anexo B.4 |
| M9 | — | — | **não** | — | atalho "Novo Pedido", "Novo Pagamento" e "Novo Fornecedor" só abrem a lista | src/features/layout/components/QuickActionsFAB.tsx:51-80 |

#### 6.1.2 Comprador — B1, B2

| Passo | P1 | P2 | P3 | P4 | Causa do "não" | Evidência |
|---|---|---|---|---|---|---|
| B1.1 abrir `/compras` | **não** | sim | sim | — | primeira dobra em 1366: aviso, título com cartão de clima e filtros; indicadores começam em y≈743 (medido) | src/pages/dashboard/ComprasDashboard.tsx:322-390 |
| B1.2 abrir urgente | sim | **não** | sim | sim | urgentes depois de KPIs e pipeline; valor ausente vira "TBD" | src/pages/dashboard/ComprasDashboard.tsx:176-275 |
| B2.1 abrir `/solicitacoes` | **não** | sim | **não** | — | título "Fluxo de Compras" 36 px; "REGRAS", "KANBAN", "LIST" em 10 px, um em inglês | src/pages/solicitacoes/Solicitacoes.tsx:396, :414, :438, :449 |
| B2.2 Nova Solicitação | sim | sim | sim | — | selo RASCUNHO de 8 px, pulando, cobre as letras finais do botão (medido) | src/components/compras/NovaSolicitacaoModal.tsx:624-629 |
| B2.3 passos 1 a 4 | sim | sim | sim | sim | abaixo de `lg` o nome do passo some e fica só o ícone; não há "passo 2 de 4" | src/components/compras/NovaSolicitacaoModal.tsx:699-704 |
| B2.4 finalizar | sim | sim | **não** | sim | quando a checagem de saldo falha, o botão desabilita no passo 4 e o aviso ficou no passo 3 | src/components/compras/NovaSolicitacaoModal.tsx:771; src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:488 |

#### 6.1.3 Comprador — B3, B4 (cotar e escolher)

| Passo | P1 | P2 | P3 | P4 | Causa do "não" | Evidência |
|---|---|---|---|---|---|---|
| B3.1 achar a solicitação | **não** | **não** | — | — | visão padrão é kanban, com coluna de 320 px e cartão sem botão nem link: não há como cotar dali | src/pages/solicitacoes/Solicitacoes.tsx:84; src/components/compras/SolicitacaoKanban.tsx:121-175, :183 |
| B3.2 mudar para lista | sim | **não** | **não** | sim | "LIST" 10 px; antes dos cartões há "Matriz de Prioridade" de 256 px com texto de 8 px | src/pages/solicitacoes/Solicitacoes.tsx:449, :586-611 |
| B3.3 "Quote Now" | sim | sim | **não** | — | ação em inglês, 10 px, maiúscula; no mesmo cartão convivem "Contexto" e "Duplicate" | src/components/compras/SolicitacaoCard.tsx:75, :396, :431, :447-461 |
| B3.4 registrar proposta | **não** | sim | **não** | sim | tela "Quotation Cockpit" 36 px; campos "Quantity", "Target Price", "Priority", "Department"; botão "ADD QUOTE" | src/pages/cotacao/Cotacao.tsx:453-463, :494-513 |
| B4.1 comparar | **não** | **não** | **não** | — | preço em três blocos seguidos (sugestões, ranking, comparador) e dois botões de comparador repetidos; tela com 441 textos abaixo de 12 px e 92 cortes, 10.652 px de altura (medido) | src/pages/cotacao/Cotacao.tsx:566, :579-585; src/components/compras/StrategicQuoteTable.tsx:106-120 |
| B4.2 ler os cartões | — | — | **não** | — | etiqueta mostra "UNDEFINED DIAS": o cartão lê `lead_time`, campo que nenhum arquivo de cotação preenche; o ranking usa `prazoEntrega` (medido) | src/components/compras/StrategicQuoteTable.tsx:61, :78; src/components/compras/RankingCotacoes.tsx:358 |
| B4.3 escolher | sim | **não** | **não** | sim | "SELECT" em contorno cinza, menor destaque que os selos; os cartões de sugestão gravam a escolha no clique, sem botão nem confirmação | src/components/compras/RankingCotacoes.tsx:389-407; src/components/compras/StrategicQuoteTable.tsx:130-133 |
| B4.4 e agora? | **não** | **não** | — | sim | depois do aviso não há próximo passo: nenhuma ligação de `/cotacao` para `/gerar-ordem` | src/features/cotacoes/hooks/useCotacoes.ts:249; único link com parâmetro em src/components/compras/SolicitacaoCard.tsx:83 |

#### 6.1.4 Comprador — B5 a B8

| Passo | P1 | P2 | P3 | P4 | Causa do "não" | Evidência |
|---|---|---|---|---|---|---|
| B5.1 chegar em gerar ordem | **não** | **não** | **não** | — | fora do menu; só na visão lista, como "Generate PO" | src/components/compras/SolicitacaoCard.tsx:83; ausência em src/features/layout/components/AppSidebar.tsx:79-167 |
| B5.2 conferir e finalizar | sim | sim | **não** | sim | botão desabilitado explica o motivo só no `title`, invisível no toque | src/pages/gerar-ordem/GerarOrdem.tsx:810-820 |
| B6.1 ver atrasados | sim | sim | sim | — | "NO PRAZO" e "TRÂNSITO" têm a mesma cara clicável e não filtram | src/pages/acompanhamento/Acompanhamento.tsx:382-396 |
| B6.2 abrir pedido | sim | **não** | **não** | — | olho com opacidade 0 até passar o mouse; não aparece no toque; cartão não é clicável | src/pages/acompanhamento/Acompanhamento.tsx:510-531 |
| B6.3 atualizar | — | sim | **não** | sim | "NOVA ATUALIZAÇÃO" é o botão mais forte e só recarrega a lista | src/pages/acompanhamento/Acompanhamento.tsx:362-369 |
| B6.4 ler o cartão | sim | — | **não** | — | "Equity Value", "Flow Monitoring", "Live Feed", "SLA HEALTH INDEX", 9 e 10 px | src/pages/acompanhamento/Acompanhamento.tsx:545, :554-566 |
| B7.1 achar pedido | sim | **não** | **não** | — | nenhuma linha visível em 1366 (primeira em y=799, linha de 91 px); "Estado Logístico", "Entidade Fornecedora"; data "22 DEC 2026" (medido) | src/pages/pedidos/Pedidos.tsx:314-375, :356, :411, :451 |
| B7.2 mudar status | **não** | **não** | **não** | sim | único acesso é um `div` com ícone de raio, sem nome e sem foco de botão; menu "Alterar Estado do Vetor" lista todos os status, inclusive os inválidos | src/pages/pedidos/PedidoDetailsDialog.tsx:431-453 |
| B7.3 pedir pagamento | sim | **não** | sim | sim | ações do dia em contorno, 10 px; o botão em gradiente do rodapé é "AUTORIZAR REDESPACHO", que abre o formulário de nova devolução | src/pages/pedidos/PedidoDetailsDialog.tsx:820-834; src/components/pedidos/LiberarColetaDialog.tsx:40-46 |
| B7.4 ver histórico | **não** | — | **não** | **não** | aba "LOG DE AUDITORIA" é texto fixo "Inicializando vetores…", parece travada para sempre | src/pages/pedidos/PedidoDetailsDialog.tsx:466, :808-814 |
| B8.1 abrir recebimento no celular | sim | **não** | sim | — | não está na barra nem em "Mais"; só no menu de 48 itens | src/components/mobile/BottomNavigation.tsx:58-71; src/features/layout/components/AppSidebar.tsx:100 |
| B8.2 escolher pedido | sim | sim | sim | — | — (terceiro cartão coberto pelas bolhas, ver M3) | src/pages/recebimento/RecebimentoOffline.tsx:704-757 |
| B8.3 digitar quantidade | sim | **não** | sim | sim | botões − e + e campo de 32 px, com luva ou em pé; "Qty Recebida" em inglês | src/pages/recebimento/ReceivingFormView.tsx:119-153 |
| B8.4 marcar tudo | sim | **não** | sim | sim | "Tudo" é botão fantasma de 12 px e só por item; não há "tudo" do pedido | src/pages/recebimento/ReceivingFormView.tsx:157-167 |
| B8.5 registrar | sim | **não** | **não** | sim | botão no fim da página, não fixo; desabilitado com total 0 sem explicar | src/pages/recebimento/ReceivingFormView.tsx:303-315 |

#### 6.1.5 Coordenador — C1 a C6 [código; tela conferida em foto]

| Passo | P1 | P2 | P3 | P4 | Causa do "não" | Evidência |
|---|---|---|---|---|---|---|
| C1.1 chegar | sim | **não** | **não** | — | item de trabalho diário dentro de "Admin" | src/features/layout/components/AppSidebar.tsx:145-149 |
| C1.2 escolher aba | **não** | **não** | **não** | — | os 4 rótulos usam `hidden xs:inline`; `xs` não existe no tema e a classe não está no CSS gerado: sobra só o ícone em qualquer largura | src/pages/aprovacoes/Aprovacoes.tsx:169, :174, :178, :182; tailwind.config.ts:18-20 |
| C1.3 ler a fila | sim | **não** | sim | — | valor em 14 px médio, igual a solicitante e data; antes da lista há 5 KPIs, abas e painel de falhas | src/components/compras/PendingApprovalsList.tsx:547-560; src/pages/aprovacoes/Aprovacoes.tsx:142-187 |
| C1.4 Aprovar | sim | sim | sim | sim | — (abre detalhe antes de gravar) | src/components/compras/PendingApprovalsList.tsx:314-336 |
| C2.1 Rejeitar | sim | sim | sim | sim | — | src/components/compras/PendingApprovalsList.tsx:598; src/components/compras/pending-approvals/ApprovalModals.tsx:74 |
| C1.5 aprovar no celular pela lista | sim | **não** | sim | sim | Aprovar só existe escondido atrás do gesto de deslizar, na visão lista, que não é a padrão; um toque grava sem confirmar, enquanto `/aprovacoes` abre o detalhe antes | src/components/compras/SolicitacaoCard.tsx:145-159; src/pages/solicitacoes/Solicitacoes.tsx:84, :624-625 |
| C3.1 mover no kanban | sim | **não** | sim | sim | botões de 24 px com texto de 10 px | src/pages/kanban/KanbanWorkflow.tsx:214-223 |
| C3.2 arrastar em `/solicitacoes` | sim | — | — | **não** | aviso verde "Pipeline Updated" sai antes da gravação; se a mudança for recusada, aparecem sucesso e erro juntos | src/components/compras/SolicitacaoKanban.tsx:262-269; src/features/solicitacoes/hooks/useSolicitacoes.ts:397-399 |
| C4.1 achar fornecedor | **não** | **não** | **não** | — | "Rede de Parceiros" 36 px em 2 linhas; cartão de IA ao lado do título; busca em y≈754; rótulo "Descoberta de Parceiros"; 0 linha visível (medido) | src/pages/fornecedores/Fornecedores.tsx:229, :238, :279, :352-356 |
| C4.2 ação na linha | sim | **não** | sim | — | menu com opacidade 0 até passar o mouse | src/pages/fornecedores/Fornecedores.tsx:413 |
| C6.1 relatório | **não** | sim | sim | sim | título "Analytics"; abas em 9 px; 0 linha visível | src/pages/relatorios/Relatorios.tsx:203, :241 |

#### 6.1.6 Financeiro — F1 a F6

| Passo | P1 | P2 | P3 | P4 | Causa do "não" | Evidência |
|---|---|---|---|---|---|---|
| F1.1 ver vencidos | sim | **não** | **não** | — | tabela em y=1664, mais de duas telas abaixo; KPIs em inglês ("Pending", "Overdue", "Due Today", "Avg days to pay") e "R$ 140.34…" cortado pelo cartão (medido) | src/pages/pagamentos/Pagamentos.tsx:180-204; src/components/pagamentos/PagamentoAdvancedKPIs.tsx:92-98 |
| F1.2 ler vencimento | sim | **não** | — | — | data e situação em 10 px, status em 9 px | src/pages/pagamentos/Pagamentos.tsx:280, :295-299 |
| F1.3 abrir | sim | **não** | **não** | — | "…" só aparece ao passar o mouse; parece menu e abre o mesmo modal da linha | src/pages/pagamentos/Pagamentos.tsx:310-312 |
| F1.4 ação principal | **não** | — | **não** | sim | botão branco é ATUALIZAR; a página não diz que é só leitura, o aviso está dentro do modal | src/pages/pagamentos/Pagamentos.tsx:171-174; src/components/pagamentos/PagamentoDetailModal.tsx:297 |
| F2.1 copiar dado | sim | **não** | sim | sim | botão de 24 px | src/components/pagamentos/PagamentoDetailModal.tsx:287 |
| F4.1 conciliar NF | sim | sim | sim | sim | — (1 linha visível, y=621) | src/pages/documentos/DocumentosFiscais.tsx:443-504 |
| F6.1 contrato | sim | **não** | **não** | — | "Dossiê Contratual", "Valor Equity"; linha de 113 px, 2 visíveis (medido) | src/pages/contratos/Contratos.tsx:222-225 |

#### 6.1.7 Admin, fornecedor e consulta

| Passo | P1 | P2 | P3 | P4 | Causa do "não" | Evidência |
|---|---|---|---|---|---|---|
| A1 papel do usuário | sim | sim | sim | sim | — (4 linhas visíveis) | src/pages/admin/Usuarios.tsx:66, :214-263 |
| S1 fornecedor entra no portal | **não** | sim | **não** | — | primeira tela pede "Selecione um fornecedor", linguagem de quem é da empresa | src/pages/portal-fornecedor/PortalFornecedor.tsx:110-127 |
| S4 convites | sim | sim | **não** | — | aba sem lista; botão "Ver via Magic Link" pode vir desabilitado com o motivo só no `title` | src/pages/portal-fornecedor/PortalFornecedor.tsx:412-436 |
| V4 estoque | **não** | **não** | **não** | — | "Gestão de Estoque 10/10" parece nota; ações da linha são ícones sem texto; no tema claro "FILTROS AVANÇADOS" some no fundo (medido) | src/pages/estoque/GestaoEstoque.tsx:129, :203, :285-302 |
| V-recompra aceitar | sim | **não** | **não** | **não** | botões só com ícone, 28 px, sem nome acessível; o aviso manda "Crie a solicitação" e não leva até lá | src/pages/recompra/RecompraInteligente.tsx:203, :313-318 |

#### 6.1.8 Nome do menu × título da tela

| Menu | Título na tela | px | Evidência |
|---|---|---|---|
| Solicitações | Fluxo de Compras | 36 | src/features/layout/components/AppSidebar.tsx:92; src/pages/solicitacoes/Solicitacoes.tsx:396 |
| Cotações | Quotation Cockpit | 36 | src/features/layout/components/AppSidebar.tsx:95; src/pages/cotacao/Cotacao.tsx:453, :929 |
| Pedidos | Central de Pedidos | 36 | src/features/layout/components/AppSidebar.tsx:97; src/pages/pedidos/Pedidos.tsx:294 |
| Cadastros (Fornecedores) | Rede de Parceiros | 36 | src/features/layout/components/AppSidebar.tsx:124; src/pages/fornecedores/Fornecedores.tsx:229 |
| Performance | Intelligence Hub | 36 | src/features/layout/components/AppSidebar.tsx:128; src/pages/fornecedores/SupplierPerformance.tsx:36-37 |
| Relatórios | Analytics | 30 | src/features/layout/components/AppSidebar.tsx:140; src/pages/relatorios/Relatorios.tsx:203 |
| Compradores | Dashboard de Desempenho | 24 | src/features/layout/components/AppSidebar.tsx:142; src/pages/buyer/BuyerPerformanceDashboard.tsx:149 |
| Kanban | Kanban Workflow | 24 | src/features/layout/components/AppSidebar.tsx:93; src/pages/kanban/KanbanWorkflow.tsx:148 |
| Estoque | Gestão de Estoque 10/10 | 30 | src/features/layout/components/AppSidebar.tsx:103; src/pages/estoque/GestaoEstoque.tsx:129 |
| Sourcing (RFx) | Strategic Sourcing (RFx) | 24 | src/features/layout/components/AppSidebar.tsx:112; src/pages/sourcing/Sourcing.tsx:164 |

### 6.2 Achados por tela

"Salta x deveria" compara o que chama a atenção primeiro com o que a pessoa precisa ver. "Onde trava" traz só as perguntas com resposta "não" ou "em parte", entre: sei o que fazer, vejo onde clicar, entendo o controle, vejo que deu certo.

| Rota | O que salta primeiro x o que deveria | Ação principal à vista? | Onde a pessoa trava | Heurísticas de Nielsen violadas | Etapa principal |
|---|---|---|---|---|---|
| `/auth` | frase de 48 px à esquerda x formulário de acesso | sim: "Acessar plataforma" em 349 px | Vejo onde clicar? não, no tema claro; erro de senha só em aviso passageiro | 1 estado visível · 4 consistência · 8 minimalismo | E036 |
| `/auth/nova-senha` | alerta de link inválido x o mesmo (correto) | sim: "Voltar para o login" | Sei o que fazer? em parte: falta a marca do sistema, só aparece "Promo Brindes" | 4 consistência | E042 |
| `/termos` | aba branca ativa x título do documento | sim, é leitura | Entendo o controle? não: o link de volta diz só "PROMO BRINDES" | 2 linguagem real · 4 consistência | E129 |
| `/privacidade` | aba branca ativa x título do documento | sim, é leitura | Entendo o controle? não: o link de volta diz só "PROMO BRINDES" | 2 linguagem real · 4 consistência | E129 |
| `/` | não se aplica: só redireciona para `/compras` | não se aplica | não se aplica | não se aplica | E079 |
| `/compras` | nota do clima (36 px) e alerta vermelho x atrasados e 4 indicadores | sim: "Resolver agora", mas leva à lista sem filtro | Sei o que fazer? não: urgências ficam 8.000 px abaixo. Entendo o controle? não: 4 blocos em inglês | 1 estado visível · 2 linguagem real · 4 consistência · 8 minimalismo | E079 |
| `/cotacao/comercial` | caixas de contorno branco x menor preço por item | sim | Vejo que deu certo? não: falha de leitura mostra "Nenhuma cotação" | 1 estado visível · 4 consistência · 5 prevenir erro · 8 minimalismo · 9 recuperar de erro | E107 |
| `/cotacao` | "QUOTATION COCKPIT" x número e nome da solicitação | sim: a linha | Sei o que fazer? não: o título em inglês não diz onde a pessoa está | 2 linguagem real · 4 consistência · 6 reconhecer · 8 minimalismo | E084 |
| `/cotacao/:id` | título genérico e 3 cartões coloridos x preço e prazo por fornecedor | não: "SELECT" cinza em 1.072 px | Sei o que fazer? não: preço em 3 blocos, sem próximo passo. Entendo o controle? não: "UNDEFINED DIAS" | 1 estado visível · 2 linguagem real · 5 prevenir erro · 6 reconhecer · 8 minimalismo | E085 |
| `/solicitacoes` | título de 36 px e indicadores altos x as solicitações | sim, com o nome tapado pelo selo | Sei o que fazer? não: 0 solicitações na dobra. Vejo onde clicar? não: quadro sem botão de cotar | 1 estado visível · 2 linguagem real · 4 consistência · 5 prevenir erro · 6 reconhecer · 8 minimalismo | E080 |
| `/pedidos` | título de 36 px e "EXPORTAR DADOS" x a lista de pedidos | não: nenhum pedido sem rolar | Vejo onde clicar? não. Entendo o controle? não: "Estado Logístico"; mudar status é um raio sem nome | 1 estado visível · 2 linguagem real · 4 consistência · 6 reconhecer · 7 eficiência · 8 minimalismo | E087 |
| `/pagamentos` | "Atualizar" em branco cheio x vencidos e a lista | não: a lista começa em 1.664 px | Vejo onde clicar? não: 0 linhas. Entendo o controle? não: data um dia antes da do calendário | 1 estado visível · 2 linguagem real · 5 prevenir erro · 8 minimalismo | E092 |
| `/fornecedores` | "REDE DE PARCEIROS" de 36 px e cartão roxo de IA x busca e lista | sim, espremida: 137 de 165 px | Sei o que fazer? não. Vejo onde clicar? não: ações da linha escondidas. Vejo que deu certo? não: erro igual a vazio | 1 estado visível · 2 linguagem real · 4 consistência · 6 reconhecer · 8 minimalismo · 9 recuperar de erro | E094 |
| `/acompanhamento` | "NOVA ATUALIZAÇÃO", que só recarrega x lista de atrasados | não: o olho que abre o pedido é invisível | Vejo onde clicar? não. Entendo o controle? não: "Equity Value", "Live Feed" | 1 estado visível · 2 linguagem real · 3 controle · 4 consistência · 6 reconhecer · 7 eficiência · 8 minimalismo | E089 |
| `/gerar-ordem` | título e "A DEFINIR" x total e fornecedor | sim, mas some ao rolar | Vejo onde clicar? não: fora do menu, só por "Generate PO". Entendo o controle? não: botão desligado sem motivo à vista | 1 estado visível · 5 prevenir erro · 6 reconhecer · 8 minimalismo · 9 recuperar de erro | E115 |
| `/relatorios` | "ANALYTICS" e quadros de ícone x volume, economia e período | sim: exportar, escrita só "CSV" | Entendo o controle? não: "Eficiência" é contagem de pedidos e "Network" são fornecedores | 1 estado visível · 2 linguagem real · 4 consistência · 8 minimalismo | E101 |
| `/relatorios/negociacoes` | aviso vermelho da meta x título e economia total | sim: Exportar | Sei o que fazer? não: a tela não tem título. Vejo que deu certo? não: falha vira zeros | 1 estado visível · 6 reconhecer · 8 minimalismo | E008 |
| `/aprovacoes` | lista de falhas técnicas x fila com valor e prazo | não quando há falhas na fila | Sei o que fazer? não: 4 abas sem nome. Entendo o controle? não: a janela de aprovar não traz prazo nem etapa | 1 estado visível · 2 linguagem real · 6 reconhecer · 8 minimalismo | E086 |
| `/supplier-performance` | "INTELLIGENCE HUB" x quem está com desempenho ruim | não há: nada indica que o item abre | Sei o que fazer? não: título e blocos em inglês. Vejo onde clicar? não | 1 estado visível · 2 linguagem real · 6 reconhecer · 8 minimalismo · 9 recuperar de erro | E130 |
| `/dashboard-executivo` | "Export Report" roxo e título em inglês x gasto, economia e pendências | sim, mas é a exportação | Entendo o controle? não: rótulos em inglês. Vejo que deu certo? não: falha igual a zero. Vejo onde clicar? não: cartões sem clique | 1 estado visível · 2 linguagem real · 4 consistência · 6 reconhecer · 9 recuperar de erro | E106 |
| `/buyer-performance` | 4 números de 4 cores x metas não cumpridas | sim: trocar comprador e período | Entendo o controle? em parte: verde e borda vermelha no mesmo cartão | 1 estado visível · 4 consistência · 8 minimalismo | E008 |
| `/historico-compras` | bordas coloridas de 6 indicadores x busca e lista de preços | sim: a busca, em ~478 px | Vejo onde clicar? não: resultado fora da dobra. Entendo o controle? não: "Ver Análise Detalhada" baixa um arquivo | 2 linguagem real · 4 consistência · 8 minimalismo | E100 |
| `/contratos` | "Novo contrato" e 3 indicadores x o que vence logo | sim; cortada em 375 | Entendo o controle? não: "Dossiê Contratual", "Valor Equity". Vejo que deu certo? não: falha vira "Nenhum contrato encontrado" | 1 estado visível · 2 linguagem real · 6 reconhecer · 8 minimalismo · 9 recuperar de erro | E096 |
| `/compliance` | valores vermelhos x os mesmos, sem encostar no ícone | não há na 1ª aba | Sei o que fazer? não. Vejo que deu certo? não: carregando mostra "Nenhum fornecedor encontrado" | 1 estado visível · 8 minimalismo · 9 recuperar de erro | E142 |
| `/auditoria` | 3 painéis técnicos x a trilha de ações | não: buscar e exportar fora da dobra | Sei o que fazer? não: o título está duas telas abaixo. Vejo que deu certo? não: falha vira zeros | 1 estado visível · 4 consistência · 8 minimalismo · 9 recuperar de erro | E102 |
| `/seguranca` | bloco de 17 abas x conteúdo da aba | sim | Sei o que fazer? não: 17 opções soltas; em 375 nem o nome aparece. Vejo que deu certo? não: falha igual a vazio | 1 estado visível · 2 linguagem real · 6 reconhecer · 9 recuperar de erro | E103 |
| `/catalogo-spot` | selo "Desconectado" e alerta vermelho x a busca | não: "Adicionar" fora da tela | Sei o que fazer? não: alarme vermelho sem efeito na compra | 1 estado visível · 2 linguagem real · 5 prevenir erro · 8 minimalismo | E098 |
| `/catalogo-xbz` | "Credenciais", o botão mais forte x a busca | sim | sem registro de "não"; 2 botões primários fazem a mesma coisa | 4 consistência · 5 prevenir erro · 8 minimalismo | E006 |
| `/qualificacao-fornecedores` | 4 indicadores x pendentes e bloqueados | não: "Enviar documento" só na aba Documentos | Sei o que fazer? não: vazio sem orientação. Entendo o controle? não: Desbloquear age sem perguntar | 4 consistência · 5 prevenir erro · 7 eficiência · 8 minimalismo · 9 recuperar de erro | E113 |
| `/orcamentos` | gráfico roxo x quem estourou o orçamento | sim: "Novo orçamento" | Vejo que deu certo? não: campo faltando ao criar não avisa | 1 estado visível · 5 prevenir erro · 6 reconhecer · 9 recuperar de erro | E007 |
| `/negociacao-ia` | botão cinza apagado x o que falta para gerar | sim, apagada e sem motivo | Sei o que fazer? não: a tela não diz o que falta | 1 estado visível · 2 linguagem real · 8 minimalismo · 9 recuperar de erro | E108 |
| `/kanban` | cor de fundo das colunas x os atrasados | não há uma: 4 botões iguais por cartão | Sei o que fazer? não: nada diz por onde começar. Vejo que deu certo? não: erro igual a vazio | 1 estado visível · 3 controle · 4 consistência · 5 prevenir erro · 8 minimalismo | E105 |
| `/tarefas` | "Nova tarefa" e ladrilhos coloridos x a lista | sim | Entendo o controle? não: a visão ativa não tem destaque | 1 estado visível · 4 consistência | E037 |
| `/documentos-fiscais` | "Importar PDF (IA)" em degradê x importar XML e pendentes | sim; ações da linha cortadas | Sei o que fazer? não: o motivo da divergência não aparece. Vejo onde clicar? não em 1366 | 1 estado visível · 4 consistência · 6 reconhecer · 9 recuperar de erro | E093 |
| `/recompra-inteligente` | "GERAR SUGESTÕES", que recria as pendentes x sugestão vencida | não: aceitar e descartar são ícones de 28 px sem nome | Vejo onde clicar? não. Vejo que deu certo? não: diz "Crie a solicitação", sem link | 1 estado visível · 4 consistência · 5 prevenir erro · 6 reconhecer · 7 eficiência · 8 minimalismo · 9 recuperar de erro | E075 |
| `/devolucoes` | "NOVA DEVOLUÇÃO" (correto) e 6 cartões altos x a lista | sim; cortada em 375 | Vejo onde clicar? não: aprovar com 2 itens ou mais fica fora da janela. Vejo que deu certo? não: erro igual a vazio | 1 estado visível · 3 controle · 4 consistência · 6 reconhecer · 8 minimalismo · 9 recuperar de erro | E023 |
| `/catalogo-produtos` | a foto x nome, código e preço | sim: busca; abrir depende de um olho de 16 px | Entendo o controle? não: "Último: 0.0%" é variação, não preço | 2 linguagem real · 4 consistência · 6 reconhecer · 7 eficiência | E097 |
| `/estoque` | "Gestão de Estoque 10/10", texto fixo x itens abaixo do mínimo | não: movimentar é ícone sem nome | Sei o que fazer? não: "10/10" parece nota. Vejo onde clicar? não. Entendo o controle? não | 1 estado visível · 2 linguagem real · 3 controle · 4 consistência · 6 reconhecer · 7 eficiência · 8 minimalismo · 9 recuperar de erro | E104 |
| `/sourcing` | Novo Evento e fio branco x eventos que fecham primeiro | sim | Entendo o controle? não: tipo sai "Rfi", "Rfp" e não há aba para RFI | 2 linguagem real · 8 minimalismo | E123 |
| `/sourcing/novo` | botão branco x o campo do passo | sim nos passos 1 e 3; fora da dobra no 2 e 4 | Vejo que deu certo? não: avança com tudo vazio e só reclama no fim | 1 estado visível · 5 prevenir erro · 9 recuperar de erro | E108 |
| `/sourcing/:id` | cartão Critérios e o vazio ao lado x melhor oferta contra orçamento | sim, em 505 px, sem destaque | Sei o que fazer? não: todas as ações têm o mesmo peso | 1 estado visível · 8 minimalismo · 9 recuperar de erro | E109 |
| `/sourcing/:id/auction` | faixa verde sem nome x melhor lance e tempo restante | não: registrar lance só ao vivo (não visto) | Entendo o controle? não: "Ranking" está em ordem de horário; NÃO INICIADO ao lado de ENCERRADO | 1 estado visível · 4 consistência · 8 minimalismo | E007 |
| `/licitacoes` | "SALA AO VIVO" piscando e lixeiras vermelhas x título, status e data | sim: Nova Licitação | Entendo o controle? não: Cancelar parece fechar a janela, mas cancela a licitação | 3 controle · 5 prevenir erro · 8 minimalismo | E113 |
| `/recebimento` | aviso verde de conexão x o pedido do dia | sim na lista; na conferência, a 2.399 px | Vejo onde clicar? não: "Registrar" no fim, desligado sem motivo. Vejo que deu certo? não: falha diz que tudo foi recebido | 1 estado visível · 2 linguagem real · 4 consistência · 7 eficiência · 8 minimalismo · 9 recuperar de erro | E091 |
| `/admin/telemetria` | "Simulação 10x3" roxo x consultas lentas | sim, mas compete com o teste | Sei o que fazer? não: o teste chama mais que o dado. Vejo que deu certo? não: erro igual a vazio | 1 estado visível · 5 prevenir erro · 8 minimalismo · 9 recuperar de erro | E108 |
| `/admin/dependency-health` | dois botões longos e o manual x pacotes com divergência | sim; fora da tela em 375 | Sei o que fazer? não: manual antes do dado. Vejo que deu certo? não: erro em texto técnico | 2 linguagem real · 8 minimalismo · 9 recuperar de erro | E143 |
| `/admin/usuarios` | título em maiúsculas x pessoas e papéis | em parte: Editar apagado | sem registro de "não" | 7 eficiência · 8 minimalismo | E143 |
| `/perfil` | e-mail em maiúsculas x nome da pessoa | sim | Vejo que deu certo? não: quando o perfil não carrega, não há como tentar de novo | 4 consistência · 9 recuperar de erro | E108 |
| `/admin/sso` | selo "Enterprise Feature" x acesso único ligado ou não | sim | Vejo que deu certo? não: falha de leitura igual a "não configurado" | 2 linguagem real · 4 consistência | E108 |
| `/admin/scim-log` | "REGISTROS" x últimos erros | não se aplica: é consulta | sem registro de "não" | 4 consistência · 7 eficiência | E143 |
| `/admin/punchout` | "Novo catálogo" x catálogos e situação | sim; cortada em 375 | Vejo onde clicar? não: ícone sem nome. Vejo que deu certo? não: aviso com letra trocada; erro em branco | 1 estado visível · 6 reconhecer · 9 recuperar de erro | E108 |
| `/admin/erp` | botão roxo de texto cortado x conexões com problema | cortada dos dois lados | Vejo onde clicar? não: ações da linha fora do cartão. Vejo que deu certo? não: erro deixa a tabela em branco | 1 estado visível · 6 reconhecer · 9 recuperar de erro | E009 |
| `/admin/fiscal` | texto vermelho sem erro x rejeições, se houver | não se aplica: é consulta | Vejo que deu certo? não: vermelho sem erro, e "Sem erros no mês" quando a leitura falha | 1 estado visível · 2 linguagem real · 9 recuperar de erro | E109 |
| `/admin/sourcing-pipeline` | título em inglês e botões x projetos em andamento | sim; fora da tela em 375 | Sei o que fazer? não: o título em inglês não diz onde está. Vejo que deu certo? não: erro sem tentar de novo | 2 linguagem real · 4 consistência · 8 minimalismo | E032 |
| `/admin/workflows` | 4 cartões coloridos x lista de fluxos | sim; some em 375 | Sei o que fazer? não: título em inglês. Vejo que deu certo? não: erro em branco | 1 estado visível · 2 linguagem real · 9 recuperar de erro | E108 |
| `/admin/docs` | título de 36 px x índice do guia | não se aplica: é leitura | Sei o que fazer? não: dois títulos. Entendo o controle? não: o atalho copia em vez de navegar | 4 consistência · 6 reconhecer | E033 |
| `/admin/storage-migration` | números de 30 px x quanto falta migrar | sim | Vejo que deu certo? não: diz "Migração completa" junto do erro; executar não pede confirmação | 2 linguagem real · 5 prevenir erro | E109 |
| `/admin/health` | cartões em inglês x alertas a resolver | não: no fim de uma página de 16.236 px | Vejo onde clicar? não: a ação está no fim da página | 2 linguagem real · 7 eficiência · 8 minimalismo | E143 |
| `/admin/health/alerts/:id` | "Detalhe do alerta" x tipo e gravidade | sim | Sei o que fazer? não: o título é genérico | 4 consistência · 6 reconhecer | E070 |
| `/admin/cambio` | tabela Moedas x cotações | sim; cortada em 375 | Sei o que fazer? não: a cotação fica embaixo das moedas | 7 eficiência · 8 minimalismo | E143 |
| `/portal-fornecedor` | lista de fornecedores x a mesma (correto) | sim; "Trocar fornecedor" cortado em 375 | Sei o que fazer? não, na aba Sourcing: o botão está sempre desligado | 1 estado visível · 2 linguagem real · 9 recuperar de erro | E108 |
| `/configuracoes-centro-custo` | coluna de lixeiras vermelhas x nome e valor disponível | sem registro | Vejo que deu certo? não: falha igual a vazio | 1 estado visível · 4 consistência · 8 minimalismo · 9 recuperar de erro | E108 |
| `*` (página não encontrada) | "404" de 96 px x "Página não encontrada" | sim: "Início do sistema" | Sei o que fazer? em parte: fala em "módulo" e "setor da plataforma" | 2 linguagem real · 9 recuperar de erro | E041 |

---

## 7. Cobertura

### 7.1 Rotas (63 de 63)

"Código" é a leitura do arquivo da tela; as colunas seguintes dizem se houve foto e medição naquela condição.

| # | Rota | Auditada | Código | 375 px | 1366 px | 1920 px | Tema claro | Conteúdo extremo | Vazio | Erro |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `/auth` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 2 | `/auth/nova-senha` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 3 | `/termos` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 4 | `/privacidade` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 5 | `/` | sim | sim | só redireciona para `/compras` | – | – | – | – | – | – |
| 6 | `/compras` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 7 | `/cotacao/comercial` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 8 | `/cotacao` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 9 | `/cotacao/:id` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 10 | `/solicitacoes` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 11 | `/pedidos` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 12 | `/pagamentos` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 13 | `/fornecedores` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 14 | `/acompanhamento` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 15 | `/gerar-ordem` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 16 | `/relatorios` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 17 | `/relatorios/negociacoes` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 18 | `/aprovacoes` | sim | sim | sim | sim | não | sim | sim | não | não |
| 19 | `/supplier-performance` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 20 | `/dashboard-executivo` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 21 | `/buyer-performance` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 22 | `/historico-compras` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 23 | `/contratos` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 24 | `/compliance` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 25 | `/auditoria` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 26 | `/seguranca` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 27 | `/catalogo-spot` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 28 | `/catalogo-xbz` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 29 | `/qualificacao-fornecedores` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 30 | `/orcamentos` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 31 | `/negociacao-ia` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 32 | `/kanban` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 33 | `/tarefas` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 34 | `/documentos-fiscais` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 35 | `/recompra-inteligente` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 36 | `/devolucoes` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 37 | `/catalogo-produtos` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 38 | `/estoque` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 39 | `/sourcing` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 40 | `/sourcing/novo` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 41 | `/sourcing/:id` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 42 | `/sourcing/:id/auction` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 43 | `/licitacoes` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 44 | `/recebimento` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 45 | `/admin/telemetria` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 46 | `/admin/dependency-health` | sim | sim | sim | sim | sim | sim | não | não | não |
| 47 | `/admin/usuarios` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 48 | `/perfil` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 49 | `/admin/sso` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 50 | `/admin/scim-log` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 51 | `/admin/punchout` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 52 | `/admin/erp` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 53 | `/admin/fiscal` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 54 | `/admin/sourcing-pipeline` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 55 | `/admin/workflows` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 56 | `/admin/docs` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 57 | `/admin/storage-migration` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 58 | `/admin/health` | sim | sim | sim | sim | sim | sim | não | não | não |
| 59 | `/admin/health/alerts/:id` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 60 | `/admin/cambio` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 61 | `/portal-fornecedor` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 62 | `/configuracoes-centro-custo` | sim | sim | sim | sim | sim | sim | sim | sim | sim |
| 63 | `*` | sim | sim | sim | sim | sim | sim | sim | sim | sim |

Há mais 2 rotas de desenvolvimento (`/__dev/*`), fora do produto.

### 7.2 Componentes compartilhados (263)

Escopo: `.tsx` em `src/components/**` e `src/features/*/components`. **258 usados, 5 órfãos.** A baseline (`docs/qa/baseline-orfaos-componentes.json`, `total_componentes: 269`) lista 4; falta `src/components/compras/MainLayout.tsx`, porque o nome do arquivo coincide com o `MainLayout.tsx` de `features/layout`. "Importam" = arquivos não-teste que importam o módulo (import estático, dinâmico ou reexport).

**`src/components`** (1)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| PrefetchLink | `src/components/PrefetchLink.tsx` | 1 | usado | sim |

**`src/components/accessibility`** (4)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| AdvancedAccessibility | `src/components/accessibility/AdvancedAccessibility.tsx` | 2 | usado | sim |
| VisuallyHidden | `src/components/accessibility/VisuallyHidden.tsx` | 2 | usado | sim |
| AccessibilityStyles | `src/components/accessibility/AccessibilityStyles.tsx` | 1 | usado | sim |
| SkipLinks | `src/components/accessibility/SkipLinks.tsx` | 1 | usado | sim |

**`src/components/admin`** (5)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| DateFnsUsagePanel | `src/components/admin/DateFnsUsagePanel.tsx` | 1 | usado | sim |
| DependencyHealthBadge | `src/components/admin/DependencyHealthBadge.tsx` | 1 | usado | sim |
| InstallReportHelp | `src/components/admin/InstallReportHelp.tsx` | 1 | usado | sim |
| InstallReportPanel | `src/components/admin/InstallReportPanel.tsx` | 1 | usado | sim |
| RefreshNowHelp | `src/components/admin/RefreshNowHelp.tsx` | 1 | usado | sim |

**`src/components/admin/telemetry`** (3)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| AppLogsView | `src/components/admin/telemetry/AppLogsView.tsx` | 1 | usado | sim |
| SystemAlertsView | `src/components/admin/telemetry/SystemAlertsView.tsx` | 1 | usado | sim |
| TelemetryCharts | `src/components/admin/telemetry/TelemetryCharts.tsx` | 1 | usado | sim |

**`src/components/animations`** (1)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| MotionComponents | `src/components/animations/MotionComponents.tsx` | 0 | **órfão** | sim |

**`src/components/atoms`** (2)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| EliteButton | `src/components/atoms/EliteButton.tsx` | 14 | usado | sim |
| EliteImage | `src/components/atoms/EliteImage.tsx` | 2 | usado | sim |

**`src/components/auditoria`** (3)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| AuditIntegrityPanel | `src/components/auditoria/AuditIntegrityPanel.tsx` | 1 | usado | sim |
| RlsCompliancePanel | `src/components/auditoria/RlsCompliancePanel.tsx` | 1 | usado | sim |
| SecurityDefinerPanel | `src/components/auditoria/SecurityDefinerPanel.tsx` | 1 | usado | sim |

**`src/components/compras`** (76)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| BulkOperationsPreview | `src/components/compras/BulkOperationsPreview.tsx` | 4 | usado | sim |
| StrategicQuoteTable | `src/components/compras/StrategicQuoteTable.tsx` | 3 | usado | sim |
| VisualComparadorCotacoes | `src/components/compras/VisualComparadorCotacoes.tsx` | 3 | usado | sim |
| AISupplierSuggestion | `src/components/compras/AISupplierSuggestion.tsx` | 2 | usado | sim |
| BulkPlanningConsole | `src/components/compras/BulkPlanningConsole.tsx` | 2 | usado | sim |
| DemandPredictionPanel | `src/components/compras/DemandPredictionPanel.tsx` | 2 | usado | sim |
| DynamicApprovalMatrix | `src/components/compras/DynamicApprovalMatrix.tsx` | 2 | usado | sim |
| EnhancedBulkActionsBar | `src/components/compras/EnhancedBulkActionsBar.tsx` | 2 | usado | sim |
| EnhancedKpiCard | `src/components/compras/EnhancedKpiCard.tsx` | 2 | usado | sim |
| PedidoTimeline | `src/components/compras/PedidoTimeline.tsx` | 2 | usado | sim |
| PurchaseClimateWidget | `src/components/compras/PurchaseClimateWidget.tsx` | 2 | usado | sim |
| RiskHeatMap | `src/components/compras/RiskHeatMap.tsx` | 2 | usado | sim |
| SavingsGoalPanel | `src/components/compras/SavingsGoalPanel.tsx` | 2 | usado | sim |
| StatusTimeline | `src/components/compras/StatusTimeline.tsx` | 2 | usado | sim |
| SupplierAlertsPanel | `src/components/compras/SupplierAlertsPanel.tsx` | 2 | usado | sim |
| SupplierRankingPanel | `src/components/compras/SupplierRankingPanel.tsx` | 2 | usado | sim |
| ActiveSourcingWidget | `src/components/compras/ActiveSourcingWidget.tsx` | 1 | usado | sim |
| AdvancedProcurementKPIs | `src/components/compras/AdvancedProcurementKPIs.tsx` | 1 | usado | sim |
| BuscaAutomatica | `src/components/compras/BuscaAutomatica.tsx` | 1 | usado | sim |
| BuyerDrilldownModal | `src/components/compras/BuyerDrilldownModal.tsx` | 1 | usado | sim |
| BuyerPerformanceAlerts | `src/components/compras/BuyerPerformanceAlerts.tsx` | 1 | usado | sim |
| BuyerPerformancePanel | `src/components/compras/BuyerPerformancePanel.tsx` | 1 | usado | sim |
| ComparadorCotacoes | `src/components/compras/ComparadorCotacoes.tsx` | 1 | usado | sim |
| ContractDetailsModal | `src/components/compras/ContractDetailsModal.tsx` | 1 | usado | sim |
| ContractModal | `src/components/compras/ContractModal.tsx` | 1 | usado | sim |
| CostCenterPerformanceAnalysis | `src/components/compras/CostCenterPerformanceAnalysis.tsx` | 1 | usado | sim |
| CotacaoManualModal | `src/components/compras/CotacaoManualModal.tsx` | 1 | usado | sim |
| CriticalAlertsBar | `src/components/compras/CriticalAlertsBar.tsx` | 1 | usado | sim |
| DashboardInsights | `src/components/compras/DashboardInsights.tsx` | 1 | usado | sim |
| DeliveryCalendar | `src/components/compras/DeliveryCalendar.tsx` | 1 | usado | sim |
| DigitalSignature | `src/components/compras/DigitalSignature.tsx` | 1 | usado | sim |
| DraggableDashboard | `src/components/compras/DraggableDashboard.tsx` | 1 | usado | sim |
| EditarRequisitoQualificacao | `src/components/compras/EditarRequisitoQualificacao.tsx` | 1 | usado | sim |
| EnhancedPedidoTimeline | `src/components/compras/EnhancedPedidoTimeline.tsx` | 1 | usado | sim |
| EnviarDocumentoQualificacao | `src/components/compras/EnviarDocumentoQualificacao.tsx` | 1 | usado | sim |
| ExecutiveDashboard | `src/components/compras/ExecutiveDashboard.tsx` | 1 | usado | sim |
| FilterFavoritesManager | `src/components/compras/FilterFavoritesManager.tsx` | 1 | usado | sim |
| FiltrosAvancados | `src/components/compras/FiltrosAvancados.tsx` | 1 | usado | sim |
| FornecedorModal | `src/components/compras/FornecedorModal.tsx` | 1 | usado | sim |
| HistoricoComprasModal | `src/components/compras/HistoricoComprasModal.tsx` | 1 | usado | sim |
| IAAdvisor | `src/components/compras/IAAdvisor.tsx` | 1 | usado | sim |
| KPITargetsConfig | `src/components/compras/KPITargetsConfig.tsx` | 1 | usado | sim |
| KanbanBoard | `src/components/compras/KanbanBoard.tsx` | 1 | usado | sim |
| KpiSeriesPanel | `src/components/compras/KpiSeriesPanel.tsx` | 1 | usado | sim |
| NeuralFollowUpMonitor | `src/components/compras/NeuralFollowUpMonitor.tsx` | 1 | usado | sim |
| NovaSolicitacaoModal | `src/components/compras/NovaSolicitacaoModal.tsx` | 1 | usado | sim |
| OrderPreviewModal | `src/components/compras/OrderPreviewModal.tsx` | 1 | usado | sim |
| PenaltyEscalationConfigPanel | `src/components/compras/PenaltyEscalationConfigPanel.tsx` | 1 | usado | sim |
| PendingApprovalsList | `src/components/compras/PendingApprovalsList.tsx` | 1 | usado | sim |
| PipelineChart | `src/components/compras/PipelineChart.tsx` | 1 | usado | sim |
| PrazoAceiteFornecedorPanel | `src/components/compras/PrazoAceiteFornecedorPanel.tsx` | 1 | usado | sim |
| PriceComparator | `src/components/compras/PriceComparator.tsx` | 1 | usado | sim |
| PriceHistoryModal | `src/components/compras/PriceHistoryModal.tsx` | 1 | usado | sim |
| ProductSupplierManager | `src/components/compras/ProductSupplierManager.tsx` | 1 | usado | sim |
| ProductionRoutingEngine | `src/components/compras/ProductionRoutingEngine.tsx` | 1 | usado | sim |
| ProdutoPersonalizacoes | `src/components/compras/ProdutoPersonalizacoes.tsx` | 1 | usado | sim |
| QualificationHistoryTimeline | `src/components/compras/QualificationHistoryTimeline.tsx` | 1 | usado | sim |
| RankingCotacoes | `src/components/compras/RankingCotacoes.tsx` | 1 | usado | sim |
| SLABySupplierAnalysis | `src/components/compras/SLABySupplierAnalysis.tsx` | 1 | usado | sim |
| SLADistributionChart | `src/components/compras/SLADistributionChart.tsx` | 1 | usado | sim |
| SolicitacaoAnexos | `src/components/compras/SolicitacaoAnexos.tsx` | 1 | usado | sim |
| SolicitacaoCard | `src/components/compras/SolicitacaoCard.tsx` | 1 | usado | sim |
| SolicitacaoKanban | `src/components/compras/SolicitacaoKanban.tsx` | 1 | usado | sim |
| SourcingHistoryConsole | `src/components/compras/SourcingHistoryConsole.tsx` | 1 | usado | sim |
| SourcingIntelligenceWidget | `src/components/compras/SourcingIntelligenceWidget.tsx` | 1 | usado | sim |
| SpendAnalytics | `src/components/compras/SpendAnalytics.tsx` | 1 | usado | sim |
| SupplierBonificationsPanel | `src/components/compras/SupplierBonificationsPanel.tsx` | 1 | usado | sim |
| SupplierEcosystemSection | `src/components/compras/SupplierEcosystemSection.tsx` | 1 | usado | sim |
| SupplierIntelligenceConsole | `src/components/compras/SupplierIntelligenceConsole.tsx` | 1 | usado | sim |
| SupplierInteractionLog | `src/components/compras/SupplierInteractionLog.tsx` | 1 | usado | sim |
| SupplierRiskAnalysis | `src/components/compras/SupplierRiskAnalysis.tsx` | 1 | usado | sim |
| SupplierScorecard | `src/components/compras/SupplierScorecard.tsx` | 1 | usado | sim |
| TransmissaoCotacaoDialog | `src/components/compras/TransmissaoCotacaoDialog.tsx` | 1 | usado | sim |
| TrendAnalysisCharts | `src/components/compras/TrendAnalysisCharts.tsx` | 1 | usado | sim |
| UrgentItemsList | `src/components/compras/UrgentItemsList.tsx` | 1 | usado | sim |
| MainLayout | `src/components/compras/MainLayout.tsx` | 0 | **órfão** | sim |

**`src/components/compras/approval`** (3)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| ApprovalDelegationModal | `src/components/compras/approval/ApprovalDelegationModal.tsx` | 1 | usado | sim |
| ApprovalRuleModal | `src/components/compras/approval/ApprovalRuleModal.tsx` | 1 | usado | sim |
| WorkflowDLQPanel | `src/components/compras/approval/WorkflowDLQPanel.tsx` | 1 | usado | sim |

**`src/components/compras/contract`** (4)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| ContractDetailsTabs | `src/components/compras/contract/ContractDetailsTabs.tsx` | 1 | usado | sim |
| ContractItemsEditor | `src/components/compras/contract/ContractItemsEditor.tsx` | 1 | usado | sim |
| ContractPenaltiesTab | `src/components/compras/contract/ContractPenaltiesTab.tsx` | 1 | usado | sim |
| ContractSLASection | `src/components/compras/contract/ContractSLASection.tsx` | 1 | usado | sim |

**`src/components/compras/dashboard`** (1)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| UrgencyDetailsSheet | `src/components/compras/dashboard/UrgencyDetailsSheet.tsx` | 1 | usado | sim |

**`src/components/compras/enhanced-kpi`** (1)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| EnhancedKpiHelpers | `src/components/compras/enhanced-kpi/EnhancedKpiHelpers.tsx` | 1 | usado | sim |

**`src/components/compras/executive`** (10)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| ExecutiveMetricCard | `src/components/compras/executive/ExecutiveMetricCard.tsx` | 5 | usado | sim |
| KraljicMatrix | `src/components/compras/executive/KraljicMatrix.tsx` | 2 | usado | sim |
| CategoryStrategyDialog | `src/components/compras/executive/CategoryStrategyDialog.tsx` | 1 | usado | sim |
| ExecutiveAIInsights | `src/components/compras/executive/ExecutiveAIInsights.tsx` | 1 | usado | sim |
| ExecutiveChartsRow | `src/components/compras/executive/ExecutiveChartsRow.tsx` | 1 | usado | sim |
| ExecutiveDrillDownModal | `src/components/compras/executive/ExecutiveDrillDownModal.tsx` | 1 | usado | sim |
| ExecutiveFiltersBar | `src/components/compras/executive/ExecutiveFiltersBar.tsx` | 1 | usado | sim |
| ExecutivePendingActions | `src/components/compras/executive/ExecutivePendingActions.tsx` | 1 | usado | sim |
| ExecutiveTablesRow | `src/components/compras/executive/ExecutiveTablesRow.tsx` | 1 | usado | sim |
| PriceVarianceAnalysis | `src/components/compras/executive/PriceVarianceAnalysis.tsx` | 1 | usado | sim |

**`src/components/compras/pending-approvals`** (1)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| ApprovalModals | `src/components/compras/pending-approvals/ApprovalModals.tsx` | 1 | usado | sim |

**`src/components/compras/solicitacao`** (2)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| SolicitacaoFormSteps | `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx` | 1 | usado | sim |
| SolicitacaoReviewStep | `src/components/compras/solicitacao/SolicitacaoReviewStep.tsx` | 1 | usado | sim |

**`src/components/compras/visual-comparador`** (2)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| ComparadorCharts | `src/components/compras/visual-comparador/ComparadorCharts.tsx` | 1 | usado | sim |
| VisualComparadorChartsHarness | `src/components/compras/visual-comparador/VisualComparadorChartsHarness.tsx` | 1 | usado | sim |

**`src/components/feedback`** (1)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| GlobalErrorBoundary | `src/components/feedback/GlobalErrorBoundary.tsx` | 1 | usado | sim |

**`src/components/filters`** (1)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| ConfirmClearFiltersDialog | `src/components/filters/ConfirmClearFiltersDialog.tsx` | 1 | usado | sim |

**`src/components/filtros`** (1)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| SavedFiltersMenu | `src/components/filtros/SavedFiltersMenu.tsx` | 2 | usado | sim |

**`src/components/fornecedores`** (3)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| FornecedorStatusBadge | `src/components/fornecedores/FornecedorStatusBadge.tsx` | 2 | usado | sim |
| CategoriasDialog | `src/components/fornecedores/CategoriasDialog.tsx` | 1 | usado | sim |
| FornecedorMobileCard | `src/components/fornecedores/FornecedorMobileCard.tsx` | 1 | usado | sim |

**`src/components/layout`** (1)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| EliteBackground | `src/components/layout/EliteBackground.tsx` | 2 | usado | sim |

**`src/components/licitacoes`** (1)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| ReverseAuctionRoom | `src/components/licitacoes/ReverseAuctionRoom.tsx` | 1 | usado | sim |

**`src/components/mobile`** (3)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| SwipeableListItem | `src/components/mobile/SwipeableListItem.tsx` | 4 | usado | sim |
| BottomNavigation | `src/components/mobile/BottomNavigation.tsx` | 1 | usado | sim |
| MobileRefreshWrapper | `src/components/mobile/MobileRefreshWrapper.tsx` | 1 | usado | sim |

**`src/components/molecules`** (1)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| EliteFormField | `src/components/molecules/EliteFormField.tsx` | 0 | **órfão** | sim |

**`src/components/navigation`** (5)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| BackToTop | `src/components/navigation/BackToTop.tsx` | 1 | usado | sim |
| ModernBreadcrumbs | `src/components/navigation/ModernBreadcrumbs.tsx` | 1 | usado | sim |
| NavigationProgressBar | `src/components/navigation/NavigationProgressBar.tsx` | 1 | usado | sim |
| RouteSkeleton | `src/components/navigation/RouteSkeleton.tsx` | 1 | usado | sim |
| SmartBackButton | `src/components/navigation/SmartBackButton.tsx` | 1 | usado | sim |

**`src/components/notifications`** (1)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| NotificationSettingsPanel | `src/components/notifications/NotificationSettingsPanel.tsx` | 1 | usado | sim |

**`src/components/onboarding`** (2)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| OnboardingTour | `src/components/onboarding/OnboardingTour.tsx` | 6 | usado | sim |
| TourVisualComponents | `src/components/onboarding/TourVisualComponents.tsx` | 1 | usado | sim |

**`src/components/organisms`** (2)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| ElitePageWrapper | `src/components/organisms/ElitePageWrapper.tsx` | 12 | usado | sim |
| EliteCardGrid | `src/components/organisms/EliteCardGrid.tsx` | 2 | usado | sim |

**`src/components/pagamentos`** (9)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| AvisoConferenciaDocumentos | `src/components/pagamentos/AvisoConferenciaDocumentos.tsx` | 1 | usado | sim |
| PagamentoAdvancedFilters | `src/components/pagamentos/PagamentoAdvancedFilters.tsx` | 1 | usado | sim |
| PagamentoAdvancedKPIs | `src/components/pagamentos/PagamentoAdvancedKPIs.tsx` | 1 | usado | sim |
| PagamentoDetailModal | `src/components/pagamentos/PagamentoDetailModal.tsx` | 1 | usado | sim |
| PagamentoExportPanel | `src/components/pagamentos/PagamentoExportPanel.tsx` | 1 | usado | sim |
| PagamentoFinancialDashboard | `src/components/pagamentos/PagamentoFinancialDashboard.tsx` | 1 | usado | sim |
| PagamentoMobileCard | `src/components/pagamentos/PagamentoMobileCard.tsx` | 1 | usado | sim |
| PagamentoNotificationsWidget | `src/components/pagamentos/PagamentoNotificationsWidget.tsx` | 1 | usado | sim |
| ThreeWayMatchPanel | `src/components/pagamentos/ThreeWayMatchPanel.tsx` | 1 | usado | sim |

**`src/components/pedidos`** (6)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| ComprovantesPagamentoPedido | `src/components/pedidos/ComprovantesPagamentoPedido.tsx` | 1 | usado | sim |
| LiberarColetaDialog | `src/components/pedidos/LiberarColetaDialog.tsx` | 1 | usado | sim |
| OcorrenciasFornecedorPedido | `src/components/pedidos/OcorrenciasFornecedorPedido.tsx` | 1 | usado | sim |
| PedidoMobileCard | `src/components/pedidos/PedidoMobileCard.tsx` | 1 | usado | sim |
| SolicitarPagamentoDialog | `src/components/pedidos/SolicitarPagamentoDialog.tsx` | 1 | usado | sim |
| TriagemRecebimentoCard | `src/components/pedidos/TriagemRecebimentoCard.tsx` | 1 | usado | sim |

**`src/components/pwa`** (1)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| PWAInstallPrompt | `src/components/pwa/PWAInstallPrompt.tsx` | 1 | usado | sim |

**`src/components/security`** (17)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| AccountLockoutsPanel | `src/components/security/AccountLockoutsPanel.tsx` | 1 | usado | sim |
| ActiveSessionsPanel | `src/components/security/ActiveSessionsPanel.tsx` | 1 | usado | sim |
| BlockedCountriesPanel | `src/components/security/BlockedCountriesPanel.tsx` | 1 | usado | sim |
| BlockedIPsPanel | `src/components/security/BlockedIPsPanel.tsx` | 1 | usado | sim |
| GeoAccessLogsPanel | `src/components/security/GeoAccessLogsPanel.tsx` | 1 | usado | sim |
| GeoWhitelistPanel | `src/components/security/GeoWhitelistPanel.tsx` | 1 | usado | sim |
| IPWhitelistPanel | `src/components/security/IPWhitelistPanel.tsx` | 1 | usado | sim |
| LoginAttemptsPanel | `src/components/security/LoginAttemptsPanel.tsx` | 1 | usado | sim |
| MFASettings | `src/components/security/MFASettings.tsx` | 1 | usado | sim |
| PasskeyManager | `src/components/security/PasskeyManager.tsx` | 1 | usado | sim |
| PasswordResetRequestsPanel | `src/components/security/PasswordResetRequestsPanel.tsx` | 1 | usado | sim |
| PasswordStrengthIndicator | `src/components/security/PasswordStrengthIndicator.tsx` | 1 | usado | sim |
| PermissionGate | `src/components/security/PermissionGate.tsx` | 1 | usado | sim |
| PermissionMatrix | `src/components/security/PermissionMatrix.tsx` | 1 | usado | sim |
| RateLimitDashboard | `src/components/security/RateLimitDashboard.tsx` | 1 | usado | sim |
| SecretRotationPanel | `src/components/security/SecretRotationPanel.tsx` | 1 | usado | sim |
| SecurityLogsPanel | `src/components/security/SecurityLogsPanel.tsx` | 1 | usado | sim |

**`src/components/settings`** (2)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| FeedbackSettingsPanel | `src/components/settings/FeedbackSettingsPanel.tsx` | 1 | usado | sim |
| TourSettingsPanel | `src/components/settings/TourSettingsPanel.tsx` | 1 | usado | sim |

**`src/components/ui`** (48)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| button | `src/components/ui/button.tsx` | 230 | usado | sim |
| badge | `src/components/ui/badge.tsx` | 211 | usado | sim |
| card | `src/components/ui/card.tsx` | 196 | usado | sim |
| input | `src/components/ui/input.tsx` | 113 | usado | sim |
| label | `src/components/ui/label.tsx` | 88 | usado | sim |
| dialog | `src/components/ui/dialog.tsx` | 87 | usado | sim |
| select | `src/components/ui/select.tsx` | 75 | usado | sim |
| table | `src/components/ui/table.tsx` | 74 | usado | sim |
| skeleton | `src/components/ui/skeleton.tsx` | 64 | usado | sim |
| alert | `src/components/ui/alert.tsx` | 43 | usado | sim |
| textarea | `src/components/ui/textarea.tsx` | 42 | usado | sim |
| progress | `src/components/ui/progress.tsx` | 35 | usado | sim |
| tabs | `src/components/ui/tabs.tsx` | 31 | usado | sim |
| tooltip | `src/components/ui/tooltip.tsx` | 30 | usado | sim |
| scroll-area | `src/components/ui/scroll-area.tsx` | 27 | usado | sim |
| switch | `src/components/ui/switch.tsx` | 26 | usado | sim |
| dropdown-menu | `src/components/ui/dropdown-menu.tsx` | 23 | usado | sim |
| alert-dialog | `src/components/ui/alert-dialog.tsx` | 22 | usado | sim |
| separator | `src/components/ui/separator.tsx` | 22 | usado | sim |
| popover | `src/components/ui/popover.tsx` | 17 | usado | sim |
| checkbox | `src/components/ui/checkbox.tsx` | 16 | usado | sim |
| illustrated-empty-state | `src/components/ui/illustrated-empty-state.tsx` | 10 | usado | sim |
| slider | `src/components/ui/slider.tsx` | 8 | usado | sim |
| calendar | `src/components/ui/calendar.tsx` | 6 | usado | sim |
| contextual-skeletons | `src/components/ui/contextual-skeletons.tsx` | 6 | usado | sim |
| page-header | `src/components/ui/page-header.tsx` | 6 | usado | sim |
| sheet | `src/components/ui/sheet.tsx` | 6 | usado | sim |
| collapsible | `src/components/ui/collapsible.tsx` | 5 | usado | sim |
| command | `src/components/ui/command.tsx` | 4 | usado | sim |
| avatar | `src/components/ui/avatar.tsx` | 3 | usado | sim |
| sparkline | `src/components/ui/sparkline.tsx` | 3 | usado | sim |
| input-otp | `src/components/ui/input-otp.tsx` | 2 | usado | sim |
| toast | `src/components/ui/toast.tsx` | 2 | usado | sim |
| accordion | `src/components/ui/accordion.tsx` | 1 | usado | sim |
| breadcrumb | `src/components/ui/breadcrumb.tsx` | 1 | usado | sim |
| celebration-particles | `src/components/ui/celebration-particles.tsx` | 1 | usado | sim |
| celebration | `src/components/ui/celebration.tsx` | 1 | usado | sim |
| drawer | `src/components/ui/drawer.tsx` | 1 | usado | sim |
| empty-state-illustrations | `src/components/ui/empty-state-illustrations.tsx` | 1 | usado | sim |
| enhanced-search | `src/components/ui/enhanced-search.tsx` | 1 | usado | sim |
| error-boundary | `src/components/ui/error-boundary.tsx` | 1 | usado | sim |
| floating-input | `src/components/ui/floating-input.tsx` | 1 | usado | sim |
| interactive-card | `src/components/ui/interactive-card.tsx` | 1 | usado | sim |
| page-header-extras | `src/components/ui/page-header-extras.tsx` | 1 | usado | sim |
| sonner | `src/components/ui/sonner.tsx` | 1 | usado | sim |
| toaster | `src/components/ui/toaster.tsx` | 1 | usado | sim |
| undo-toast | `src/components/ui/undo-toast.tsx` | 1 | usado | sim |
| chart | `src/components/ui/chart.tsx` | 0 | **órfão** | sim |

**`src/components/ui/indicators`** (5)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| MiscIndicators | `src/components/ui/indicators/MiscIndicators.tsx` | 5 | usado | sim |
| PriorityIndicator | `src/components/ui/indicators/PriorityIndicator.tsx` | 1 | usado | sim |
| StatusIndicator | `src/components/ui/indicators/StatusIndicator.tsx` | 1 | usado | sim |
| StepAndHealth | `src/components/ui/indicators/StepAndHealth.tsx` | 1 | usado | sim |
| ProgressAndTrend | `src/components/ui/indicators/ProgressAndTrend.tsx` | 0 | **órfão** | sim |

**`src/components/ui/skeletons`** (3)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| SkeletonPrimitives | `src/components/ui/skeletons/SkeletonPrimitives.tsx` | 3 | usado | sim |
| DomainSkeletons | `src/components/ui/skeletons/DomainSkeletons.tsx` | 1 | usado | sim |
| LayoutSkeletons | `src/components/ui/skeletons/LayoutSkeletons.tsx` | 1 | usado | sim |

**`src/features/aprovacoes/components`** (2)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| ApprovalCharts | `src/features/aprovacoes/components/ApprovalCharts.tsx` | 1 | usado | sim |
| ApprovalStats | `src/features/aprovacoes/components/ApprovalStats.tsx` | 1 | usado | sim |

**`src/features/auth/components`** (1)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| ProtectedRoute | `src/features/auth/components/ProtectedRoute.tsx` | 1 | usado | sim |

**`src/features/empresas/components`** (2)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| EmpresaBadge | `src/features/empresas/components/EmpresaBadge.tsx` | 2 | usado | sim |
| EmpresaSelector | `src/features/empresas/components/EmpresaSelector.tsx` | 1 | usado | sim |

**`src/features/layout/components`** (20)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| ModuleErrorBoundary | `src/features/layout/components/ModuleErrorBoundary.tsx` | 16 | usado | sim |
| PageLoader | `src/features/layout/components/PageLoader.tsx` | 3 | usado | sim |
| MainLayout | `src/features/layout/components/MainLayout.tsx` | 2 | usado | sim |
| ThemeToggle | `src/features/layout/components/ThemeToggle.tsx` | 2 | usado | sim |
| AdvancedSearch | `src/features/layout/components/AdvancedSearch.tsx` | 1 | usado | sim |
| AppSidebar | `src/features/layout/components/AppSidebar.tsx` | 1 | usado | sim |
| Breadcrumbs | `src/features/layout/components/Breadcrumbs.tsx` | 1 | usado | sim |
| ClearFiltersShortcutEditor | `src/features/layout/components/ClearFiltersShortcutEditor.tsx` | 1 | usado | sim |
| CommandPalette | `src/features/layout/components/CommandPalette.tsx` | 1 | usado | sim |
| GuidedBuyingAssistant | `src/features/layout/components/GuidedBuyingAssistant.tsx` | 1 | usado | sim |
| HeaderActions | `src/features/layout/components/HeaderActions.tsx` | 1 | usado | sim |
| KeyboardShortcutsDialog | `src/features/layout/components/KeyboardShortcutsDialog.tsx` | 1 | usado | sim |
| LanguageSwitcher | `src/features/layout/components/LanguageSwitcher.tsx` | 1 | usado | sim |
| OfflineIndicator | `src/features/layout/components/OfflineIndicator.tsx` | 1 | usado | sim |
| QuickActionsFAB | `src/features/layout/components/QuickActionsFAB.tsx` | 1 | usado | sim |
| RealNotificationCenter | `src/features/layout/components/RealNotificationCenter.tsx` | 1 | usado | sim |
| SLASettingsPanel | `src/features/layout/components/SLASettingsPanel.tsx` | 1 | usado | sim |
| Shell | `src/features/layout/components/Shell.tsx` | 1 | usado | sim |
| SupplierChat | `src/features/layout/components/SupplierChat.tsx` | 1 | usado | sim |
| UserMenu | `src/features/layout/components/UserMenu.tsx` | 1 | usado | sim |

**`src/features/layout/components/chat`** (2)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| ChatArea | `src/features/layout/components/chat/ChatArea.tsx` | 1 | usado | sim |
| MessageBubble | `src/features/layout/components/chat/MessageBubble.tsx` | 1 | usado | sim |

**`src/features/layout/components/search`** (3)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| HighlightedText | `src/features/layout/components/search/HighlightedText.tsx` | 1 | usado | sim |
| SearchEmptyState | `src/features/layout/components/search/SearchEmptyState.tsx` | 1 | usado | sim |
| SearchResultsList | `src/features/layout/components/search/SearchResultsList.tsx` | 1 | usado | sim |

**`src/features/layout/components/sla-settings`** (1)

| Componente | Arquivo | Importam | Situação | Auditado |
|---|---|---|---|---|
| SupplierThresholdConfig | `src/features/layout/components/sla-settings/SupplierThresholdConfig.tsx` | 1 | usado | sim |

Exportado e nunca renderizado, dentro de arquivo usado (0 tags JSX): `PageHeaderStats` `src/components/ui/page-header-extras.tsx:48`, `PageHeaderQuickActions` `src/components/ui/page-header-extras.tsx:252`, `PageHero` `src/components/ui/page-header-extras.tsx:324`; 14 estados vazios prontos a partir de `src/components/ui/illustrated-empty-state.tsx:128` (`EmptySearchResults` … `InlineEmptyState`); 19 dos 25 esqueletos nomeados (§8); `useUndoToast` `src/components/ui/undo-toast.tsx:287`, sem consumidor, com o `UndoToastContainer` montado em `src/features/layout/components/MainLayout.tsx:222`.

CSS sem uso (nome da classe ausente de todo `src/**/*.ts(x)` e `index.html`): `src/styles/components.css` 44 de 46 classes (as 2 restantes, `dark` e `bar`, não são componentes), `src/styles/animations.css` 39 de 44, `src/styles/utilities.css` 38 de 47. Classes montadas por concatenação não seriam pegas; nenhuma foi encontrada em `src/styles/components.css`.

---

## 8. Fora de escopo e não verificado

### Fora de escopo

Defeitos de regra, dado ou função vistos no caminho. Não são de design e não entram nas etapas, salvo quando uma etapa de tela toca o mesmo ponto.

| # | Onde aparece | O que acontece para quem usa | Arquivo e linha |
|---|---|---|---|
| 1 | Cotação | A sugestão "Entrega mais rápida" aponta sempre a primeira proposta, e a "Premium" ignora o prazo: o prazo da cotação não chega ao cálculo. | `src/components/compras/StrategicQuoteTable.tsx:37`, `src/components/compras/StrategicQuoteTable.tsx:41`, `src/pages/cotacao/Cotacao.tsx:566` |
| 2 | Cotação | Com muitas propostas, a tela da cotação trava: a medição parou em 28 s, em 1366 e em 375. O ranking desenha todas de uma vez. | `src/components/compras/RankingCotacoes.tsx:218` |
| 3 | Negociação por IA | A tela mostra avaliação 4,2 e confiança de 85% mesmo quando esses números não existem. A pessoa negocia com dado inventado. | `src/pages/negociacao-ia/NegociacaoIA.tsx:344`, `src/pages/negociacao-ia/NegociacaoIA.tsx:489`, `src/pages/negociacao-ia/NegociacaoIA.tsx:491` |
| 4 | Solicitações | O selo "urgente" conta as solicitações pendentes, não as urgentes. | `src/pages/solicitacoes/Solicitacoes.tsx:469` |
| 5 | Solicitações | A empresa preenchida sozinha já liga o selo Rascunho e o aviso de sair, sem a pessoa ter digitado. | `src/components/compras/NovaSolicitacaoModal.tsx:193`, `src/components/compras/NovaSolicitacaoModal.tsx:204` |
| 6 | Solicitações | Fechar a janela apaga o que foi digitado: o rascunho salvo não volta ao reabrir. | `src/components/compras/NovaSolicitacaoModal.tsx:494` |
| 7 | Solicitações | A data de entrega aparece um dia antes da digitada (20/01/2027 vira 19/01/2027), na revisão, no quadro e na lista. | `src/components/compras/solicitacao/SolicitacaoReviewStep.tsx:83`, `src/components/compras/SolicitacaoKanban.tsx:163`, `src/components/compras/SolicitacaoCard.tsx:358` |
| 8 | Solicitações | Com mais de uma personalização, o texto sai "opçãoões". | `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:369` |
| 9 | Solicitações | Ao arrastar um cartão, o aviso de sucesso sai antes de gravar; se a mudança for recusada, aparecem sucesso e erro juntos. | `src/components/compras/SolicitacaoKanban.tsx:266`, `src/features/solicitacoes/hooks/useSolicitacoes.ts:399` |
| 10 | Solicitações | O quadro mostra só os 100 primeiros registros: a paginação existe apenas na visão lista. | `src/pages/solicitacoes/Solicitacoes.tsx:637` |
| 11 | Solicitações | No celular, deslizar o cartão e tocar em Aprovar decide na hora, sem confirmar, quando não há fluxo de aprovação aberto; na tela de Aprovações o detalhe abre antes. | `src/components/compras/SolicitacaoCard.tsx:145` |
| 12 | Gerar ordem | A conferência sempre mostra "À vista via PIX", mesmo quando a cotação tem outra condição; a condição gravada na ordem é a da cotação. | `src/pages/gerar-ordem/GerarOrdem.tsx:767`, `src/pages/gerar-ordem/GerarOrdem.tsx:401` |
| 13 | Gerar ordem | A conferência mostra sempre a empresa "Promo Supply" e o vendedor em branco, seja qual for a empresa em foco. | `src/pages/gerar-ordem/GerarOrdem.tsx:216`, `src/pages/gerar-ordem/GerarOrdem.tsx:217`, `src/pages/gerar-ordem/GerarOrdem.tsx:522` |
| 14 | Pedidos | O menu de status oferece todos os status, inclusive os que o pedido não pode receber. | `src/pages/pedidos/PedidoDetailsDialog.tsx:439` |
| 15 | Pedidos | O alerta crítico "Auditoria de 1ª Peça" aparece só porque a descrição tem a palavra "boné". | `src/pages/pedidos/PedidoDetailsDialog.tsx:668` |
| 16 | Pedidos | A aba de histórico é um texto fixo que parece carregar para sempre: não há histórico do pedido. | `src/pages/pedidos/PedidoDetailsDialog.tsx:811`, `src/pages/pedidos/PedidoDetailsDialog.tsx:812` |
| 17 | Pagamentos | As caixas de seleção da lista não servem para nada: não há ação para os itens marcados. | `src/pages/pagamentos/Pagamentos.tsx:276` |
| 18 | Documentos fiscais | O motivo da divergência da nota é gravado e nunca aparece para quem precisa resolver. | `src/pages/documentos/DocumentosFiscais.tsx:251` |
| 19 | Recompra | Gerar sugestões apaga as atuais antes de criar as novas e não confere se o apagar falhou: pode perder ou duplicar. | `src/pages/recompra/RecompraInteligente.tsx:163`, `src/pages/recompra/RecompraInteligente.tsx:164` |
| 20 | Recompra | Se aceitar ou descartar uma sugestão falhar, nada avisa. | `src/pages/recompra/RecompraInteligente.tsx:179`, `src/pages/recompra/RecompraInteligente.tsx:193` |
| 21 | Recompra | A compra prevista para hoje já aparece como vencida. | `src/pages/recompra/RecompraInteligente.tsx:246`, `src/pages/recompra/RecompraInteligente.tsx:291` |
| 22 | Orçamentos | Editar um orçamento com centavos multiplica o valor por 100 ao salvar (1234.56 vira 123456). Lido no código, não executado. | `src/pages/orcamentos/Orcamentos.tsx:56`, `src/pages/orcamentos/Orcamentos.tsx:61` |
| 23 | Orçamentos | Criar orçamento com campo faltando não faz nada e não avisa. | `src/pages/orcamentos/Orcamentos.tsx:78` |
| 24 | Painel executivo | Os botões de período (1M, 3M, 6M, 1A) só mudam de cor: os números continuam os mesmos. Corrigir muda os totais. | `src/components/compras/ExecutiveDashboard.tsx:65`, `src/hooks/useExecutiveDashboardData.ts:100` |
| 25 | Painel executivo | O cartão "Strategic Intelligence" afirma que a matriz foi atualizada neste mês, seja qual for o dado. | `src/components/compras/ExecutiveDashboard.tsx:373` |
| 26 | Painel de compras | "Resolver agora" abre a lista completa de solicitações, sem filtrar o que está crítico. | `src/components/compras/CriticalAlertsBar.tsx:180` |
| 27 | Aprovações | Diretor e assistente têm alçada para aprovar pela regra, mas não conseguem abrir a tela de Aprovações. | `src/features/aprovacoes/alcadaSolicitacao.ts:17`, `src/routes/papeisPorRota.ts:19` |
| 28 | Aprovações | "Limpar todos" apaga a lista de falhas sem perguntar. | `src/components/compras/approval/WorkflowDLQPanel.tsx:104` |
| 29 | Fornecedores | No celular não há como ver o histórico nem ativar ou desativar o fornecedor. | `src/pages/fornecedores/Fornecedores.tsx:341` |
| 30 | Fornecedores | "Parceiros Ativos" mostra o total do filtro, contando também os inativos. | `src/pages/fornecedores/Fornecedores.tsx:231` |
| 31 | Fornecedores | "Categoria de Suprimentos" filtra o tipo de empresa, não a categoria. | `src/pages/fornecedores/Fornecedores.tsx:292` |
| 32 | Fornecedores | O cartão de sugestão por IA carrega todos os fornecedores só por abrir a lista, o que pesa na abertura. | `src/components/compras/AISupplierSuggestion.tsx:38` |
| 33 | Desempenho de fornecedores | O cartão "Moderate Risk" soma risco médio e alto. | `src/components/compras/SupplierScorecard.tsx:98` |
| 34 | Desempenho de fornecedores | Fornecedor sem nenhuma entrega aparece com risco 100, como se fosse o pior. | `src/components/compras/RiskHeatMap.tsx:109` |
| 35 | Contratos | O filtro de situação não oferece "Aguardando aprovação" nem "Expirado". | `src/pages/contratos/Contratos.tsx:198`, `src/pages/contratos/Contratos.tsx:201` |
| 36 | Catálogo SPOT | Se o fornecedor responder sem a lista, as abas Carrinho, Pedidos e Financeiro derrubam a tela inteira. Visto com resposta simulada. | `src/pages/catalogo-spot/CatalogoSpot.tsx:207`, `src/pages/catalogo-spot/CatalogoSpot.tsx:325`, `src/pages/catalogo-spot/SpotFinancialTab.tsx:46` |
| 37 | Catálogo XBZ | Adicionar ao carrinho não leva ao carrinho: o comando volta para a própria aba Catálogo. | `src/pages/catalogo-xbz/CatalogoXbz.tsx:125` |
| 38 | Portal do fornecedor | A aba de convites não tem lista e o botão está sempre desligado. | `src/pages/portal-fornecedor/PortalFornecedor.tsx:36`, `src/pages/portal-fornecedor/PortalFornecedor.tsx:412` |
| 39 | Sourcing | Proposta sem preço conta como R$ 0,00 e vira "Melhor Oferta" e melhor fornecedor. | `src/pages/sourcing/RFxDetails.tsx:497`, `src/pages/sourcing/RFxDetails.tsx:514` |
| 40 | Sourcing | "Análise de IA" do evento é um texto montado por regra fixa, sem IA. | `src/pages/sourcing/RFxDetails.tsx:511` |
| 41 | Sourcing | "Ver Detalhes" abre a página duas vezes: o clique vale para o botão e para o cartão. | `src/pages/sourcing/Sourcing.tsx:108`, `src/pages/sourcing/Sourcing.tsx:128` |
| 42 | Sourcing | O cartão Saving Total nunca tem valor: o evento não registra o que foi fechado. | `src/pages/sourcing/Sourcing.tsx:208` |
| 43 | Sourcing | Não há aba para os eventos do tipo RFI: eles só aparecem em "Todos". | `src/pages/sourcing/Sourcing.tsx:229` |
| 44 | Leilão | O relógio olha só a data e diz ENCERRADO em um leilão que ainda não começou. | `src/pages/sourcing/AuctionRoom.tsx:72` |
| 45 | Leilão | O destaque verde marca o lance mais recente, não o melhor. | `src/pages/sourcing/AuctionRoom.tsx:344` |
| 46 | Relatórios | A contagem de pedidos por status aparece em reais na dica do gráfico. | `src/pages/relatorios/RelatoriosCharts.tsx:49` |
| 47 | Relatório de negociações | A barra de cada comprador multiplica o percentual por 5: quem tem 20% aparece com 100%. | `src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx:340` |
| 48 | Histórico de compras | Entrega sem data prevista aparece como atrasada nas abas, contra a regra que a própria tela usa no resumo. | `src/pages/historico/HistoricoProdutosTab.tsx:144`, `src/pages/historico/HistoricoFornecedoresTab.tsx:143`, `src/pages/historico/HistoricoRegistrosTab.tsx:56`, `src/pages/historico/HistoricoCompras.tsx:219` |
| 49 | Auditoria | Criações, Atualizações e Exclusões contam só a página de 20 registros, ao lado de um total geral; o CSV exporta só a página. | `src/pages/auditoria/Auditoria.tsx:97`, `src/pages/auditoria/Auditoria.tsx:83` |
| 50 | Administração: fluxos | "Workflows Ativos" conta todos os modelos, inclusive os inativos. | `src/pages/admin/WorkflowAdmin.tsx:402` |
| 51 | Administração: documentação | "Status do Projeto" tem valores fixos no código. | `src/pages/admin/DeveloperDocs.tsx:403` |
| 52 | Administração: documentação | "Ver repo" abre a página inicial do GitHub, não o repositório. | `src/pages/admin/DeveloperDocs.tsx:292` |
| 53 | Administração: documentação | "Navegação rápida" copia o caminho em vez de abrir a página. | `src/pages/admin/DeveloperDocs.tsx:387` |
| 54 | Administração: ERP | Sem conexão cadastrada, o botão leva à documentação em vez de abrir a configuração. | `src/pages/admin/ERPConnections.tsx:371` |
| 55 | Administração: arquivos | Quando a leitura falha, a tela diz "Migração completa". | `src/pages/admin/StorageMigration.tsx:107` |
| 56 | Cabeçalho | "Ver tour" nunca aparece: a condição usa endereços que não são a tela inicial real. | `src/features/layout/components/HeaderActions.tsx:25` |
| 57 | Atalhos | "Novo Pedido", "Novo Pagamento", "Novo Fornecedor" e "Nova Solicitação" só abrem a lista. | `src/features/layout/components/QuickActionsFAB.tsx:46`, `src/features/layout/components/QuickActionsFAB.tsx:56`, `src/features/layout/components/QuickActionsFAB.tsx:66`, `src/features/layout/components/QuickActionsFAB.tsx:76` |
| 58 | Busca de páginas | "Notificações" leva à tela de Segurança. | `src/features/layout/components/CommandPalette.tsx:179` |
| 59 | Moldura | A comemoração e o "Desfazer" estão montados, mas nenhuma tela os aciona. | `src/features/layout/components/MainLayout.tsx:221`, `src/features/layout/components/MainLayout.tsx:222` |
| 60 | Barra do celular | Os itens não respeitam o papel da pessoa: diretor e assistente tocam em Pedidos e caem em "Acesso restrito". | `src/components/mobile/BottomNavigation.tsx:58` |
| 61 | Barra do celular | A contagem de aprovações é calculada e nunca aparece. | `src/components/mobile/BottomNavigation.tsx:50` |
| 62 | Aviso de conexão | A faixa sem internet promete "dados em cache disponíveis"; não foi confirmado que existam. | `src/components/pwa/PWAInstallPrompt.tsx:84` |

### Não verificado

- **Entrada:** formulário de nova senha (exige link de recuperação), segundo fator e bloqueio por tentativas.
- **Moldura:** painéis do assistente, de som e de prazos; convite e "Desfazer" em ação. O sino em 375 derrubou a página com dados de teste incompletos: não confirmado como defeito real.
- **Solicitações:** visão lista e janela Nova Solicitação no tema claro; arrastar cartão no quadro. A revisão mostra o código do gestor em vez do nome: pode ser do dado de teste.
- **Cotação:** página inteira de `/cotacao/:id` com conteúdo extremo; janela de cotação manual, janela do Zapp, os dois comparadores e os filtros avançados abertos.
- **Negociação por IA:** a tela com solicitação escolhida e com o resultado da IA.
- **Pedidos:** janelas Pedir pagamento e Liberar coleta; impressão do pedido.
- **Recebimento:** tela sem internet, fila travada e sincronização real.
- **Devoluções:** barra de ações do detalhe e lista de créditos com dados.
- **Painel de compras e Pagamentos:** estado de erro depois de todas as tentativas: a foto pegou o carregamento e a conclusão vem do código.
- **Aprovações, centro de custo e painel executivo:** janelas de nova regra, delegação, rejeitar, extrato do centro de custo, detalhe do executivo e estratégia de categoria.
- **Conteúdo extremo em 1920:** `/configuracoes-centro-custo`, `/admin/scim-log`, `/admin/sourcing-pipeline` e `/admin/health`.
- **Conteúdo extremo:** `/admin/health` e `/admin/dependency-health`, em qualquer largura: a tela caiu com os dados de teste.
- **Tarefas:** módulo com itens, Quadro, Agenda, Regras, Robôs, janela Nova tarefa e estado de erro.
- **Catálogo XBZ:** aba Auditoria, janelas de portador, cancelar pedido e histórico; tela com credencial em 1920.
- **Fornecedores e contratos:** envio de documento e edição de requisito da Qualificação; assinatura digital; fechamento da compra no SPOT.
- **Sourcing e licitações:** leilão ao vivo com formulário de lance, sala de lances de Licitações, janela Nova Licitação, abas Itens e Lotes e Questionário do evento.
- **Relatórios e histórico:** abas internas em 375 e 1920 e nos modos vazio, erro e extremo; resultado do IA Forecast; modo Comparar do desempenho do comprador.
- **Segurança:** todas as abas, fora Notificações, em 375, em 1920, no tema claro, vazias e com erro; aba Duas etapas.
- **Administração:** janelas de câmbio, PunchOut, ERP, fluxos, segredos, IPs e países; abas Logs e Alertas da Telemetria; abas SoD e Monitoramento dos fluxos; carregamento de acesso único e do detalhe do alerta.
- **Erro final só pelo código:** `/licitacoes`, `/historico-compras`, `/buyer-performance`, `/sourcing/:id/auction`, `/admin/telemetria` e `/admin/scim-log`.
- **Gráfico de 7 dias da saúde do banco:** as linhas não aparecem na foto e o código parece certo: pode ser do dado de teste.
- **Uso:** frequência real de uso por perfil: não há medição consultada.

---

## Anexo A — Estados, acessibilidade e navegação

Leitura do código. A matriz de estados foi conferida em foto nos modos vazio e erro.

### (a) Matriz de estados, `src/components/ui`

| Componente | hover | focus-visible | active | disabled | loading | error | O que falta |
|---|---|---|---|---|---|---|---|
| src/components/ui/button.tsx | :8 | :8 | :8 | :8 | :47-51, :59 | N/A | Spinner usa `border-current` (:49) sob `text-transparent` (:59): pelo CSS fica invisível. Sem `aria-busy`; asChild ignora loading; anel violet fixo |
| src/components/atoms/EliteButton.tsx | :29 | via src/components/ui/button.tsx:8 | :30 | :32 | :35, :42-48 | N/A | Mesmo spinner (:44). `className` vem depois do transparente (:36) e uma cor nele o vence: em src/pages/cotacao/Cotacao.tsx:606 o spinner se sobrepõe a "Carregando..." |
| src/components/ui/input.tsx | :11 | :11 | N/A | :11 | FALTA | :12 | h-12 contra h-10 do Select |
| src/components/ui/textarea.tsx | FALTA | :11 | N/A | :11 | N/A | FALTA | Raio e altura diferentes do Input |
| src/components/ui/select.tsx | FALTA | FALTA (`focus:` :20) | FALTA | :20, :108 | FALTA | FALTA | Erro do Select nunca aparece |
| src/components/ui/checkbox.tsx | FALTA | :14 | FALTA | :14 | N/A | FALTA | Alvo de 16px |
| src/components/ui/switch.tsx | FALTA | :12 | FALTA | :12 | FALTA | FALTA | |
| src/components/ui/tabs.tsx | FALTA | :30 | :30 (selecionada) | :30 | N/A | N/A | Hover |
| src/components/ui/table.tsx (linha) | :37 | FALTA (só focus-within) | FALTA | N/A | N/A | N/A | Hover em toda linha, clicável ou não |
| src/components/ui/card.tsx | :6-7 | FALTA | FALTA | N/A | N/A | N/A | Hover em todo card: promete clique que não existe |
| src/components/ui/interactive-card.tsx | :18-27 | FALTA | FALTA | FALTA | FALTA | N/A | role e tabIndex |
| src/components/ui/badge.tsx | :11-13 | FALTA (`focus:` :7) | FALTA | FALTA | N/A | N/A | Hover em etiqueta não clicável |
| src/components/ui/slider.tsx | FALTA | :18 | FALTA | :18 | N/A | FALTA | Marcador sem nome acessível |
| src/components/ui/calendar.tsx | :22-49 | :22-49 | :22-49 (selecionado) | :22-49 | N/A | N/A | Navegação de 28px (:23, :27) |
| src/components/ui/floating-input.tsx | FALTA | :94-111 | N/A | :94-111 | FALTA | :153 | Brilho de erro pulsa sem parar (:190-195) |
| src/components/ui/dropdown-menu.tsx | via focus :28 | :28, :82, :98, :121 | FALTA | :82, :98, :121 | N/A | N/A | Submenu :28 sem disabled |
| src/components/ui/dialog.tsx / src/components/ui/sheet.tsx (fechar) | :54 / :60 | FALTA (`focus:`) | FALTA | :54 / :60 | N/A | N/A | Nome "Close" em inglês |
| src/components/ui/accordion.tsx | :25 | FALTA | FALTA | FALTA | N/A | N/A | |
| src/components/ui/breadcrumb.tsx | :44 | FALTA | FALTA | N/A | N/A | N/A | Inglês :12, :77 |
| src/components/ui/enhanced-search.tsx | NÃO VERIFICADO | :242 | FALTA | FALTA | :247 | FALTA | Limpar :262 sem nome; Badge :441 só mouse |
| src/components/ui/toast.tsx | :55, :70 | :55, :70 | FALTA | :55 | N/A | variante | |
| src/components/ui/input-otp.tsx | FALTA | anel no slot ativo | N/A | :11-12 | N/A | FALTA | |
| src/components/ui/page-header.tsx | via Button | FALTA no voltar :95 | FALTA | via Button | :147-148 | N/A | Voltar sem nome |
| src/components/ui/page-header-extras.tsx | :271-281 | FALTA | :271-281 | :271-281 | FALTA | N/A | |

`focus-visible` FALTA onde não há classe própria: o contorno padrão do navegador pode continuar valendo.

Uso da prop `loading`: 0 em `Button`, 1 em `EliteButton` (src/pages/cotacao/Cotacao.tsx:606). No lugar dela há 157 linhas com `animate-spin` em 105 arquivos: `grep -rn 'animate-spin' --include=*.tsx src | grep -vE 'test|vendor' | wc -l`.

### (b) Rota x estados

61 rotas (fora `*` e as 2 de `__dev`). `OK a / b` no toast = sucesso / falha. PARCIAL = existe, mas incompleto. `src/lib/query-client.ts` não tem `onError` global: consulta que falha sem tratamento na tela não avisa ninguém.

| Coluna | OK | PARCIAL | FALTA | N/A | NÃO VERIFICADO | vendor |
|---|---|---|---|---|---|---|
| Carregando | 40 | 11 | 6 | 3 | 0 | 1 |
| Vazio | 24 | 27 | 1 | 6 | 2 | 1 |
| Erro com retry | 11 | 11 | 33 | 5 | 0 | 1 |
| Toast | 47 | 0 | 1 | 12 | 0 | 1 |
| Confirmação | 16 | 1 | 10 | 32 | 1 | 1 |

| Rota | Arquivo (`pages/`) | Carregando | Vazio | Erro com retry | Toast após mutação | Confirmação com nome |
|---|---|---|---|---|---|---|
| `/auth` | `src/pages/auth/Auth.tsx` | OK botão :245,:374 | N/A | N/A formulário, avisa por toast :101, :113 | OK :105 / :101 | N/A |
| `/auth/nova-senha` | `src/pages/auth/Auth.tsx` | OK botão :245 | N/A | N/A formulário, avisa por toast | OK :105 / :101 | N/A |
| `/termos` | `src/pages/legal/Legal.tsx` | N/A estática | N/A | N/A | N/A | N/A |
| `/privacidade` | `src/pages/legal/Legal.tsx` | N/A estática | N/A | N/A | N/A | N/A |
| `/compras` | `src/pages/dashboard/ComprasDashboard.tsx` | OK :173 | PARCIAL :283 sem ação | **FALTA** :112 (o hook devolve error, ignorado; KPI vira 0) | OK src/components/compras/SavingsGoalPanel.tsx:130 / :132 | N/A |
| `/cotacao/comercial` | `src/pages/cotacao/CotacoesComerciais.tsx` | PARCIAL spinner :316 | OK :318-319 | **FALTA** :74 | OK src/features/cotacoes/hooks/useCotacoes.ts:152 / :158 | OK :402 |
| `/cotacao` | `src/pages/cotacao/Cotacao.tsx` | OK :535 | OK :907 | OK retry :894-898 | OK :175 / :178 | OK :806-813 |
| `/cotacao/:id` | `src/pages/cotacao/Cotacao.tsx` | OK :535 | PARCIAL :605 em inglês, com ação :606 | OK retry :419-423 | OK :175 / :178 | OK :773, :806-813 |
| `/solicitacoes` | `src/pages/solicitacoes/Solicitacoes.tsx` | OK :353 | OK :633 | OK retry :372-376 | OK src/features/solicitacoes/hooks/useSolicitacoes.ts:362 / :258 | OK lista os itens src/components/compras/BulkOperationsPreview.tsx:486, :561 |
| `/pedidos` | `src/pages/pedidos/Pedidos.tsx` | OK :243-244 | OK :379-384 | OK retry :263-267 | OK src/pages/pedidos/PedidoDetailsDialog.tsx:273 / :275 | OK src/pages/pedidos/PedidoDetailsDialog.tsx:844 + motivo |
| `/pagamentos` | `src/pages/pagamentos/Pagamentos.tsx` | OK :144-145 | PARCIAL :249, :320 orienta filtro, sem botão | **FALTA** :71 (hook expõe error, src/hooks/usePagamentos.ts:124) | OK src/hooks/usePagamentos.ts:171 / :147 | N/A (nada encontrado na tela) |
| `/fornecedores` | `src/pages/fornecedores/Fornecedores.tsx` | OK :213-214 | **FALTA** no desktop (:361 mapeia sem ramo vazio); celular :339 sem ação | **FALTA** :94 | OK src/hooks/useFornecedores.ts:231 / :125 | OK :508-513; src/components/fornecedores/CategoriasDialog.tsx:191 |
| `/acompanhamento` | `src/pages/acompanhamento/Acompanhamento.tsx` | OK :291-293 | OK :506 | OK retry :310-314, :648, :696 | OK :283 / :259 | N/A |
| `/gerar-ordem` | `src/pages/gerar-ordem/GerarOrdem.tsx` | OK :155 | NÃO VERIFICADO | PARCIAL :160 só o PIM, sem retry | OK via hooks | N/A |
| `/relatorios` | `src/pages/relatorios/Relatorios.tsx` | PARCIAL só KPIs :257 | PARCIAL só na exportação :99 | **FALTA** :66 | N/A leitura | PARCIAL src/components/compras/executive/CategoryStrategyDialog.tsx:160 não nomeia a categoria |
| `/relatorios/negociacoes` | `src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx` | OK :239, :279 | PARCIAL :242 sem ação | **FALTA** :91 | OK src/components/compras/SavingsGoalPanel.tsx:130 / :132 | N/A |
| `/aprovacoes` | `src/pages/aprovacoes/Aprovacoes.tsx` | PARCIAL texto :203; src/components/compras/PendingApprovalsList.tsx:488 | OK src/components/compras/PendingApprovalsList.tsx:496 | OK retry src/components/compras/PendingApprovalsList.tsx:483; histórico :207 sem retry | OK src/components/compras/PendingApprovalsList.tsx:135 / :141 | **FALTA** nome src/components/compras/DynamicApprovalMatrix.tsx:255; src/components/compras/approval/WorkflowDLQPanel.tsx:92 descarta direto |
| `/supplier-performance` | `src/pages/fornecedores/SupplierPerformance.tsx` | OK src/components/compras/SupplierScorecard.tsx:57, src/components/compras/RiskHeatMap.tsx:139 | PARCIAL src/components/compras/SupplierScorecard.tsx:118 | **FALTA** src/components/compras/SupplierScorecard.tsx:39, src/components/compras/RiskHeatMap.tsx:76, src/components/compras/SupplierRankingPanel.tsx:136 (só src/components/compras/PrazoAceiteFornecedorPanel.tsx:74 trata) | N/A leitura | N/A |
| `/dashboard-executivo` | `src/pages/dashboard/DashboardExecutivo.tsx` | **FALTA** src/components/compras/ExecutiveDashboard.tsx:63 (loading só desabilita o botão :269) | PARCIAL só src/components/compras/executive/KraljicMatrix.tsx:139 | **FALTA** src/components/compras/ExecutiveDashboard.tsx:60-66 (só src/components/compras/executive/KraljicMatrix.tsx:136 trata) | OK src/hooks/useDashboardFilters.ts:76 / :54 | **FALTA** src/components/compras/FilterFavoritesManager.tsx:224 apaga direto |
| `/buyer-performance` | `src/pages/buyer/BuyerPerformanceDashboard.tsx` | OK :110 | OK :120 | **FALTA** :82 (falha cai no vazio :117) | N/A leitura | N/A |
| `/historico-compras` | `src/pages/historico/HistoricoCompras.tsx` | OK :284-285 | PARCIAL src/components/compras/SourcingHistoryConsole.tsx:710 sem ação | **FALTA** :52 (hook devolve error, src/hooks/usePurchaseHistory.ts:422) | N/A leitura | N/A |
| `/contratos` | `src/pages/contratos/Contratos.tsx` | OK :115-116 | OK :233-235 | **FALTA** :80-81 (só logger; mostra "Nenhum contrato") | OK src/components/compras/ContractModal.tsx:279 / :227 | OK src/components/compras/ContractDetailsModal.tsx:613-615 |
| `/compliance` | `src/pages/compliance/ComplianceDashboard.tsx` | **FALTA** :38 (loading nunca lido no render: mostra o vazio enquanto carrega) | PARCIAL :261, :374 sem ação | **FALTA** :43-48 (não lê o .error do Supabase; o toast :51 não dispara em falha de consulta) | OK src/components/compras/PenaltyEscalationConfigPanel.tsx:79 / :82 | **FALTA** src/components/compras/PenaltyEscalationConfigPanel.tsx:156 apaga direto; bonificação OK src/components/compras/SupplierBonificationsPanel.tsx:244-247 |
| `/auditoria` | `src/pages/auditoria/Auditoria.tsx` | OK :255-258 | OK :266 | **FALTA** :43-55 (src/services/auditService.ts:116-118 devolve lista vazia no erro) | N/A leitura | N/A |
| `/seguranca` | `src/pages/seguranca/Seguranca.tsx` | OK nos painéis (src/components/security/BlockedIPsPanel.tsx:81) | PARCIAL textos sem ação (src/components/security/BlockedIPsPanel.tsx:109) | PARCIAL 3 de 13 painéis tratam (src/components/security/AccountLockoutsPanel.tsx:32, src/components/security/MFASettings.tsx:159, SecretRotationPanel) | OK src/components/security/BlockedIPsPanel.tsx:49 / :55 | **FALTA** 4 painéis removem direto: src/components/security/BlockedCountriesPanel.tsx:161, src/components/security/BlockedIPsPanel.tsx:153, src/components/security/IPWhitelistPanel.tsx:115, src/components/security/GeoWhitelistPanel.tsx:228 |
| `/catalogo-spot` | `src/pages/catalogo-spot/CatalogoSpot.tsx` | PARCIAL spinner :205, :327 | OK :386; src/pages/catalogo-spot/SpotCatalogTab.tsx:206 sem ação | **FALTA** src/pages/catalogo-spot/SpotCatalogTab.tsx:203 (falha cai no vazio) | OK src/hooks/useSpotIntegration.ts:93 / :77 | **FALTA** :258 remove do carrinho direto |
| `/catalogo-xbz` | `src/pages/catalogo-xbz/CatalogoXbz.tsx` | OK src/pages/catalogo-xbz/XbzEspelhoTab.tsx:80 | OK src/pages/catalogo-xbz/XbzEspelhoTab.tsx:89 | OK retry src/pages/catalogo-xbz/XbzCatalogoTab.tsx:101-104 | OK src/hooks/useXbzIntegration.ts:545 / :411 | **FALTA** src/pages/catalogo-xbz/XbzCarrinhoTab.tsx:103 remove direto; emissão OK :141 |
| `/qualificacao-fornecedores` | `src/pages/qualificacao/QualificacaoFornecedores.tsx` | OK :155-159 | PARCIAL :224, :337, :449 sem ação | **FALTA** :54 | OK src/hooks/useSupplierQualification.ts:101 / :103 | OK :570; desbloqueio :295 direto |
| `/orcamentos` | `src/pages/orcamentos/Orcamentos.tsx` | OK :113-117 | OK :287 | **FALTA** :40 | OK src/hooks/useBudgetManagement.ts:78 / :84 | OK :397-400 |
| `/negociacao-ia` | `src/pages/negociacao-ia/NegociacaoIA.tsx` | PARCIAL só a análise :362 | PARCIAL :688 sem ação | **FALTA** :56-107 (consultas) | OK :145 / :148 | N/A |
| `/kanban` | `src/pages/kanban/KanbanWorkflow.tsx` | **FALTA** :43 | PARCIAL :232 sem ação | **FALTA** :43 | OK :119 / :121 | N/A |
| `/tarefas` | `src/pages/tarefas/Tarefas.tsx` | vendor | vendor | vendor | vendor | vendor |
| `/documentos-fiscais` | `src/pages/documentos/DocumentosFiscais.tsx` | OK :528-529 | OK :552 | OK retry :533-543 | OK :138 / :145 | N/A |
| `/recompra-inteligente` | `src/pages/recompra/RecompraInteligente.tsx` | **FALTA** :20 (isLoading nunca usado no render) | OK :324 texto | **FALTA** :20 | **FALTA** erro em dismiss :179-190 e accept :192-204; delete :163 ignora erro | **FALTA** :316 descarta direto |
| `/devolucoes` | `src/pages/devolucoes/Devolucoes.tsx` | OK :66, :116 | OK :121 | **FALTA** :34 | OK src/hooks/useDevolucoes.ts:286 / :158 | N/A (nada encontrado) |
| `/catalogo-produtos` | `src/pages/catalogo-produtos/CatalogoProdutos.tsx` | OK :227 | PARCIAL :232 sem ação | **FALTA** :67 | N/A leitura | N/A |
| `/estoque` | `src/pages/estoque/GestaoEstoque.tsx` | OK :227-236 | PARCIAL :241 sem ação | **FALTA** lista :40 (src/hooks/useEstoque.ts não expõe error); extrato :375 OK | OK src/hooks/useEstoque.ts:111 / :113 | N/A |
| `/sourcing` | `src/pages/sourcing/Sourcing.tsx` | OK :53, :85 | OK :147-150 | OK retry :89-101 | OK src/hooks/useLicitacoes.ts:117 / :121 | N/A |
| `/sourcing/novo` | `src/pages/sourcing/RFxCreate.tsx` | PARCIAL texto :676 | OK :691 | PARCIAL :681-685 pede recarregar a página | OK via hook / :293 | N/A |
| `/sourcing/:id` | `src/pages/sourcing/RFxDetails.tsx` | OK :65-68 | PARCIAL :178, :458 | **FALTA** :48 (erro vira "Evento não encontrado" :80) | OK src/pages/sourcing/QuestionarioRFxTab.tsx:65 / :61 | OK :558, :658 |
| `/sourcing/:id/auction` | `src/pages/sourcing/AuctionRoom.tsx` | OK :127, :338-340 | PARCIAL :274, :370 sem ação | PARCIAL lances :52, sem retry | OK src/hooks/useSourcingWorkflow.ts:129 / :131 | NÃO VERIFICADO |
| `/licitacoes` | `src/pages/licitacoes/Licitacoes.tsx` | OK :162 | PARCIAL :165 sem ação | **FALTA** :28 | OK src/hooks/useLicitacoes.ts:117 / :121 | OK :254-262 |
| `/recebimento` | `src/pages/recebimento/RecebimentoOffline.tsx` | OK :695 | PARCIAL :700-701 sem ação | **FALTA** toast :216 e depois "Todos os pedidos foram recebidos" :701 | OK :353 / :284 | N/A |
| `/admin/telemetria` | `src/pages/admin-telemetria/AdminTelemetria.tsx` | OK :300 | PARCIAL :302 | **FALTA** :83 | OK :102 / :101 | OK :354, :409 |
| `/admin/dependency-health` | `src/pages/admin/DependencyHealth.tsx` | OK :391-396 | OK :722 | PARCIAL :402-412 manda rodar comando de terminal, sem retry | N/A leitura | N/A |
| `/admin/usuarios` | `src/pages/admin/Usuarios.tsx` | OK :194-195 | OK :210 | OK retry :197-204 | OK :66 / :69 | OK :281; src/pages/admin/LoginLockoutsPanel.tsx:94 direto |
| `/perfil` | `src/pages/perfil/MeuPerfil.tsx` | **FALTA** :38-47 | N/A | **FALTA** :43 (lê só data) | OK :62 / :65 | N/A |
| `/admin/sso` | `src/pages/admin/SSOConfig.tsx` | **FALTA** :24 (isLoading não usado) | PARCIAL :229 | **FALTA** :24 (config some como se não existisse) | OK :62 / :65 | **FALTA** :222 remove domínio direto; :250 gera token novo sem avisar que o anterior cai |
| `/admin/scim-log` | `src/pages/admin/ScimProvisioningLog.tsx` | OK :151-152 | OK :168-171 | PARCIAL :154 sem retry no bloco (atualizar :100) | N/A leitura | N/A |
| `/admin/punchout` | `src/pages/admin/PunchOutCatalogs.tsx` | PARCIAL texto :212 | PARCIAL :214 sem ação | **FALTA** :45 | OK :120 / :140 (textos corrompidos :165, :179) | N/A (nada encontrado) |
| `/admin/erp` | `src/pages/admin/ERPConnections.tsx` | PARCIAL texto :364 | OK :449 | **FALTA** :85 (diz "Nenhuma conexão cadastrada" :449) | OK :183 / :159 | OK :670-673 |
| `/admin/fiscal` | `src/pages/admin/FiscalDashboard.tsx` | PARCIAL texto :170 | PARCIAL :174 sem ação | **FALTA** :24 | N/A leitura | N/A |
| `/admin/sourcing-pipeline` | `src/pages/admin/SourcingPipeline.tsx` | OK :181, :250 | PARCIAL :189, :258 sem ação | PARCIAL :183, :252 sem retry | OK src/hooks/useSourcingPipeline.ts:94 / :82 | OK :306-309 |
| `/admin/workflows` | `src/pages/admin/WorkflowAdmin.tsx` | PARCIAL só instâncias :357-362 (loadingTemplates :215 e loadingSod :227 não usados) | PARCIAL :489, :547 sem ação | PARCIAL só instâncias :574 | OK :155 / :130 | OK :687-691; etapas src/pages/admin/WorkflowEtapasDialog.tsx:176, :222 direto |
| `/admin/docs` | `src/pages/admin/DeveloperDocs.tsx` | N/A estática | N/A | N/A | OK :271 | N/A |
| `/admin/storage-migration` | `src/pages/admin/StorageMigration.tsx` | OK :106 | NÃO VERIFICADO | PARCIAL :123 sem retry, e o cartão :107 mostra "Migração completa" | OK :57 / :66 | N/A |
| `/admin/health` | `src/pages/admin/HealthDashboard.tsx` | OK :435 | OK :517 | PARCIAL :424 sem retry no bloco (atualizar :418) | OK :292 / :298 | **FALTA** src/pages/admin/AlertSubscriptionsPanel.tsx:328 remove direto e sem onError :142-151 |
| `/admin/health/alerts/:id` | `src/pages/admin/AlertDetail.tsx` | OK :241 | OK :343 | PARCIAL :243 sem retry | N/A leitura | N/A |
| `/admin/cambio` | `src/pages/admin/CambioCotacoes.tsx` | OK :271 | OK :281 | OK retry :272-276 (moedas :195 sem retry) | OK :103 / :118 | N/A |
| `/portal-fornecedor` | `src/pages/portal-fornecedor/PortalFornecedor.tsx` | OK :132, :186 | PARCIAL :160, :288, :332, :376 sem ação | **FALTA** :47, :61 | OK :97 / :101 | N/A |
| `/configuracoes-centro-custo` | `src/pages/configuracoes/ConfiguracoesCentroCusto.tsx` | PARCIAL spinner :355 | PARCIAL :361 sem ação | **FALTA** :77 | OK :207 / :186 | **FALTA** nome :225 usa confirm() nativo |

Classificação feita à mão sobre as linhas citadas. Toast de hook compartilhado prova que o aviso existe, não que toda mutação da rota passa por ele.

Afirmação falsa na tela quando a leitura falha:

| Tela | O que mostra |
|---|---|
| `src/pages/recebimento/RecebimentoOffline.tsx:701` | "Todos os pedidos foram recebidos" (erro sem cache, :216) |
| `src/pages/admin/StorageMigration.tsx:107` | "Migração completa" em verde (`totalLegacy` cai para 0 em :45) |
| `src/pages/admin/ERPConnections.tsx:449` | "Nenhuma conexão cadastrada" |
| `src/pages/contratos/Contratos.tsx:235` | "Nenhum contrato encontrado" |
| `src/pages/sourcing/RFxDetails.tsx:80` | "Evento não encontrado" |
| `src/services/auditService.ts:118` | Trilha de auditoria vazia |

### (c) Acessibilidade

| Item | App | Vendor | Chave |
|---|---|---|---|
| Botões (sem asChild) | 823 | 117 | `botao_total` |
| Botão só ícone sem nome | 81 | 0 | `botao_icone_sem_nome` |
| Idem, só com tooltip | 4 | 0 | `botao_icone_sem_nome_com_tooltip` |
| Botão só ícone apenas com title | 9 | 0 | `botao_icone_so_title` |
| Botão só ícone com nome | 73 | 16 | `botao_icone_ok` |
| Campo sem rótulo | 109 | 0 | `campo_sem_label` |
| Campo com Label visual não associado | 6 | 0 | `campo_label_solto` |
| Campo com props repassadas (não decidível) | 2 | 0 | `campo_spread` |
| Clique sem role, tabIndex e teclado | 22 | 0 | `clique_sem_teclado` |
| Outline removido sem substituto | 7 | 0 | `outline_none_sem_substituto` |
| Dialog | 105 | 5 | `Dialog_total` |
| Dialog sem Title | 3 | 0 | `Dialog_sem_title` |
| Dialog sem Description | 20 | 0 | `Dialog_sem_description` |
| Sheet sem Title | 0 | 1 | `Sheet_sem_title` |
| Sheet sem Description | 2 | 1 | `Sheet_sem_description` |
| Drawer sem Description | 1 | 0 | `Drawer_sem_description` |
| Alvo 16px (h-4) | 3 | 0 | `alvo_h4` |
| Alvo 20px (h-5) | 2 | 1 | `alvo_h5` |
| Alvo 24px (h-6) | 17 | 2 | `alvo_h6` |
| Alvo 28px (h-7) | 30 | 1 | `alvo_h7` |
| Alvo h-auto p-0 | 3 | 0 | `alvo_h_auto_p0` |
| button nativo sem classe de foco | 56 | 43 | `button_nativo_sem_focus_class` |

**img sem alt:** nada encontrado (4 com alt; 3 com alt vazio).

#### Botão só ícone sem aria-label nem title
- `src/components/accessibility/AdvancedAccessibility.tsx`: :131, :147
- `src/components/admin/telemetry/AppLogsView.tsx`: :113
- `src/components/compras/ActiveSourcingWidget.tsx`: :63
- `src/components/compras/approval/ApprovalRuleModal.tsx`: :141
- `src/components/compras/BuyerPerformanceAlerts.tsx`: :110, :113
- `src/components/compras/contract/ContractItemsEditor.tsx`: :33
- `src/components/compras/CriticalAlertsBar.tsx`: :188
- `src/components/compras/DeliveryCalendar.tsx`: :95, :101
- `src/components/compras/DynamicApprovalMatrix.tsx`: :158, :159, :228, :229
- `src/components/compras/EnhancedPedidoTimeline.tsx`: :473
- `src/components/compras/executive/ExecutiveFiltersBar.tsx`: :137, :150
- `src/components/compras/KanbanBoard.tsx`: :274
- `src/components/compras/PenaltyEscalationConfigPanel.tsx`: :156
- `src/components/compras/PrazoAceiteFornecedorPanel.tsx`: :61
- `src/components/compras/SavingsGoalPanel.tsx`: :165, :179
- `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx`: :574
- `src/components/fornecedores/FornecedorMobileCard.tsx`: :221, :231, :241, :251, :256
- `src/components/mobile/SwipeableListItem.tsx`: :218, :225
- `src/components/onboarding/OnboardingTour.tsx`: :346
- `src/components/pagamentos/PagamentoDetailModal.tsx`: :287
- `src/components/pwa/PWAInstallPrompt.tsx`: :121
- `src/components/security/ActiveSessionsPanel.tsx`: :158
- `src/components/security/BlockedCountriesPanel.tsx`: :158
- `src/components/security/BlockedIPsPanel.tsx`: :150
- `src/components/security/GeoAccessLogsPanel.tsx`: :86
- `src/components/security/GeoWhitelistPanel.tsx`: :225
- `src/components/security/IPWhitelistPanel.tsx`: :112
- `src/components/security/PasskeyManager.tsx`: :241
- `src/components/security/PasswordResetRequestsPanel.tsx`: :133, :141
- `src/components/ui/enhanced-search.tsx`: :262
- `src/components/ui/indicators/MiscIndicators.tsx`: :44
- `src/components/ui/page-header.tsx`: :95
- `src/features/layout/components/AdvancedSearch.tsx`: :230
- `src/features/layout/components/GuidedBuyingAssistant.tsx`: :69, :72, :145
- `src/features/layout/components/RealNotificationCenter.tsx`: :140, :149
- `src/features/layout/components/SLASettingsPanel.tsx`: :117
- `src/pages/acompanhamento/Acompanhamento.tsx`: :474
- `src/pages/admin/HistoricoSaudeBancoPanel.tsx`: :119
- `src/pages/admin/PunchOutCatalogs.tsx`: :229
- `src/pages/admin/SSOConfig.tsx`: :185, :218
- `src/pages/auditoria/Auditoria.tsx`: :230
- `src/pages/catalogo-spot/CatalogoSpot.tsx`: :254, :369
- `src/pages/catalogo-spot/SpotFinancialTab.tsx`: :74
- `src/pages/configuracoes/ConfiguracoesCentroCusto.tsx`: :416, :419
- `src/pages/devolucoes/Devolucoes.tsx`: :155
- `src/pages/devolucoes/DevolucoesModals.tsx`: :276, :298, :529
- `src/pages/gerar-ordem/GerarOrdem.tsx`: :477, :614, :648
- `src/pages/historico/HistoricoCompras.tsx`: :453
- `src/pages/kanban/KanbanWorkflow.tsx`: :166
- `src/pages/recebimento/ReceivingFormView.tsx`: :121, :143
- `src/pages/recompra/RecompraInteligente.tsx`: :313, :316
- `src/pages/sourcing/AuctionRoom.tsx`: :134
- `src/pages/sourcing/RFxCreate.tsx`: :423, :576
- `src/pages/sourcing/RFxDetails.tsx`: :141

#### Só com tooltip (descreve, não nomeia)
- `src/components/compras/DraggableDashboard.tsx`: :110, :130, :164
- `src/features/layout/components/QuickActionsFAB.tsx`: :193

#### Só com title
- `src/components/compras/FilterFavoritesManager.tsx`: :202, :218
- `src/components/security/GeoWhitelistPanel.tsx`: :212
- `src/components/security/PasswordResetRequestsPanel.tsx`: :156
- `src/features/layout/components/GuidedBuyingAssistant.tsx`: :134
- `src/pages/admin/ERPConnections.tsx`: :422, :425
- `src/pages/estoque/GestaoEstoque.tsx`: :285, :299

#### Campo sem rótulo
- `src/components/accessibility/AdvancedAccessibility.tsx`: :139 (Slider), :164 (Slider), :179 (Slider), :333 (Switch)
- `src/components/auditoria/RlsCompliancePanel.tsx`: :106 (Input ph="Filtrar por tabela ou política...")
- `src/components/compras/AdvancedProcurementKPIs.tsx`: :179 (SelectTrigger)
- `src/components/compras/approval/ApprovalRuleModal.tsx`: :136 (SelectTrigger)
- `src/components/compras/BulkOperationsPreview.tsx`: :409 (SelectTrigger), :481 (Checkbox)
- `src/components/compras/ComparadorCotacoes.tsx`: :405 (Checkbox)
- `src/components/compras/contract/ContractItemsEditor.tsx`: :45 (Input ph="Nome do item"), :52 (Input ph="Unidade"), :59 (Input ph="Qtd"), :67 (Input ph="Preço Unit.")
- `src/components/compras/contract/ContractSLASection.tsx`: :111 (Switch)
- `src/components/compras/CostCenterPerformanceAnalysis.tsx`: :182 (Input ph="Filtrar centro de custo...")
- `src/components/compras/DemandPredictionPanel.tsx`: :210 (SelectTrigger), :223 (SelectTrigger)
- `src/components/compras/FiltrosAvancados.tsx`: :212 (Slider)
- `src/components/compras/KPITargetsConfig.tsx`: :102 (Switch), :154 (Slider), :182 (Slider)
- `src/components/compras/NovaSolicitacaoModal.tsx`: :667 (Textarea ph="Ex: Preciso de 50 camisetas brancas)
- `src/components/compras/PendingApprovalsList.tsx`: :446 (Input ph="Buscar por número, descrição ou solici), :449 (SelectTrigger), :461 (SelectTrigger)
- `src/components/compras/PriceComparator.tsx`: :654 (Checkbox), :677 (Checkbox)
- `src/components/compras/SLABySupplierAnalysis.tsx`: :194 (SelectTrigger)
- `src/components/compras/SLADistributionChart.tsx`: :203 (SelectTrigger)
- `src/components/compras/SolicitacaoCard.tsx`: :204 (Checkbox)
- `src/components/compras/SolicitacaoKanban.tsx`: :137 (Checkbox)
- `src/components/compras/SourcingHistoryConsole.tsx`: :387 (Input ph="Buscar itens, fornecedores, centros de)
- `src/components/compras/SupplierRankingPanel.tsx`: :214 (SelectTrigger)
- `src/components/compras/SupplierScorecard.tsx`: :70 (SelectTrigger), :82 (SelectTrigger)
- `src/components/compras/VisualComparadorCotacoes.tsx`: :328 (Checkbox)
- `src/components/pagamentos/PagamentoAdvancedFilters.tsx`: :81 (Input ph="Buscar por número, fornecedor ou NF...), :91 (SelectTrigger)
- `src/components/pedidos/OcorrenciasFornecedorPedido.tsx`: :78 (Textarea ph="Como foi resolvido com o fornecedor)
- `src/components/security/GeoAccessLogsPanel.tsx`: :77 (SelectTrigger)
- `src/components/security/GeoWhitelistPanel.tsx`: :134 (Switch)
- `src/components/security/LoginAttemptsPanel.tsx`: :74 (Input ph="Buscar por email ou IP...")
- `src/components/security/MFASettings.tsx`: :96 (InputOTP)
- `src/components/security/PermissionMatrix.tsx`: :187 (Checkbox)
- `src/components/security/SecurityLogsPanel.tsx`: :80 (Input ph="Buscar eventos..."), :88 (SelectTrigger), :101 (SelectTrigger)
- `src/components/settings/FeedbackSettingsPanel.tsx`: :77 (Slider)
- `src/components/ui/enhanced-search.tsx`: :231 (Input ph={placeholder})
- `src/features/layout/components/AdvancedSearch.tsx`: :229 (Input ph="Pesquisar solicitações, pedidos, forne)
- `src/features/layout/components/chat/ChatArea.tsx`: :296 (Textarea ph="Digite sua mensagem de negócio...")
- `src/features/layout/components/GuidedBuyingAssistant.tsx`: :138 (Input ph="Pergunte algo...")
- `src/features/layout/components/sla-settings/SupplierThresholdConfig.tsx`: :149 (Switch), :177 (Slider)
- `src/features/layout/components/SLASettingsPanel.tsx`: :198 (Switch), :217 (Slider)
- `src/features/layout/components/SupplierChat.tsx`: :283 (Input ph="Buscar contato...")
- `src/pages/acompanhamento/Acompanhamento.tsx`: :467 (Input ph="Pesquisar pedidos por ID, produto ou f)
- `src/pages/admin-telemetria/AdminTelemetria.tsx`: :280 (SelectTrigger), :284 (SelectTrigger)
- `src/pages/admin/ERPConnections.tsx`: :579 (Switch), :652 (Textarea ph={'{\n "field_mapping": {\n "supplier)
- `src/pages/admin/SSOConfig.tsx`: :167 (Switch), :201 (Input ph="empresa.com")
- `src/pages/aprovacoes/Aprovacoes.tsx`: :256 (SelectTrigger)
- `src/pages/auditoria/Auditoria.tsx`: :190 (Input ph="Buscar por descrição, usuário..."), :200 (SelectTrigger), :213 (SelectTrigger)
- `src/pages/buyer/BuyerPerformanceDashboard.tsx`: :160 (Switch), :165 (SelectTrigger), :180 (SelectTrigger), :195 (SelectTrigger)
- `src/pages/catalogo-spot/CatalogoSpot.tsx`: :309 (select)
- `src/pages/compliance/ComplianceDashboard.tsx`: :170 (SelectTrigger)
- `src/pages/configuracoes/ConfiguracoesCentroCusto.tsx`: :315 (Switch), :330 (Input ph="Buscar por nome ou código...")
- `src/pages/contratos/Contratos.tsx`: :185 (Input ph="Pesquisar por título ou fornecedor..."), :193 (SelectTrigger), :205 (SelectTrigger)
- `src/pages/cotacao/CotacoesComerciais.tsx`: :307 (Input ph="Buscar por produto, técnica, fornecedo)
- `src/pages/devolucoes/Devolucoes.tsx`: :98 (Input ph="Buscar devoluções..."), :101 (SelectTrigger)
- `src/pages/devolucoes/DevolucoesModals.tsx`: :254 (SelectTrigger), :263 (Input ph="Nome do item"), :268 (Input), :272 (Input)
- `src/pages/documentos/DocumentosFiscais.tsx`: :432 (Input ph="Buscar NF...")
- `src/pages/estoque/GestaoEstoque.tsx`: :196 (Input ph="Buscar SKU, nome do produto ou localiz)
- `src/pages/gerar-ordem/GerarOrdem.tsx`: :578 (Textarea ph="Adicione observações ou instruções ), :623 (Textarea ph="Clique em 'Gerar Mensagem Automátic)
- `src/pages/historico/HistoricoCompras.tsx`: :378 (Input ph="Buscar por produto, fornecedor, pedido), :388 (SelectTrigger)
- `src/pages/kanban/KanbanWorkflow.tsx`: :155 (SelectTrigger)
- `src/pages/licitacoes/Licitacoes.tsx`: :148 (Input ph="Buscar licitações..."), :151 (SelectTrigger)
- `src/pages/pagamentos/Pagamentos.tsx`: :257 (Checkbox), :276 (Checkbox)
- `src/pages/pedidos/Pedidos.tsx`: :404 (Checkbox), :446 (Checkbox)
- `src/pages/portal-fornecedor/PortalFornecedor.tsx`: :122 (Input ph="Buscar fornecedor por nome ou CNPJ...")
- `src/pages/qualificacao/QualificacaoFornecedores.tsx`: :177 (SelectTrigger)
- `src/pages/recebimento/RecebimentoOffline.tsx`: :685 (Input ph="Buscar pedido por número ou fornecedor)
- `src/pages/recebimento/ReceivingFormView.tsx`: :132 (Input), :181 (Input ph="Observação sobre este item...")
- `src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx`: :121 (SelectTrigger)
- `src/pages/relatorios/Relatorios.tsx`: :213 (SelectTrigger)
- `src/pages/sourcing/RFxDetails.tsx`: :598 (Input ph="Buscar por razão social...")
- `src/pages/sourcing/Sourcing.tsx`: :218 (Input ph="Buscar por número ou título...")

#### Campo com Label não associado
- `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx`: :318 (Input ph="Ou digite manualmente aqui...")
- `src/pages/admin/ERPConnections.tsx`: :566 (Input ph={editing ? "••••••••" : "senha / token )
- `src/pages/admin/PunchOutCatalogs.tsx`: :289 (Input ph="Segredo compartilhado do PunchOut")
- `src/pages/cotacao/CotacoesComerciais.tsx`: :203 (SelectTrigger), :224 (SelectTrigger)
- `src/pages/gerar-ordem/GerarOrdem.tsx`: :665 (Textarea ph="Clique em 'Gerar Mensagem Automátic)

#### Clique sem role, tabIndex e teclado
- `src/components/compras/EnhancedKpiCard.tsx`: :81 (Card falta:role+tabIndex+onKey)
- `src/components/compras/EnhancedPedidoTimeline.tsx`: :170 (motion.div falta:role+tabIndex+onKey)
- `src/components/compras/executive/ExecutiveMetricCard.tsx`: :58 (Card falta:role+tabIndex+onKey)
- `src/components/compras/executive/ExecutiveTablesRow.tsx`: :52 (motion.div falta:role+tabIndex+onKey), :131 (motion.div falta:role+tabIndex+onKey)
- `src/components/compras/PurchaseClimateWidget.tsx`: :222 (Card falta:role+tabIndex+onKey)
- `src/components/compras/SourcingHistoryConsole.tsx`: :440 (Badge falta:role+tabIndex+onKey)
- `src/components/compras/StrategicQuoteTable.tsx`: :125 (motion.div falta:role+tabIndex+onKey)
- `src/components/compras/SupplierRankingPanel.tsx`: :64 (motion.div falta:role+tabIndex+onKey)
- `src/components/mobile/SwipeableListItem.tsx`: :237 (motion.div falta:role+tabIndex+onKey)
- `src/components/ui/enhanced-search.tsx`: :441 (Badge falta:role+tabIndex+onKey)
- `src/pages/admin/DependencyHealth.tsx`: :1220 (TableRow falta:role+tabIndex+onKey)
- `src/pages/admin/WorkflowAdmin.tsx`: :788 (Badge falta:role+tabIndex+onKey)
- `src/pages/auditoria/Auditoria.tsx`: :278 (TableRow falta:role+tabIndex+onKey)
- `src/pages/contratos/Contratos.tsx`: :244 (TableRow falta:role+tabIndex+onKey)
- `src/pages/devolucoes/Devolucoes.tsx`: :142 (TableRow falta:role+tabIndex+onKey (tem botao de)
- `src/pages/fornecedores/Fornecedores.tsx`: :363 (motion.tr falta:role+tabIndex+onKey (tem botao d)
- `src/pages/historico/HistoricoSourcingTab.tsx`: :229 (TableRow falta:role+tabIndex+onKey)
- `src/pages/licitacoes/Licitacoes.tsx`: :180 (TableRow falta:role+tabIndex+onKey (tem botao de)
- `src/pages/pagamentos/Pagamentos.tsx`: :271 (TableRow falta:role+tabIndex+onKey)
- `src/pages/portal-fornecedor/PortalFornecedor.tsx`: :137 (Card falta:role+tabIndex+onKey)
- `src/pages/sourcing/Sourcing.tsx`: :108 (Card falta:role+tabIndex+onKey (tem botao dentro)

Modelo correto já no repositório: `src/pages/pedidos/Pedidos.tsx:428`.

#### Outline removido sem substituto
- `src/components/compras/executive/ExecutiveChartsRow.tsx`: :223 (Pie)
- `src/components/compras/SLADistributionChart.tsx`: :241 (Cell)
- `src/components/ui/chart.tsx`: :103 (div)
- `src/components/ui/command.tsx`: :45 (CommandPrimitive.Input)
- `src/components/ui/popover.tsx`: :15 (PopoverPrimitive.Content)
- `src/features/layout/components/ClearFiltersShortcutEditor.tsx`: :140 (div)
- `src/pages/admin/DeveloperDocs.tsx`: :324 (TabsContent)

#### button nativo sem classe de foco (inconsistência; contorno do navegador vale)
- `src/components/admin/DateFnsUsagePanel.tsx`: :85, :96
- `src/components/compras/ComparadorCotacoes.tsx`: :396
- `src/components/compras/DashboardInsights.tsx`: :156
- `src/components/compras/DeliveryCalendar.tsx`: :198
- `src/components/compras/executive/ExecutiveAIInsights.tsx`: :202
- `src/components/compras/FornecedorModal.tsx`: :272
- `src/components/compras/ProductionRoutingEngine.tsx`: :176
- `src/components/compras/RankingCotacoes.tsx`: :240
- `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx`: :154, :416, :574
- `src/components/compras/VisualComparadorCotacoes.tsx`: :315
- `src/components/filtros/SavedFiltersMenu.tsx`: :101
- `src/components/mobile/BottomNavigation.tsx`: :160, :228
- `src/components/mobile/SwipeableListItem.tsx`: :160, :188, :218, :225
- `src/components/onboarding/TourVisualComponents.tsx`: :81
- `src/components/ui/enhanced-search.tsx`: :301, :375, :407
- `src/components/ui/page-header-extras.tsx`: :271
- `src/components/ui/page-header.tsx`: :95
- `src/features/layout/components/AdvancedSearch.tsx`: :202, :240
- `src/features/layout/components/AppSidebar.tsx`: :476, :502
- `src/features/layout/components/QuickActionsFAB.tsx`: :142
- `src/features/layout/components/search/SearchEmptyState.tsx`: :38, :66, :92
- `src/features/layout/components/search/SearchResultsList.tsx`: :40, :69, :104
- `src/features/layout/components/SupplierChat.tsx`: :294
- `src/pages/acompanhamento/Acompanhamento.tsx`: :474
- `src/pages/admin/ERPConnections.tsx`: :403
- `src/pages/admin/HealthDashboard.tsx`: :731, :747
- `src/pages/auth/Auth.tsx`: :348
- `src/pages/cotacao/Cotacao.tsx`: :970, :1000
- `src/pages/cotacao/CotacoesComerciais.tsx`: :375
- `src/pages/devolucoes/DevolucoesModals.tsx`: :298, :529
- `src/pages/legal/Legal.tsx`: :107, :115
- `src/pages/NotFound.tsx`: :53
- `src/pages/pedidos/Pedidos.tsx`: :406, :414
- `src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx`: :287
- `src/pages/sourcing/RFxDetails.tsx`: :616, :700
- `src/vendor/promo-tarefas/components/tasks/agenda/TasksAgendaMode.tsx`: :83, :116
- `src/vendor/promo-tarefas/components/tasks/board/BoardColumn.tsx`: :132, :143, :283
- `src/vendor/promo-tarefas/components/tasks/board/MoveToMenu.tsx`: :84
- `src/vendor/promo-tarefas/components/tasks/board/TasksBoardMode.tsx`: :300, :326, :355, :439, :454
- `src/vendor/promo-tarefas/components/tasks/exemplo/TarefasExemplo.tsx`: :191, :192
- `src/vendor/promo-tarefas/components/tasks/list/taskRowCells.tsx`: :173, :185, :193
- `src/vendor/promo-tarefas/components/tasks/list/TasksListMode.tsx`: :112, :124, :160
- `src/vendor/promo-tarefas/components/tasks/robos/RobosTarefaView.tsx`: :223
- `src/vendor/promo-tarefas/components/tasks/shared/ContactChip.tsx`: :36
- `src/vendor/promo-tarefas/components/tasks/shared/ContactCombobox.tsx`: :185
- `src/vendor/promo-tarefas/components/tasks/shared/ModeSwitcher.tsx`: :43
- `src/vendor/promo-tarefas/components/tasks/shared/new-task/PrazoField.tsx`: :104
- `src/vendor/promo-tarefas/components/tasks/shared/new-task/RemindField.tsx`: :110
- `src/vendor/promo-tarefas/components/tasks/shared/QuickAdd.tsx`: :200, :201, :202, :207, :237, :245, :256, :257, :258, :284, :302, :313, :368, :382
- `src/vendor/promo-tarefas/components/tasks/shared/RemindChip.tsx`: :42
- `src/vendor/promo-tarefas/components/tasks/shared/WorkItemCard.tsx`: :77
- `src/vendor/promo-tarefas/components/tasks/shared/WorkItemSheet.tsx`: :665
- `src/vendor/promo-tarefas/components/tasks/TasksModule.tsx`: :435

#### Títulos

| Verificação | Resultado |
|---|---|
| Rota sem h1 | 1: `/relatorios/negociacoes` (primeiro título é h3, src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx:232) |
| h1 em dobro ao mesmo tempo | `/admin/docs`: src/pages/admin/DeveloperDocs.tsx:283 e o h1 do markdown :347 (se o documento abrir com título de nível 1). Demais rotas: nada encontrado |
| Vários h1 em ramos ou componentes exclusivos (aceitável) | Auth :557 / AuthBranding :30, Cotacao :453/:929, BuyerPerformance :119/:149, DependencyHealth :394/:405/:433, SSOConfig :84/:144, ScimProvisioningLog :73/:84, PortalFornecedor :114/:174 |
| Página que pula de h1 para h3 ou h4 | 32 de 61 arquivos de página, na ordem do fonte |
| Causa principal | `CardTitle` é h3 fixo (src/components/ui/card.tsx:22), 198 usos |

Saltos: Solicitacoes:589 (h4), Acompanhamento:431, Relatorios:273, ComplianceDashboard:275, Seguranca:236, CatalogoSpot:189, CatalogoXbz:83, QualificacaoFornecedores:240, Orcamentos:224, NegociacaoIA:271, KanbanWorkflow:178, DocumentosFiscais:399, RecompraInteligente:268, Devolucoes:171, RFxDetails:176, AuctionRoom:215, AdminTelemetria:191, DependencyHealth:505, Usuarios:160, MeuPerfil:84, SSOConfig:163, ScimProvisioningLog:97, PunchOutCatalogs:197, ERPConnections:343, FiscalDashboard:105, SourcingPipeline:116, WorkflowAdmin:398, DeveloperDocs:332, HealthDashboard:439, AlertDetail:256, CambioCotacoes:190, PortalFornecedor:145.

#### Movimento reduzido
Coberto. `MotionConfig reducedMotion` em src/components/accessibility/AdvancedAccessibility.tsx:95 envolve o app; CSS global em src/styles/utilities.css:154-161 e src/styles/animations.css:397. Opacidade ainda anima. Animação fora disso: nada encontrado.

#### Alvos pequenos
**16px**
- `src/pages/admin/SSOConfig.tsx`: :218
- `src/pages/devolucoes/DevolucoesModals.tsx`: :298, :529

**20px**
- `src/components/compras/executive/ExecutiveFiltersBar.tsx`: :137, :150
- `src/vendor/promo-tarefas/components/tasks/shared/ContactCombobox.tsx`: :185

**24px**
- `src/components/compras/DraggableDashboard.tsx`: :110, :130, :164
- `src/components/compras/KanbanBoard.tsx`: :274
- `src/components/compras/SavingsGoalPanel.tsx`: :179
- `src/components/compras/SolicitacaoAnexos.tsx`: :107
- `src/components/compras/UrgentItemsList.tsx`: :107, :116
- `src/components/pagamentos/PagamentoDetailModal.tsx`: :287
- `src/components/pwa/PWAInstallPrompt.tsx`: :85
- `src/components/ui/enhanced-search.tsx`: :262
- `src/features/layout/components/RealNotificationCenter.tsx`: :107, :140, :149
- `src/features/layout/components/search/SearchEmptyState.tsx`: :32
- `src/pages/admin/ScanRunsSlaCard.tsx`: :248
- `src/pages/kanban/KanbanWorkflow.tsx`: :214
- `src/vendor/promo-tarefas/components/tasks/board/MoveToMenu.tsx`: :84
- `src/vendor/promo-tarefas/components/tasks/shared/WorkItemCard.tsx`: :122

**28px**
- `src/components/compras/ActiveSourcingWidget.tsx`: :63
- `src/components/compras/BulkPlanningConsole.tsx`: :346
- `src/components/compras/EnhancedPedidoTimeline.tsx`: :294
- `src/components/compras/SolicitacaoAnexos.tsx`: :55
- `src/components/compras/SolicitacaoCard.tsx`: :303
- `src/components/compras/SourcingHistoryConsole.tsx`: :418, :428, :454
- `src/components/filtros/SavedFiltersMenu.tsx`: :113, :123
- `src/features/layout/components/AppSidebar.tsx`: :429
- `src/features/layout/components/chat/ChatArea.tsx`: :318
- `src/features/layout/components/ClearFiltersShortcutEditor.tsx`: :113, :124, :153
- `src/features/layout/components/GuidedBuyingAssistant.tsx`: :69, :72, :94
- `src/features/layout/components/RealNotificationCenter.tsx`: :238, :248
- `src/pages/admin/AlertDetail.tsx`: :64
- `src/pages/admin/AlertSubscriptionsPanel.tsx`: :302, :314, :324
- `src/pages/catalogo-spot/CatalogoSpot.tsx`: :226, :237
- `src/pages/historico/HistoricoSourcingTab.tsx`: :210
- `src/pages/pagamentos/TrilhaFinanceiraPanel.tsx`: :194
- `src/pages/recompra/RecompraInteligente.tsx`: :313, :316
- `src/vendor/promo-tarefas/components/tasks/shared/QuickAdd.tsx`: :368

**h-auto p-0**
- `src/components/compras/ActiveSourcingWidget.tsx`: :72
- `src/components/compras/SupplierIntelligenceConsole.tsx`: :310
- `src/components/ui/illustrated-empty-state.tsx`: :346

#### Diálogos
**Dialog sem Title**
- `src/components/ui/command.tsx`: :29
- `src/features/layout/components/SupplierChat.tsx`: :271
- `src/pages/acompanhamento/Acompanhamento.tsx`: :591

**Dialog sem Description**
- `src/components/compras/DeliveryCalendar.tsx`: :275
- `src/components/compras/PenaltyEscalationConfigPanel.tsx`: :171
- `src/components/compras/PendingApprovalsList.tsx`: :643
- `src/components/compras/SupplierBonificationsPanel.tsx`: :264
- `src/components/security/BlockedCountriesPanel.tsx`: :177
- `src/components/security/BlockedIPsPanel.tsx`: :185
- `src/components/security/GeoWhitelistPanel.tsx`: :248
- `src/components/security/IPWhitelistPanel.tsx`: :131
- `src/components/security/PasswordResetRequestsPanel.tsx`: :306
- `src/pages/acompanhamento/Acompanhamento.tsx`: :591, :737
- `src/pages/catalogo-produtos/CatalogoProdutos.tsx`: :379
- `src/pages/configuracoes/ConfiguracoesCentroCusto.tsx`: :251
- `src/pages/estoque/GestaoEstoque.tsx`: :320, :365, :426, :497
- `src/pages/orcamentos/Orcamentos.tsx`: :139, :355
- `src/pages/sourcing/QuestionarioRFxTab.tsx`: :169

**Sheet sem Title**
- `src/vendor/promo-tarefas/components/tasks/shared/WorkItemSheet.tsx`: :202

**Sheet sem Description**
- `src/components/accessibility/AdvancedAccessibility.tsx`: :293
- `src/components/compras/FiltrosAvancados.tsx`: :150
- `src/vendor/promo-tarefas/components/tasks/shared/WorkItemSheet.tsx`: :202

**Drawer sem Description**
- `src/components/mobile/BottomNavigation.tsx`: :154

#### Inglês
| Onde | Texto |
|---|---|
| src/components/ui/dialog.tsx:56, src/components/ui/sheet.tsx:62 | "Close", herdado por todo Dialog e Sheet |
| src/components/ui/breadcrumb.tsx:77, :12 | "More", aria-label "breadcrumb" |
| src/features/layout/components/Breadcrumbs.tsx:89 | "Toggle menu" |
| src/features/layout/components/LanguageSwitcher.tsx:26 | "Toggle language" |
| src/components/compras/FilterFavoritesManager.tsx:218, :178, :183 | "Remove preset"; visíveis: "Save your frequently used filters", "Saved Presets" |
| src/pages/cotacao/Cotacao.tsx:605 | Visível: "Awaiting offers for competitive analysis" |
| src/components/compras/executive/ExecutiveFiltersBar.tsx:48 | Visível: "Filter Engine" |

Leitor de tela conferido por inteiro; texto visível só por busca de palavras comuns, pode haver mais.

### (d) Navegação

| Tema | Situação |
|---|---|
| Item ativo, menu lateral | OK, `aria-current` (src/features/layout/components/AppSidebar.tsx:228) |
| Item ativo, barra inferior | Só visual; FALTA `aria-current` (src/components/mobile/BottomNavigation.tsx:226-261) |
| Migalhas | Duas implementações: src/components/navigation/ModernBreadcrumbs.tsx (só lg) e src/features/layout/components/Breadcrumbs.tsx (só abaixo de md). Entre md e lg, nenhuma |
| Migalha "Admin" | Leva a `/admin` (src/components/navigation/ModernBreadcrumbs.tsx:31, :47), rota que não existe em src/routes/AppRoutes.tsx:168-183: cai no 404 em toda tela `/admin/*` |
| Rótulo de registro | `setBreadcrumbLabel` existe (src/hooks/useNavigation.tsx:21) e nenhuma tela o chama |
| Voltar | `navigate(-1)` (src/components/navigation/SmartBackButton.tsx:133). A busca por `aria-label="Close"` (:126) nunca casa com src/components/ui/dialog.tsx:56 |

**Abas fora da URL: 18 páginas de 18.** Pagamentos:212, SupplierPerformance:48, GerarOrdem:593, Relatorios:230, Aprovacoes:165, HistoricoCompras:467, ComplianceDashboard:138, Seguranca:137, CatalogoSpot:154, CatalogoXbz:112, QualificacaoFornecedores:212, Devolucoes:86, Sourcing:227, RFxDetails:162, AdminTelemetria:242, WorkflowAdmin:444, DeveloperDocs:299, PortalFornecedor:266. (`grep -rn '<Tabs ' src/pages --include=*.tsx`; PedidoDetailsDialog:461 é diálogo.)

**Filtros e a URL.** Nenhuma lista grava filtro na URL: o único `setSearchParams` do app apaga o `id` do pedido (src/pages/pedidos/Pedidos.tsx:220).

| Situação | Telas |
|---|---|
| Só lê valor inicial da URL | Fornecedores:72, HistoricoCompras:60, Contratos:67, Solicitacoes:234 |
| Guarda por usuário (`useAccountFilters`), sem URL | Solicitacoes:96, HistoricoCompras:115, Acompanhamento:85, ComprasDashboard:109 |
| Só `useState`, perde ao sair | Pedidos:58-62, Pagamentos:48, Devolucoes:26-27, Licitacoes:30-31, GestaoEstoque:42-48, CatalogoProdutos:45-51, Auditoria:34-39, Sourcing:24-25, Cotacao:875, CotacoesComerciais:77, KanbanWorkflow:38, RecebimentoOffline:102, DocumentosFiscais:41, ConfiguracoesCentroCusto:80, PortalFornecedor:43, Usuarios:38-39, HealthDashboard:313-315, CambioCotacoes:46-47, ScimProvisioningLog:54, AdminTelemetria:68-69, Relatorios:62, RelatorioNegociacoes:87, BuyerPerformanceDashboard:68, Aprovacoes:39 |

**Voltar que perde o filtro** (lista abre detalhe em outra rota ou parâmetro; inferido do código, não testado): Sourcing:24-25 ao abrir `/sourcing/:id` (:108); Cotacao:875 ao abrir `/cotacao?id=` (:973); HealthDashboard:313-315 ao abrir o alerta (:812, `<a href>` que recarrega o app inteiro).

---

## Anexo B — Componentes em detalhe

### B.1 Botão e ajustes feitos à mão

#### 4.1 Base x sobrescrita

| Componente | Usos próprios | Com override visual | Altura h-* | Raio | Fundo bg-* | Cor texto | Tamanho texto | Padding | Outros |
|---|---|---|---|---|---|---|---|---|---|
| Button (`src/components/ui/button.tsx:8`) | 781 (vendor 58) | 282 (36%) | 204 (26%) | 101 (13%) | 130 (17%) | 136 (17%) | 121 (15%) | 69 (9%) | `uppercase` 69 (redundante com a base), peso 102, tracking 65, sombra 35 |
| EliteButton (`src/components/atoms/EliteButton.tsx:19`) | 43 | 34 (79%) | 33 | — | — | — | — | — | h-11 11, h-12 10, h-10 5, h-14 3, h-9 3, h-16 1 (`src/pages/cotacao/Cotacao.tsx:678`) |
| Card (`src/components/ui/card.tsx:6`) | 590 | 367 (62%) | 24 | 78 (13%) | 163 (28%), 36 fundos | 16 (3%) | 11 (2%) | 269 (46%) | borda 215, sombra 73 |
| CardHeader (`src/components/ui/card.tsx:15`) | 203 | 88 (43%) | 0 | 0 | 7 | — | — | 82 (40%) | base `p-8` = 32px |
| CardContent (`src/components/ui/card.tsx:35`) | 308 | 133 (43%) | 5 | 0 | 1 | 8 | 14 | 119 (39%) | p-4 27, p-0 20, p-6 8 |
| CardTitle (`src/components/ui/card.tsx:22`) | 198 | 128 (65%) | 0 | 0 | 0 | 29 | 127 (64%) | 0 | lg 44, sm 43, base 23, xs 8, xl 8; os 71 restantes ficam em 24px caixa alta |
| Input (`src/components/ui/input.tsx:11`) | 236 (vendor 36) | 58 (25%) | 26 (11%) | 12 (todos `rounded-xl`) | 16 | 8 | 12 | 38 (16%) | h-12 10 (redundante), h-8 8, h-10 4, h-9 3, h-11 1 |
| SelectTrigger (`src/components/ui/select.tsx:20`) | 153 | — | 22 | 19 | 32 | — | — | — | h-12 14, h-11 4, h-10 2, h-9 2 |
| Badge (`src/components/ui/badge.tsx:7`) | 572/206 arq | 352 (62%) | 35 | — | 128 (50 fundos) | 171 | 262 (46%) | 107 | 10px 112, 12px 69, 9px 49, 8px 23 |

#### 4.2 Botão: altura final (prop `size` + override) · 12 alturas

| Altura | Qtd | % | Exemplo do override | → alvo |
|---|---|---|---|---|
| h-11 (44px) | 339 | 43% | base, `src/components/ui/button.tsx:20` | 40px |
| h-9 (36px) | 282 | 36% | base sm, `src/components/ui/button.tsx:21` | 36px |
| h-8 (32px) | 47 | 6% | `src/components/accessibility/AdvancedAccessibility.tsx:131` | 32px |
| h-7 (28px) | 30 | 4% | `src/components/compras/ActiveSourcingWidget.tsx:63` | 32px |
| h-10 (40px) | 27 | 3% | `src/components/compras/AISupplierSuggestion.tsx:174` | 40px |
| h-12 (48px) | 23 | 3% | `src/components/compras/FilterFavoritesManager.tsx:133` | 40px |
| h-6 (24px) | 17 | 2% | `src/components/compras/DraggableDashboard.tsx:110` | 32px |
| h-auto | 7 | 1% | `src/components/compras/ActiveSourcingWidget.tsx:72` | 36px |
| h-14 (56px) | 5 | 1% | `src/components/pwa/PWAInstallPrompt.tsx:136`; base lg, `src/components/ui/button.tsx:22` | 40px |
| h-5 (20px) | 2 | 0% | `src/components/compras/executive/ExecutiveFiltersBar.tsx:137` | 32px |
| h-16 (64px) | 1 | 0% | `src/features/layout/components/QuickActionsFAB.tsx:193` | flutuante: 56px |
| h-4 (16px) | 1 | 0% | `src/pages/admin/SSOConfig.tsx:218` | 32px |

Contradição `size` x classe: `sm`+h-8 25 · `icon`+h-8 21 · padrão+h-12 19 · `sm`+h-7 17 · `sm`+h-10 15 · `icon`+h-9 14 · `icon`+h-7 13. Já existe `size="icon"` de 44px; o que falta é `icon-sm` (32px). `[&_svg]:size-4` na base (`src/components/ui/button.tsx:8`) força 16px em todo ícone dentro do botão: `w-5 h-5` escrito em `src/features/layout/components/MainLayout.tsx:152` não tem efeito.

#### 4.3 Botão: raio, fundo e texto

| Dimensão | Distribuição |
|---|---|
| Raio final | `xl` 422 (54%) · `lg` 322 (41%, vem do `size="sm"`) · `full` 19 · `2xl` 17 · `[2rem]` 1 (`src/features/layout/components/QuickActionsFAB.tsx:193`) |
| Raio por override (101) | `xl` 55 (redundante no tamanho padrão) · `full` 19 · `2xl` 14 · `lg` 12 · `[2rem]` 1 |
| Fundo por override (23 valores) | `bg-gradient-to-r` 12 (`src/components/compras/FilterFavoritesManager.tsx:136`) · `bg-violet-600` 9 (`src/components/compras/BulkPlanningConsole.tsx:230`), igual a `variant="secondary"`, que só tem 2 usos · `bg-primary` 9 (`src/components/compras/SourcingHistoryConsole.tsx:302`) · `bg-white/[0.02]` 7 (`src/components/compras/BulkOperationsPreview.tsx:316`) · `bg-success` 3 (`src/components/compras/PendingApprovalsList.tsx:595`) |
| Tamanho de texto (121) | 10px 69 (`src/components/compras/AISupplierSuggestion.tsx:174`) · 12px 28 · 14px 9 · 9px 8 (`src/components/compras/BulkPlanningConsole.tsx:274`) · 11px 3 · 16px 2 · 8px 1 (`src/components/compras/BulkPlanningConsole.tsx:346`) · 18px 1 |
| Cor de texto | `text-destructive` 27 e `text-muted-foreground` 27: faltam as variantes "perigo discreto" e "neutro" |
| Variante | outline 302 · ghost 255 · padrão 159 · destructive 22 · link 5 · secondary 2 |

#### 4.4 Botões feitos à mão (60, fora de `src/components/ui/button.tsx`; vendor +59)

| Local | Tag | Altura/padding | Raio | Texto |
|---|---|---|---|---|
| `src/components/admin/DateFnsUsagePanel.tsx:85` | button | — | — | — |
| `src/components/admin/DateFnsUsagePanel.tsx:96` | button | — | — | — |
| `src/components/animations/MotionComponents.tsx:43` | motion.button | — | — | — |
| `src/components/atoms/EliteButton.tsx:27` | motion.button | — | — | — |
| `src/components/compras/ComparadorCotacoes.tsx:396` | button | px-3 py-2 | rounded-lg | — |
| `src/components/compras/DashboardInsights.tsx:156` | button | px-3 py-1 | rounded-md | text-xs |
| `src/components/compras/DeliveryCalendar.tsx:128` | button | — | rounded-lg | text-sm |
| `src/components/compras/DeliveryCalendar.tsx:198` | button | p-3 | rounded-lg | — |
| `src/components/compras/FornecedorModal.tsx:272` | button | — | — | — |
| `src/components/compras/ProductionRoutingEngine.tsx:176` | button | px-4 py-2 | rounded-xl | text-[9px] |
| `src/components/compras/RankingCotacoes.tsx:240` | button | px-5 py-2 | rounded-bl-[1.5rem] | text-[10px] |
| `src/components/compras/VisualComparadorCotacoes.tsx:315` | motion.button | p-3 | rounded-lg | — |
| `src/components/compras/executive/ExecutiveAIInsights.tsx:202` | button | — | — | text-[11px] |
| `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:154` | button | py-3 px-4 | rounded-xl | text-[10px] |
| `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:416` | button | p-4 | rounded-2xl | — |
| `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:574` | button | — | — | — |
| `src/components/filtros/SavedFiltersMenu.tsx:101` | button | px-2 py-1.5 | rounded | text-sm |
| `src/components/mobile/BottomNavigation.tsx:160` | motion.button | p-4 | rounded-xl | — |
| `src/components/mobile/BottomNavigation.tsx:228` | motion.button | px-2 py-1.5 | rounded-xl | — |
| `src/components/mobile/SwipeableListItem.tsx:160` | motion.button | px-4 | — | — |
| `src/components/mobile/SwipeableListItem.tsx:188` | motion.button | px-4 | — | — |
| `src/components/mobile/SwipeableListItem.tsx:218` | motion.button | h-10 | rounded-full | — |
| `src/components/mobile/SwipeableListItem.tsx:225` | motion.button | h-10 | rounded-full | — |
| `src/components/onboarding/TourVisualComponents.tsx:81` | motion.button | h-2 | rounded-full | — |
| `src/components/ui/enhanced-search.tsx:301` | motion.button | px-3 py-2.5 | rounded-lg | — |
| `src/components/ui/enhanced-search.tsx:375` | motion.button | px-3 py-2 | rounded-lg | text-sm |
| `src/components/ui/enhanced-search.tsx:407` | motion.button | px-3 py-2 | rounded-lg | text-sm |
| `src/components/ui/indicators/MiscIndicators.tsx:44` | motion.button | — | rounded | — |
| `src/components/ui/page-header-extras.tsx:271` | motion.button | px-3 py-1.5 | rounded-lg | text-sm |
| `src/components/ui/page-header.tsx:95` | motion.button | h-10 | rounded-lg | — |
| `src/features/layout/components/AdvancedSearch.tsx:202` | button | px-4 py-2.5 | rounded-2xl | text-sm |
| `src/features/layout/components/AdvancedSearch.tsx:240` | button | px-3 py-1.5 | rounded-lg | text-sm |
| `src/features/layout/components/AppSidebar.tsx:476` | button | px-3 py-2 | rounded-xl | text-[13px] |
| `src/features/layout/components/AppSidebar.tsx:502` | button | p-2 | rounded-xl | — |
| `src/features/layout/components/QuickActionsFAB.tsx:142` | motion.button | p-3 | rounded-2xl | — |
| `src/features/layout/components/SupplierChat.tsx:294` | button | p-3 | — | — |
| `src/features/layout/components/search/SearchEmptyState.tsx:38` | motion.button | px-3 py-2 | rounded-lg | — |
| `src/features/layout/components/search/SearchEmptyState.tsx:66` | button | p-3 | rounded-xl | — |
| `src/features/layout/components/search/SearchEmptyState.tsx:92` | button | px-3 py-2 | rounded-lg | — |
| `src/features/layout/components/search/SearchResultsList.tsx:40` | button | p-3 | rounded-xl | — |
| `src/features/layout/components/search/SearchResultsList.tsx:69` | motion.button | p-3 | rounded-xl | — |
| `src/features/layout/components/search/SearchResultsList.tsx:104` | motion.button | px-3 py-2.5 | rounded-lg | — |
| `src/pages/NotFound.tsx:53` | button | h-14 px-8 | rounded-2xl | text-xs |
| `src/pages/acompanhamento/Acompanhamento.tsx:474` | button | — | — | — |
| `src/pages/admin/ERPConnections.tsx:403` | button | — | — | — |
| `src/pages/admin/HealthDashboard.tsx:731` | button | px-2 py-0.5 | rounded-full | text-xs |
| `src/pages/admin/HealthDashboard.tsx:747` | button | px-2 py-0.5 | rounded-md | text-xs |
| `src/pages/auth/Auth.tsx:348` | button | — | — | text-xs |
| `src/pages/cotacao/Cotacao.tsx:970` | button | p-4 | rounded-2xl | — |
| `src/pages/cotacao/Cotacao.tsx:1000` | button | p-4 | rounded-2xl | — |
| `src/pages/cotacao/CotacoesComerciais.tsx:375` | button | — | — | — |
| `src/pages/devolucoes/DevolucoesModals.tsx:298` | button | h-4 | rounded-full | — |
| `src/pages/devolucoes/DevolucoesModals.tsx:529` | button | h-4 | rounded-full | — |
| `src/pages/legal/Legal.tsx:107` | button | — | — | — |
| `src/pages/legal/Legal.tsx:115` | button | — | — | — |
| `src/pages/pedidos/Pedidos.tsx:406` | button | — | — | — |
| `src/pages/pedidos/Pedidos.tsx:414` | button | — | — | — |
| `src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx:287` | button | p-3 | rounded-lg | — |
| `src/pages/sourcing/RFxDetails.tsx:616` | button | p-3 | rounded-lg | — |
| `src/pages/sourcing/RFxDetails.tsx:700` | button | p-3 | rounded-lg | — |

`role="button"` em `div`/`Card`/`Badge`/`tr`: 16, p.ex. `src/components/compras/UrgentItemsList.tsx:134`, `src/components/compras/SupplierScorecard.tsx:128`, `src/pages/pedidos/Pedidos.tsx:428`, `src/pages/catalogo-spot/SpotCatalogTab.tsx:127`, `src/components/pedidos/PedidoMobileCard.tsx:137`. Botões de fechar com área ≤16px: `src/pages/devolucoes/DevolucoesModals.tsx:298`, `src/pages/devolucoes/DevolucoesModals.tsx:529`, `src/components/compras/FornecedorModal.tsx:272`.

### B.2 Campos, tabelas e janelas fora do padrão

#### 5.1 `<select>`, `<input>`, `<textarea>` nativos fora de `src/components/ui` (18; vendor: select 17, input 6)

| Local | Tag | Tipo | Altura/padding | Raio |
|---|---|---|---|---|
| `src/components/compras/ContractDetailsModal.tsx:466` | input | "file" | — | — |
| `src/components/compras/NovaSolicitacaoModal.tsx:596` | input | — | px-4 py-3 | rounded-xl |
| `src/components/compras/TransmissaoCotacaoDialog.tsx:204` | input | "checkbox" | — | — |
| `src/components/compras/contract/ContractPenaltiesTab.tsx:276` | select | — | h-10 px-3 py-2 | rounded-md |
| `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:560` | input | "file" | — | — |
| `src/features/layout/components/sla-settings/SupplierThresholdConfig.tsx:159` | input | "checkbox" | — | rounded |
| `src/pages/catalogo-spot/CatalogoSpot.tsx:309` | select | — | h-9 px-3 | rounded-md |
| `src/pages/devolucoes/DevolucaoAceiteSection.tsx:109` | select | — | h-10 px-3 py-2 | rounded-md |
| `src/pages/devolucoes/DevolucoesModals.tsx:285` | input | "file" | — | — |
| `src/pages/devolucoes/DevolucoesModals.tsx:428` | input | "file" | — | — |
| `src/pages/documentos/DocumentosFiscais.tsx:404` | input | "file" | — | — |
| `src/pages/documentos/DocumentosFiscais.tsx:410` | input | "file" | — | — |
| `src/pages/estoque/GestaoEstoque.tsx:327` | select | — | h-10 px-3 py-2 | rounded-md |
| `src/pages/estoque/GestaoEstoque.tsx:504` | select | — | h-10 px-3 py-2 | rounded-md |
| `src/pages/licitacoes/Licitacoes.tsx:237` | input | "checkbox" | h-4 | — |
| `src/pages/pedidos/PedidoDetailsDialog.tsx:743` | input | "date" | h-8 px-2 | rounded-lg |
| `src/pages/recebimento/ReceivingFormView.tsx:234` | select | — | h-9 px-3 | rounded-md |
| `src/pages/recebimento/ReceivingFormView.tsx:255` | select | — | h-9 px-3 | rounded-md |

#### 5.2 `<table>` cru (18)

| Local | Classe |
|---|---|
| `src/components/compras/ComparadorCotacoes.tsx:505` | `w-full` |
| `src/components/compras/RiskHeatMap.tsx:172` | `w-full` |
| `src/components/compras/SourcingHistoryConsole.tsx:895` | `w-full text-left border-collapse` |
| `src/components/compras/visual-comparador/ComparadorCharts.tsx:230` | `w-full` |
| `src/pages/admin/AlertDetail.tsx:113` | `w-full text-xs` |
| `src/pages/admin/AlertSubscriptionsPanel.tsx:260` | `w-full text-sm` |
| `src/pages/admin/DeveloperDocs.tsx:361` | `w-full text-left text-sm border-collapse` |
| `src/pages/admin/HealthDashboard.tsx:521` | `w-full text-sm` |
| `src/pages/admin/HealthDashboard.tsx:570` | `w-full text-sm` |
| `src/pages/admin/HealthDashboard.tsx:615` | `w-full text-sm` |
| `src/pages/admin/HealthDashboard.tsx:660` | `w-full text-sm` |
| `src/pages/admin/HealthDashboard.tsx:781` | `w-full text-sm` |
| `src/pages/admin/ScanRunsSlaCard.tsx:104` | `w-full text-xs` |
| `src/pages/admin/ScanRunsSlaCard.tsx:229` | `w-full text-sm` |
| `src/pages/admin-telemetria/AdminTelemetria.tsx:305` | `w-full text-sm` |
| `src/pages/buyer/BuyerPerformanceDashboard.tsx:449` | `w-full` |
| `src/pages/relatorios/RelatoriosCharts.tsx:257` | `w-full` |
| `src/pages/sourcing/RFxDetails.tsx:345` | `w-full text-sm` |

Dentro de `Table`: `TableHead` com tamanho próprio 84/525, `TableCell` 152/581. Base: cabeçalho 48px (`src/components/ui/table.tsx:49`), célula `p-4` (`src/components/ui/table.tsx:60`).

#### 5.3 Camadas `fixed`/modais fora de Dialog/Sheet/AlertDialog

| Camada | Local | z | Destino |
|---|---|---|---|
| Menu lateral no celular (véu + painel `w-72`) | `src/features/layout/components/MainLayout.tsx:116`, `src/features/layout/components/MainLayout.tsx:126` | 30/40 | `Sheet side="left"` |
| Tour (véu + cartão) | `src/components/onboarding/OnboardingTour.tsx:206`, `src/components/onboarding/OnboardingTour.tsx:224`, `src/components/onboarding/TourVisualComponents.tsx:25` | 9998–10001 | manter, `z-tour` |
| Convite de instalar app | `src/components/pwa/PWAInstallPrompt.tsx:99` | 2000 | manter, `z-toast` |
| Assistente de compra | `src/features/layout/components/GuidedBuyingAssistant.tsx:50` | 50 | `Sheet` ou `z-float` |
| Chat do fornecedor | `src/features/layout/components/SupplierChat.tsx:258` | 50 | `Sheet` ou `z-float` |
| Ações rápidas (véu z-40 dentro de contêiner z-50) | `src/features/layout/components/QuickActionsFAB.tsx:118` | 50 | `DropdownMenu` |
| Barra de ações em massa | `src/components/compras/EnhancedBulkActionsBar.tsx:108` | 50 | manter, `z-float` |
| Barra inferior do RFx | `src/pages/sourcing/RFxCreate.tsx:771` | — | `sticky` no formulário |
| Navegação inferior | `src/components/mobile/BottomNavigation.tsx:110` | 40 | manter, `z-nav` |
| Voltar ao topo | `src/components/navigation/BackToTop.tsx:36` | — | manter, `z-float` |
| Aviso offline | `src/features/layout/components/OfflineIndicator.tsx:16` | — | manter, `z-toast` |
| Comemoração | `src/components/ui/celebration.tsx:83` | 100 | manter, `z-toast` |
| Acessibilidade (gatilho) | `src/components/accessibility/AdvancedAccessibility.tsx:284` | — | manter, `z-float` |
| Desfazer | `src/components/ui/undo-toast.tsx:267` | — | remover (sem produtor) |

Sete dessas camadas são montadas juntas no layout (`src/features/layout/components/MainLayout.tsx:216-223`): navegação inferior, FAB, voltar ao topo, chat, assistente, desfazer, offline. Sobreposição na tela: NÃO VERIFICADO VISUALMENTE.

### B.3 Cartões de número

Dos 10 componentes, 6 são trocados pelo indicador único na etapa E071; os demais mudam junto com a tela em que aparecem ou continuam por mostrar outra coisa (comparação entre dois compradores).

Critério: `Card`/`div` com moldura contendo número em `text-lg` ou maior com peso ≥600 e rótulo curto. 178 cartões em 63 arquivos. É heurística: serve para tamanho do problema, não para lista de troca automática.

#### 6.1 Implementações nomeadas

| Componente | Local | Usos | Moldura | Número | Ícone |
|---|---|---|---|---|---|
| ExecutiveMetricCard | `src/components/compras/executive/ExecutiveMetricCard.tsx:31` | 21 (5 arq) | `p-8` raio 40, sobe 8px no hover | text-3xl black | caixa 48px |
| EnhancedKpiCard | `src/components/compras/EnhancedKpiCard.tsx:33` | 10 (2 arq) | `p-6` raio 32, sobe 4px no hover | text-3xl black | caixa 48px |
| StatCard | `src/features/aprovacoes/components/ApprovalStats.tsx:54` | 4 | `p-4` raio 40 (base) | text-2xl bold | caixa 36px |
| ComparisonMetricCard | `src/pages/buyer/BuyerComparisonView.tsx:17` | 4 | `p-4` raio 40 (base) | text-xl bold | 16px |
| KPICards | `src/pages/relatorios/RelatoriosCharts.tsx:77` | 1 (4 cartões) | `p-6` raio 32 | text-2xl black | caixa 48px |
| Metrica (a) | `src/pages/admin/DbHealthPanel.tsx:35` | 8 | `p-3` raio 12 | text-xl bold | — |
| Metrica (b), cópia da (a) | `src/pages/admin/HistoricoSaudeBancoPanel.tsx:70` | 3 | `p-3` raio 12 | text-xl bold | — |
| AdvancedProcurementKPIs | `src/components/compras/AdvancedProcurementKPIs.tsx:82` | 1 | `p-5` raio 40 (base) | text-3xl/2xl bold | — |
| PageHeaderStats | `src/components/ui/page-header-extras.tsx:48` | **0** | `p-3` raio 16 | text-lg bold | — |
| TasksKpiStrip (vendor) | `src/vendor/promo-tarefas/components/tasks/shared/TasksKpiStrip.tsx:334` | 5 | raio 14 | — | — |

`PedidosKPIs` (`src/pages/pedidos/PedidosKPIs.tsx:12`) e `PagamentoAdvancedKPIs` (`src/components/pagamentos/PagamentoAdvancedKPIs.tsx:22`) são grades de `ExecutiveMetricCard`, não uma variante nova. O segundo tem 6 cartões com `p-8` numa linha (`src/components/pagamentos/PagamentoAdvancedKPIs.tsx:92`) e rótulos em inglês ("Pending", "Overdue", `src/components/pagamentos/PagamentoAdvancedKPIs.tsx:93`).

#### 6.2 As 38 combinações

| Qtd | Moldura | Padding | Raio | Número | Peso | Exemplo |
|---|---|---|---|---|---|---|
| 39 | Card | p-8 (base) | 40px (base) | text-2xl | font-bold | `src/components/compras/contract/ContractDetailsTabs.tsx:11` |
| 28 | Card | p-4 | 40px (base) | text-2xl | font-bold | `src/components/compras/PriceHistoryModal.tsx:182` |
| 18 | div | p-3 | rounded-lg | text-2xl | font-semibold | `src/components/auditoria/SecurityDefinerPanel.tsx:190` |
| 8 | div | p-4 | rounded-lg | text-2xl | font-bold | `src/components/compras/HistoricoComprasModal.tsx:67` |
| 7 | div | p-3 | rounded-lg | text-xl | font-bold | `src/components/compras/BuyerPerformancePanel.tsx:106` |
| 6 | Card | p-4 | 40px (base) | text-3xl | font-bold | `src/pages/admin/StorageMigration.tsx:92` |
| 5 | Card | p-5 | 40px (base) | text-2xl | font-bold | `src/components/compras/AdvancedProcurementKPIs.tsx:403` |
| 5 | div | p-4 | rounded-xl | text-xl | font-bold | `src/components/compras/PriceHistoryModal.tsx:299` |
| 5 | Card | p-3 | 40px (base) | text-xl sm:text-2xl | font-bold | `src/pages/aprovacoes/Aprovacoes.tsx:143` |
| 5 | div | p-4 | rounded-lg | text-2xl | font-semibold | `src/pages/catalogo-xbz/CatalogoXbz.tsx:104` |
| 4 | Card | p-5 | 40px (base) | text-3xl | font-bold | `src/components/compras/AdvancedProcurementKPIs.tsx:203` |
| 4 | Card | p-8 (base) | 40px (base) | text-xl | font-bold | `src/components/compras/CostCenterPerformanceAnalysis.tsx:71` |
| 4 | Card | p-8 (base) | 40px (base) | text-lg sm:text-2xl | font-bold | `src/pages/seguranca/Seguranca.tsx:78` |
| 3 | Card | p-4 | 40px (base) | text-2xl | font-black | `src/components/compras/SourcingHistoryConsole.tsx:718` |
| 3 | div | p-4 | rounded-2xl | text-2xl | font-black | `src/components/compras/SupplierAlertsPanel.tsx:147` |
| 3 | Card | p-6 | rounded-3xl | text-2xl | font-black | `src/pages/contratos/Contratos.tsx:148` |
| 3 | div | p-4 | rounded-lg | text-xl | font-bold | `src/pages/historico/HistoricoFornecedoresTab.tsx:106` |
| 3 | div | p-3 | rounded-xl | text-2xl | font-bold | `src/pages/pagamentos/TrilhaFinanceiraPanel.tsx:110` |
| 2 | div | p-6 | rounded-[2rem] | text-2xl | font-black | `src/components/compras/BulkOperationsPreview.tsx:284` |
| 2 | div | p-3 | rounded-lg | text-xl | font-black | `src/components/compras/SourcingHistoryConsole.tsx:1031` |
| 2 | div | p-6 | rounded-2xl | text-3xl | font-black | `src/components/compras/SupplierRankingPanel.tsx:248` |
| 2 | div | p-5 | rounded-2xl | text-2xl | font-bold | `src/components/compras/executive/ExecutiveDrillDownModal.tsx:96` |
| 2 | Card | p-4 | 40px (base) | text-xl | font-bold | `src/pages/historico/HistoricoCompras.tsx:342` |
| 1 | Card | p-6 | rounded-[2rem] | text-3xl | font-black | `src/components/compras/RiskHeatMap.tsx:157` |
| 1 | div | p-3 | rounded-xl | text-2xl | font-black | `src/components/compras/SLADistributionChart.tsx:255` |
| 1 | div | p-4 | rounded-xl | text-2xl | font-black | `src/components/compras/SourcingHistoryConsole.tsx:1101` |
| 1 | div | p-5 | rounded-2xl | text-2xl | font-black | `src/components/compras/SupplierRankingPanel.tsx:64` |
| 1 | Card | p-8 (base) | 40px (base) | text-4xl | font-bold | `src/components/compras/SupplierRiskAnalysis.tsx:255` |
| 1 | Card | p-6 | rounded-2xl | text-4xl | font-black | `src/components/compras/SupplierScorecard.tsx:101` |
| 1 | div | p-5 | rounded-2xl | text-xl | font-bold | `src/components/compras/executive/ExecutiveDrillDownModal.tsx:73` |
| 1 | div | p-5 | rounded-[2rem] | text-xl | font-black | `src/components/compras/executive/ExecutivePendingActions.tsx:37` |
| 1 | Card | p-8 (base) | rounded-[2rem] | text-xl | font-black | `src/components/pagamentos/PagamentoAdvancedKPIs.tsx:136` |
| 1 | div | p-5 | rounded-[2rem] | text-2xl | font-black | `src/pages/acompanhamento/Acompanhamento.tsx:385` |
| 1 | div | p-3 | rounded-md | text-3xl | font-bold | `src/pages/admin/DependencyHealth.tsx:791` |
| 1 | Card | p-6 | 40px (base) | text-3xl | font-bold | `src/pages/buyer/BuyerPerformanceDashboard.tsx:486` |
| 1 | div | p-3 | rounded-md | text-xl | font-bold | `src/pages/catalogo-spot/CatalogoSpot.tsx:426` |
| 1 | div | p-4 | rounded-lg | text-xl | font-semibold | `src/pages/compliance/BudgetAuditPanel.tsx:85` |
| 1 | Card | p-8 | rounded-3xl | text-4xl | font-black | `src/pages/pedidos/PedidoDetailsDialog.tsx:778` |

Número: `text-2xl` 123 (69%) · `text-xl` 28 · `text-3xl` 15 · responsivos 9 · `text-4xl` 3. Padding: p-4 65 · p-8 da base 49 · p-3 38 · p-5 15 · p-6 10 · p-8 1.

#### 6.3 Por arquivo

| Arquivo | Cartões | Linhas |
|---|---|---|
| `src/components/compras/SourcingHistoryConsole.tsx` | 10 | 323, 718, 728, 736, 1031, 1036, 1101, 1235, 1258, 1281 |
| `src/components/compras/PriceHistoryModal.tsx` | 7 | 182, 209, 224, 299, 303, 307, 313 |
| `src/pages/historico/HistoricoCompras.tsx` | 6 | 322, 327, 332, 342, 352, 362 |
| `src/components/compras/AdvancedProcurementKPIs.tsx` | 5 | 203, 228, 255, 287, 403 |
| `src/components/compras/KpiSeriesPanel.tsx` | 5 | 156, 161, 165, 171, 178 |
| `src/pages/aprovacoes/Aprovacoes.tsx` | 5 | 143, 147, 151, 155, 159 |
| `src/pages/buyer/BuyerPerformanceDashboard.tsx` | 5 | 268, 288, 306, 324, 486 |
| `src/components/compras/CostCenterPerformanceAnalysis.tsx` | 4 | 71, 81, 91, 101 |
| `src/components/compras/HistoricoComprasModal.tsx` | 4 | 67, 74, 83, 92 |
| `src/components/security/RateLimitDashboard.tsx` | 4 | 114, 128, 142, 156 |
| `src/components/security/SecretRotationPanel.tsx` | 4 | 252, 256, 262, 266 |
| `src/pages/admin/FilaEventosPanel.tsx` | 4 | 161, 168, 173, 182 |
| `src/pages/admin/FiscalDashboard.tsx` | 4 | 103, 113, 123, 135 |
| `src/pages/admin/SourcingPipeline.tsx` | 4 | 114, 124, 134, 150 |
| `src/pages/admin/WorkflowAdmin.tsx` | 4 | 396, 405, 414, 426 |
| `src/pages/admin-telemetria/AdminTelemetria.tsx` | 4 | 178, 179, 180, 181 |
| `src/pages/auditoria/Auditoria.tsx` | 4 | 127, 141, 155, 169 |
| `src/pages/catalogo-produtos/CatalogoProdutos.tsx` | 4 | 136, 145, 154, 163 |
| `src/pages/compliance/ComplianceDashboard.tsx` | 4 | 79, 93, 107, 123 |
| `src/pages/estoque/GestaoEstoque.tsx` | 4 | 141, 153, 165, 177 |
| `src/pages/historico/HistoricoSourcingTab.tsx` | 4 | 182, 186, 190, 194 |
| `src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx` | 4 | 158, 176, 192, 208 |
| `src/pages/seguranca/Seguranca.tsx` | 4 | 78, 92, 106, 120 |
| `src/components/compras/PrazoAceiteFornecedorPanel.tsx` | 3 | 93, 100, 105 |
| `src/components/compras/SupplierAlertsPanel.tsx` | 3 | 147, 151, 157 |
| `src/components/compras/SupplierRankingPanel.tsx` | 3 | 64, 248, 253 |
| `src/components/compras/contract/ContractDetailsTabs.tsx` | 3 | 11, 20, 29 |
| `src/components/compras/executive/ExecutiveDrillDownModal.tsx` | 3 | 73, 96, 118 |
| `src/components/security/LoginAttemptsPanel.tsx` | 3 | 56, 60, 64 |
| `src/pages/admin/CronHeartbeatsPanel.tsx` | 3 | 156, 163, 172 |
| `src/pages/catalogo-xbz/XbzCarrinhoTab.tsx` | 3 | 68, 72, 76 |
| `src/pages/contratos/Contratos.tsx` | 3 | 148, 157, 166 |
| `src/pages/historico/HistoricoFornecedoresTab.tsx` | 3 | 106, 107, 108 |
| `src/pages/pagamentos/TrilhaFinanceiraPanel.tsx` | 3 | 110, 114, 119 |
| `src/pages/portal-fornecedor/PortalFornecedor.tsx` | 3 | 192, 201, 219 |
| `src/pages/recompra/RecompraInteligente.tsx` | 3 | 230, 239, 253 |
| `src/pages/sourcing/AuctionRoom.tsx` | 3 | 165, 184, 197 |
| `src/components/auditoria/SecurityDefinerPanel.tsx` | 2 | 190, 205 |
| `src/components/compras/BuyerPerformancePanel.tsx` | 2 | 106, 119 |
| `src/pages/admin/StorageMigration.tsx` | 2 | 92, 98 |
| `src/components/compras/BulkOperationsPreview.tsx` | 1 | 284 |
| `src/components/compras/RiskHeatMap.tsx` | 1 | 157 |
| `src/components/compras/SLADistributionChart.tsx` | 1 | 255 |
| `src/components/compras/SupplierRiskAnalysis.tsx` | 1 | 255 |
| `src/components/compras/SupplierScorecard.tsx` | 1 | 101 |
| `src/components/compras/contract/ContractPenaltiesTab.tsx` | 1 | 178 |
| `src/components/compras/executive/ExecutivePendingActions.tsx` | 1 | 37 |
| `src/components/pagamentos/PagamentoAdvancedKPIs.tsx` | 1 | 136 |
| `src/features/aprovacoes/components/ApprovalStats.tsx` | 1 | 63 |
| `src/pages/acompanhamento/Acompanhamento.tsx` | 1 | 385 |
| `src/pages/admin/DbHealthPanel.tsx` | 1 | 36 |
| `src/pages/admin/DependencyHealth.tsx` | 1 | 791 |
| `src/pages/admin/HealthDashboard.tsx` | 1 | 437 |
| `src/pages/admin/HistoricoSaudeBancoPanel.tsx` | 1 | 71 |
| `src/pages/catalogo-spot/CatalogoSpot.tsx` | 1 | 426 |
| `src/pages/catalogo-xbz/CatalogoXbz.tsx` | 1 | 104 |
| `src/pages/catalogo-xbz/XbzEspelhoTab.tsx` | 1 | 115 |
| `src/pages/compliance/BudgetAuditPanel.tsx` | 1 | 85 |
| `src/pages/documentos/DocumentosFiscais.tsx` | 1 | 383 |
| `src/pages/negociacao-ia/NegociacaoIA.tsx` | 1 | 419 |
| `src/pages/pedidos/PedidoDetailsDialog.tsx` | 1 | 778 |
| `src/pages/qualificacao/QualificacaoFornecedores.tsx` | 1 | 199 |
| `src/pages/relatorios/RelatoriosCharts.tsx` | 1 | 96 |

### B.4 Título por rota

| Rota | Título | Onde | Classes de tamanho/peso | px |
|---|---|---|---|---|
| /auth | `<h1>` na coluna da marca + `<h2>` no formulário | `src/pages/auth/AuthBranding.tsx:30`, `src/pages/auth/Auth.tsx:280` | `text-xl` no `h1`; `text-3xl` no `h2` (o `h2` da marca é `text-5xl`, `src/pages/auth/AuthBranding.tsx:40`) | 20 / 30 |
| /auth/nova-senha | `<h1>` à mão | `src/pages/auth/Auth.tsx:557` | `font-semibold text-lg leading-tight` | 18 |
| /termos | `<h1>` à mão | `src/pages/legal/Legal.tsx:125` | `text-3xl font-bold` | 30 |
| /privacidade | `<h1>` à mão | `src/pages/legal/Legal.tsx:125` | `text-3xl font-bold` | 30 |
| /compras | `<h1>` à mão | `src/pages/dashboard/ComprasDashboard.tsx:330` | `text-3xl font-black tracking-tight uppercase leading-none` | 30 |
| /cotacao/comercial | `<h1>` à mão | `src/pages/cotacao/CotacoesComerciais.tsx:146` | `text-2xl font-bold` | 24 |
| /cotacao | `<h1>` à mão | `src/pages/cotacao/Cotacao.tsx:453`, `src/pages/cotacao/Cotacao.tsx:929` | `text-4xl font-black tracking-tight uppercase leading-none` | 36 |
| /cotacao/:id | `<h1>` à mão | `src/pages/cotacao/Cotacao.tsx:453`, `src/pages/cotacao/Cotacao.tsx:929` | `text-4xl font-black tracking-tight uppercase leading-none` | 36 |
| /solicitacoes | `<h1>` à mão | `src/pages/solicitacoes/Solicitacoes.tsx:396` | `text-4xl font-black tracking-tight uppercase leading-none` | 36 |
| /pedidos | `<h1>` à mão | `src/pages/pedidos/Pedidos.tsx:294` | `text-4xl font-black tracking-tight uppercase leading-none` | 36 |
| /pagamentos | `<h1>` à mão | `src/pages/pagamentos/Pagamentos.tsx:161` | `text-3xl font-black tracking-tight uppercase leading-none` | 30 |
| /fornecedores | `<h1>` à mão | `src/pages/fornecedores/Fornecedores.tsx:229` | `text-4xl font-black tracking-tight uppercase leading-none` | 36 |
| /acompanhamento | `<h1>` à mão | `src/pages/acompanhamento/Acompanhamento.tsx:335` | `text-3xl font-black tracking-tight uppercase leading-none` | 30 |
| /gerar-ordem | `<h1>` à mão | `src/pages/gerar-ordem/GerarOrdem.tsx:481` | `text-2xl font-bold` | 24 |
| /relatorios | `<h1>` à mão | `src/pages/relatorios/Relatorios.tsx:203` | `text-3xl font-black tracking-tight uppercase leading-none` | 30 |
| /relatorios/negociacoes | **sem `<h1>`** | `src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx:112` | começa direto no cartão de filtros; só `h3` | — |
| /aprovacoes | `<h1>` à mão | `src/pages/aprovacoes/Aprovacoes.tsx:122` | `text-2xl font-bold` | 24 |
| /supplier-performance | `<h1>` à mão | `src/pages/fornecedores/SupplierPerformance.tsx:36` | `text-4xl font-black tracking-tight uppercase leading-none` | 36 |
| /dashboard-executivo | `<h1>` à mão | `src/components/compras/ExecutiveDashboard.tsx:239` | `text-3xl font-black tracking-tight uppercase leading-none` | 30 |
| /buyer-performance | `<h1>` à mão | `src/pages/buyer/BuyerPerformanceDashboard.tsx:119`, `src/pages/buyer/BuyerPerformanceDashboard.tsx:149` | `text-2xl font-bold` | 24 |
| /historico-compras | `<h1>` à mão | `src/pages/historico/HistoricoCompras.tsx:292` | `text-3xl font-bold tracking-tight` | 30 |
| /contratos | `<h1>` à mão | `src/pages/contratos/Contratos.tsx:131` | `text-3xl font-black tracking-tight uppercase leading-none` | 30 |
| /compliance | `<h1>` à mão | `src/pages/compliance/ComplianceDashboard.tsx:68` | `text-2xl font-bold` | 24 |
| /auditoria | `<h1>` à mão | `src/pages/auditoria/Auditoria.tsx:111` | `text-2xl font-bold` | 24 |
| /seguranca | `<h1>` à mão | `src/pages/seguranca/Seguranca.tsx:38` | `text-3xl font-bold` | 30 |
| /catalogo-spot | `<h1>` à mão | `src/pages/catalogo-spot/CatalogoSpot.tsx:131` | `text-3xl font-bold` | 30 |
| /catalogo-xbz | `<h1>` à mão | `src/pages/catalogo-xbz/CatalogoXbz.tsx:54` | `text-2xl font-semibold tracking-tight` | 24 |
| /qualificacao-fornecedores | `<h1>` à mão | `src/pages/qualificacao/QualificacaoFornecedores.tsx:170` | `text-2xl font-bold` | 24 |
| /orcamentos | `<h1>` à mão | `src/pages/orcamentos/Orcamentos.tsx:129` | `text-2xl font-bold` | 24 |
| /negociacao-ia | `<h1>` à mão | `src/pages/negociacao-ia/NegociacaoIA.tsx:249` | `text-2xl font-bold tracking-tight` | 24 |
| /kanban | `<h1>` à mão | `src/pages/kanban/KanbanWorkflow.tsx:148` | `text-2xl font-bold` | 24 |
| /tarefas | PageHeader do vendor | `src/vendor/promo-tarefas/hospedeiro/PageHeader.tsx:22` | `text-page-title font-extrabold` | — |
| /documentos-fiscais | `<h1>` à mão | `src/pages/documentos/DocumentosFiscais.tsx:371` | `text-2xl font-bold` | 24 |
| /recompra-inteligente | `<h1>` à mão | `src/pages/recompra/RecompraInteligente.tsx:216` | `text-2xl font-bold` | 24 |
| /devolucoes | `<h1>` à mão | `src/pages/devolucoes/Devolucoes.tsx:51` | `text-2xl font-bold` | 24 |
| /catalogo-produtos | `PageHeader` | `src/pages/catalogo-produtos/CatalogoProdutos.tsx:102` | `text-2xl md:text-3xl font-bold` (`src/components/ui/page-header.tsx:119`) | 24→30 |
| /estoque | `PageHeader` | `src/pages/estoque/GestaoEstoque.tsx:127` | `text-2xl md:text-3xl font-bold` (`src/components/ui/page-header.tsx:119`) | 24→30 |
| /sourcing | `<h1>` à mão | `src/pages/sourcing/Sourcing.tsx:164` | `text-2xl font-bold` | 24 |
| /sourcing/novo | `<h1>` à mão | `src/pages/sourcing/RFxCreate.tsx:427` | `text-2xl font-bold` | 24 |
| /sourcing/:id | `<h1>` à mão | `src/pages/sourcing/RFxDetails.tsx:150` | `text-2xl font-bold` | 24 |
| /sourcing/:id/auction | `<h1>` à mão | `src/pages/sourcing/AuctionRoom.tsx:146` | `text-2xl font-bold` | 24 |
| /licitacoes | `PageHeader` | `src/pages/licitacoes/Licitacoes.tsx:106` | `text-2xl md:text-3xl font-bold` (`src/components/ui/page-header.tsx:119`) | 24→30 |
| /recebimento | `PageHeader` | `src/pages/recebimento/RecebimentoOffline.tsx:674` | `text-2xl md:text-3xl font-bold` (`src/components/ui/page-header.tsx:119`) | 24→30 |
| /admin/telemetria | `<h1>` à mão | `src/pages/admin-telemetria/AdminTelemetria.tsx:156` | `text-2xl font-bold` | 24 |
| /admin/dependency-health | `<h1>` à mão | `src/pages/admin/DependencyHealth.tsx:394`, `src/pages/admin/DependencyHealth.tsx:405`, `src/pages/admin/DependencyHealth.tsx:433` | `text-2xl font-bold` | 24 |
| /admin/usuarios | `<h1>` à mão | `src/pages/admin/Usuarios.tsx:131` | `text-3xl font-black tracking-tight` | 30 |
| /perfil | `<h1>` à mão | `src/pages/perfil/MeuPerfil.tsx:78` | `text-3xl font-black tracking-tight` | 30 |
| /admin/sso | `<h1>` à mão | `src/pages/admin/SSOConfig.tsx:144` | `text-3xl font-bold tracking-tight` | 30 |
| /admin/scim-log | `<h1>` à mão | `src/pages/admin/ScimProvisioningLog.tsx:84` | `text-2xl font-bold` | 24 |
| /admin/punchout | `<h1>` à mão | `src/pages/admin/PunchOutCatalogs.tsx:187` | `text-2xl font-bold` | 24 |
| /admin/erp | `<h1>` à mão | `src/pages/admin/ERPConnections.tsx:313` | `text-3xl font-black tracking-tight` | 30 |
| /admin/fiscal | `<h1>` à mão | `src/pages/admin/FiscalDashboard.tsx:89` | `text-3xl font-bold tracking-tight` | 30 |
| /admin/sourcing-pipeline | `<h1>` à mão | `src/pages/admin/SourcingPipeline.tsx:87` | `text-3xl font-bold tracking-tight` | 30 |
| /admin/workflows | `<h1>` à mão | `src/pages/admin/WorkflowAdmin.tsx:380` | `text-3xl font-bold tracking-tight` | 30 |
| /admin/docs | `<h1>` à mão | `src/pages/admin/DeveloperDocs.tsx:283` | `text-4xl font-black tracking-tight` | 36 |
| /admin/storage-migration | `<h1>` à mão | `src/pages/admin/StorageMigration.tsx:76` | `text-2xl font-bold` | 24 |
| /admin/health | `<h1>` à mão | `src/pages/admin/HealthDashboard.tsx:410` | `text-2xl font-bold` | 24 |
| /admin/health/alerts/:id | `<h1>` à mão | `src/pages/admin/AlertDetail.tsx:238` | `text-2xl font-semibold` | 24 |
| /admin/cambio | `<h1>` à mão | `src/pages/admin/CambioCotacoes.tsx:178` | `text-2xl font-bold` | 24 |
| /portal-fornecedor | `PageHeader` | `src/pages/portal-fornecedor/PortalFornecedor.tsx:114`, `src/pages/portal-fornecedor/PortalFornecedor.tsx:174` | `text-2xl md:text-3xl font-bold` (`src/components/ui/page-header.tsx:119`) | 24→30 |
| /configuracoes-centro-custo | `<h1>` à mão | `src/pages/configuracoes/ConfiguracoesCentroCusto.tsx:241` | `text-2xl font-bold` | 24 |
| /__dev/xbz-network-panel | `<h1>` à mão | `src/pages/dev/XbzNetworkPanelHarness.tsx:71` | `—` | 30→36 (`src/styles/base.css:47`) |
| /__dev/visual-comparador | sem `<h1>` | `src/components/compras/visual-comparador/VisualComparadorChartsHarness.tsx` | — | — |
| * | `<h1>` à mão | `src/pages/NotFound.tsx:33` | `text-8xl font-black tracking-tighter` | 96 |

Distribuição (px → rotas): 24: 27 · 30: 18 · 36: 7 · PageHeader: 5 · sem `<h1>`: 2 · 20 (h1 menor que o h2): 1 · 18: 1 · PageHeader do vendor: 1 · 30→36 (`src/styles/base.css:47`): 1 · 96: 1. Alvo do briefing: 20–24px, teto 28. Fora do teto: todas as de 30 e 36px e as com `PageHeader` a partir de 768px. O `PageHeader` ainda põe caixa de ícone de 48px (`src/components/ui/page-header.tsx:107`). O título de `/estoque` diz "Gestão de Estoque 10/10" (`src/pages/estoque/GestaoEstoque.tsx:127`). `h1` sem classe herda `text-3xl md:text-4xl` (`src/styles/base.css:47`).

### B.5 Vazios, carregamento, paginação, gráficos, trilha e avisos

#### 8.1 Estados vazios

| Forma | Qtd | Onde |
|---|---|---|
| `IllustratedEmptyState` (`src/components/ui/illustrated-empty-state.tsx:44`) | 16 | `src/components/compras/DraggableDashboard.tsx:440`, `src/features/auth/components/ProtectedRoute.tsx:22`, `src/features/auth/components/ProtectedRoute.tsx:46`, `src/features/auth/components/ProtectedRoute.tsx:68`, `src/pages/acompanhamento/Acompanhamento.tsx:506`, `src/pages/auditoria/Auditoria.tsx:266`, `src/pages/contratos/Contratos.tsx:233`, `src/pages/cotacao/Cotacao.tsx:419`, `src/pages/cotacao/Cotacao.tsx:432`, `src/pages/cotacao/Cotacao.tsx:894`, `src/pages/cotacao/Cotacao.tsx:907`, `src/pages/cotacao/CotacoesComerciais.tsx:318`, `src/pages/pagamentos/Pagamentos.tsx:249`, `src/pages/pagamentos/Pagamentos.tsx:320`, `src/pages/pedidos/Pedidos.tsx:379`, `src/pages/solicitacoes/Solicitacoes.tsx:633` |
| 14 prontos exportados sem uso | 14 | `src/components/ui/illustrated-empty-state.tsx:128-283` |
| Texto solto "Nenhum…/Sem…/Não há…" | 212 | 138 arquivos; `p` 140, `div` 27, `TableCell` 18; ex.: `src/components/admin/telemetry/AppLogsView.tsx:94`, `src/components/compras/ActiveSourcingWidget.tsx:81`, `src/components/compras/BulkPlanningConsole.tsx:287` |
| `EmptyState` local | 1 | `src/pages/buyer/buyerDashboardHelpers.tsx:45` |
| `SearchEmptyState` | 1 | `src/features/layout/components/search/SearchEmptyState.tsx:18` |

Respiro vertical dos soltos: py-8 32 · py-4 7 · py-6 6 · py-10 5 · py-12 4 · p-8 4. O ilustrado padrão ocupa `py-12` + figura 192×144px (`src/components/ui/illustrated-empty-state.tsx:40`); use `sm` dentro de cartão. A contagem por texto inclui rótulos do tipo "Sem …" que não são estado vazio de lista.

#### 8.2 Esqueletos e carregamento

| Peça | Usos | Arquivos | Onde |
|---|---|---|---|
| `Skeleton` | 139 | 62 | `src/components/ui/skeleton.tsx:12` |
| `ShimmerSkeleton` | 168 | 2 | `src/components/ui/skeletons/SkeletonPrimitives.tsx:6` (só dentro de Layout/DomainSkeletons) |
| Nomeados usados | 20 | — | KPICardSkeleton 6, TableSkeleton 6, FullPageSkeleton 3, KanbanSkeleton 2, DashboardSkeleton 2, FormSkeleton 1 (`src/components/ui/skeletons/LayoutSkeletons.tsx:6`) |
| Nomeados com 0 uso | 0 | — | os 16 de `src/components/ui/skeletons/DomainSkeletons.tsx:6-205` e Pulse/Wave/Progress (`src/components/ui/skeletons/SkeletonPrimitives.tsx:36`, `src/components/ui/skeletons/SkeletonPrimitives.tsx:48`, `src/components/ui/skeletons/SkeletonPrimitives.tsx:84`) |
| Segundo `DashboardSkeleton` | — | 1 | `src/pages/buyer/buyerDashboardHelpers.tsx:25` x `src/components/ui/skeletons/LayoutSkeletons.tsx:29` |
| `Loader2` girando | 117 | 75 | — |
| `animate-pulse` à mão | 80 | — | em `div` 38, `Badge` 10, ícones |

`RouteSkeleton`/`PageLoader` usam `min-h-screen` dentro do layout que já tem cabeçalho de 80px (`src/features/layout/components/PageLoader.tsx:11`): a página de carregamento passa da altura da janela.

#### 8.3 Paginação

| Tela | Local | Botões | Texto |
|---|---|---|---|
| Auditoria | `src/pages/auditoria/Auditoria.tsx:369-393` | outline `sm` "Anterior/Próximo" | 14px, "Mostrando 1 - 20 de N" |
| Pedidos | `src/pages/pedidos/Pedidos.tsx:516-535` | outline `sm` "Anterior/Próxima" | 10px caixa alta, "Mostrando N de N pedidos" |
| Solicitações | `src/pages/solicitacoes/Solicitacoes.tsx:637-655` | outline `sm`, cópia de Pedidos | idem |
| Fornecedores | `src/pages/fornecedores/Fornecedores.tsx:461-486` | ghost `sm` 10px "Anterior/Próximo" | 10px caixa alta, "Mostrando 1 - 20 de N" |
| Catálogo de produtos | `src/pages/catalogo-produtos/CatalogoProdutos.tsx:345-377` | ícones ‹ ›, "página / última" | 14px, dentro de `Card p-3` |

São 5 telas e 4 desenhos (Solicitações repete Pedidos). A lógica também está duplicada: `totalDePaginas` existe em `src/lib/paginacao.ts:44` e em `src/hooks/catalogoPaginacao.ts:34`, com os argumentos em ordem trocada.

#### 8.4 Gráficos

| Arquivo | Gráficos |
|---|---|
| `src/components/compras/AdvancedProcurementKPIs.tsx` | 4 |
| `src/components/compras/SourcingHistoryConsole.tsx` | 4 |
| `src/components/compras/TrendAnalysisCharts.tsx` | 4 |
| `src/components/compras/visual-comparador/ComparadorCharts.tsx` | 4 |
| `src/pages/relatorios/RelatoriosCharts.tsx` | 4 |
| `src/components/admin/telemetry/TelemetryCharts.tsx` | 3 |
| `src/components/compras/PriceHistoryModal.tsx` | 3 |
| `src/pages/buyer/BuyerPerformanceDashboard.tsx` | 3 |
| `src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx` | 3 |
| `src/components/compras/CostCenterPerformanceAnalysis.tsx` | 2 |
| `src/components/compras/SLABySupplierAnalysis.tsx` | 2 |
| `src/components/compras/SpendAnalytics.tsx` | 2 |
| `src/components/compras/executive/ExecutiveChartsRow.tsx` | 2 |
| `src/components/pagamentos/PagamentoFinancialDashboard.tsx` | 2 |
| `src/features/aprovacoes/components/ApprovalCharts.tsx` | 2 |
| `src/pages/buyer/BuyerComparisonView.tsx` | 2 |
| `src/components/compras/BuyerDrilldownModal.tsx` | 1 |
| `src/components/compras/ComparadorCotacoes.tsx` | 1 |
| `src/components/compras/DemandPredictionPanel.tsx` | 1 |
| `src/components/compras/KpiSeriesPanel.tsx` | 1 |
| `src/components/compras/PriceComparator.tsx` | 1 |
| `src/components/compras/SLADistributionChart.tsx` | 1 |
| `src/components/compras/SupplierAlertsPanel.tsx` | 1 |
| `src/components/compras/SupplierIntelligenceConsole.tsx` | 1 |
| `src/components/compras/executive/PriceVarianceAnalysis.tsx` | 1 |
| `src/components/security/RateLimitDashboard.tsx` | 1 |
| `src/pages/admin/HealthDashboard.tsx` | 1 |
| `src/pages/historico/HistoricoFornecedoresTab.tsx` | 1 |
| `src/pages/historico/HistoricoProdutosTab.tsx` | 1 |
| `src/pages/historico/HistoricoSourcingTab.tsx` | 1 |
| `src/pages/orcamentos/Orcamentos.tsx` | 1 |
| `src/pages/sourcing/AuctionRoom.tsx` | 1 |

Altura: 45 usam `height="100%"` (depende do pai: `h-[300px]` 13, `h-[calc(100%-60px)]` 4, `h-[400px]` 3, `h-64` 3…), 17 usam número (280 6, 220 4, 300 3, 200 2, 240 1, 250 1). Texto de eixo/legenda inline (dimensão `fontsize_inline`): 10px 35, 11px 23, 12px 21, 9px 2. `CustomTooltip` definido 10 vezes: `src/components/compras/SLABySupplierAnalysis.tsx:63`, `src/components/compras/executive/ExecutiveChartsRow.tsx:35`, `src/components/compras/BuyerDrilldownModal.tsx:47`, `src/components/compras/PriceHistoryModal.tsx:35`, `src/features/aprovacoes/components/ApprovalCharts.tsx:32`, `src/pages/relatorios/RelatoriosCharts.tsx:39`, `src/pages/buyer/BuyerPerformanceDashboard.tsx:47`, `src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx:61`, `src/pages/historico/HistoricoFornecedoresTab.tsx:24`, `src/pages/historico/HistoricoProdutosTab.tsx:24`. O oficial `src/components/ui/chart.tsx` tem 0 importadores. Proposta: alturas 200/280/360 e eixo 12px.

#### 8.5 Breadcrumbs, busca e toasts

| Peça | Local | Aparece | Observação |
|---|---|---|---|
| `ModernBreadcrumbs` | `src/components/navigation/ModernBreadcrumbs.tsx:41` | ≥1024px, no cabeçalho (`src/components/navigation/SmartBackButton.tsx:190`) | 10px, opacidade 40%, 24 rótulos |
| `Breadcrumbs` | `src/features/layout/components/Breadcrumbs.tsx:51` | <768px (`src/features/layout/components/MainLayout.tsx:195`) | 12px+, 20 rótulos; variantes `pills` e `ghost` sem uso |
| Inline do `PageHeader` | `src/components/ui/page-header.tsx:77` | nunca (0 rota própria passa `breadcrumbs`) | remover |
| PageHeader do vendor | `src/vendor/promo-tarefas/components/tasks/TasksModule.tsx:465` | `/tarefas`, em dobro com o do layout | não passar `breadcrumbs` |
| Rótulos | `src/components/navigation/ModernBreadcrumbs.tsx:11`, `src/features/layout/components/Breadcrumbs.tsx:28`, `src/components/navigation/SmartBackButton.tsx:59` | 3 dicionários | 5 divergem ("Executivo" x "Dashboard Executivo", "Portal" x "Portal do Fornecedor"…); `aprovacoes`, `auditoria`, `sourcing`, `seguranca` faltam no do celular |
| Busca 1 | `src/features/layout/components/MainLayout.tsx:183` → `src/features/layout/components/AdvancedSearch.tsx:202` | ≥640px, até 672px | abre Dialog |
| Busca 2 | `src/features/layout/components/HeaderActions.tsx:31-46` | ≥768px, "Buscar… ⌘K" | abre o Command Palette |
| Busca da tela | `src/pages/solicitacoes/Solicitacoes.tsx:494` (`EnhancedSearch`) | 1 rota | as outras telas usam `Input` com ícone |
| Toast shadcn | `src/App.tsx:67` | 14 arquivos + `src/components/ui/toaster.tsx` | `src/components/compras/AdvancedProcurementKPIs.tsx:46`, `src/components/pagamentos/PagamentoDetailModal.tsx:14`, `src/pages/gerar-ordem/GerarOrdem.tsx:28`… |
| Toast sonner | `src/App.tsx:68` | 118 via `@/lib/feedbackToast` + 12 direto | único que toca som/vibração |
| Toast desfazer | `src/features/layout/components/MainLayout.tsx:222` | 0 produtor | remover |

**Entre 768 e 1023px não há breadcrumb nenhum**: o do cabeçalho só liga em `lg` (`src/components/navigation/SmartBackButton.tsx:190`) e o do conteúdo desliga em `md` (`src/features/layout/components/MainLayout.tsx:195`).

### B.6 Mapas de situação e cor

A conta abaixo inclui trechos `switch` e mapas parciais. A etapa E068 trata os 41 mapas com nome próprio, em 35 arquivos, que o comando de aceite encontra.

A busca por script achou 62 objetos/switches próprios com ≥3 chaves de domínio e cor; retirei 12 que são variante de componente, seta de tendência ou transição (page-header-extras, undo-toast, timelineConfig, StepAndHealth, ApprovalStats, SupplierRankingPanel, `trendColors`, `transitions`, `AlertIcon`, ProgressAndTrend, illustrated-empty-state).

| Domínio | Local | Nome | Chaves | Cores (amostra) |
|---|---|---|---|---|
| Solicitação | `src/components/compras/KanbanBoard.tsx:199` | colors | 7 | bg-info/10 text-info bg-indigo-500/10 text-indigo-500 bg-warning/10 text-warning bg-cyan-500/10 text-cyan-500  |
| Solicitação | `src/components/compras/SolicitacaoKanban.tsx:52` | statusConfig | 10 | bg-emerald-500 bg-emerald-500/10 bg-amber-500 bg-amber-500/10 bg-violet-500 bg-violet-500/10 bg-fuchsia-500 bg |
| Solicitação | `src/pages/acompanhamento/AcompanhamentoHelpers.ts:102` | colors | 7 | bg-info/10 text-info bg-indigo-500/10 text-indigo-500 bg-warning/10 text-warning bg-cyan-500/10 text-cyan-500  |
| Solicitação | `src/pages/solicitacoes/solicitacoesHelpers.ts:189` | statusConfig | 7 | bg-emerald-500 bg-warning bg-info bg-success bg-destructive bg-muted |
| Solicitação | `src/types/legacyTypes.ts:113` | colors | 10 | bg-emerald-500 bg-yellow-500 bg-blue-500 bg-indigo-500 bg-orange-500 bg-cyan-500 bg-purple-500 bg-green-600 bg |
| Pedido | `src/components/compras/HistoricoComprasModal.tsx:25` | statusColors | 6 | bg-warning bg-info bg-success bg-destructive |
| Pedido | `src/components/pedidos/PedidoMobileCard.tsx:49` | statusConfig | 6 | bg-warning/10 text-warning dark:text-warning from-amber-500/5 bg-info/10 text-info dark:text-info from-blue-50 |
| Pedido | `src/pages/pedidos/PedidoDetailsDialog.tsx:44` | statusConfig | 7 | bg-amber-500/10 text-amber-400 bg-sky-500/10 text-sky-400 bg-indigo-500/10 text-indigo-400 bg-violet-500/10 te |
| Pedido | `src/pages/pedidos/Pedidos.tsx:42` | statusConfig | 7 | bg-amber-500/10 text-amber-400 bg-sky-500/10 text-sky-400 bg-indigo-500/10 text-indigo-400 bg-violet-500/10 te |
| Pedido | `src/pages/portal-fornecedor/portalFornecedorData.ts:111` | statusPedido | 5 | secondary default outline destructive |
| Severidade de alerta | `src/components/admin/telemetry/SystemAlertsView.tsx:58` | getSeverityBadge | 3 | bg-red-600 text-white destructive bg-yellow-500 secondary |
| Severidade de alerta | `src/components/security/SecurityLogsPanel.tsx:12` | severityConfig | 4 | bg-info/10 text-info bg-warning/10 text-warning bg-destructive/10 text-destructive bg-destructive text-destruc |
| Severidade de alerta | `src/pages/admin/AlertDetail.tsx:47` | SEV_STYLES | 6 | bg-destructive text-destructive-foreground bg-destructive/90 bg-orange-500 text-white bg-yellow-500 text-black |
| Severidade de alerta | `src/pages/admin/HealthDashboard.tsx:111` | severityStyles | 6 | bg-destructive text-destructive-foreground bg-destructive/90 bg-orange-500 text-white bg-yellow-500 text-black |
| Saúde/SLA | `src/components/compras/PrazoAceiteFornecedorPanel.tsx:34` | COR | 3 | text-success text-warning text-destructive |
| Saúde/SLA | `src/components/compras/SLADistributionChart.tsx:25` | STATUS_CONFIG | 4 | bg-success/10 dark:bg-success/20 text-success bg-warning/10 dark:bg-warning/20 text-warning bg-destructive/10  |
| Saúde/SLA | `src/components/compras/SupplierRiskAnalysis.tsx:61` | statusConfig | 3 | text-success text-warning text-destructive |
| Saúde/SLA | `src/pages/admin/DbHealthPanel.tsx:28` | COR | 3 | text-success text-warning text-destructive |
| Saúde/SLA | `src/pages/admin/HistoricoSaudeBancoPanel.tsx:63` | COR | 3 | text-success text-warning text-destructive |
| Saúde/SLA | `src/pages/admin/ScanRunsSlaCard.tsx:37` | healthStyles | 3 | bg-green-500/15 text-green-600 bg-yellow-500/15 text-yellow-700 bg-destructive/15 text-destructive |
| Prioridade/risco | `src/components/compras/DemandPredictionPanel.tsx:71` | impactColors | 3 | bg-destructive/10 text-destructive dark:bg-destructive/15 dark:text-destructive bg-warning/10 text-warning dar |
| Prioridade/risco | `src/components/compras/SupplierRiskAnalysis.tsx:54` | riskLevelConfig | 4 | bg-success text-success bg-success/10 dark:bg-success/15 bg-warning text-warning bg-warning/10 dark:bg-warning |
| Prioridade/risco | `src/components/compras/SupplierRiskAnalysis.tsx:67` | priorityConfig | 3 | bg-destructive/10 text-destructive dark:bg-destructive/15 dark:text-destructive bg-warning/10 text-warning dar |
| Prioridade/risco | `src/components/compras/scorecard/supplierScorecardData.ts:150` | config | 5 | bg-success/10 text-success bg-warning/10 text-warning bg-destructive/10 text-destructive bg-muted text-muted-f |
| Prioridade/risco | `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:53` | prioridadeConfig | 4 | bg-muted-foreground bg-info bg-warning bg-destructive |
| Prioridade/risco | `src/components/compras/solicitacao/SolicitacaoReviewStep.tsx:15` | prioridadeConfig | 4 | bg-muted-foreground bg-info bg-warning bg-destructive |
| Prioridade/risco | `src/components/ui/indicators/PriorityIndicator.tsx:10` | priorityConfigs | 9 | bg-success bg-warning bg-destructive |
| Prioridade/risco | `src/features/layout/components/RealNotificationCenter.tsx:44` | priorityConfig | 4 | bg-muted text-muted-foreground bg-info/10 text-info dark:bg-info/15 dark:text-info bg-warning/10 text-warning  |
| Pagamento | `src/components/pagamentos/PagamentoMobileCard.tsx:87` | statusConfig | 4 | bg-warning/10 text-warning dark:text-warning from-amber-500/5 bg-info/10 text-info dark:text-info from-blue-50 |
| Pagamento | `src/pages/pagamentos/Pagamentos.tsx:129` | map | 7 | bg-warning/10 text-warning bg-info/10 text-info bg-purple-500/10 text-purple-600 bg-success/10 text-success bg |
| Sourcing/RFx | `src/pages/sourcing/RFxDetails.tsx:88` | getStatusColor | 4 | bg-info/10 text-info bg-warning/10 text-warning bg-primary/10 text-primary bg-success/10 text-success bg-muted |
| Sourcing/RFx | `src/pages/sourcing/Sourcing.tsx:61` | getStatusColor | 4 | bg-info/10 text-info bg-warning/10 text-warning bg-primary/10 text-primary bg-success/10 text-success bg-muted |
| Outros | `src/components/admin/telemetry/AppLogsView.tsx:68` | getLevelBadge | 3 | destructive bg-yellow-500 hover:bg-yellow-600 text-white secondary outline |
| Outros | `src/components/compras/BuyerPerformanceAlerts.tsx:31` | getAlertBgClass | 3 | bg-destructive/10 bg-warning/10 bg-success/10 |
| Outros | `src/components/compras/PurchaseClimateWidget.tsx:39` | configs | 5 | text-success bg-success/10 text-warning bg-warning/10 text-destructive bg-destructive/10 |
| Outros | `src/components/compras/SolicitacaoCard.tsx:57` | APRESENTACAO_ETAPA | 5 | bg-emerald-500 text-emerald-400 bg-violet-500 text-violet-300 bg-rose-500 text-rose-400 bg-zinc-800 text-zinc- |
| Outros | `src/components/pedidos/PedidoMobileCard.tsx:96` | PRAZO_POR_SAUDE | 6 | text-emerald-400 text-amber-400 text-red-400 text-muted-foreground |
| Outros | `src/components/security/PasswordResetRequestsPanel.tsx:16` | statusConfig | 5 | outline default destructive secondary |
| Outros | `src/components/ui/indicators/MiscIndicators.tsx:113` | connectionConfigs | 4 | bg-success text-success bg-muted-foreground text-muted-foreground bg-warning text-warning bg-destructive text- |
| Outros | `src/components/ui/indicators/StatusIndicator.tsx:21` | statusConfigs | 13 | bg-warning bg-warning/10 text-warning bg-info bg-info/10 text-info bg-success bg-success/10 text-success bg-de |
| Outros | `src/features/layout/components/search/searchConfig.ts:122` | getStatusColor | 9 | bg-success/10 text-success bg-warning/10 text-warning bg-destructive/10 text-destructive bg-muted text-muted-f |
| Outros | `src/pages/admin/FiscalDashboard.tsx:67` | getStatusBadge | 6 | bg-green-500 destructive outline text-amber-500 secondary |
| Outros | `src/pages/contratos/Contratos.tsx:53` | statusConfig | 4 | bg-muted text-muted-foreground bg-warning/10 text-warning bg-success/10 text-success bg-destructive/10 text-de |
| Outros | `src/pages/devolucoes/DevolucoesModals.tsx:342` | STATUS_MAP | 10 | bg-muted text-muted-foreground bg-kpi-warning/20 text-kpi-warning bg-primary/20 text-primary bg-info/20 text-i |
| Outros | `src/pages/devolucoes/devolucoesData.ts:3` | STATUS_MAP | 10 | bg-muted text-muted-foreground bg-kpi-warning/20 text-kpi-warning bg-primary/20 text-primary bg-info/20 text-i |
| Outros | `src/pages/devolucoes/devolucoesData.ts:16` | CREDITO_STATUS_MAP | 4 | bg-kpi-success/20 text-kpi-success bg-muted text-muted-foreground bg-kpi-danger/20 text-kpi-danger |
| Outros | `src/pages/fornecedores/statusFornecedor.ts:29` | CLASSE_STATUS_FORNECEDOR | 4 | bg-emerald-500/10 text-emerald-400 bg-zinc-500/10 text-zinc-400 bg-rose-500/10 text-rose-400 bg-amber-500/10 t |
| Outros | `src/pages/licitacoes/LicitacaoDetailDialog.tsx:23` | statusConfig | 7 | secondary default outline destructive |
| Outros | `src/pages/pedidos/pedidosHelpers.ts:26` | APRESENTACAO | 6 | bg-emerald-500 text-emerald-400 bg-amber-500 text-amber-400 bg-red-500 text-red-400 bg-zinc-600 text-zinc-500 |
| Outros | `src/pages/portal-fornecedor/portalFornecedorData.ts:119` | statusCotacao | 4 | secondary default destructive |

Este número é piso: o critério não pega lista de opções, função com `if`/ternário nem `switch` com chaves fora do vocabulário. Exemplos fora da lista: `src/components/compras/BulkOperationsPreview.tsx:264`, `src/pages/admin/SourcingPipeline.tsx:41`, `src/components/compras/SavingsGoalPanel.tsx:149`, `src/pages/admin-telemetria/AdminTelemetria.tsx:141`, `src/components/auditoria/RlsCompliancePanel.tsx:34`.

Por domínio: Solicitação 5 · Pedido 5 · Severidade de alerta 4 · Saúde/SLA 6 · Prioridade/risco 8 · Pagamento 2 · Sourcing/RFx 2 · Outros 18.

Divergências medidas:

| Status | Cor A | Cor B | Cor C |
|---|---|---|---|
| Pedido `em_transito` | âmbar (`src/components/compras/HistoricoComprasModal.tsx:28`) | violeta (`src/pages/pedidos/Pedidos.tsx:46`) | roxo (`src/components/pedidos/PedidoMobileCard.tsx:73`); cor primária do `Badge` no portal (`src/pages/portal-fornecedor/portalFornecedorData.ts:114`) |
| Solicitação `AGUARDANDO_COTACAO` e `ENTREGUE` | as duas verde-esmeralda no mesmo quadro (`src/components/compras/SolicitacaoKanban.tsx:53`, `src/components/compras/SolicitacaoKanban.tsx:60`): início e fim iguais | esmeralda e `success` (`src/pages/solicitacoes/solicitacoesHelpers.ts:190`, `src/pages/solicitacoes/solicitacoesHelpers.ts:194`) | — |
| Solicitação `EM_TRANSITO` | índigo (`src/components/compras/SolicitacaoKanban.tsx:59`) | roxo (`src/components/compras/KanbanBoard.tsx:204`) | roxo (`src/pages/acompanhamento/AcompanhamentoHelpers.ts:107`) |
| Solicitação `FORNECEDOR_SELECIONADO` | violeta (`src/components/compras/SolicitacaoKanban.tsx:55`) | azul (`src/types/legacyTypes.ts:116`) | info (`src/pages/solicitacoes/solicitacoesHelpers.ts:192`) |
| Pagamento `cancelado` | neutro (`src/pages/pagamentos/Pagamentos.tsx:136`) | vermelho (`src/components/pagamentos/PagamentoMobileCard.tsx:106`) | — |

`src/pages/pedidos/Pedidos.tsx:42` e `src/pages/pedidos/PedidoDetailsDialog.tsx:44` são cópias (mesmas cores e rótulos; muda só o ícone de cancelado). Há dois pares iguais de mapas em outras telas: `src/pages/devolucoes/DevolucoesModals.tsx:342` x `src/pages/devolucoes/devolucoesData.ts:3`, `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:53` x `src/components/compras/solicitacao/SolicitacaoReviewStep.tsx:15`. O quadro de solicitações mostra status em inglês ("Pending Quote", `src/components/compras/SolicitacaoKanban.tsx:53`).

### B.7 Limites da medição

- Contagens de override leem classe literal (inclusive dentro de `cn()`); classe montada em variável fora do JSX não entra.
- KPI, estado vazio e status→cor são heurísticas, com critério descrito em cada seção.
- Colisão de camadas, dessincronia da barra lateral e excesso de altura do carregamento foram deduzidos do código: NÃO VERIFICADO VISUALMENTE.
- Nenhum teste, lint ou build foi rodado; nada foi alterado no repositório.

---

## Anexo C — Textos e formatos

É a lista de trabalho das etapas de nome, tradução, acento, erro e formato: cada linha traz o texto atual e a proposta.

### A. Dois ou mais nomes para a mesma coisa

Há **seis mapas de nomes** independentes: `src/features/layout/components/AppSidebar.tsx:82-164` (menu), `src/components/mobile/BottomNavigation.tsx:59-70` (celular), `src/features/layout/components/Breadcrumbs.tsx:28-48` (trilha no celular), `src/components/navigation/ModernBreadcrumbs.tsx:11-35` (trilha no computador), `src/components/navigation/SmartBackButton.tsx:59-78` (voltar), `src/features/layout/components/CommandPalette.tsx:130-147` (busca Ctrl+K). A busca do topo tem um sétimo: `src/features/layout/components/search/searchConfig.ts:67-76`; os atalhos, um oitavo: `src/hooks/useKeyboardShortcuts.ts:30-38`.

- Rota sem rótulo no mapa cai no endereço "capitalizado", sem acento: `src/features/layout/components/Breadcrumbs.tsx:94,113` e `src/components/navigation/ModernBreadcrumbs.tsx:49`. Na tabela, *(url)* marca esse caso.
- Título da aba: `index.html:16` fixa "PROMO SUPPLY - Gestão de Compras" em todas as rotas. Exceção: `/admin/health`.
- A mesma tela inicial é "Início" no celular (`src/components/mobile/BottomNavigation.tsx:59`), no menu é "Dashboard" (`src/features/layout/components/AppSidebar.tsx:84`), no título "Painel de Compras".

| Rota | Menu (src/features/layout/components/AppSidebar.tsx) | Celular | Trilha (computador / celular, se diferente) | Ctrl+K | Título da página | Nome único proposto |
|---|---|---|---|---|---|---|
| /compras | Dashboard (84) | Início (59) | (sem trilha) | Dashboard (130) | Painel de Compras — src/pages/dashboard/ComprasDashboard.tsx:330 | Painel de compras |
| /dashboard-executivo | Executivo (85) | — | Executivo / Dashboard Executivo | Dashboard Executivo (131) | Executive Dashboard — src/components/compras/ExecutiveDashboard.tsx:239 | Painel executivo |
| /solicitacoes | Solicitações (92) | Solicitações | Solicitações | Solicitações (132) | Fluxo de Compras — src/pages/solicitacoes/Solicitacoes.tsx:396 | Solicitações |
| /kanban | Kanban (93) | — | Kanban / Quadro Kanban | — | Kanban Workflow — src/pages/kanban/KanbanWorkflow.tsx:148 | Quadro de compras |
| /tarefas | Tarefas (94) | — | Tarefas *(url)* | — | Tarefas — vendor src/vendor/promo-tarefas/components/tasks/TasksModule.tsx:460 | Tarefas |
| /cotacao | Cotações (95) | Cotações (66) | Cotações | Cotações (133) | Quotation Cockpit — src/pages/cotacao/Cotacao.tsx:453,929 | Cotações |
| /cotacao/comercial | — | — | Cotações > Comercial *(url)* | — | Cotações comerciais e de gravação — src/pages/cotacao/CotacoesComerciais.tsx:146 | Cotações comerciais |
| /negociacao-ia | Negociação IA (96) | — | Negociacao-ia *(url)* | — | Negociação Inteligente — src/pages/negociacao-ia/NegociacaoIA.tsx:249 | Negociação com IA |
| /pedidos | Pedidos (97) | Pedidos | Pedidos | Pedidos (134) | Central de Pedidos — src/pages/pedidos/Pedidos.tsx:294 | Pedidos |
| /recompra-inteligente | Recompra (98) | — | Recompra-inteligente *(url)* | — | Recompra Inteligente — src/pages/recompra/RecompraInteligente.tsx:216 | Recompra |
| /acompanhamento | Acompanhamento | Acompanhamento | Acompanhamento | Acompanhamento | Acompanhamento — src/pages/acompanhamento/Acompanhamento.tsx:335 | Acompanhamento |
| /recebimento | Recebimento (100) | — | Recebimento *(url)* | — | Recebimento de Materiais — src/pages/recebimento/RecebimentoOffline.tsx:674 | Recebimento |
| /devolucoes | Devoluções (101) | — | Devolucoes *(url)* | — | Devoluções & Créditos — src/pages/devolucoes/Devolucoes.tsx:51 | Devoluções |
| /catalogo-produtos | Catálogo (102) | — | Catálogo | — | Catálogo de Produtos — src/pages/catalogo-produtos/CatalogoProdutos.tsx:102-105 | Catálogo |
| /estoque | Estoque (103) | — | Estoque *(url)* | — | Gestão de Estoque 10/10 — src/pages/estoque/GestaoEstoque.tsx:129 | Estoque |
| /pagamentos | Pagamentos | Pagamentos | Pagamentos | Pagamentos | Pagamentos — src/pages/pagamentos/Pagamentos.tsx:161 | Pagamentos |
| /contratos | Contratos | Contratos | Contratos | Contratos | Contratos — src/pages/contratos/Contratos.tsx:131 | Contratos |
| /sourcing | Sourcing (RFx) (112) | — | Sourcing / Sourcing *(url)* | — | Strategic Sourcing (RFx) — src/pages/sourcing/Sourcing.tsx:164 | Concorrências |
| /licitacoes | Licitações (113) | — | Licitações | — | Licitações / Sala de Leilão — src/pages/licitacoes/Licitacoes.tsx:106 | Licitações |
| /compliance | Compliance (114) | — | Compliance | — | Dashboard de Compliance Contratual — src/pages/compliance/ComplianceDashboard.tsx:68 | Conformidade de contratos |
| /orcamentos | Orçamentos (115) | — | Orcamentos *(url)* | — | Gestão de Orçamentos — src/pages/orcamentos/Orcamentos.tsx:129 | Orçamentos |
| /configuracoes-centro-custo | Centros de Custo (116) | — | Configuracoes-centro-custo *(url)* | — | Centros de Custo — src/pages/configuracoes/ConfiguracoesCentroCusto.tsx:241 | Centros de custo |
| /documentos-fiscais | Docs Fiscais (117) | — | Documentos-fiscais *(url)* | — | Documentos Fiscais — src/pages/documentos/DocumentosFiscais.tsx:371 | Documentos fiscais |
| /fornecedores | Cadastros (124) | Fornec. (62) | Fornecedores | Fornecedores (138) | Rede de Parceiros — src/pages/fornecedores/Fornecedores.tsx:229 | Fornecedores |
| /catalogo-spot | SPOT / Stricker (125) | — | Catalogo-spot *(url)* | — | SPOT / Stricker — src/pages/catalogo-spot/CatalogoSpot.tsx:131 | SPOT / Stricker |
| /catalogo-xbz | XBZ Brindes (126) | — | Catalogo-xbz *(url)* | — | Catálogo XBZ — src/pages/catalogo-xbz/CatalogoXbz.tsx:54 | XBZ Brindes |
| /supplier-performance | Performance (128) | — | Supplier-performance *(url)* | Performance Fornecedores (139) | Intelligence Hub — src/pages/fornecedores/SupplierPerformance.tsx:36-37 | Desempenho de fornecedores |
| /qualificacao-fornecedores | Qualificação (129) | — | Qualificacao-fornecedores *(url)* | — | Qualificação de Fornecedores — src/pages/qualificacao/QualificacaoFornecedores.tsx:170 | Qualificação de fornecedores |
| /historico-compras | Histórico (130) | — | Histórico | Histórico de Compras (140) | Histórico de Compras & Sourcing — src/pages/historico/HistoricoCompras.tsx:292 | Histórico de compras |
| /portal-fornecedor | Portal do Fornecedor (133) | — | Portal / Portal do Fornecedor | Portal do Fornecedor (147) | Portal do Fornecedor — src/pages/portal-fornecedor/PortalFornecedor.tsx:114 | Portal do fornecedor |
| /relatorios | Relatórios (140) | Relatórios (69) | Relatórios | Relatórios (141) | Analytics — src/pages/relatorios/Relatorios.tsx:203 (e "Analytics" é o grupo do menu, src/features/layout/components/AppSidebar.tsx:138) | Relatórios |
| /relatorios/negociacoes | Negociações (141) | — | Relatórios > Negociações | Negociações (142) | sem título de página (src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx:110) | Relatório de negociações |
| /buyer-performance | Compradores (142) | — | Buyer-performance *(url)* | Performance Compradores (143) | Dashboard de Desempenho — src/pages/buyer/BuyerPerformanceDashboard.tsx:119,149 | Desempenho dos compradores |
| /aprovacoes | Aprovações (149) | — | Aprovações / Aprovacoes *(url)* | Aprovações (144) | Gestão de Aprovações — src/pages/aprovacoes/Aprovacoes.tsx:122 | Aprovações |
| /auditoria | Auditoria (150) | — | Auditoria / Auditoria *(url)* | Auditoria (145) | Trilha de Auditoria — src/pages/auditoria/Auditoria.tsx:111 | Auditoria |
| /seguranca | — | — | Segurança / Seguranca *(url)* | Segurança (146) e "Notificações" (179) | Central de Segurança — src/pages/seguranca/Seguranca.tsx:38 | Segurança |
| /perfil | — | — | Perfil *(url)* | Meu Perfil (180) | MEU PERFIL — src/pages/perfil/MeuPerfil.tsx:78-80 | Meu perfil |
| /gerar-ordem | — | — | Gerar Ordem | — (atalho: "Novo Pedido", src/hooks/useKeyboardShortcuts.ts:48) | Gerar Ordem de Compra — src/pages/gerar-ordem/GerarOrdem.tsx:481 | Gerar pedido |
| /admin/workflows | Workflows (151) | — | Admin > Workflows *(url)* / Administração > Workflows *(url)* | — | Workflow & Compliance — src/pages/admin/WorkflowAdmin.tsx:380 | Fluxos de aprovação |
| /admin/punchout | PunchOut | — | Admin > Punchout *(url)* / Administração > Punchout *(url)* | — | Catálogos PunchOut (cXML/OCI) — src/pages/admin/PunchOutCatalogs.tsx:187 | Catálogos PunchOut |
| /admin/erp | ERP Sync | — | Admin > Erp *(url)* / Administração > Erp *(url)* | — | CONECTORES ERP — src/pages/admin/ERPConnections.tsx:313-315 | Integração ERP |
| /admin/sourcing-pipeline | Sourcing Pipeline | — | Admin > Sourcing-pipeline *(url)* / Administração > Sourcing-pipeline *(url)* | — | Category Mgmt & Sourcing Pipeline — src/pages/admin/SourcingPipeline.tsx:87 | Projetos de compra |
| /admin/fiscal | Fiscal | — | Admin > Fiscal *(url)* / Administração > Fiscal *(url)* | — | Painel Fiscal e-Invoicing — src/pages/admin/FiscalDashboard.tsx:89 | Painel fiscal |
| /admin/docs | Documentação | — | Admin > Docs *(url)* / Administração > Docs *(url)* | Ajuda & Suporte (181) | Documentação Técnica — src/pages/admin/DeveloperDocs.tsx:283 | Documentação técnica |
| /admin/health | Saúde do Sistema | — | Admin > Health *(url)* / Administração > Health *(url)* | — | Saúde do Banco de Dados — src/pages/admin/HealthDashboard.tsx:410 | Saúde do sistema |
| /admin/telemetria | Telemetria | — | Admin > Telemetria *(url)* / Administração > Telemetria *(url)* | — | Telemetria de Queries — src/pages/admin-telemetria/AdminTelemetria.tsx:156 | Telemetria |
| /admin/dependency-health | Dep. Health | — | Admin > Dependency-health *(url)* / Administração > Dependency-health *(url)* | — | Saúde das Dependências — src/pages/admin/DependencyHealth.tsx:394 | Saúde das dependências |
| /admin/usuarios | Usuários e Papéis | — | Admin > Usuarios *(url)* / Administração > Usuarios *(url)* | — | USUÁRIOS E PAPÉIS — src/pages/admin/Usuarios.tsx:131 | Usuários e papéis |
| /admin/sso | SSO / SCIM | — | Admin > Sso *(url)* / Administração > Sso *(url)* | — | Single Sign-On (SSO) — src/pages/admin/SSOConfig.tsx:144 | Login corporativo (SSO) |
| /admin/scim-log | Log SCIM | — | Admin > Scim-log *(url)* / Administração > Scim-log *(url)* | — | Histórico de provisionamento SCIM — src/pages/admin/ScimProvisioningLog.tsx:84 | Histórico SCIM |
| /admin/cambio | Câmbio | — | Admin > Cambio *(url)* / Administração > Cambio *(url)* | — | Câmbio — src/pages/admin/CambioCotacoes.tsx:178 | Câmbio |
| /admin/storage-migration | Migração Storage | — | Admin > Storage-migration *(url)* / Administração > Storage-migration *(url)* | — | Migração de Storage por Tenant — src/pages/admin/StorageMigration.tsx:76 | Migração de arquivos |

Título da aba: "PROMO SUPPLY - Gestão de Compras" em todas, exceto `/admin/health` ("Saúde do Sistema \| Admin"). Decisão do dono: "Concorrências" para Sourcing/RFx (o módulo Licitações fica ao lado e pode confundir).

Ações da busca Ctrl+K com nome que não corresponde ao efeito: "Nova Solicitação" (src/features/layout/components/CommandPalette.tsx:158) e "Cadastrar Fornecedor" (:159) só abrem a lista; "Exportar Dados" (:160) abre `/relatorios`; "Notificações" (:179) abre `/seguranca`.

#### A.2 Mesmo conceito, vários termos (textos visíveis; nº e um exemplo)

| Conceito | Termo buscado | Ocorrências (exemplo) | Usar |
|---|---|---|---|
| Fornecedor | `fornecedor` | 379 (src/components/compras/AISupplierSuggestion.tsx:82) | fornecedor |
|  | `parceiro\|partner` | 21 (src/components/compras/PriceHistoryModal.tsx:158) | fornecedor |
|  | `supplier` | 12 (src/components/compras/AISupplierSuggestion.tsx:181) | fornecedor |
| Economia | `economia` | 55 (src/components/compras/AdvancedProcurementKPIs.tsx:223) | economia |
|  | `saving` | 34 (src/components/compras/AdvancedProcurementKPIs.tsx:464) | economia |
| Pedido | `pedido` | 307 (src/components/compras/BuyerDrilldownModal.tsx:206) | pedido |
|  | `ordem de compra\|ordens de compra` | 15 (src/components/compras/ContractDetailsModal.tsx:452) | pedido |
| Desempenho | `desempenho` | 4 (src/components/ui/illustrated-empty-state.tsx:224) | desempenho |
|  | `performance` | 32 (src/components/compras/BuyerDrilldownModal.tsx:81) | desempenho |
| Conformidade | `conformidade` | 10 (src/components/compras/SLABySupplierAnalysis.tsx:100) | conformidade |
|  | `compliance` | 19 (src/components/auditoria/RlsCompliancePanel.tsx:44) | conformidade |
| Painel | `painel` | 17 (src/components/admin/InstallReportHelp.tsx:83) | painel |
|  | `dashboard` | 21 (src/components/compras/DraggableDashboard.tsx:442) | painel |
| Prazo | `prazo de entrega` | 11 (src/components/compras/ComparadorCotacoes.tsx:269) | prazo de entrega |
|  | `lead time` | 11 (src/components/compras/PriceComparator.tsx:446) | prazo de entrega |
| Apagar | `excluir\|exclus` | 75 (src/components/compras/ContractDetailsModal.tsx:202) | excluir (apaga o registro) |
|  | `remover\|remo[cç]` | 49 (src/components/compras/FornecedorModal.tsx:272) | remover (só tira da lista) |
|  | `apagar` | 9 (src/components/filtros/SavedFiltersMenu.tsx:128) | excluir |
| E-mail | `e-mail` | 39 (src/components/compras/DigitalSignature.tsx:327) | e-mail |
|  | `\bemail` | 24 (src/components/compras/DigitalSignature.tsx:188) | e-mail |
| Nota do fornecedor | `\bnota\b(?! fiscal)` | 37 (src/components/compras/EditarRequisitoQualificacao.tsx:104) | nota |
|  | `score` | 18 (src/components/compras/ComparadorCotacoes.tsx:479) | nota |
|  | `pontua` | 15 (src/components/compras/ComparadorCotacoes.tsx:205) | nota |
| Negativa | `rejeit` | 30 (src/components/compras/FiltrosAvancados.tsx:81) | recusar |
|  | `recus` | 25 (src/components/compras/RankingCotacoes.tsx:450) | recusar |
| Aprovação | `fluxo de aprova` | 13 (src/components/compras/NovaSolicitacaoModal.tsx:564) | fluxo de aprovação |
|  | `workflow` | 36 (src/components/admin/DateFnsUsagePanel.tsx:211) | fluxo de aprovação |
|  | `al[cç]ada` | 10 (src/components/compras/NovaSolicitacaoModal.tsx:562) | regra de aprovação |
| Procurar | `buscar` | 56 (src/components/auditoria/SecurityDefinerPanel.tsx:244) | buscar |
|  | `pesquisar` | 3 (src/features/layout/components/AdvancedSearch.tsx:229) | buscar |
| Enfeite | `neural` | 11 (src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:151) | (remover) |
|  | `\belite\b` | 4 (src/components/compras/StrategicQuoteTable.tsx:183) | (remover) |

Selos de enfeite no cabeçalho, todos em inglês: src/pages/cotacao/Cotacao.tsx:456, src/pages/relatorios/Relatorios.tsx:205-206, src/pages/acompanhamento/Acompanhamento.tsx:338, src/pages/pagamentos/Pagamentos.tsx:164, src/pages/contratos/Contratos.tsx:134, src/pages/fornecedores/SupplierPerformance.tsx:40-41, src/components/compras/ExecutiveDashboard.tsx:241-242. Proposta: remover ou trocar por uma frase útil.

### B. Inglês e jargão

| Grupo | Textos distintos | Ocorrências |
|---|---|---|
| B.1 Texto em inglês/jargão com tradução pronta — uso diário | 384 | 422 |
| B.1 Idem — administração e segurança | 13 | 13 |
| B.2 Texto em português com termo em inglês/jargão — uso diário | 191 | 197 |
| B.2 Idem — administração e segurança | 120 | 125 |
| **Total a corrigir** | 708 | 757 |
| B.3 Identificador técnico (arquivo, comando, sigla, marca): manter | 182 | 233 |

Vendor fora da conta. Siglas mantidas: SLA, KPI, ROI, NF-e, SKU, MFA, SSO, SCIM, API, ERP, PDF, CSV. "SLA" pode virar "prazo" onde só mede entrega. Textos citados por testes precisam mudar junto com eles (ex.: `src/components/compras/__tests__/solicitacaoCardBotoesDestino.test.tsx`).

#### B.1 Uso diário: texto atual e proposta

| Arquivo:linha | Atual | Proposta |
|---|---|---|
| src/components/compras/AISupplierSuggestion.tsx:104 | Sourcing Intelligence | Análise de fornecedores |
| src/components/compras/AISupplierSuggestion.tsx:107 | Fallback | Sem IA (regra padrão) |
| src/components/compras/AISupplierSuggestion.tsx:109 | Analyzed | Analisado |
| src/components/compras/AISupplierSuggestion.tsx:111 | Not Run | Não executado |
| src/components/compras/AISupplierSuggestion.tsx:166 | Match | Aderência |
| src/components/compras/AISupplierSuggestion.tsx:181 | Rerun Supplier Analysis | Analisar de novo |
| src/components/compras/AISupplierSuggestion.tsx:181 | Run Supplier Analysis | Analisar fornecedores |
| src/components/compras/AdvancedProcurementKPIs.tsx:210 | ROI Procurement | Retorno de compras |
| src/components/compras/AdvancedProcurementKPIs.tsx:235 | Maverick Spend | Compras fora do contrato |
| src/components/compras/AdvancedProcurementKPIs.tsx:262, src/components/compras/ExecutiveDashboard.tsx:327 | Contract Compliance | Compras com contrato |
| src/components/compras/AdvancedProcurementKPIs.tsx:294 | Cost Avoidance | Custo evitado |
| src/components/compras/AdvancedProcurementKPIs.tsx:327 | PO Cycle Time | Tempo até o pedido |
| src/components/compras/AdvancedProcurementKPIs.tsx:407 | First-Time Match Rate | Notas conferidas de primeira |
| src/components/compras/AdvancedProcurementKPIs.tsx:422 | Matched | Conferidas |
| src/components/compras/AdvancedProcurementKPIs.tsx:464 | Savings Realization | Economia realizada |
| src/components/compras/BulkOperationsPreview.tsx:291 | IA Strategic Intelligence | Análise da IA |
| src/components/compras/BulkPlanningConsole.tsx:195 | Planning Console | Planejamento de compras |
| src/components/compras/BulkPlanningConsole.tsx:376 | Savings Projetado | Economia projetada |
| src/components/compras/BulkPlanningConsole.tsx:385 | IA Strategic Insight | Análise da IA |
| src/components/compras/BulkPlanningConsole.tsx:414 | target_saving_pct | meta de economia |
| src/components/compras/BulkPlanningConsole.tsx:414 | sourcing_projects | projetos de compra |
| src/components/compras/BulkPlanningConsole.tsx:427 | IA Decision Support | Apoio da IA à decisão |
| src/components/compras/BuscaAutomatica.tsx:61, src/components/compras/FilterFavoritesManager.tsx:127, src/components/compras/FiltrosAvancados.tsx:168, src/components/compras/FiltrosAvancados.tsx:202 | Active | Ativo |
| src/components/compras/BuyerPerformancePanel.tsx:145 | Top Economias | Maiores economias |
| src/components/compras/ComparadorCotacoes.tsx:479, src/pages/qualificacao/QualificacaoFornecedores.tsx:279, src/pages/sourcing/RFxDetails.tsx:265, src/pages/sourcing/RFxDetails.tsx:352 | Score | Nota |
| src/components/compras/CostCenterPerformanceAnalysis.tsx:177 | Performance Detalhada | Desempenho detalhado |
| src/components/compras/CostCenterPerformanceAnalysis.tsx:247 | OVER | Acima |
| src/components/compras/DashboardInsights.tsx:152 | Insights Inteligentes | Análises |
| src/components/compras/DraggableDashboard.tsx:331 | Widgets Ocultos | Blocos ocultos |
| src/components/compras/DraggableDashboard.tsx:406 | Widgets | Blocos |
| src/components/compras/DraggableDashboard.tsx:444 | Editar dashboard | Editar painel |
| src/components/compras/EnhancedKpiCard.tsx:134, src/components/compras/executive/ExecutiveMetricCard.tsx:134 | TARGET INDEX | Índice da meta |
| src/components/compras/ExecutiveDashboard.tsx:239 | Executive Dashboard | Painel executivo |
| src/components/compras/ExecutiveDashboard.tsx:241 | Real-time Intelligence | Dados em tempo real |
| src/components/compras/ExecutiveDashboard.tsx:242 | • Global Procurement Control | (remover) |
| src/components/compras/ExecutiveDashboard.tsx:250 | Comparing | Comparando |
| src/components/compras/ExecutiveDashboard.tsx:270 | EXPORT REPORT | Exportar relatório |
| src/components/compras/ExecutiveDashboard.tsx:313 | ${}% optimization | ${}% de economia |
| src/components/compras/ExecutiveDashboard.tsx:318 | Orders Volume | Volume de pedidos |
| src/components/compras/ExecutiveDashboard.tsx:370 | Strategic Intelligence | Análise estratégica |
| src/components/compras/FilterFavoritesManager.tsx:86 | SAVE PRESET | Salvar filtro |
| src/components/compras/FilterFavoritesManager.tsx:96 | Save Filter Preset | Salvar filtro |
| src/components/compras/FilterFavoritesManager.tsx:101 | Preset Name | Nome do filtro |
| src/components/compras/FilterFavoritesManager.tsx:104 | Ex: Electronics - Q2 Strategy | Ex.: Eletrônicos - 2º trimestre |
| src/components/compras/FilterFavoritesManager.tsx:111 | Configuration Snapshot: | Filtros que serão salvos: |
| src/components/compras/FilterFavoritesManager.tsx:114 | Category | Categoria |
| src/components/compras/FilterFavoritesManager.tsx:118 | Supplier | Fornecedor |
| src/components/compras/FilterFavoritesManager.tsx:122 | Period | Período |
| src/components/compras/FilterFavoritesManager.tsx:126 | Comparison | Comparação |
| src/components/compras/FilterFavoritesManager.tsx:127 | Inactive | Inativa |
| src/components/compras/FilterFavoritesManager.tsx:134, src/components/compras/RankingCotacoes.tsx:519 | Cancel | Cancelar |
| src/components/compras/FilterFavoritesManager.tsx:141 | Processing... | Salvando... |
| src/components/compras/FilterFavoritesManager.tsx:141 | Confirm Save | Salvar filtro |
| src/components/compras/FilterFavoritesManager.tsx:156 | FAVORITES | Filtros salvos |
| src/components/compras/FilterFavoritesManager.tsx:169 | Loading presets... | Carregando filtros... |
| src/components/compras/FilterFavoritesManager.tsx:178 | Save your frequently used filters for instant executive access. | Salve os filtros que você mais usa. |
| src/components/compras/FilterFavoritesManager.tsx:183 | Saved Presets | Filtros salvos |
| src/components/compras/FilterFavoritesManager.tsx:194 | Default | Padrão |
| src/components/compras/FilterFavoritesManager.tsx:210 | Current default | Padrão atual |
| src/components/compras/FilterFavoritesManager.tsx:226 | Remove preset | Excluir filtro |
| src/components/compras/FiltrosAvancados.tsx:156 | Advanced Filtering | Filtros avançados |
| src/components/compras/FiltrosAvancados.tsx:166 | Timeframe | Período |
| src/components/compras/FiltrosAvancados.tsx:175 | Start Date | Data inicial |
| src/components/compras/FiltrosAvancados.tsx:184 | End Date | Data final |
| src/components/compras/FiltrosAvancados.tsx:200 | Value Range | Faixa de valor |
| src/components/compras/FiltrosAvancados.tsx:231 | Entities | Fornecedores e pessoas |
| src/components/compras/FiltrosAvancados.tsx:254 | Priorities | Prioridades |
| src/components/compras/FiltrosAvancados.tsx:281 | Reset | Limpar |
| src/components/compras/FiltrosAvancados.tsx:284 | Apply Filters | Aplicar filtros |
| src/components/compras/IAAdvisor.tsx:33 | IA Procurement Advisor | Assistente de compras |
| src/components/compras/KPITargetsConfig.tsx:146 | Limite Warning (%) | Limite de atenção (%) |
| src/components/compras/KPITargetsConfig.tsx:174 | Limite Critical (%) | Limite crítico (%) |
| src/components/compras/KPITargetsConfig.tsx:200 | Preview: | Prévia: |
| src/components/compras/NeuralFollowUpMonitor.tsx:116 | Follow-up enviado | Cobrança enviada |
| src/components/compras/NeuralFollowUpMonitor.tsx:174 | Disparar follow-up | Enviar cobrança |
| src/components/compras/PriceComparator.tsx:446 | Lead time | Prazo de entrega |
| src/components/compras/PriceComparator.tsx:670 | Rating | Avaliação |
| src/components/compras/PriceComparator.tsx:739 | Insights | Análises |
| src/components/compras/PriceHistoryModal.tsx:214 | Saving Potencial | Economia possível |
| src/components/compras/PriceHistoryModal.tsx:245 | Matriz Competitiva | Comparação entre fornecedores |
| src/components/compras/PriceHistoryModal.tsx:384 | Sourcing Recomendado | Fornecedor recomendado |
| src/components/compras/ProductSupplierManager.tsx:62, src/components/compras/RankingCotacoes.tsx:180, src/components/compras/RankingCotacoes.tsx:355, src/components/compras/SLABySupplierAnalysis.tsx:121, src/components/compras/SourcingHistoryConsole.tsx:1212 | Lead Time | Prazo de entrega |
| src/components/compras/ProductionRoutingEngine.tsx:45 | LONGO LEAD TIME (${} DIAS) | Prazo longo (${} dias) |
| src/components/compras/ProductionRoutingEngine.tsx:142 | Sourcing Intelligence (Ecosystem) | Fornecedores sugeridos |
| src/components/compras/QualificationHistoryTimeline.tsx:14 | Score Atualizado | Nota atualizada |
| src/components/compras/RankingCotacoes.tsx:76 | Gold Choice | 1º lugar |
| src/components/compras/RankingCotacoes.tsx:77 | Silver Runner | 2º lugar |
| src/components/compras/RankingCotacoes.tsx:78 | Bronze Value | 3º lugar |
| src/components/compras/RankingCotacoes.tsx:159 | Dynamic Ranking: Price ( | Ordem por preço ( |
| src/components/compras/RankingCotacoes.tsx:159 | %) • Delivery ( | %), prazo ( |
| src/components/compras/RankingCotacoes.tsx:159 | %) • Stock ( | %) e estoque ( |
| src/components/compras/RankingCotacoes.tsx:166 | Weight Config | Ajustar pesos |
| src/components/compras/RankingCotacoes.tsx:172 | Decision Weights | Pesos da decisão |
| src/components/compras/RankingCotacoes.tsx:174 | Calibrate how AI ranks these proposals based on your current strategy. | Defina quanto cada critério pesa na ordem das propostas. |
| src/components/compras/RankingCotacoes.tsx:179 | Price Efficiency | Preço |
| src/components/compras/RankingCotacoes.tsx:181 | Stock Reliability | Estoque |
| src/components/compras/RankingCotacoes.tsx:207 | Sum must equal 100% for precise calculation. | A soma precisa dar 100%. |
| src/components/compras/RankingCotacoes.tsx:219 | Qualified | Qualificada |
| src/components/compras/RankingCotacoes.tsx:247 | Score: | Nota: |
| src/components/compras/RankingCotacoes.tsx:254 | AI Decision Matrix | Como a IA pontuou |
| src/components/compras/RankingCotacoes.tsx:259 | Price Index | Preço |
| src/components/compras/RankingCotacoes.tsx:260 | Timeline Index | Prazo |
| src/components/compras/RankingCotacoes.tsx:261 | Quality & Risk | Qualidade e risco |
| src/components/compras/RankingCotacoes.tsx:280 | This ranking accounts for supplier performance history, lead time reliability, and net unit cost optimization. | A ordem considera histórico, prazo e preço líquido do fornecedor. |
| src/components/compras/RankingCotacoes.tsx:301 | SELECTED | Selecionada |
| src/components/compras/RankingCotacoes.tsx:309 | Best Value | Melhor preço |
| src/components/compras/RankingCotacoes.tsx:314 | Fastest Delivery | Entrega mais rápida |
| src/components/compras/RankingCotacoes.tsx:322 | Unit Cost | Preço unitário |
| src/components/compras/RankingCotacoes.tsx:358 | Days | Dias |
| src/components/compras/RankingCotacoes.tsx:362 | Inventory | Estoque |
| src/components/compras/RankingCotacoes.tsx:366, src/components/compras/SolicitacaoCard.tsx:333, src/components/compras/SolicitacaoKanban.tsx:159 | UNITS | un. |
| src/components/compras/RankingCotacoes.tsx:371 | (LOW) | (baixo) |
| src/components/compras/RankingCotacoes.tsx:381 | Logistic: | Frete: |
| src/components/compras/RankingCotacoes.tsx:384 | Payment: | Pagamento: |
| src/components/compras/RankingCotacoes.tsx:403 | CONFIRMED | Selecionada |
| src/components/compras/RankingCotacoes.tsx:406 | SELECT | Selecionar |
| src/components/compras/RankingCotacoes.tsx:482 | Prime Choice | Recomendada |
| src/components/compras/RankingCotacoes.tsx:499 | Selection Variance | Escolha diferente da recomendada |
| src/components/compras/RankingCotacoes.tsx:502 | You are selecting a supplier that deviates from the AI Prime Choice recommendation. Please provide justificat… | Você escolheu uma proposta diferente da recomendada. Justifique. |
| src/components/compras/RankingCotacoes.tsx:507 | Rationale | Justificativa |
| src/components/compras/RankingCotacoes.tsx:510 | Ex: Offline pricing agreement, existing MSA terms, or preferred logistics partnership... | Ex.: acordo comercial vigente, logística preferencial |
| src/components/compras/RankingCotacoes.tsx:526 | Confirm Selection | Confirmar escolha |
| src/components/compras/RiskHeatMap.tsx:49, src/pages/admin/SourcingPipeline.tsx:243 | Finance | Financeiro |
| src/components/compras/RiskHeatMap.tsx:49 | Financial health & stability | Saúde financeira |
| src/components/compras/RiskHeatMap.tsx:50 | Ops | Operação |
| src/components/compras/RiskHeatMap.tsx:50 | Operational capacity & processes | Capacidade e processos |
| src/components/compras/RiskHeatMap.tsx:51, src/components/compras/SupplierRankingPanel.tsx:106 | Quality | Qualidade |
| src/components/compras/RiskHeatMap.tsx:51 | Compliance & defect history | Conformidade e defeitos |
| src/components/compras/RiskHeatMap.tsx:52 | Logistics | Logística |
| src/components/compras/RiskHeatMap.tsx:52 | SLA & On-time performance | Entregas no prazo |
| src/components/compras/RiskHeatMap.tsx:53 | Reliance | Dependência |
| src/components/compras/RiskHeatMap.tsx:53 | Supplier dependency ratio | Dependência do fornecedor |
| src/components/compras/RiskHeatMap.tsx:152 | Low Risk | Risco baixo |
| src/components/compras/RiskHeatMap.tsx:153 | Moderate | Moderado |
| src/components/compras/RiskHeatMap.tsx:154 | High Risk | Risco alto |
| src/components/compras/RiskHeatMap.tsx:155, src/components/compras/RiskHeatMap.tsx:290 | Critical | Crítico |
| src/components/compras/RiskHeatMap.tsx:167 | Intelligence Risk Matrix | Matriz de risco |
| src/components/compras/RiskHeatMap.tsx:175 | Partner Entity | Fornecedor |
| src/components/compras/RiskHeatMap.tsx:192 | Network Vol | Volume comprado |
| src/components/compras/RiskHeatMap.tsx:246 | EXPOSURE: | Exposição: |
| src/components/compras/RiskHeatMap.tsx:278 | Critical Exposure Alerts | Alertas de risco crítico |
| src/components/compras/RiskHeatMap.tsx:294 | RISK | Risco |
| src/components/compras/SLABySupplierAnalysis.tsx:280 | Melhor Performance | Melhor desempenho |
| src/components/compras/SLABySupplierAnalysis.tsx:328 | Ranking | Classificação |
| src/components/compras/SLABySupplierAnalysis.tsx:408 | lead time | prazo de entrega |
| src/components/compras/SolicitacaoCard.tsx:75 | Quote Now | Cotar |
| src/components/compras/SolicitacaoCard.tsx:79 | View Quotes | Ver cotações |
| src/components/compras/SolicitacaoCard.tsx:83 | Generate PO | Gerar pedido |
| src/components/compras/SolicitacaoCard.tsx:84, src/components/compras/SolicitacaoCard.tsx:88 | View | Ver |
| src/components/compras/SolicitacaoCard.tsx:87 | Pay Now | Ver pagamento |
| src/components/compras/SolicitacaoCard.tsx:91 | Track Order | Acompanhar pedido |
| src/components/compras/SolicitacaoCard.tsx:95 | Track Delivery | Acompanhar entrega |
| src/components/compras/SolicitacaoCard.tsx:99 | View Order | Ver pedido |
| src/components/compras/SolicitacaoCard.tsx:102 | View Details | Ver detalhes |
| src/components/compras/SolicitacaoCard.tsx:358, src/components/compras/SolicitacaoKanban.tsx:163 | DUE: | Prazo: |
| src/components/compras/SolicitacaoCard.tsx:371 | Proposals Received | Propostas recebidas |
| src/components/compras/SolicitacaoCard.tsx:373 | Best: | Melhor: |
| src/components/compras/SolicitacaoCard.tsx:380 | Supplier: | Fornecedor: |
| src/components/compras/SolicitacaoCard.tsx:429, src/components/compras/SolicitacaoCard.tsx:431 | Duplicate | Duplicar |
| src/components/compras/SolicitacaoKanban.tsx:53 | Pending Quote | Aguardando cotação |
| src/components/compras/SolicitacaoKanban.tsx:54 | In Quotation | Em cotação |
| src/components/compras/SolicitacaoKanban.tsx:55 | Approved | Aprovada |
| src/components/compras/SolicitacaoKanban.tsx:56 | PO Created | Pedido gerado |
| src/components/compras/SolicitacaoKanban.tsx:57 | Payment Pending | Aguardando pagamento |
| src/components/compras/SolicitacaoKanban.tsx:58 | Paid | Paga |
| src/components/compras/SolicitacaoKanban.tsx:59 | In Transit | Em trânsito |
| src/components/compras/SolicitacaoKanban.tsx:60 | Delivered | Entregue |
| src/components/compras/SolicitacaoKanban.tsx:61 | Rejected | Recusada |
| src/components/compras/SolicitacaoKanban.tsx:62 | Cancelled | Cancelada |
| src/components/compras/SolicitacaoKanban.tsx:112, src/components/pagamentos/PagamentoAdvancedKPIs.tsx:94 | Overdue | Atrasada |
| src/components/compras/SolicitacaoKanban.tsx:113 | Urgent | Urgente |
| src/components/compras/SolicitacaoKanban.tsx:114, src/pages/cotacao/Cotacao.tsx:504 | Priority | Prioridade |
| src/components/compras/SolicitacaoKanban.tsx:169 | VALUE | Valor |
| src/components/compras/SolicitacaoKanban.tsx:205 | Drop Here | Solte aqui |
| src/components/compras/SolicitacaoKanban.tsx:205 | Empty Stage | Nenhum item |
| src/components/compras/SolicitacaoKanban.tsx:266 | Pipeline Updated | Etapa atualizada |
| src/components/compras/SolicitacaoKanban.tsx:267 | ${} moved to ${} | ${} foi para ${} |
| src/components/compras/SourcingHistoryConsole.tsx:249 | Dossier exportado | Dossiê exportado |
| src/components/compras/SourcingHistoryConsole.tsx:428 | Gerar Dossier Combinado | Gerar dossiê |
| src/components/compras/SourcingHistoryConsole.tsx:592 | % Economy | % de economia |
| src/components/compras/SourcingHistoryConsole.tsx:720 | Health Index Global | Índice geral |
| src/components/compras/SourcingHistoryConsole.tsx:838 | Sourcing Atual | Cotação atual |
| src/components/compras/SourcingHistoryConsole.tsx:880 | Spread % | Diferença % |
| src/components/compras/SourcingHistoryConsole.tsx:887 | Benchmark exportado | Comparativo exportado |
| src/components/compras/SourcingHistoryConsole.tsx:902 | Status Sourcing | Situação |
| src/components/compras/SourcingHistoryConsole.tsx:1068 | Deep Scan | Analisar histórico |
| src/components/compras/SourcingHistoryConsole.tsx:1087 | Audit Log exportado | Histórico exportado |
| src/components/compras/SourcingHistoryConsole.tsx:1090 | Audit Log | Exportar histórico |
| src/components/compras/SourcingHistoryConsole.tsx:1143 | GENERAL SUPPLIER | Sem fornecedor |
| src/components/compras/SourcingIntelligenceWidget.tsx:89, src/stores/dashboardLayoutStore.ts:57 | Sourcing Predictive Intelligence | Previsão de compras |
| src/components/compras/SpendAnalytics.tsx:58 | World-Class Standard | (remover) |
| src/components/compras/StrategicQuoteTable.tsx:183 | Elite Choice | Recomendada |
| src/components/compras/SupplierAlertsPanel.tsx:93 | CREDIT LIMIT EXCEEDED: ${}% Usage | Limite de crédito estourado: ${}% usado |
| src/components/compras/SupplierAlertsPanel.tsx:93 | CREDIT LIMIT NEAR CAP: ${}% Usage | Limite de crédito quase no fim: ${}% usado |
| src/components/compras/SupplierAlertsPanel.tsx:106 | SLA COMPLIANCE DROP: ${}% | Entregas no prazo caíram para ${}% |
| src/components/compras/SupplierAlertsPanel.tsx:131 | Active Surveillance | Fornecedores monitorados |
| src/components/compras/SupplierAlertsPanel.tsx:135 | Threshold: | Limite: |
| src/components/compras/SupplierAlertsPanel.tsx:139 | Breaches | Descumprimentos |
| src/components/compras/SupplierAlertsPanel.tsx:149 | Monitored | Monitorados |
| src/components/compras/SupplierAlertsPanel.tsx:155 | Compliant | No prazo |
| src/components/compras/SupplierAlertsPanel.tsx:161 | Failing | Fora do prazo |
| src/components/compras/SupplierAlertsPanel.tsx:168 | Alert Stream ( | Alertas ( |
| src/components/compras/SupplierAlertsPanel.tsx:171 | Network Matrix | Mapa de fornecedores |
| src/components/compras/SupplierAlertsPanel.tsx:220 | Initializing Network Visualization... | Carregando mapa... |
| src/components/compras/SupplierEcosystemSection.tsx:122 | Ecosystem Database | Base de fornecedores |
| src/components/compras/SupplierRankingPanel.tsx:84 | Global Orders | Pedidos |
| src/components/compras/SupplierRankingPanel.tsx:90 | Points | Pontos |
| src/components/compras/SupplierRankingPanel.tsx:105 | Delivery | Entrega |
| src/components/compras/SupplierRankingPanel.tsx:210 | Performance Rankings | Classificação de fornecedores |
| src/components/compras/SupplierRankingPanel.tsx:219 | 7 Days | 7 dias |
| src/components/compras/SupplierRankingPanel.tsx:220 | 30 Days | 30 dias |
| src/components/compras/SupplierRankingPanel.tsx:221 | 90 Days | 90 dias |
| src/components/compras/SupplierRankingPanel.tsx:232 | Ranking Weights | Pesos da classificação |
| src/components/compras/SupplierRankingPanel.tsx:234 | SLA COMPLIANCE | Entregas no prazo |
| src/components/compras/SupplierRankingPanel.tsx:235 | LOGISTICS PRECISION | Precisão da entrega |
| src/components/compras/SupplierRankingPanel.tsx:236 | PRODUCT QUALITY | Qualidade do produto |
| src/components/compras/SupplierRankingPanel.tsx:249 | Alpha Partner | Melhor fornecedor |
| src/components/compras/SupplierRankingPanel.tsx:254 | Network Average | Média geral |
| src/components/compras/SupplierRankingPanel.tsx:255 | Partners | Fornecedores |
| src/components/compras/SupplierScorecard.tsx:74 | Last 7 Days | Últimos 7 dias |
| src/components/compras/SupplierScorecard.tsx:75 | Last 30 Days | Últimos 30 dias |
| src/components/compras/SupplierScorecard.tsx:76 | Last 90 Days | Últimos 90 dias |
| src/components/compras/SupplierScorecard.tsx:77 | Last Year | Último ano |
| src/components/compras/SupplierScorecard.tsx:83, src/components/compras/SupplierScorecard.tsx:86 | All Categories | Todas as categorias |
| src/components/compras/SupplierScorecard.tsx:96 | Avg Partner Score | Nota média |
| src/components/compras/SupplierScorecard.tsx:97 | Low Risk Partners | Risco baixo |
| src/components/compras/SupplierScorecard.tsx:98 | Moderate Risk | Risco moderado |
| src/components/compras/SupplierScorecard.tsx:99 | Critical Partners | Risco crítico |
| src/components/compras/SupplierScorecard.tsx:114 | Partner Performance Scorecard | Avaliação de fornecedores |
| src/components/compras/SupplierScorecard.tsx:160 | RISK: | Risco: |
| src/components/compras/SupplierScorecard.tsx:164 | Orders | Pedidos |
| src/components/compras/SupplierScorecard.tsx:165 | Days Avg | Dias (média) |
| src/components/compras/SupplierScorecard.tsx:166 | % Defect Rate | % de defeito |
| src/components/compras/TrendAnalysisCharts.tsx:99 | Top 5 Categorias | 5 maiores categorias |
| src/components/compras/approval/WorkflowDLQPanel.tsx:86 | Retry | Reprocessar |
| src/components/compras/enhanced-kpi/EnhancedKpiHelpers.tsx:115 | Target Achieved | Meta atingida |
| src/components/compras/enhanced-kpi/EnhancedKpiHelpers.tsx:115 | ${}% of Target | ${}% da meta |
| src/components/compras/executive/ExecutiveAIInsights.tsx:94 | Excelente Compliance | Ótima conformidade |
| src/components/compras/executive/ExecutiveAIInsights.tsx:151 | AI Strategic Insights | Análises da IA |
| src/components/compras/executive/ExecutiveDrillDownModal.tsx:51 | Performance: ${} | Desempenho: ${} |
| src/components/compras/executive/ExecutiveDrillDownModal.tsx:92 | Savings Realizados | Economia realizada |
| src/components/compras/executive/ExecutiveFiltersBar.tsx:48 | Filter Engine | Filtros |
| src/components/compras/executive/ExecutiveFiltersBar.tsx:53 | Purchasing Category | Categoria |
| src/components/compras/executive/ExecutiveFiltersBar.tsx:68 | Strategic Supplier | Fornecedor |
| src/components/compras/executive/ExecutiveFiltersBar.tsx:108 | AI Smart Optimization | Sugestão da IA |
| src/components/compras/executive/ExecutiveFiltersBar.tsx:132 | Active Filters: | Filtros ativos: |
| src/components/compras/executive/ExecutiveMetricCard.tsx:118 | BASELINE | Referência |
| src/components/compras/executive/ExecutivePendingActions.tsx:26 | Pending Critical Actions | Pendências críticas |
| src/components/compras/executive/ExecutivePendingActions.tsx:87 | Impact Value | Valor afetado |
| src/components/compras/executive/ExecutivePendingActions.tsx:111 | Zero Critical Risks | Nenhum risco crítico |
| src/components/compras/executive/ExecutiveTablesRow.tsx:43 | Top 5 Suppliers | 5 maiores fornecedores |
| src/components/compras/executive/ExecutiveTablesRow.tsx:83 | — savings | — de economia |
| src/components/compras/executive/ExecutiveTablesRow.tsx:85 | savings | de economia |
| src/components/compras/executive/ExecutiveTablesRow.tsx:121 | Buyer Performance | Desempenho dos compradores |
| src/components/compras/executive/KraljicMatrix.tsx:48 | Leverage | Alavancagem |
| src/components/compras/executive/KraljicMatrix.tsx:55 | Strategic | Estratégico |
| src/components/compras/executive/KraljicMatrix.tsx:62 | Routine | Não crítico |
| src/components/compras/executive/KraljicMatrix.tsx:69 | Bottleneck | Gargalo |
| src/components/compras/executive/KraljicMatrix.tsx:115 | Kraljic Strategy Matrix | Matriz de Kraljic |
| src/components/compras/executive/KraljicMatrix.tsx:129 | Strategic mapping of categories based on financial impact (Spend) and supply risk. | Categorias por impacto no gasto e risco de fornecimento. |
| src/components/compras/executive/KraljicMatrix.tsx:152 | Supply Risk | Risco de fornecimento |
| src/components/compras/executive/KraljicMatrix.tsx:153 | Financial Impact (Spend) | Impacto no gasto |
| src/components/compras/executive/KraljicMatrix.tsx:229 | STRATEGY: | Estratégia: |
| src/components/compras/executive/KraljicMatrix.tsx:241 | AI Strategic Advisory | Recomendação da IA |
| src/components/compras/executive/PriceVarianceAnalysis.tsx:24, src/components/compras/executive/PriceVarianceAnalysis.tsx:44 | Price Variance (SKU) | Variação de preço por item |
| src/components/compras/executive/PriceVarianceAnalysis.tsx:77 | Variance: | Variação: |
| src/components/compras/executive/PriceVarianceAnalysis.tsx:103 | Opportunity: | Oportunidade: |
| src/components/compras/pending-approvals/ApprovalModals.tsx:158 | IA Decision Support Active | Apoio da IA ativo |
| src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:543 | Fast Track Habilitado | Compra urgente liberada |
| src/components/compras/solicitacao/SolicitacaoReviewStep.tsx:42 | STEP 01 | Etapa 1 |
| src/components/compras/solicitacao/SolicitacaoReviewStep.tsx:69 | STEP 02 | Etapa 2 |
| src/components/compras/solicitacao/SolicitacaoReviewStep.tsx:101 | STEP 03 | Etapa 3 |
| src/components/compras/solicitacao/SolicitacaoReviewStep.tsx:146 | Fast Track | Compra urgente |
| src/components/pagamentos/PagamentoAdvancedKPIs.tsx:93 | Pending | Pendentes |
| src/components/pagamentos/PagamentoAdvancedKPIs.tsx:95 | Paid (Month) | Pagos no mês |
| src/components/pagamentos/PagamentoAdvancedKPIs.tsx:96 | Avg days to pay | Dias até pagar (média) |
| src/components/pagamentos/PagamentoAdvancedKPIs.tsx:97 | On Time | No prazo |
| src/components/pagamentos/PagamentoAdvancedKPIs.tsx:98 | Due Today | Vencem hoje |
| src/components/pagamentos/PagamentoAdvancedKPIs.tsx:98 | +${} in 7 days | +${} em 7 dias |
| src/components/pagamentos/PagamentoAdvancedKPIs.tsx:105 | Aging Report (Overdue) | Vencidos por tempo de atraso |
| src/components/pagamentos/PagamentoAdvancedKPIs.tsx:109 | 0-7 days | 0 a 7 dias |
| src/components/pagamentos/PagamentoAdvancedKPIs.tsx:110 | 8-15 days | 8 a 15 dias |
| src/components/pagamentos/PagamentoAdvancedKPIs.tsx:111 | 16-30 days | 16 a 30 dias |
| src/components/pagamentos/PagamentoAdvancedKPIs.tsx:112 | 30+ days | Mais de 30 dias |
| src/components/pagamentos/PagamentoAdvancedKPIs.tsx:139 | Cash Out Forecast | Previsão de pagamentos |
| src/components/pagamentos/PagamentoAdvancedKPIs.tsx:143 | Next 30 days | Próximos 30 dias |
| src/components/pagamentos/PagamentoAdvancedKPIs.tsx:144 | 31-60 days | 31 a 60 dias |
| src/components/pagamentos/PagamentoAdvancedKPIs.tsx:145 | 61-90 days | 61 a 90 dias |
| src/components/pagamentos/ThreeWayMatchPanel.tsx:80 | Three-Way Match | Conferência pedido x recebimento x nota |
| src/components/pwa/PWAInstallPrompt.tsx:117 | Elite Native Experience | Aplicativo no celular |
| src/components/settings/TourSettingsPanel.tsx:91 | Tours Interativos | Apresentações guiadas |
| src/components/ui/breadcrumb.tsx:77 | More | Mais |
| src/components/ui/dialog.tsx:56, src/components/ui/sheet.tsx:62 | Close | Fechar |
| src/components/ui/enhanced-search.tsx:296 | Fuzzy | Aproximado |
| src/features/layout/components/AppSidebar.tsx:84, src/features/layout/components/CommandPalette.tsx:130, src/features/layout/components/QuickActionsFAB.tsx:97, src/features/layout/components/search/searchConfig.ts:67, src/hooks/useKeyboardShortcuts.ts:133 | Dashboard | Painel |
| src/features/layout/components/AppSidebar.tsx:112, src/pages/portal-fornecedor/PortalFornecedor.tsx:278 | Sourcing (RFx) | Concorrências |
| src/features/layout/components/AppSidebar.tsx:114, src/pages/portal-fornecedor/PortalFornecedor.tsx:246 | Compliance | Conformidade |
| src/features/layout/components/AppSidebar.tsx:128 | Performance | Desempenho |
| src/features/layout/components/AppSidebar.tsx:138, src/pages/historico/HistoricoCompras.tsx:482, src/pages/relatorios/Relatorios.tsx:203 | Analytics | Relatórios |
| src/features/layout/components/AppSidebar.tsx:151 | Workflows | Fluxos de aprovação |
| src/features/layout/components/AppSidebar.tsx:152 | PunchOut | PunchOut (nome do padrão) |
| src/features/layout/components/AppSidebar.tsx:153 | ERP Sync | Integração ERP |
| src/features/layout/components/AppSidebar.tsx:154 | Sourcing Pipeline | Projetos de compra |
| src/features/layout/components/AppSidebar.tsx:159 | Dep. Health | Dependências |
| src/features/layout/components/Breadcrumbs.tsx:89 | Toggle menu | Mostrar níveis |
| src/features/layout/components/CommandPalette.tsx:131 | Dashboard Executivo | Painel executivo |
| src/features/layout/components/CommandPalette.tsx:143 | Performance Compradores | Desempenho dos compradores |
| src/features/layout/components/GuidedBuyingAssistant.tsx:62 | Guided Buying | Compra guiada |
| src/features/layout/components/HeaderActions.tsx:37 | Abrir Command Palette | Abrir busca rápida |
| src/features/layout/components/LanguageSwitcher.tsx:23 | Alterar idioma / Change language | Alterar idioma |
| src/features/layout/components/LanguageSwitcher.tsx:26 | Toggle language | Alterar idioma |
| src/features/layout/components/LanguageSwitcher.tsx:41 | English | (nome do idioma, manter) |
| src/features/layout/components/QuickActionsFAB.tsx:175 | PROMO SUPPLY AI | Assistente |
| src/features/layout/components/chat/ChatArea.tsx:149 | IA INSIGHT | Análise da IA |
| src/features/layout/components/sla-settings/SupplierThresholdConfig.tsx:162, src/features/layout/components/sla-settings/SupplierThresholdConfig.tsx:172 | Threshold personalizado | Limite personalizado |
| src/features/layout/components/sla-settings/SupplierThresholdConfig.tsx:196 | Usando threshold global: | Usando o limite geral: |
| src/pages/acompanhamento/Acompanhamento.tsx:338 | • Supply Pipeline | (remover) |
| src/pages/acompanhamento/Acompanhamento.tsx:545, src/pages/contratos/Contratos.tsx:170 | Equity Value | Valor |
| src/pages/acompanhamento/Acompanhamento.tsx:554 | Flow Monitoring | Andamento |
| src/pages/acompanhamento/Acompanhamento.tsx:557 | Live Feed | Atualizações |
| src/pages/acompanhamento/Acompanhamento.tsx:566 | SLA HEALTH INDEX | Entregas no prazo |
| src/pages/acompanhamento/Acompanhamento.tsx:625 | Pipeline Detalhado | Andamento detalhado |
| src/pages/aprovacoes/Aprovacoes.tsx:174 | Config | Configurar |
| src/pages/catalogo-spot/CatalogoSpot.tsx:214 | Stock | Estoque |
| src/pages/catalogo-spot/SpotSyncPanel.tsx:124 | Quota hoje: | Cota de hoje: |
| src/pages/contratos/Contratos.tsx:134 | • Legal & Compliance | (remover) |
| src/pages/cotacao/Cotacao.tsx:453, src/pages/cotacao/Cotacao.tsx:929 | Quotation Cockpit | Cotações |
| src/pages/cotacao/Cotacao.tsx:456 | • Competitive Market Analysis | (remover) |
| src/pages/cotacao/Cotacao.tsx:463 | ADD QUOTE | Nova cotação |
| src/pages/cotacao/Cotacao.tsx:494 | Quantity | Quantidade |
| src/pages/cotacao/Cotacao.tsx:498 | Target Price | Preço-alvo |
| src/pages/cotacao/Cotacao.tsx:513 | Department | Departamento |
| src/pages/cotacao/Cotacao.tsx:539 | Promo Strategic Intelligence | Análise da IA |
| src/pages/cotacao/Cotacao.tsx:542 | Processing competitive scenarios and risk matrix... | Analisando propostas... |
| src/pages/cotacao/Cotacao.tsx:576 | Quotation Benchmarking ( | Comparação de propostas ( |
| src/pages/cotacao/Cotacao.tsx:605 | Awaiting offers for competitive analysis | Aguardando propostas para comparar |
| src/pages/cotacao/Cotacao.tsx:635 | Automated Inquiry Status | Situação da busca automática |
| src/pages/cotacao/Cotacao.tsx:675 | Market Intelligence | Preços de mercado |
| src/pages/cotacao/Cotacao.tsx:681 | Historical Benchmarks | Histórico de preços |
| src/pages/cotacao/Cotacao.tsx:682 | Price Variation Analysis | Variação de preço |
| src/pages/cotacao/Cotacao.tsx:691 | System monitors market fluctuations in real-time. Enable auto-search to capture peak global opportunities. | Ative a busca automática para acompanhar os preços. |
| src/pages/devolucoes/DevolucoesModals.tsx:460 | Timeline | Linha do tempo |
| src/pages/fornecedores/Fornecedores.tsx:402 | CLOUD ACTIVE | Ativo |
| src/pages/fornecedores/SupplierPerformance.tsx:37 | Intelligence Hub | Desempenho de fornecedores |
| src/pages/fornecedores/SupplierPerformance.tsx:40 | Advanced Performance Analytics | (remover) |
| src/pages/fornecedores/SupplierPerformance.tsx:41 | • Neural Network Monitoring | (remover) |
| src/pages/fornecedores/SupplierPerformance.tsx:52 | Scorecard | Avaliação |
| src/pages/fornecedores/SupplierPerformance.tsx:56 | Risk Map | Mapa de risco |
| src/pages/fornecedores/SupplierPerformance.tsx:64 | Surveillance | Monitoramento |
| src/pages/historico/HistoricoCompras.tsx:316 | Exportar Sourcing | Exportar cotações |
| src/pages/historico/HistoricoCompras.tsx:364 | SLA On-Time | Entregas no prazo |
| src/pages/historico/HistoricoCompras.tsx:470 | Sourcing | Concorrências |
| src/pages/historico/HistoricoSourcingTab.tsx:373 | Price Benchmark | Comparativo de preço |
| src/pages/historico/HistoricoSourcingTab.tsx:427 | SAVINGS | Economia |
| src/pages/historico/HistoricoSourcingTab.tsx:452 | Gap | Diferença |
| src/pages/historico/HistoricoSourcingTab.tsx:461 | Gerar Executive Sourcing Report | Gerar relatório |
| src/pages/kanban/KanbanWorkflow.tsx:148 | Kanban Workflow | Quadro de compras |
| src/pages/negociacao-ia/NegociacaoIA.tsx:437 | Score Oportunidade | Nota da oportunidade |
| src/pages/negociacao-ia/NegociacaoIA.tsx:538 | Key Arguments | Principais argumentos |
| src/pages/pagamentos/Pagamentos.tsx:164 | • Cash Flow Control | (remover) |
| src/pages/pagamentos/Pagamentos.tsx:171 | OCULTAR STATS | Ocultar painel |
| src/pages/pedidos/PedidoDetailsDialog.tsx:585 | Timeline detalhada | Linha do tempo |
| src/pages/pedidos/PedidoDetailsDialog.tsx:600 | Briefing Executivo | Resumo do pedido |
| src/pages/pedidos/PedidoDetailsDialog.tsx:628 | PRONTA ENTREGA (IMPORT) | Pronta entrega (importado) |
| src/pages/pedidos/PedidoDetailsDialog.tsx:666 | • Lead Time: | Prazo de entrega: |
| src/pages/pedidos/PedidoDetailsDialog.tsx:790 | CUSTO ZERO | Sem custo |
| src/pages/pedidos/PedidoDetailsDialog.tsx:821 | FECHAR BRIEFING | Fechar |
| src/pages/portal-fornecedor/PortalFornecedor.tsx:245 | Score Geral | Nota geral |
| src/pages/relatorios/Relatorios.tsx:205 | Business Intelligence | (remover) |
| src/pages/relatorios/Relatorios.tsx:206 | • Deep Insights | (remover) |
| src/pages/relatorios/Relatorios.tsx:235 | SPEND ANALYTICS | Análise de gastos |
| src/pages/relatorios/Relatorios.tsx:239 | IA FORECAST | Previsão da IA |
| src/pages/relatorios/RelatoriosCharts.tsx:90 | Network | Fornecedores |
| src/pages/relatorios/RelatoriosCharts.tsx:125 | Analytics Live | Ao vivo |
| src/pages/relatorios/RelatoriosCharts.tsx:251 | Top Performance Partners | Melhores fornecedores |
| src/pages/relatorios/RelatoriosCharts.tsx:254 | FULL REPORT | Ver relatório completo |
| src/pages/relatorios/RelatoriosCharts.tsx:262 | Volume Equity | Volume comprado |
| src/pages/relatorios/RelatoriosCharts.tsx:263 | SLA Score | Nota de prazo |
| src/pages/solicitacoes/Solicitacoes.tsx:449 | LIST | Lista |
| src/pages/solicitacoes/Solicitacoes.tsx:592 | IA Analysis | Análise da IA |
| src/pages/sourcing/RFxDetails.tsx:490 | Budget: | Orçamento: |
| src/pages/sourcing/Sourcing.tsx:164 | Strategic Sourcing (RFx) | Concorrências |
| src/stores/dashboardLayoutStore.ts:40 | Pipeline | Andamento |
| src/stores/dashboardLayoutStore.ts:44 | Performance Comprador | Desempenho do comprador |

#### B.1 Administração e segurança

| Arquivo:linha | Atual | Proposta |
|---|---|---|
| src/components/security/GeoAccessLogsPanel.tsx:105 | Endpoint | Endereço |
| src/components/security/SecurityLogsPanel.tsx:168 | logs | registros |
| src/pages/seguranca/Seguranca.tsx:157 | Reset Senha | Redefinir senha |
| src/pages/seguranca/Seguranca.tsx:166 | Whitelist IP | IPs permitidos |
| src/pages/seguranca/Seguranca.tsx:170 | Geo Whitelist | Países permitidos |
| src/pages/seguranca/Seguranca.tsx:174 | Geo Blacklist | Países bloqueados |
| src/pages/seguranca/Seguranca.tsx:178 | Geo Logs | Acessos por país |
| src/pages/seguranca/Seguranca.tsx:188 | Rate Limit | Limite de acessos |
| src/pages/seguranca/Seguranca.tsx:192 | Logs | Registros |
| src/pages/seguranca/Seguranca.tsx:215 | Tours | Apresentações guiadas |
| src/pages/seguranca/Seguranca.tsx:255 | Refresh Token | Renovação da sessão |
| src/pages/seguranca/Seguranca.tsx:263 | MFA Provider | Segundo fator |
| src/pages/seguranca/Seguranca.tsx:271 | Rate Limiting | Limite de acessos |

#### B.2 Uso diário: termo a trocar dentro da frase

| Arquivo:linha | Texto | Termo → proposta |
|---|---|---|
| src/components/compras/AISupplierSuggestion.tsx:141 | Cadastre fornecedores para gerar sugestoes de sourcing. | sourcing → concorrência / cotação |
| src/components/compras/ActiveSourcingWidget.tsx:81 | Nenhum evento de sourcing em andamento | sourcing → concorrência / cotação |
| src/components/compras/AdvancedProcurementKPIs.tsx:438 | Maverick Spend por Categoria | Spend → gasto |
| src/components/compras/BulkOperationsPreview.tsx:438 | Preview das alterações ( | Preview → prévia |
| src/components/compras/BulkPlanningConsole.tsx:404 | Compliance de Lote | Compliance → conformidade |
| src/components/compras/BulkPlanningConsole.tsx:410 | Metas de Saving | Saving → economia |
| src/components/compras/BulkPlanningConsole.tsx:414 | — meta por projeto de sourcing, não por lote desta fila. | sourcing → concorrência / cotação |
| src/components/compras/BuyerDrilldownModal.tsx:81 | Detalhes de Performance e Negociações • Dados reais | Performance → desempenho |
| src/components/compras/BuyerPerformanceAlerts.tsx:106 | Alertas de Performance | Performance → desempenho |
| src/components/compras/BuyerPerformancePanel.tsx:102 | Performance do Comprador | Performance → desempenho |
| src/components/compras/ComparadorCotacoes.tsx:439 | Comparação de performance em 5 eixos críticos | performance → desempenho |
| src/components/compras/CostCenterPerformanceAnalysis.tsx:118 | Top 10 Consumo por Unidade | Top → maiores |
| src/components/compras/DashboardInsights.tsx:86 | Seu saving atual de ${}% está abaixo da meta interna de ${}% sobre o valor esti… | saving → economia |
| src/components/compras/DashboardInsights.tsx:128 | Compliance de Fornecedores | Compliance → conformidade |
| src/components/compras/DigitalSignature.tsx:267 | O desenho e o hash do documento foram gravados no sistema. | hash → código de verificação |
| src/components/compras/DigitalSignature.tsx:398 | A solicitação, o desenho da assinatura, o hash do documento e a data ficam grav… | hash → código de verificação |
| src/components/compras/DigitalSignature.tsx:578 | Sem arquivo, o hash e calculado sobre o nome do documento. | hash → código de verificação |
| src/components/compras/DigitalSignature.tsx:617 | O desenho, o hash SHA-256 do documento, a data/hora e o usuario que assinou sao… | hash → código de verificação |
| src/components/compras/DraggableDashboard.tsx:409 | Widgets redimensionáveis por seção | Widgets → bloco |
| src/components/compras/DraggableDashboard.tsx:442 | Seu dashboard está vazio | dashboard → painel |
| src/components/compras/DraggableDashboard.tsx:443 | Todos os widgets foram ocultados. Clique em "Editar Layout" para reativar e reo… | widgets → bloco |
| src/components/compras/EnviarDocumentoQualificacao.tsx:123 | e passa a valer no score depois do parecer. | score → nota |
| src/components/compras/ExecutiveDashboard.tsx:295 | Total Spend | Spend → gasto |
| src/components/compras/ExecutiveDashboard.tsx:306 | Total Savings | Savings → economia |
| src/components/compras/FilterFavoritesManager.tsx:177 | No Presets Found | Presets → filtro salvo |
| src/components/compras/FilterFavoritesManager.tsx:210 | Set as default | default → padrão; Set as → definir como |
| src/components/compras/KPITargetsConfig.tsx:201 | Warning se &lt; | Warning → atenção |
| src/components/compras/KPITargetsConfig.tsx:202 | Critical se &lt; | Critical → crítico |
| src/components/compras/NeuralFollowUpMonitor.tsx:108 | Follow-up de Cotacao | Follow-up → cobrança |
| src/components/compras/OrderPreviewModal.tsx:31 | Preview do Pedido | Preview → prévia |
| src/components/compras/PriceComparator.tsx:472 | IA Advisor Ativo | Advisor → assistente |
| src/components/compras/PriceHistoryModal.tsx:120 | Análise estratégica de benchmark e sourcing competitivo. | sourcing → concorrência / cotação; benchmark → comparativo |
| src/components/compras/PriceHistoryModal.tsx:220 | Otimização baseada em benchmark. | benchmark → comparativo |
| src/components/compras/PriceHistoryModal.tsx:244 | Benchmark de Fornecedores | Benchmark → comparativo |
| src/components/compras/PriceHistoryModal.tsx:379 | Proporciona um saving de | saving → economia |
| src/components/compras/PriceHistoryModal.tsx:391 | Filtre por uma demanda específica para ver o benchmark competitivo. | benchmark → comparativo |
| src/components/compras/RankingCotacoes.tsx:200 | Total Weight: | Weight → peso |
| src/components/compras/SLABySupplierAnalysis.tsx:388 | Ranking de Performance SLA | Performance → desempenho; Ranking → classificação |
| src/components/compras/SLADistributionChart.tsx:284 | Métricas de Performance | Performance → desempenho |
| src/components/compras/SourcingHistoryConsole.tsx:288, src/pages/historico/HistoricoCompras.tsx:485, src/pages/historico/HistoricoSourcingTab.tsx:213, src/pages/historico/HistoricoSourcingTab.tsx:470 | Console de Sourcing | Sourcing → concorrência / cotação; Console → painel |
| src/components/compras/SourcingHistoryConsole.tsx:601 | Ver Detalhes do Sourcing | Sourcing → concorrência / cotação |
| src/components/compras/SourcingHistoryConsole.tsx:639 | Aprovação de Sourcing | Sourcing → concorrência / cotação |
| src/components/compras/SourcingHistoryConsole.tsx:784 | Insight Logístico | Insight → análise |
| src/components/compras/SourcingHistoryConsole.tsx:799 | Radar de Performance de Sourcing | Sourcing → concorrência / cotação; Performance → desempenho |
| src/components/compras/SourcingHistoryConsole.tsx:854 | Preço médio real por categoria e spread entre fornecedores | spread → diferença |
| src/components/compras/SourcingHistoryConsole.tsx:900 | Spread Entre Fornecedores | Spread → diferença |
| src/components/compras/SourcingHistoryConsole.tsx:1099 | Concentração Top Fornecedor | Top → maiores |
| src/components/compras/SourcingHistoryConsole.tsx:1199 | Índice Global de Performance | Performance → desempenho |
| src/components/compras/SourcingHistoryConsole.tsx:1266 | Risco de Sourcing | Sourcing → concorrência / cotação |
| src/components/compras/SourcingHistoryConsole.tsx:1274 | Maior spread de ${}: ${}% entre menor e maior preço. | spread → diferença |
| src/components/compras/SourcingHistoryConsole.tsx:1289 | Insight Estratégico | Insight → análise |
| src/components/compras/SourcingHistoryConsole.tsx:1303 | Spend por Categoria | Spend → gasto |
| src/components/compras/StrategicQuoteTable.tsx:84 | Premium de Qualidade | Premium → destaque |
| src/components/compras/SupplierAlertsPanel.tsx:181 | No active surveillance alerts | active surveillance alerts → alertas |
| src/components/compras/SupplierInteractionLog.tsx:45 | Historico de Follow-up | Follow-up → cobrança |
| src/components/compras/SupplierInteractionLog.tsx:54 | . O sistema registra aqui os follow-ups enviados pelo agendador (cotacoes pende… | follow-ups → cobrança |
| src/components/compras/SupplierRankingPanel.tsx:273 | No active partners in network | partners → fornecedor |
| src/components/compras/SupplierRiskAnalysis.tsx:258 | Score de Risco | Score → nota |
| src/components/compras/SupplierScorecard.tsx:120 | No partner data found | partner → fornecedor; No partner data → sem dados |
| src/components/compras/contract/ContractDetailsTabs.tsx:31 | Score Mínimo | Score → nota |
| src/components/compras/contract/ContractDetailsTabs.tsx:44 | Score mínimo qualidade: | Score → nota |
| src/components/compras/dashboard/UrgencyDetailsSheet.tsx:265 | Performance do SLA | Performance → desempenho |
| src/components/compras/executive/ExecutiveAIInsights.tsx:106 | Estratégia de Tail Spend | Tail Spend → gasto |
| src/components/compras/executive/ExecutiveAIInsights.tsx:107 | Seu "Tail Spend" representa ${} — ${}% do volume total — em compras sem contrat… | Tail Spend → gasto |
| src/components/compras/executive/ExecutiveChartsRow.tsx:93 | Performance de Spend | Performance → desempenho; Spend → gasto |
| src/components/compras/executive/ExecutiveChartsRow.tsx:193 | Market Share por Categoria | Market Share → participação |
| src/components/compras/executive/ExecutiveDrillDownModal.tsx:69 | Spend Total | Spend → gasto |
| src/components/compras/executive/ExecutiveDrillDownModal.tsx:93 | Compliance Histórico | Compliance → conformidade |
| src/components/compras/executive/PriceVarianceAnalysis.tsx:26, src/components/compras/executive/PriceVarianceAnalysis.tsx:46 | Min vs Max comparison per item in period | Min vs Max comparison → menor x maior preço |
| src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:151 | Nível de Prioridade Neural | Neural → (remover "neural") |
| src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:197 | Risco de Atraso (Neural) | Neural → (remover "neural") |
| src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:269 | Buscar no catálogo neural... | neural → (remover "neural") |
| src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:485 | Verificar Orçamento Neural | Neural → (remover "neural") |
| src/components/compras/solicitacao/SolicitacaoReviewStep.tsx:40 | Identificação Neural | Neural → (remover "neural") |
| src/components/compras/visual-comparador/ComparadorCharts.tsx:185 | Ranking de Pontuação | Ranking → classificação |
| src/components/licitacoes/ReverseAuctionRoom.tsx:318 | Feed de Lances em Tempo Real | Feed → lista |
| src/components/licitacoes/ReverseAuctionRoom.tsx:372 | Ranking de Menores Preços | Ranking → classificação |
| src/components/notifications/NotificationSettingsPanel.tsx:29 | Notificações push ativadas! | push → no navegador / envio |
| src/components/notifications/NotificationSettingsPanel.tsx:104, src/features/layout/components/RealNotificationCenter.tsx:398 | Notificações Push | Push → no navegador / envio |
| src/components/notifications/NotificationSettingsPanel.tsx:120 | Ative as notificações push | push → no navegador / envio |
| src/components/notifications/NotificationSettingsPanel.tsx:217 | Push no Navegador | Push → no navegador / envio |
| src/components/onboarding/TourVisualComponents.tsx:121 | 🎉 Tour Concluído! | Tour → apresentação guiada |
| src/components/pagamentos/PagamentoAdvancedKPIs.tsx:153 | Total 90-Day Outlook | Outlook → previsão |
| src/components/pwa/PWAInstallPrompt.tsx:84 | Você está offline - dados em cache disponíveis | cache → dados salvos |
| src/components/pwa/PWAInstallPrompt.tsx:133 | à sua homescreen para acesso instantâneo e performance ultra-fluida. | performance → desempenho; homescreen → tela inicial |
| src/components/settings/TourSettingsPanel.tsx:57 | Tour resetado! Será exibido novamente na próxima visita. | resetado → redefinir; Tour → apresentação guiada |
| src/components/settings/TourSettingsPanel.tsx:63 | Todos os tours foram resetados! | resetados → redefinir; tours → apresentação guiada |
| src/components/settings/TourSettingsPanel.tsx:93 | Gerencie os tours de onboarding do sistema | tours → apresentação guiada; onboarding → apresentação |
| src/components/settings/TourSettingsPanel.tsx:188 | Reiniciar um tour fará com que ele seja exibido automaticamente na próxima vez … | tour → apresentação guiada |
| src/features/auth/components/ProtectedRoute.tsx:27 | Ir para o dashboard | dashboard → painel |
| src/features/layout/components/AppSidebar.tsx:163 | Migração Storage | Storage → arquivos |
| src/features/layout/components/CommandPalette.tsx:139 | Performance Fornecedores | Performance → desempenho |
| src/features/layout/components/HeaderActions.tsx:125 | Ver tour de introdução | tour → apresentação guiada |
| src/features/layout/components/MainLayout.tsx:74 | Tour reiniciado — será exibido novamente na próxima visita. | Tour → apresentação guiada |
| src/features/layout/components/ModuleErrorBoundary.tsx:12 | Erro no Dashboard | Dashboard → painel |
| src/features/layout/components/RealNotificationCenter.tsx:295 | Notificações push ativadas | push → no navegador / envio |
| src/features/layout/components/RealNotificationCenter.tsx:304 | Ativar notificações push | push → no navegador / envio |
| src/features/layout/components/SLASettingsPanel.tsx:80 | O threshold de atenção deve ser maior que o crítico | threshold → limite |
| src/features/layout/components/SLASettingsPanel.tsx:84 | Os thresholds devem ser pelo menos 1 dia | thresholds → limite |
| src/features/layout/components/SLASettingsPanel.tsx:92 | O threshold de SLA do fornecedor deve estar entre 50% e 100% | threshold → limite |
| src/features/layout/components/SLASettingsPanel.tsx:214 | Threshold Global de SLA | Threshold → limite |
| src/features/layout/components/SLASettingsPanel.tsx:235 | Threshold padrão para todos os fornecedores | Threshold → limite |
| src/features/layout/components/chat/ChatArea.tsx:215 | Análise de performance | performance → desempenho |
| src/features/layout/components/search/searchConfig.ts:74 | Analytics e métricas | Analytics → relatórios |
| src/features/layout/components/search/searchConfig.ts:105 | Ranking de fornecedores | Ranking → classificação |
| src/features/layout/components/search/searchConfig.ts:109 | Relatórios e dashboards | dashboards → painel |
| src/features/layout/components/sla-settings/SupplierThresholdConfig.tsx:128 | Configure thresholds individuais ou desative alertas para fornecedores específi… | thresholds → limite |
| src/hooks/useApprovalWorkflow.ts:370 | Workflow de aprovação criado | Workflow → fluxo de aprovação |
| src/hooks/useApprovalWorkflow.ts:378 | Erro ao criar workflow de aprovação — salvo para reprocessamento | workflow → fluxo de aprovação |
| src/hooks/useKeyboardShortcuts.ts:30 | Ir para Dashboard | Dashboard → painel |
| src/hooks/useRealPushNotifications.ts:140 | Seu navegador não suporta notificações push. | push → no navegador / envio |
| src/hooks/useRealPushNotifications.ts:158 | Você receberá notificações push do sistema. | push → no navegador / envio |
| src/hooks/useRealPushNotifications.ts:162 | Push indisponível neste ambiente | Push → no navegador / envio |
| src/hooks/useRealPushNotifications.ts:164 | A permissão do navegador foi concedida, mas a inscrição de push não foi registr… | push → no navegador / envio |
| src/lib/exportData.ts:136 | Score Total | Score → nota |
| src/pages/acompanhamento/Acompanhamento.tsx:310 | A lista vazia não significa que não há pedidos: a consulta falhou, então os con… | pipeline → andamento |
| src/pages/acompanhamento/Acompanhamento.tsx:431 | Urgência Detectada: Pipeline sob risco | Pipeline → andamento |
| src/pages/acompanhamento/Acompanhamento.tsx:638 | HISTÓRICO DE LOGS | LOGS → registros |
| src/pages/acompanhamento/Acompanhamento.tsx:692 | Histórico de Logs | Logs → registros |
| src/pages/aprovacoes/Aprovacoes.tsx:304 | Workflows indisponíveis: a leitura falhou (veja o aviso acima). | Workflows → fluxo de aprovação |
| src/pages/aprovacoes/Aprovacoes.tsx:305 | Nenhum workflow de aprovação registrado. | workflow → fluxo de aprovação |
| src/pages/auth/AuthBranding.tsx:52 | Dashboards e KPIs para tomada de decisão | Dashboards → painel |
| src/pages/buyer/BuyerPerformanceDashboard.tsx:119, src/pages/buyer/BuyerPerformanceDashboard.tsx:149 | Dashboard de Desempenho | Dashboard → painel |
| src/pages/buyer/BuyerPerformanceDashboard.tsx:151 | Análise detalhada de performance individual | performance → desempenho |
| src/pages/buyer/BuyerPerformanceDashboard.tsx:414 | Performance por Fornecedor | Performance → desempenho |
| src/pages/buyer/buyerDashboardHelpers.tsx:50 | Cadastre perfis de compradores para visualizar métricas de performance. | performance → desempenho |
| src/pages/catalogo-spot/SpotCatalogTab.tsx:111 | Catálogo SPOT (cache local) | cache → dados salvos |
| src/pages/catalogo-spot/SpotCatalogTab.tsx:206 | Nenhum produto no cache com esses filtros. | cache → dados salvos |
| src/pages/catalogo-spot/SpotCatalogTab.tsx:207 | Se o cache estiver vazio, aguarde a próxima sincronização diária. | cache → dados salvos |
| src/pages/catalogo-xbz/XbzNetworkPanel.tsx:81 | Chamadas evitadas por cache e coalescing nesta sessão. | cache → dados salvos |
| src/pages/catalogo-xbz/xbzNetworkHealth.ts:54 | Economia de ${}% está abaixo do mínimo de ${}% — risco de rate limit na XBZ. | rate limit → limite de acessos |
| src/pages/catalogo-xbz/xbzNetworkTrend.ts:92 | Eficiência caindo ${} p.p. na janela recente — investigar invalidações de cache. | cache → dados salvos |
| src/pages/compliance/ComplianceDashboard.tsx:51 | Erro ao carregar dados de compliance | compliance → conformidade |
| src/pages/compliance/ComplianceDashboard.tsx:70 | Dashboard de Compliance Contratual | Dashboard → painel; Compliance → conformidade |
| src/pages/compliance/ComplianceDashboard.tsx:142 | Ranking de Compliance | Compliance → conformidade; Ranking → classificação |
| src/pages/contratos/Contratos.tsx:225 | Valor Equity | Equity → (remover) |
| src/pages/cotacao/Cotacao.tsx:175 | Follow-up registrado e enviado ao solicitante. | Follow-up → cobrança |
| src/pages/cotacao/CotacoesComerciais.tsx:320 | Registre o preço que o fornecedor passou no WhatsApp para entrar no ranking e n… | ranking → classificação |
| src/pages/cotacao/CotacoesComerciais.tsx:404 | A proposta sai do ranking e do histórico. Não dá para desfazer. | ranking → classificação |
| src/pages/documentos/DocumentosFiscais.tsx:372 | Upload de NF-e XML, conciliação e validação | Upload → enviar arquivo |
| src/pages/documentos/DocumentosFiscais.tsx:399 | Upload NF-e | Upload → enviar arquivo |
| src/pages/estoque/GestaoEstoque.tsx:130 | Monitoramento neural de inventário e rastreabilidade logística | neural → (remover "neural") |
| src/pages/fornecedores/Fornecedores.tsx:267 | Score de Performance | Performance → desempenho; Score → nota |
| src/pages/fornecedores/Fornecedores.tsx:355 | Rating de Confiança | Rating → avaliação |
| src/pages/historico/HistoricoCompras.tsx:281 | Relatório de Sourcing exportado! | Sourcing → concorrência / cotação |
| src/pages/historico/HistoricoCompras.tsx:294 | Histórico de Compras & Sourcing | Sourcing → concorrência / cotação |
| src/pages/historico/HistoricoCompras.tsx:298 | Análise estratégica de compras por fornecedor e rastreabilidade de sourcing por… | sourcing → concorrência / cotação |
| src/pages/historico/HistoricoSourcingTab.tsx:130 | Relatório de sourcing exportado | sourcing → concorrência / cotação |
| src/pages/historico/HistoricoSourcingTab.tsx:139 | Nenhum item está selecionado no console. | console → painel |
| src/pages/historico/HistoricoSourcingTab.tsx:145 | O console voltou ao estado inicial. | console → painel |
| src/pages/historico/HistoricoSourcingTab.tsx:156 | Volume de Sourcing por Período | Sourcing → concorrência / cotação |
| src/pages/historico/HistoricoSourcingTab.tsx:188 | Itens Sourcing | Sourcing → concorrência / cotação |
| src/pages/historico/HistoricoSourcingTab.tsx:283 | Sourcing Concluído e Entregue | Sourcing → concorrência / cotação |
| src/pages/historico/HistoricoSourcingTab.tsx:299 | Nenhum registro encontrado no universo de sourcing | sourcing → concorrência / cotação |
| src/pages/historico/HistoricoSourcingTab.tsx:335 | Sourcing & Logística | Sourcing → concorrência / cotação |
| src/pages/historico/HistoricoSourcingTab.tsx:425 | Eficiência de Sourcing | Sourcing → concorrência / cotação |
| src/pages/historico/HistoricoSourcingTab.tsx:471 | Selecione um registro para orbitar no universo de sourcing analítico | sourcing → concorrência / cotação |
| src/pages/negociacao-ia/NegociacaoIA.tsx:363 | Processando Insights de Elite... | Insights → análise; Elite → (remover "elite") |
| src/pages/negociacao-ia/NegociacaoIA.tsx:413 | Recomendação Elite | Elite → (remover "elite") |
| src/pages/negociacao-ia/NegociacaoIA.tsx:424 | Potencial de Savings | Savings → economia |
| src/pages/negociacao-ia/NegociacaoIA.tsx:643 | Logs de Inteligência | Logs → registros |
| src/pages/pagamentos/Pagamentos.tsx:171 | VER DASHBOARD | DASHBOARD → painel |
| src/pages/pedidos/PedidoDetailsDialog.tsx:496 | HUB DE COMUNICAÇÃO | HUB → central |
| src/pages/pedidos/PedidoDetailsDialog.tsx:513 | Linha do Tempo de Fulfillment Neural | Fulfillment → atendimento; Neural → (remover "neural") |
| src/pages/pedidos/PedidoDetailsDialog.tsx:678 | PIPELINE DE PRODUÇÃO | PIPELINE → andamento |
| src/pages/pedidos/PedidoDetailsDialog.tsx:811 | Fluxo de Histórico Neural | Neural → (remover "neural") |
| src/pages/portal-fornecedor/PortalFornecedor.tsx:416 | Convites de Sourcing | Sourcing → concorrência / cotação |
| src/pages/portal-fornecedor/PortalFornecedor.tsx:433 | Ver via Magic Link | Magic Link → link de acesso |
| src/pages/qualificacao/QualificacaoFornecedores.tsx:174 | Homologação, documentos e scoring | scoring → nota |
| src/pages/recebimento/RecebimentoOffline.tsx:214 | Usando dados em cache | cache → dados salvos |
| src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx:274 | Performance por Comprador | Performance → desempenho |
| src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx:385 | Top Fornecedores por Economia | Top → maiores |
| src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx:387 | Fornecedores com maior volume de savings no período | savings → economia |
| src/pages/relatorios/RelatoriosCharts.tsx:156 | Otimização (Saving) | Saving → economia |
| src/pages/relatorios/RelatoriosCharts.tsx:217 | Status do Pipeline | Pipeline → andamento |
| src/pages/relatorios/RelatoriosCharts.tsx:252 | Ranking Qualitativo e Quantitativo | Ranking → classificação |
| src/pages/solicitacoes/Solicitacoes.tsx:589 | Matriz de Prioridade Neural | Neural → (remover "neural") |
| src/pages/solicitacoes/Solicitacoes.tsx:595 | URGÊNCIA NEURAL | NEURAL → (remover "neural") |
| src/pages/sourcing/AuctionRoom.tsx:179 | Saving de ${}% vs Budget | Saving → economia; Budget → orçamento |
| src/pages/sourcing/AuctionRoom.tsx:180 | Evento sem budget estimado | budget → orçamento |
| src/pages/sourcing/AuctionRoom.tsx:327 | Ranking e Lances | Ranking → classificação |
| src/pages/sourcing/RFxCreate.tsx:427 | Novo Evento de Sourcing | Sourcing → concorrência / cotação |
| src/pages/sourcing/RFxCreate.tsx:489 | Estimativa de Budget | Budget → orçamento |
| src/pages/sourcing/RFxCreate.tsx:609 | Nenhum lote adicionado. O evento será considerado como lote único do budget tot… | budget → orçamento |
| src/pages/sourcing/RFxDetails.tsx:520 | Aguardando propostas para realizar análise comparativa de Lead Time e Preço. | Lead Time → prazo de entrega |
| src/pages/sourcing/Sourcing.tsx:55 | Nao foi possivel ler os eventos de sourcing | sourcing → concorrência / cotação |
| src/pages/sourcing/Sourcing.tsx:98 | A leitura falhou — isso não significa que não há eventos de sourcing. Tente de … | sourcing → concorrência / cotação |
| src/pages/sourcing/Sourcing.tsx:148 | Comece criando um novo Request for Proposal ou Quote para seus fornecedores. | Request for Proposal → pedido de proposta / cotação |
| src/pages/sourcing/Sourcing.tsx:207 | Saving Total | Saving → economia |
| src/stores/dashboardLayoutStore.ts:38 | Insights de IA | Insights → análise |
| src/stores/dashboardLayoutStore.ts:45 | Ranking Fornecedores | Ranking → classificação |

#### B.2 Administração e segurança

| Arquivo:linha | Texto | Termo → proposta |
|---|---|---|
| src/components/admin/DateFnsUsagePanel.tsx:211 | Abrir execuções do workflow no GitHub Actions | workflow → fluxo de aprovação |
| src/components/admin/InstallReportHelp.tsx:13 | O que é "drift", como o detectamos, e o que fazer quando aparece. | drift → divergência de versão |
| src/components/admin/InstallReportHelp.tsx:36 | Como o drift é detectado | drift → divergência de versão |
| src/components/admin/InstallReportHelp.tsx:49 | O que fazer quando aparece drift | drift → divergência de versão |
| src/components/admin/InstallReportHelp.tsx:54 | e commit do | commit → commit |
| src/components/admin/InstallReportHelp.tsx:63 | normalmente significa instalação parcial ou cache corrompido. Apague | cache → dados salvos |
| src/components/admin/InstallReportPanel.tsx:84, src/components/admin/InstallReportPanel.tsx:171 | Drift de instalação detectado | Drift → divergência de versão |
| src/components/admin/RefreshNowHelp.tsx:33 | direto do GitHub, recalcula o snapshot (drift, tree-shaking, pacotes monitorado… | drift → divergência de versão; snapshot → retrato |
| src/components/admin/RefreshNowHelp.tsx:51 | (PAT com permissão de workflow dispatch). | workflow → fluxo de aprovação |
| src/components/admin/RefreshNowHelp.tsx:61 | A edge function tenta cada arquivo até | edge function → função do servidor |
| src/components/admin/RefreshNowHelp.tsx:67 | que falhou — exibido em destaque acima. O snapshot anterior (banco) e o JSON es… | snapshot → retrato |
| src/components/admin/telemetry/AppLogsView.tsx:85 | Logs da Aplicação (Frontend & Backend) | Logs → registros |
| src/components/security/BlockedCountriesPanel.tsx:106 | Países Bloqueados (Blacklist) | Blacklist → bloqueados |
| src/components/security/BlockedIPsPanel.tsx:209 | Ex: Tentativas de brute force | brute force → força bruta |
| src/components/security/GeoAccessLogsPanel.tsx:69 | Logs de Acesso Geográfico | Logs → registros |
| src/components/security/GeoAccessLogsPanel.tsx:99 | Logs de acesso geográfico | Logs → registros |
| src/components/security/GeoWhitelistPanel.tsx:58 | ${} adicionado à whitelist | whitelist → permitidos |
| src/components/security/GeoWhitelistPanel.tsx:64 | País já está na whitelist | whitelist → permitidos |
| src/components/security/GeoWhitelistPanel.tsx:74 | ${} removido da whitelist | whitelist → permitidos |
| src/components/security/GeoWhitelistPanel.tsx:113 | Apenas países na whitelist poderão acessar o sistema | whitelist → permitidos |
| src/components/security/GeoWhitelistPanel.tsx:146 | Atenção: Nenhum país está na whitelist! Adicione pelo menos um país para evitar… | whitelist → permitidos |
| src/components/security/GeoWhitelistPanel.tsx:159 | Países Permitidos (Whitelist) | Whitelist → permitidos |
| src/components/security/GeoWhitelistPanel.tsx:176 | Nenhum país na whitelist | whitelist → permitidos |
| src/components/security/GeoWhitelistPanel.tsx:252 | Adicionar País à Whitelist | Whitelist → permitidos |
| src/components/security/IPWhitelistPanel.tsx:38 | IP adicionado à whitelist | whitelist → permitidos |
| src/components/security/IPWhitelistPanel.tsx:50 | IP removido da whitelist | whitelist → permitidos |
| src/components/security/IPWhitelistPanel.tsx:73 | Whitelist de IPs | Whitelist → permitidos |
| src/components/security/IPWhitelistPanel.tsx:88 | Nenhum IP na whitelist | whitelist → permitidos |
| src/components/security/IPWhitelistPanel.tsx:135 | Adicionar IP à Whitelist | Whitelist → permitidos |
| src/components/security/PasskeyManager.tsx:94 | Para usar passkeys, utilize um navegador moderno como Chrome, Firefox, Safari o… | passkeys → chave de acesso |
| src/components/security/PasswordResetRequestsPanel.tsx:47 | Solicitação de reset enviada para aprovação | reset → redefinir |
| src/components/security/PasswordResetRequestsPanel.tsx:196, src/components/security/PasswordResetRequestsPanel.tsx:260 | Solicitar Reset de Senha | Reset → redefinir |
| src/components/security/PasswordResetRequestsPanel.tsx:219 | Gerenciar Solicitações de Reset | Reset → redefinir |
| src/components/security/PermissionMatrix.tsx:127 | Configure as permissões de cada role no sistema | role → papel |
| src/components/security/RateLimitDashboard.tsx:76 | Não foi possível carregar os dados de rate limit. Tente novamente em instantes. | rate limit → limite de acessos |
| src/components/security/RateLimitDashboard.tsx:217 | Top 10 endereços por volume de tráfego | Top → maiores |
| src/components/security/RateLimitDashboard.tsx:223 | Nenhum dado de rate limit disponível | rate limit → limite de acessos |
| src/components/security/SecurityLogsPanel.tsx:69 | Logs de Segurança | Logs → registros |
| src/pages/admin-telemetria/AdminTelemetria.tsx:156, src/pages/admin-telemetria/AdminTelemetria.tsx:246 | Telemetria de Queries | Queries → consultas |
| src/pages/admin-telemetria/AdminTelemetria.tsx:156 | Monitoramento de performance do banco externo | performance → desempenho |
| src/pages/admin-telemetria/AdminTelemetria.tsx:250 | Logs da Aplicação | Logs → registros |
| src/pages/admin/AlertSubscriptionsPanel.tsx:211 | Slack Incoming Webhook URL (https://hooks.slack.com/services/...) | Webhook → aviso automático |
| src/pages/admin/DbHealthPanel.tsx:58 | Tamanho, conexões, cache, risco de travar por wraparound de transação e crons d… | cache → dados salvos |
| src/pages/admin/DependencyHealth.tsx:383 | Aguarde o workflow anterior concluir antes de disparar outro. | workflow → fluxo de aprovação |
| src/pages/admin/DependencyHealth.tsx:408 | Snapshot não encontrado | Snapshot → retrato |
| src/pages/admin/DependencyHealth.tsx:479 | Atualizar e commitar snapshot no repositório | snapshot → retrato |
| src/pages/admin/DependencyHealth.tsx:480 | Workflow CI anterior ainda em execução | Workflow → fluxo de aprovação |
| src/pages/admin/DependencyHealth.tsx:515 | Verifique se o push do bot foi concluído usando os links abaixo. | push → no navegador / envio |
| src/pages/admin/DependencyHealth.tsx:538 | Abrir workflow run no GitHub | workflow → fluxo de aprovação |
| src/pages/admin/DependencyHealth.tsx:554 | Último commit em | commit → commit |
| src/pages/admin/DependencyHealth.tsx:563 | Abrir commit no GitHub | commit → commit |
| src/pages/admin/DependencyHealth.tsx:581 | Não foi possível ler o último commit (token sem permissão ou GitHub indisponíve… | commit → commit; token → token |
| src/pages/admin/DependencyHealth.tsx:587 | Após o workflow concluir, o bot fará push de | workflow → fluxo de aprovação; push → no navegador / envio |
| src/pages/admin/DependencyHealth.tsx:716 | e commit do lockfile. | commit → commit |
| src/pages/admin/DependencyHealth.tsx:737 | Snapshot gerado em | Snapshot → retrato |
| src/pages/admin/DependencyHealth.tsx:903 | Resultado do workflow | workflow → fluxo de aprovação |
| src/pages/admin/DependencyHealth.tsx:911 | Sem dados de smoke test | smoke → teste rápido |
| src/pages/admin/DependencyHealth.tsx:915 | só é preenchido pelo workflow | workflow → fluxo de aprovação |
| src/pages/admin/DependencyHealth.tsx:921 | só recalcula drift e tree-shaking — ela preserva o último smoke conhecido, mas … | drift → divergência de versão; commit → commit; smoke → teste rápido |
| src/pages/admin/DependencyHealth.tsx:1006 | Smoke test de PR (último artefato) | Smoke → teste rápido |
| src/pages/admin/DependencyHealth.tsx:1057 | GITHUB_DISPATCH_TOKEN ausente nas secrets da edge function. | edge function → função do servidor |
| src/pages/admin/DependencyHealth.tsx:1162 | Histórico de drift (últimas 30 atualizações) | drift → divergência de versão |
| src/pages/admin/DependencyHealth.tsx:1165 | Tendência de drift e imports barrel ao longo das últimas atualizações. | drift → divergência de versão |
| src/pages/admin/DependencyHealth.tsx:1226 | Selecionar snapshot de ${} | snapshot → retrato |
| src/pages/admin/DependencyHealth.tsx:1253 | Diff do snapshot selecionado | snapshot → retrato |
| src/pages/admin/DependencyHealth.tsx:1258 | (sem snapshot anterior) | snapshot → retrato |
| src/pages/admin/DependencyHealth.tsx:1267 | Nenhuma mudança de drift entre os dois snapshots. | drift → divergência de versão; snapshots → retrato |
| src/pages/admin/DependencyHealth.tsx:1284 | Novo drift | drift → divergência de versão |
| src/pages/admin/ERPConnections.tsx:318 | Importe produtos, clientes e pedidos de qualquer ERP com endpoint REST/JSON. Ca… | endpoint → endereço |
| src/pages/admin/ERPConnections.tsx:331 | A leitura (pull) consulta o endpoint da entidade na conexão, aplica o mapeament… | endpoint → endereço |
| src/pages/admin/ERPConnections.tsx:332 | . Sem endpoint configurado a sincronização falha com a mensagem exata, em vez d… | push → no navegador / envio; endpoint → endereço |
| src/pages/admin/ERPConnections.tsx:444 | Cada conexão ativa que nunca sincronizou ou passou de 24h sem sync aparece como… | sync → sincronizar |
| src/pages/admin/ERPConnections.tsx:466 | Sem logs de integração. | logs → registros |
| src/pages/admin/ERPConnections.tsx:620 | o mapeamento dos campos. O envio (push) ainda não tem adaptador. | push → no navegador / envio |
| src/pages/admin/ERPConnections.tsx:628 | , que executa a leitura (pull) no endpoint configurado, aplica o mapeamento de … | push → no navegador / envio; endpoint → endereço |
| src/pages/admin/ERPConnections.tsx:702 | Falha ao carregar logs. | logs → registros |
| src/pages/admin/ERPConnections.tsx:705 | Sem logs de integração até o momento. | logs → registros |
| src/pages/admin/HealthDashboard.tsx:415 | Consolidação em tempo real dos 20+ scanners automatizados. | scanners → verificador |
| src/pages/admin/HealthDashboard.tsx:427 | Erro ao carregar dashboard: | dashboard → painel |
| src/pages/admin/HealthDashboard.tsx:603 | Scanners mais barulhentos · últimas 24h | Scanners → verificador |
| src/pages/admin/PunchOutCatalogs.tsx:165 | SetupRequest gerado ? envie ao fornecedor para validar o handshake | handshake → conexão |
| src/pages/admin/PunchOutCatalogs.tsx:188 | Gerencie integrações de catálogo direto com fornecedores enterprise. | enterprise → grandes |
| src/pages/admin/PunchOutCatalogs.tsx:318 | para o endpoint configurado no cat?logo. A sess?o s? ? considerada aberta quand… | endpoint → endereço |
| src/pages/admin/SSOConfig.tsx:323 | Endpoints do SP | Endpoints → endereço |
| src/pages/admin/ScanRunsSlaCard.tsx:213 | SLA dos jobs de manutenção | jobs → rotina |
| src/pages/admin/SourcingPipeline.tsx:88 | Gestão estratégica de categorias, funil de projetos e tracker de savings | savings → economia; tracker → acompanhamento |
| src/pages/admin/SourcingPipeline.tsx:94, src/pages/admin/SourcingPipelineDialogs.tsx:75 | Novo projeto de sourcing | sourcing → concorrência / cotação |
| src/pages/admin/SourcingPipeline.tsx:136 | Meta de Saving Médio | Saving → economia |
| src/pages/admin/SourcingPipeline.tsx:157 | Categorias com projeto no pipeline | pipeline → andamento |
| src/pages/admin/SourcingPipeline.tsx:165 | Projetos de Sourcing | Sourcing → concorrência / cotação |
| src/pages/admin/SourcingPipeline.tsx:189 | Nenhum projeto no pipeline. | pipeline → andamento |
| src/pages/admin/SourcingPipeline.tsx:254 | Não foi possível carregar os savings. | savings → economia |
| src/pages/admin/SourcingPipeline.tsx:306 | Excluir este saving? | saving → economia |
| src/pages/admin/SourcingPipeline.tsx:308 | " será apagado e deixa de contar no saving realizado. | saving → economia |
| src/pages/admin/SourcingPipelineDialogs.tsx:75 | Editar projeto de sourcing | sourcing → concorrência / cotação |
| src/pages/admin/SourcingPipelineDialogs.tsx:108 | Meta de saving (%) | saving → economia |
| src/pages/admin/SourcingPipelineDialogs.tsx:188 | O saving é a diferença entre o baseline e o valor negociado; a validação é feit… | saving → economia; baseline → referência |
| src/pages/admin/StorageMigration.tsx:78 | Migração de Storage por Tenant | Tenant → empresa; Storage → arquivos |
| src/pages/admin/StorageMigration.tsx:159 | Rode primeiro em modo simulação para ver quantos arquivos seriam movidos. A exe… | Storage → arquivos |
| src/pages/admin/StorageMigration.tsx:184 | Sem tenant | tenant → empresa |
| src/pages/admin/WorkflowAdmin.tsx:121 | Um workflow novo nasce sem etapas: salve como Inativo, monte as etapas e depois… | workflow → fluxo de aprovação |
| src/pages/admin/WorkflowAdmin.tsx:184 | Instância cancelada manualmente no painel de workflows | workflows → fluxo de aprovação |
| src/pages/admin/WorkflowAdmin.tsx:192 | Informe nome e pelo menos um role em conflito. | role → papel |
| src/pages/admin/WorkflowAdmin.tsx:387 | Logs de Auditoria | Logs → registros |
| src/pages/admin/WorkflowAdmin.tsx:390, src/pages/admin/WorkflowAdmin.tsx:704 | Novo Workflow | Workflow → fluxo de aprovação |
| src/pages/admin/WorkflowAdmin.tsx:446 | Templates de Workflow | Workflow → fluxo de aprovação; Templates → modelo |
| src/pages/admin/WorkflowAdmin.tsx:512 | Conflito de Roles | Roles → papel |
| src/pages/admin/WorkflowAdmin.tsx:566 | grupo de tenants | tenants → empresa |
| src/pages/admin/WorkflowAdmin.tsx:566 | (organização) da sua conta, não só o seu tenant. Ordenado da mais antiga para a… | tenant → empresa |
| src/pages/admin/WorkflowAdmin.tsx:577 | Nenhuma instância em aberto no grupo de tenants da sua conta. | tenants → empresa |
| src/pages/admin/WorkflowAdmin.tsx:626 | Top Gargalos de Processo | Top → maiores |
| src/pages/admin/WorkflowAdmin.tsx:756 | Quais roles não podem coexistir no mesmo fluxo de aprovação? | roles → papel |
| src/pages/admin/WorkflowAdmin.tsx:769 | Roles incompatíveis (adicione um por vez) | Roles → papel |
| src/pages/admin/WorkflowAdmin.tsx:777 | Selecione um role… | role → papel |
| src/pages/admin/WorkflowEtapasDialog.tsx:128 | Etapas do workflow | workflow → fluxo de aprovação |
| src/pages/admin/WorkflowEtapasDialog.tsx:130 | O motor começa na etapa de Início e segue a conexão de saída dela. Para ativar … | workflow → fluxo de aprovação |
| src/pages/admin/alertRunbooks.ts:272 | Scanner de saude falhou | Scanner → verificador |
| src/pages/admin/alertRunbooks.ts:323 | Scanner de saude fora do SLA | Scanner → verificador |
| src/pages/admin/alertRunbooks.ts:430 | Runbook genérico | Runbook → roteiro |
| src/pages/seguranca/Seguranca.tsx:66 | As contagens de falhas de login, IPs bloqueados e eventos críticos exigem permi… | passkeys → chave de acesso |

### C. Capitalização

Classe `uppercase`: **898** usos (7 no vendor); **643** (71,6%) também com letra de até 10px. Dois componentes de base espalham CAIXA ALTA sem aparecer nessa conta: `src/components/ui/button.tsx:8` (780 usos de `<Button>`) e `src/components/ui/card.tsx:22,29` (198 `<CardTitle>` e 86 `<CardDescription>`). `normal-case`, que desfaria, aparece 2 vezes no projeto.

Comandos: `grep -rnE "<Button\b" src --include=*.tsx \| grep -vE "__tests__\|\.test\.\|src/vendor" \| wc -l` (idem `<CardTitle\b`, `<CardDescription\b`).

| Papel (classe `uppercase`) | Usos | Exemplos |
|---|---|---|
| rotulo/legenda (p, span, div) | 435 | src/components/ui/card.tsx:29, src/components/compras/RiskHeatMap.tsx:158, src/components/compras/RiskHeatMap.tsx:182 |
| titulo | 129 | src/components/ui/card.tsx:22, src/components/pwa/PWAInstallPrompt.tsx:115, src/components/compras/IAAdvisor.tsx:33 |
| selo/etiqueta | 112 | src/components/ui/enhanced-search.tsx:294, src/components/ui/enhanced-search.tsx:368, src/components/ui/enhanced-search.tsx:402 |
| botao/aba | 109 | src/components/pwa/PWAInstallPrompt.tsx:138, src/components/pwa/PWAInstallPrompt.tsx:145, src/components/compras/IAAdvisor.tsx:45 |
| cabecalho de tabela | 44 | src/components/compras/RiskHeatMap.tsx:175, src/components/compras/RiskHeatMap.tsx:191, src/components/compras/RiskHeatMap.tsx:192 |
| rotulo de campo | 32 | src/components/molecules/EliteFormField.tsx:43, src/components/compras/executive/ExecutiveFiltersBar.tsx:53, src/components/compras/executive/ExecutiveFiltersBar.tsx:68 |
| outros | 23 | src/components/ui/button.tsx:8, src/components/navigation/ModernBreadcrumbs.tsx:59, src/components/pwa/PWAInstallPrompt.tsx:116 |
| texto dentro de botao | 9 | src/components/navigation/SmartBackButton.tsx:168, src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:422, src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:423 |
| campo/seletor | 5 | src/components/compras/SupplierRankingPanel.tsx:214, src/components/compras/SupplierScorecard.tsx:70, src/components/compras/SupplierScorecard.tsx:82 |

Arquivos com mais usos: src/pages/pedidos/PedidoDetailsDialog.tsx (46); src/components/compras/SourcingHistoryConsole.tsx (36); src/pages/acompanhamento/Acompanhamento.tsx (35); src/components/compras/RankingCotacoes.tsx (34); src/pages/cotacao/Cotacao.tsx (30); src/pages/historico/HistoricoSourcingTab.tsx (28); src/components/compras/solicitacao/SolicitacaoFormSteps.tsx (26); src/pages/relatorios/RelatoriosCharts.tsx (25); src/components/compras/solicitacao/SolicitacaoReviewStep.tsx (22); src/pages/pedidos/Pedidos.tsx (21).

Como o texto foi digitado (fora vendor; "indiferente" = uma palavra só):

| Papel | Frase | Title Case | CAIXA ALTA | Misto | Indiferente | % em frase |
|---|---|---|---|---|---|---|
| Título | 208 | 375 | 7 | 16 | 61 | 34,3% |
| Cabeçalho de tabela | 42 | 54 | 0 | 0 | 450 | 43,8% |
| Rótulo de campo | 98 | 121 | 1 | 13 | 129 | 42,1% |
| Aba | 1 | 21 | 8 | 0 | 58 | 3,3% |
| Botão | 138 | 141 | 49 | 5 | 405 | 41,4% |
| Selo | 66 | 26 | 46 | 2 | 230 | 47,1% |
| Opção de lista | 60 | 63 | 0 | 0 | 117 | 48,8% |
| **Total** | 613 | 801 | 111 | 36 | 1450 | 39,3% |

Textos digitados em CAIXA ALTA (todas as origens, inclui siglas longas): **228**. Os três padrões convivem até no título da página: "MEU PERFIL" (src/pages/perfil/MeuPerfil.tsx:80), "Gestão de Orçamentos" (src/pages/orcamentos/Orcamentos.tsx:129), "Cotações comerciais e de gravação" (src/pages/cotacao/CotacoesComerciais.tsx:146).

**Regra escolhida: frase em tudo** (só a primeira palavra e nomes próprios com maiúscula). Motivos medidos: 71,6% dos `uppercase` estão em letra de até 10px, onde a palavra toda em maiúscula perde o contorno; o componente Button aplica a caixa alta a 780 botões, então nenhum se destaca; frase é como o português escreve títulos.

| Papel | Regra | Como fazer |
|---|---|---|
| Botão | Frase, com verbo | tirar `uppercase tracking-widest` de src/components/ui/button.tsx:8 |
| Título e descrição de cartão | Frase | tirar `uppercase` de src/components/ui/card.tsx:22,29 |
| Rótulo de campo | Frase | src/components/molecules/EliteFormField.tsx:43 e os demais da tabela |
| Cabeçalho de tabela | Frase | 44 usos diretos |
| Selo, legenda | Frase, mínimo 12px | selos e legendas da tabela |
| Sigla | CAIXA ALTA | CNPJ, NF-e, SLA, RFQ |

#### Textos digitados em CAIXA ALTA (trocar no próprio texto; a classe não resolve)

| Arquivo | Qtd | Textos (linha) |
|---|---|---|
| src/components/admin/DependencyHealthBadge.tsx | 1 | CI OK (84) |
| src/components/admin/RefreshNowHelp.tsx | 2 | GITHUB_REPO_RAW_BASE (45); GITHUB_DISPATCH_TOKEN (50) |
| src/components/admin/telemetry/AppLogsView.tsx | 3 | ERRO (70); AVISO (72); INFO (74) |
| src/components/admin/telemetry/SystemAlertsView.tsx | 4 | CRÍTICO (60); ALTO (62); MÉDIO (64); BAIXO (66) |
| src/components/auditoria/RlsCompliancePanel.tsx | 2 | CRITICAL (35); INFO (36) |
| src/components/compras/BulkPlanningConsole.tsx | 2 | VALIDAR (437); ABRIR COTAÇÕES (462) |
| src/components/compras/CostCenterPerformanceAnalysis.tsx | 1 | OVER (247) |
| src/components/compras/CriticalAlertsBar.tsx | 1 | SLA CRÍTICO (138) |
| src/components/compras/EnhancedKpiCard.tsx | 1 | TARGET INDEX (134) |
| src/components/compras/ExecutiveDashboard.tsx | 2 | EXPORT REPORT (270); VER MATRIZ KRALJIC (375) |
| src/components/compras/FilterFavoritesManager.tsx | 2 | SAVE PRESET (86); FAVORITES (156) |
| src/components/compras/FornecedorModal.tsx | 1 | CNPJ * (209) |
| src/components/compras/NovaSolicitacaoModal.tsx | 4 | RASCUNHO (628); PRÓXIMO (766); PROCESSANDO... (775); FINALIZAR SOLICITAÇÃO (777) |
| src/components/compras/OrderPreviewModal.tsx | 1 | PEDIDO DE COMPRA (40) |
| src/components/compras/PendingApprovalsList.tsx | 1 | ESCALADO (540) |
| src/components/compras/PriceHistoryModal.tsx | 3 | COTAÇÕES (173); ALTA (232); ESTÁVEL (232) |
| src/components/compras/ProductionRoutingEngine.tsx | 7 | PERSONALIZACAO - CHECKLIST DE PRODUCAO (31); LONGO LEAD TIME (${} DIAS) (45); ${} PARCEIROS (169); SEM VÍNCULO (169); ECOSSISTEMA SUPRA (171); LISTAR (189); CONECTAR (189) |
| src/components/compras/RankingCotacoes.tsx | 4 | SELECTED (301); UNITS (366); SELECT (406); CONFIRMED (403) |
| src/components/compras/RiskHeatMap.tsx | 2 | EXPOSURE: (246); RISK (294) |
| src/components/compras/SolicitacaoCard.tsx | 2 | UNITS (333); · COMPRAR (340) |
| src/components/compras/SolicitacaoKanban.tsx | 2 | UNITS (159); VALUE (169) |
| src/components/compras/SourcingHistoryConsole.tsx | 3 | FORNECEDOR ORIGEM: (565); ATUAL: (691); GENERAL SUPPLIER (1143) |
| src/components/compras/SupplierAlertsPanel.tsx | 1 | SLA COMPLIANCE DROP: ${}% (106) |
| src/components/compras/SupplierIntelligenceConsole.tsx | 1 | ABRIR GERAÇÃO DE PEDIDO (316) |
| src/components/compras/SupplierRankingPanel.tsx | 3 | SLA COMPLIANCE (234); LOGISTICS PRECISION (235); PRODUCT QUALITY (236) |
| src/components/compras/SupplierScorecard.tsx | 1 | RISK: (160) |
| src/components/compras/UrgentItemsList.tsx | 2 | SLA EXCEDIDO (168); SLA CRÍTICO (171) |
| src/components/compras/VisualComparadorCotacoes.tsx | 1 | ADERÊNCIA: (425) |
| src/components/compras/dashboard/UrgencyDetailsSheet.tsx | 2 | SLA EXCEDIDO (218); DENTRO DO SLA (218) |
| src/components/compras/executive/ExecutiveFiltersBar.tsx | 1 | LIMPAR (98) |
| src/components/compras/executive/ExecutiveMetricCard.tsx | 4 | BASELINE (118); TARGET INDEX (134); URGENTE (155); CRÍTICO (161) |
| src/components/compras/executive/KraljicMatrix.tsx | 1 | STRATEGY: (229) |
| src/components/compras/solicitacao/SolicitacaoFormSteps.tsx | 2 | SEGURO (508); RISCO CRÍTICO (508) |
| src/components/compras/solicitacao/SolicitacaoReviewStep.tsx | 4 | STEP 01 (42); STEP 02 (69); UNIDADES (78); STEP 03 (101) |
| src/components/licitacoes/ReverseAuctionRoom.tsx | 2 | AO VIVO (197); MELHOR LANCE ATUAL (337) |
| src/components/pagamentos/PagamentoDetailModal.tsx | 1 | · URGENTE (260) |
| src/components/pedidos/LiberarColetaDialog.tsx | 1 | LIBERAR COLETA (45) |
| src/components/pedidos/SolicitarPagamentoDialog.tsx | 1 | PEDIR PAGAMENTO (38) |
| src/components/pedidos/TriagemRecebimentoCard.tsx | 3 | LIBERADO (120); SALDO RETIDO (120); DIVERGENTE (120) |
| src/components/pwa/PWAInstallPrompt.tsx | 1 | PROMO SUPPLY (133) |
| src/components/security/SecretRotationPanel.tsx | 1 | XBZ_API_KEY (413) |
| src/features/layout/components/AdvancedSearch.tsx | 1 | CNPJ: ${} • ${} (143) |
| src/features/layout/components/AppSidebar.tsx | 3 | SSO / SCIM (161); PROMO (418); SUPPLY (418) |
| src/features/layout/components/OfflineIndicator.tsx | 3 | SEM CONEXÃO (36); SINCRONIZANDO (41); PENDENTE (46) |
| src/features/layout/components/QuickActionsFAB.tsx | 1 | PROMO SUPPLY AI (175) |
| src/features/layout/components/chat/ChatArea.tsx | 1 | IA INSIGHT (149) |
| src/features/layout/components/chat/MessageBubble.tsx | 1 | DOC • 2.4 MB (78) |
| src/lib/exportData.ts | 1 | CNPJ (116) |
| src/pages/acompanhamento/Acompanhamento.tsx | 14 | LISTA (351); KANBAN (359); NOVA ATUALIZAÇÃO (368); ATRASADOS (376); CRÍTICOS (377); ATENÇÃO (378); TRÂNSITO (379); NO PRAZO (380); FILTROS AVANÇADOS (481); SLA HEALTH INDEX (566); PEDIDO # (602); VISUALIZAR NF-E (634); HISTÓRICO DE LOGS (638); LIMPAR FILTROS (795) |
| src/pages/admin/ERPConnections.tsx | 2 | SAP S/4HANA (45); CONECTORES ERP (315) |
| src/pages/admin/FiscalDashboard.tsx | 1 | SEFAZ: (94) |
| src/pages/admin/SSOConfig.tsx | 1 | SAML 2.0 (163) |
| src/pages/admin/Usuarios.tsx | 1 | USUÁRIOS E PAPÉIS (133) |
| src/pages/admin-telemetria/AdminTelemetria.tsx | 1 | ESTABILIDADE: (196) |
| src/pages/auth/Auth.tsx | 1 | PROMO SUPPLY (275) |
| src/pages/auth/AuthBranding.tsx | 2 | PROMO (31); SUPPLY (31) |
| src/pages/catalogo-xbz/XbzEspelhoTab.tsx | 2 | PAGO (185); PENDENTE (185) |
| src/pages/catalogo-xbz/XbzPedidosTab.tsx | 2 | PAGO (135); PENDENTE (135) |
| src/pages/contratos/Contratos.tsx | 1 | NOVO CONTRATO (142) |
| src/pages/cotacao/Cotacao.tsx | 4 | ADD QUOTE (463); PEDIR PELO ZAPP (471); OPERATIONAL (514); BUSCAR COTAÇÕES (607) |
| src/pages/dashboard/ComprasDashboard.tsx | 2 | VER TUDO (264); LIMPAR FILTROS (401) |
| src/pages/estoque/GestaoEstoque.tsx | 1 | LIMPAR FILTROS (539) |
| src/pages/fornecedores/Fornecedores.tsx | 3 | NOVO PARCEIRO (243); ENTIDADE INDIVIDUAL (378); CLOUD ACTIVE (402) |
| src/pages/gerar-ordem/GerarOrdem.tsx | 2 | CNPJ (554); TOTAL (755) |
| src/pages/historico/HistoricoSourcingTab.tsx | 5 | DEPARTAMENTO (244); GLOBAL (244); CONCLUÍDO (288); PENDENTE (288); SAVINGS (427) |
| src/pages/licitacoes/Licitacoes.tsx | 1 | SALA AO VIVO (198) |
| src/pages/negociacao-ia/NegociacaoIA.tsx | 1 | RISCO (504) |
| src/pages/pagamentos/Pagamentos.tsx | 20 | PAGO (117); CANCELADO (120); ${}d VENCIDO (122); HOJE (123); ${}d RESTANTE${} (124); PENDENTE (130); APROVADO (131); AGENDADO (132); PAGO (133); PARCIAL (134); ATRASADO (135); CANCELADO (136); OCULTAR STATS (171); VER DASHBOARD (171); ATUALIZAR (175); EM ABERTO ( (216); CONCLUÍDOS ( (219); CANCELADOS ( (222); AUDITORIA (226); AGENDADO: (301) |
| src/pages/pedidos/PedidoDetailsDialog.tsx | 39 | PENDENTE (45); APROVADO (46); ENVIADO (47); EM TRÂNSITO (48); ENTREGUE (49); ENTREGA PARCIAL (50); CANCELADO (51); PENDENTE (55); APROVADO (56); ENVIADO (57); EM TRÂNSITO (58); ENTREGUE (59); IMPRIMIR (426); MONITORAMENTO (463); ATIVOS & PRODUÇÃO (464); FINANCEIRO (465); LOG DE AUDITORIA (466); ENTIDADE CONFIDENCIAL (487); E-MAIL CRIPTOGRAFADO (493); HUB DE COMUNICAÇÃO (496); ESTADO ATIVO (562); PRONTA ENTREGA (IMPORT) (628); LISO (FABRICAÇÃO) (629); PERSONALIZADO (DIRETO) (630); EM FILA (634); AUDITORIA 1ª PEÇA (635); PRODUÇÃO (636); CUSTOMIZAÇÃO (637); VERIFICADO (638); VINCULADO AO CATÁLOGO (661); PIPELINE DE PRODUÇÃO (678); AGUARDANDO APROVAÇÃO 1ª PEÇA (680); MONITORAMENTO RÍGIDO (680); CUSTO ZERO (790); ATIVO ASSEGURADO (798); FECHAR BRIEFING (821); AUTORIZAR REDESPACHO (826); VOLTAR (863); CONFIRMAR CANCELAMENTO (870) |
| src/pages/pedidos/Pedidos.tsx | 10 | PENDENTE (43); APROVADO (44); ENVIADO (45); EM TRÂNSITO (46); ENTREGUE (47); ENTREGA PARCIAL (48); CANCELADO (49); REDACTED (120); ATUALIZAR (306); EXPORTAR DADOS (309) |
| src/pages/perfil/MeuPerfil.tsx | 1 | MEU PERFIL (80) |
| src/pages/portal-fornecedor/PortalFornecedor.tsx | 2 | CNPJ: ${} (176); OTIF (223) |
| src/pages/relatorios/Relatorios.tsx | 6 | VISÃO GERAL (234); SPEND ANALYTICS (235); CENTROS CUSTO (237); ESTRATÉGIA (238); IA FORECAST (239); ABRIR CHAMADO (280) |
| src/pages/relatorios/RelatoriosCharts.tsx | 1 | FULL REPORT (254) |
| src/pages/solicitacoes/Solicitacoes.tsx | 5 | REGRAS (414); KANBAN (438); LIST (449); URGÊNCIA NEURAL (595); IMPACTO FINANCEIRO (596) |
| src/pages/sourcing/AuctionRoom.tsx | 2 | AO VIVO (140); SEM STATUS (142) |

### D. Texto sem acento

**455** textos em **81** arquivos (8 no vendor; 114 em src/pages/admin/alertRunbooks.ts).

Cuidado ao corrigir: `src/pages/recebimento/recebimentoHelpers.ts:75-76` compara o erro do banco com `"nao encontrado para gravar"` e `"transicao de status invalida"`. Mudar só um lado quebra a tela.

**Letras trocadas por "?"** (arquivo corrompido): src/components/compras/ExecutiveDashboard.tsx:228 ("per?odo", "n?meros", "s?o"); src/pages/admin/PunchOutCatalogs.tsx:161,162,165,179,318 ("sess?o", "n?o", "poss?vel", "cat?logo").

Prioridade: textos que saem da empresa (`src/pages/cotacao/transmissaoFornecedor.ts`, `src/lib/negotiationOutreach.ts`) e os legais (`src/pages/legal/Legal.tsx`).

| Arquivo | Qtd | Linha: texto |
|---|---|---|
| src/pages/admin/alertRunbooks.ts | 114 | 97: Erro de aplicacao registrado (SYSTEM_ERROR)<br>101: Um alerta aberto significa 'houve erro nas ultimas 24h', nao '1 problema pendente': …<br>103: Ler o prefixo [<funcao>] do titulo: ele vem de supabase/functions/_shared/logger.ts:…<br>106: Para [spot-api], o resultado real da sincronizacao esta em public.spot_api_sync_log:…<br>107: Resolvida a causa, nao e preciso fechar a mao: o watchdog fecha 24h apos o ultimo ev…<br>113: public.xbz_sync_watchdog() - o unico objeto do banco que insere este alerta - nao vi…<br>115: Preco, estoque e pedidos XBZ exibidos em Compras ficam velhos. A condicao usa coales…<br>117: Abrir /catalogo-xbz, aba Espelho: ela mostra a ultima sincronizacao real (src/pages/…<br>119: Procurar erro de credencial/autenticacao em public.telemetry_logs na mesma janela.<br>120: Nunca resolver criando tabela, cron ou edge de catalogo neste projeto: produto, esto…<br>121: Voltando o dado, o proprio xbz_sync_watchdog fecha o alerta no tique seguinte.<br>129: Esta familia e invisivel nas telas hoje: /admin/telemetria corta pelo .limit(50) sob…<br>132: Tratar os alertas citados em metadata antes de fechar este - ele e um resumo, nao a …<br>139: 4 alertas HIGH gerados em 09-12/11/2026, quando public.check_telemetry_alerts() aind…<br>141: Nenhum: a funcao migrate-helper foi removida do codigo e do projeto, e as 4 linhas e…<br>143: Nao ha acao: as 4 linhas estao resolvidas e a edge nao existe mais.<br>157: public.cron_watchdog() (job 123, */15) viu cron_heartbeats.last_run_at mais velho qu…<br>159: Em geral falso positivo: nas 12 ocorrencias medidas, created_at do alerta e metadata…<br>161: Comparar created_at do alerta com metadata.last_job_run: diferenca de milissegundos …<br>164: Batimento compartilhado engana: os jobs 115 e 117 apontam para a mesma edge check-ex…<br>168: Rotina sem execucao dentro do SLA (cron_watchdog)<br>170: public.cron_watchdog() nao achou execucao do job dentro do SLA. O sufixo do alert_ty…<br>172: Rotina de verdade parada atrasa o que ela entrega (cobranca de aprovacao, follow-up …<br>174: Olhar metadata.last_run: null significa que o watchdog nunca viu execucao, e o SLA a…<br>176: Os jobs 113-120 fazem SELECT public._invoke_edge_function('<edge>') e o 121 usa publ…<br>177: Linha nova nesta familia merece investigacao; as antigas de 22/11 nao.<br>181: Autovacuum nao esta dando conta da tabela<br>185: Tabela cresce em disco, consulta fica lenta e o risco de XID wraparound sobe. Em tab…<br>187: Rodar o comando pronto em metadata.fix_sql (visivel em 'Metadata bruto' nesta tela).<br>189: Procurar transacao longa segurando o vacuum: o alerta long_running_txn costuma vir j…<br>199: Avaliar compressao LZ4 na coluna (ALTER TABLE ... ALTER COLUMN ... SET COMPRESSION l…<br>200: Se for log ou payload historico, decidir retencao com o dono antes de apagar nada.<br>204: Slot de replicacao retendo WAL<br>208: Slot inativo impede o Postgres de descartar WAL: o disco enche e o banco para de ace…<br>216: Pico de conflitos de replicacao<br>219: Consulta em replica e cancelada no meio; relatorio que le da replica falha de forma …<br>223: Se o pico for pontual e nao repetir na proxima hora, nao ha acao.<br>227: Indice invalido<br>229: public.scan_invalid_and_duplicate_indexes() achou indice com indisvalid/indisready f…<br>230: O indice ocupa disco, e mantido nas escritas e nao e usado por consulta nenhuma.<br>232: Confirmar pelo metadata.diagnostic_sql que ainda esta invalido.<br>233: DROP INDEX CONCURRENTLY no indice de metadata.index_name.<br>234: Recriar com CREATE INDEX CONCURRENTLY e acompanhar ate o fim, para nao deixar outro …<br>238: Indice duplicado<br>241: Escrita paga duas vezes pelo mesmo indice e o espaco em metadata.size_bytes esta des…<br>243: Conferir que o duplicado nao sustenta constraint UNIQUE nem FK.<br>244: Rodar o metadata.fix_sql (DROP INDEX CONCURRENTLY do duplicado) em horario de baixo …<br>245: Reexecutar o scanner para confirmar que o alerta nao volta.<br>251: public.scan_lock_waits() achou sessao bloqueada por outra. O metadata traz blocked_p…<br>252: Usuario ve tela parada ou erro de timeout; se o bloqueador for transacao aberta, o t…<br>255: Avisar o dono da sessao antes de derrubar, quando houver como identificar.<br>256: Em ultimo caso, pg_terminate_backend(metadata.blocker_pid) - o metadata.fix_sql ja v…<br>264: O updated_at so muda se o codigo mandar o valor na mao: a data de alteracao mente, a…<br>268: Como e MEDIUM, o sininho do topo nao toca por este tipo - acompanhar pela tela de al…<br>272: Scanner de saude falhou<br>276: Enquanto um scanner falha, a familia de problema que ele vigia fica sem deteccao - e…<br>279: Confirmar em public.health_scan_runs pelo run_id (o job 1 apaga esse historico depoi…<br>280: Erro de permissao ou objeto inexistente e bug do scanner: corrigir por migration, na…<br>284: Funcao com permissao elevada fora do inventario aprovado<br>286: public.scan_security_definer_drift() comparou as funcoes SECURITY DEFINER de public …<br>288: Funcao SECURITY DEFINER roda com o poder do dono do banco e passa por cima da RLS. U…<br>290: Ler metadata.added e decidir por assinatura: legitima (aprovar) ou nao deveria ser S…<br>292: Ler metadata.removed e tirar do baseline o que foi removido de proposito; se a remoc…<br>293: Depois de ajustar, rodar SELECT public.scan_security_definer_drift(): sem diferenca …<br>299: public.scan_temp_files_spill() comparou pg_stat_database com o snapshot da hora ante…<br>301: Sort ou hash join que nao cabe na memoria vai para o disco: a consulta que derrama f…<br>304: Na consulta campea, procurar ORDER BY ou agregacao sem indice que sustente a ordem -…<br>305: Enquanto nao houver indice, subir work_mem so naquela sessao (SET LOCAL work_mem) em…<br>306: Pico pontual de importacao ou relatorio grande nao e defeito: resolver o alerta e se…<br>310: Sessao parada com transacao aberta<br>312: public.scan_idle_in_transaction() achou sessao em pg_stat_activity no estado 'idle i…<br>314: Transacao aberta segura lock e impede o VACUUM de limpar versao antiga de linha: a t…<br>316: Confirmar que a sessao ainda existe: SELECT pid, state, xact_start, query FROM pg_st…<br>317: Olhar metadata.application_name: pool da aplicacao que esqueceu o commit, sessao de …<br>318: Sessao abandonada e sem dono: encerrar com SELECT pg_terminate_backend(<pid>) - o ro…<br>319: Se repetir no mesmo application_name, a causa esta no cliente (falta commit/rollback…<br>323: Scanner de saude fora do SLA<br>327: Scanner atrasado nao e' defeito visivel na tela, e sim cegueira: enquanto ele nao ro…<br>329: Olhar metadata.scan_name e conferir o job em cron.job e a ultima execucao em cron.jo…<br>331: O proprio scanner resolve o alerta quando o scan volta a rodar dentro do SLA (resolu…<br>332: Scanner removido do catalogo tambem fecha sozinho, com resolution_reason scanner_rem…<br>338: public.scan_slow_query_hotspots() achou em extensions.pg_stat_statements consulta co…<br>340: Nao e' erro, e' espera: a tela que depende dessa consulta demora na mesma proporcao,…<br>343: Rodar EXPLAIN (ANALYZE, BUFFERS) nesse texto: procurar Seq Scan em tabela grande, JO…<br>344: Media alta com stddev_ms alto e' plano instavel (parametro ruim ou estatistica velha…<br>345: Consulta de catalogo ou do painel do Supabase nao conta como defeito do produto - pg…<br>349: Conexoes do banco perto do limite<br>351: public.scan_connection_saturation() comparou pg_stat_activity com max_connections. A…<br>353: Quando as conexoes acabam, o banco recusa a proxima: login, busca e aprovacao passam…<br>355: Olhar metadata.top_apps: uma aplicacao com dezenas de conexoes e' pool mal configura…<br>356: Olhar metadata.by_state: muita conexao em 'idle in transaction' e' o bug de BEGIN se…<br>357: Sobrecarga real de trafego: usar o pooler (porta 6543, modo transaction) nas chamada…<br>358: Nunca subir max_connections como primeira reacao: cada conexao custa memoria e o ban…<br>364: public.scan_cache_hit_ratio() comparou leitura em cache com leitura em disco por tab…<br>366: Taxa baixa significa que a tabela nao cabe na memoria do banco: cada consulta nela v…<br>368: Ver o tamanho da tabela citada em metadata: tabela que cresceu e passou a nao caber …<br>369: idx_ratio baixo com heap_ratio alto aponta indice grande demais ou pouco usado - cru…<br>370: Tabela de log ou historico: aplicar retencao ou particionar antes de pensar em plano…<br>371: Se a tabela e' pequena e a taxa e' baixa, costuma ser acesso raro (cache frio) e nao…<br>375: Chaves estrangeiras sem politica de exclusao<br>377: public.scan_fk_without_cascade() varreu as FK de public e achou as que estao em ON D…<br>379: Sem politica de exclusao, apagar um cliente, uma empresa ou um usuario trava com err…<br>381: Comecar pelo nivel HIGH: sao as FK que apontam para tenant/empresa/usuario, onde a e…<br>383: O suggested_sql ja vem com a politica do caso e o motivo no comentario: RESTRICT qua…<br>388: Tabela sem chave primaria utilizavel<br>390: public.scan_tables_without_pk() varreu as tabelas permanentes de public e achou tabe…<br>392: Sem chave primaria nao existe 'esta linha': editar ou excluir um registro pela tela …<br>395: Antes de aplicar o fix_sql de no_primary_key, conferir se a tabela ja tem coluna que…<br>397: Tabela em publicacao (in_publication=true) e' prioridade: ate ela ter identity valid…<br>401: Triagem do fabricante nao liberou o saldo da OC<br>403: O evento triagem.ok do Estoki chegou pela edge eventos-inbox e a RPC public.registra…<br>405: O saldo do fabricado (RN-21 / DD-48) so vai para o Financeiro com liberacao total e …<br>409: triagem_retenida: a OC ainda esta pendente no Compras - aprovar a OC e pedir nova tr…<br>411: Nao resolver o alerta sem conferir a OC: fechar aqui nao libera parcela nenhuma no F… |
| src/pages/cotacao/transmissaoFornecedor.ts | 28 | 51: Preco por quantidade<br>52: Estoque e cores disponiveis<br>54: Lote, sequencia e personalizacao<br>55: Condicoes de pagamento e nota<br>56: Servico de gravacao (tecnica)<br>109: Solicitacao<br>109: Cotacao Promo Supply<br>127: item da solicitacao<br>133: Precisamos entregar ate:<br>142: Tecnica<br>149: Na gravacao:<br>187: Preciso do seu melhor preco para a quantidade abaixo e do prazo de producao a partir…<br>191: Se o preco mudar por faixa de quantidade, me diga a partir de qual volume a condicao…<br>199: 1) Voce tem estoque imediato do item abaixo?<br>200: 2) Quais cores (e variacoes) estao disponiveis para pronta entrega?<br>204: Se a cor pedida nao tiver, me passe a mais proxima com saldo.<br>211: Preciso de uma resposta curta para fechar a compra: preco unitario, prazo em dias ut…<br>220: Antes de fechar, confirmo os pontos que costumam travar a producao:<br>221: - tem lote minimo ou multiplo de lote para este item?<br>222: - precisa de sequencia numerica (com ou sem prefixo) na personalizacao?<br>223: - o valor da personalizacao ja esta no preco ou e cobrado a parte?<br>232: Alem do preco e do prazo, preciso destas informacoes para emitir o pedido:<br>233: - condicoes de pagamento aceitas (prazo em dias e vencimento)<br>234: - dados de faturamento (razao social, CNPJ e IE informados na nota)<br>244: Preciso cotar o SERVICO DE GRAVACAO do item abaixo. Me passe o preco por peca, o lot…<br>247: Na gravacao:<br>247: Tecnica: (a confirmar)<br>254: Voce teria o item abaixo em estoque, nestas condicoes? Se tiver, me confirme preco u… |
| src/hooks/useDevolucoes.ts | 24 | 235: Os itens da devolucao<br>235: nao foram gravados (<br>235: ) e o cabecalho NAO foi removido:<br>237: Os itens da devolucao<br>237: nao foram gravados (<br>237: ) e a devolucao foi desfeita.<br>320: Nada foi gravado: devolucao inexistente ou sem permissao para mudar o status.<br>336: Nao foi possivel ler os itens da devolucao:<br>346: Nao foi possivel ler os itens do pedido:<br>355: Devolucao recebida, mas sem entrada no estoque: informe a localizacao de estorno e v…<br>363: Nao foi possivel ler o estoque:<br>372: Devolucao<br>389: ": a entrada nao foi lancada.<br>409: Status NAO revertido: a devolucao segue em "credito_emitido".<br>424: Credito nao gerado: nao foi possivel conferir os itens (<br>430: O fornecedor nao aceitou nenhum item: nao ha credito a emitir.<br>449: Credito nao gerado:<br>479: Nada foi gravado: devolucao inexistente ou sem permissao para editar o envio.<br>520: Nada foi gravado: item inexistente ou sem permissao para registrar o aceite.<br>524: Aceite do fornecedor registrado. O credito vai usar essas quantidades.<br>546: Nao foi possivel conferir o credito da devolucao. Exclusao cancelada.<br>552: Devolucao com credito gerado nao pode ser excluida: o credito do fornecedor ficaria …<br>562: Nada foi excluido: devolucao inexistente ou sem permissao para excluir.<br>728: Nada foi gravado: credito inexistente ou sem permissao para utiliza-lo. |
| src/pages/legal/Legal.tsx | 15 | 18: Este sistema e a plataforma de compras corporativas da Promo Brindes, disponibilizad…<br>23: O acesso e concedido por convite do administrador da empresa contratante. O usuario …<br>28: E vedado usar a plataforma para finalidade diversa da compra corporativa, tentar ace…<br>33: A empresa contratante responde pela veracidade das informacoes cadastradas e pelos p…<br>37: 5. Vigencia e alteracoes<br>38: Estes termos valem enquanto durar o acesso. Alteracoes relevantes sao comunicadas no…<br>47: Dados de identificacao e contato de usuarios (nome, e-mail, cargo), dados das empres…<br>52: Executar o processo de compras da empresa contratante, emitir documentos fiscais, pr…<br>58: Apenas com quem e necessario para a compra acontecer: fornecedores cotados, transpor…<br>63: Dados de compras e documentos fiscais sao mantidos pelos prazos legais aplicaveis. D…<br>68: Nos termos da Lei no 13.709/2018 (LGPD), o titular pode solicitar confirmacao de tra…<br>76: 6. Seguranca<br>77: O acesso de cada empresa e isolado por regras de seguranca no banco de dados, as aco…<br>121: Politica de privacidade<br>126: Politica de Privacidade |
| src/pages/gerar-ordem/GerarOrdem.tsx | 14 | 159: Consultando o catalogo PIM para travar NCM, IPI e codigo do fornecedor...<br>161: Catalogo PIM indisponivel:<br>161: . A ordem de compra fica bloqueada para nao gravar NCM, IPI e codigo do fornecedor e…<br>163: nao foi encontrado no catalogo PIM. Sem NCM, IPI e codigo do fornecedor a ordem nao …<br>165: O catalogo PIM nao tem<br>165: para este produto. O congelamento fiscal da ordem de compra ficaria incompleto, por …<br>373: Catalogo PIM indisponivel<br>374: Nao foi possivel congelar NCM, IPI e codigo do fornecedor.<br>383: ) nao pode superar o subtotal (<br>748: O desconto nao pode superar o subtotal (<br>783: O link aberto aponta para outra cotacao (?cotacao=) e ela foi ignorada: a ordem de c…<br>815: Catalogo PIM indisponivel ou produto sem vinculo: sem NCM, IPI e codigo do fornecedo…<br>817: A solicitacao precisa estar aprovada para gerar a ordem de compra<br>819: Selecione uma cotacao com fornecedor e preco definidos para gerar a OC |
| src/pages/pagamentos/TrilhaFinanceiraPanel.tsx | 11 | 91: Toda criacao, alteracao e exclusao de pagamento, com autor, IP e o que mudou. O banc…<br>115: Alteracoes<br>117: excluidos<br>124: Ultimo registro<br>131: Nao foi possivel ler a trilha<br>140: Nenhuma alteracao registrada ainda<br>142: : a proxima criacao, alteracao ou exclusao de pagamento aparece aqui automaticamente.<br>159: Buscar por numero do pagamento, autor, acao ou IP<br>177: Acao<br>221: O banco nao registrou diferenca de campo nesta linha.<br>229: alterado (conteudo nao exibido) |
| src/hooks/useSupplierQualification.ts | 10 | 86: Sem permissao para alterar requisito<br>94: Sem permissao para cadastrar requisito<br>119: Sem permissao para alterar requisito<br>131: Sessao expirada<br>150: Sem permissao para dar parecer neste documento<br>177: Sessao expirada<br>180: Seu cadastro nao tem empresa definida; o arquivo nao pode ser enviado<br>214: Sem permissao para cadastrar documento<br>261: Sem permissao para alterar o bloqueio<br>266: Sessao expirada |
| src/pages/historico/HistoricoCompras.tsx | 10 | 339: % vs comparacao<br>411: Filtrar por periodo<br>412: Periodo<br>415: Todo o periodo<br>416: Ultimos 7 dias<br>417: Ultimos 30 dias<br>418: Ultimos 90 dias<br>435: Sem comparacao<br>436: Periodo anterior<br>437: Mesmo periodo do ano passado |
| src/pages/recebimento/RecebimentoOffline.tsx | 10 | 319: Recebimento nao registrado:<br>346: Quantidade salva, mas o status do pedido nao mudou:<br>366: Recebimento salvo, mas o vinculo do produto falhou:<br>418: Pedido complementar nao gerado: o saldo deste pedido ja virou o complementar<br>421: Pedido complementar nao gerado: pedido original sem empresa definida<br>496: nao encontrado para gravar status e observacoes<br>574: recebimento(s) nao podem mais sincronizar: a conferencia precisa ser refeita na tela…<br>599: Conferencia descartada da fila. Refaca o recebimento deste pedido na tela.<br>644: conferencia(s) nao podem mais sincronizar<br>647: Tentar de novo nao resolve: o pedido mudou no banco desde a conferencia. Refaca o re… |
| src/components/compras/price-comparator/priceComparatorHelpers.ts | 9 | 130: Preco contratado em sistema<br>130: Preco cotado registrado<br>131: Sem preco contratado nem cotacao registrada<br>178: Diferenca de ate<br>178: entre a maior e a menor cotacao com preco registrado<br>180: Apenas um fornecedor tem preco registrado: registre cotacoes para comparar de verdade<br>182: Nenhum fornecedor tem preco contratado ou cotacao registrada para este produto<br>192: Media de avaliacao dos fornecedores:<br>194: Nenhum fornecedor tem avaliacao cadastrada |
| src/components/compras/PriceComparator.tsx | 7 | 243: Fornecedor do catalogo<br>288: fornecedores tem preco registrado para "<br>289: fornecedores com preco registrado<br>308: Estrategia escolhida<br>545: Sem preco registrado<br>560: Prazo nao cadastrado<br>703: Sem preco |
| src/components/compras/SourcingIntelligenceWidget.tsx | 6 | 90: Fornecedores com cotacao real nas ultimas solicitacoes<br>100: Nenhuma cotacao recebida ainda<br>102: A lista monta sozinha quando os fornecedores responderem as solicitacoes<br>130: Cotacoes enviadas<br>138: Prazo de entrega nao informado nas cotacoes<br>144: Ultima em |
| src/pages/catalogo-xbz/XbzCancelarPedidoDialog.tsx | 6 | 48: A XBZ nao confirmou o cancelamento. Confira se o pedido ainda pode ser cancelado e t…<br>61: O cancelamento e feito direto no portal da XBZ e nao pode ser desfeito por aqui.<br>67: Numero do pedido<br>79: Digite o numero acima para confirmar<br>85: numero do pedido<br>94: O pedido sera cancelado no fornecedor. Itens, frete e condicoes de pagamento deixam … |
| src/pages/cotacao/Cotacao.tsx | 6 | 239: esta sem telefone valido no cadastro; a cotacao nao pode ir pelo Zapp.<br>371: Nenhuma cotacao com valor registrado para analisar<br>388: cotacoes registradas encontradas<br>390: Nenhuma cotacao registrada para esta solicitacao<br>1006: Cotacao comercial e de gravacao<br>1009: Precisa de preco para produto fora do catalogo ou para uma gravadora? Registre aqui,… |
| src/pages/cotacao/cotacaoHelpers.ts | 6 | 77: ** com cotacao registrada (<br>78: % abaixo da media das<br>78: cotacoes (<br>81: cotacoes sem prazo de entrega informado — nao ha como afirmar cumprimento de prazo.<br>83: cotacoes tem prazo informado; o menor e<br>86: Risco de entrega e historico do fornecedor nao entram nesta analise: use o SLA por f… |
| src/pages/cotacao/followUpManual.ts | 6 | 38: Nenhuma cotacao registrada para cobrar follow-up.<br>41: Esta cotacao ja foi respondida; follow-up so faz sentido em cotacao pendente.<br>51: Ja existe follow-up desta cotacao nas ultimas<br>63: Follow-up manual: cobramos retorno do fornecedor sobre a cotacao #<br>69: A cotacao #<br>103: Follow-up nao foi entregue: cotacao sem solicitante ou ja cobrada. |
| src/components/compras/AISupplierSuggestion.tsx | 5 | 75: Resposta invalida da edge de sugestao<br>82: Falha ao gerar sugestao de fornecedores:<br>125: Nao foi possivel gerar sugestao<br>140: Analise o cadastro real de fornecedores para a melhor selecao de compra.<br>141: Cadastre fornecedores para gerar sugestoes de sourcing. |
| src/components/compras/ProductionRoutingEngine.tsx | 5 | 31: PERSONALIZACAO - CHECKLIST DE PRODUCAO<br>41: Aprovacao 1a Pecas<br>42: Inicio Bordado/Silk<br>52: Confirmacao de Insumos<br>81: Etapas previstas - sem registro de conclusao no sistema |
| src/components/licitacoes/ReverseAuctionRoom.tsx | 5 | 60: Selecione o fornecedor que esta lancando.<br>65: Leilao encerrado: nao e mais possivel enviar lances.<br>233: Fornecedor que esta lancando *<br>240: Nao foi possivel carregar os fornecedores. Recarregue a pagina para tentar de novo.<br>299: Leilao encerrado: nao e mais possivel enviar lances. |
| src/pages/cotacao/cotacaoComercial.ts | 5 | 25: Gravacao a fogo<br>71: Escolha o tipo da cotacao: comercial ou gravacao.<br>74: Diga qual produto esta sendo cotado (fora do catalogo).<br>77: Escolha a tecnica de gravacao cotada.<br>92: Frete nao pode ser negativo. |
| src/pages/documentos/conciliacaoFiscal.ts | 5 | 87: Fornecedor da nota nao identificado:<br>87: pedido(s) com o mesmo valor ficaram sem vinculo. Importe o XML ou vincule manualment…<br>88: Fornecedor da nota nao identificado: sem vinculo automatico. Importe o XML ou vincul…<br>115: pedido(s) de outro fornecedor: nenhum vinculo gravado.<br>127: ): escolha manual necessaria. |
| src/pages/pagamentos/trilhaFinanceira.ts | 5 | 23: Excluido<br>24: Nao identificada<br>29: Numero<br>43: Data da aprovacao<br>44: Observacoes |
| src/pages/recebimento/recebimentoHelpers.ts | 5 | 75: nao encontrado para gravar<br>76: transicao de status invalida<br>300: Transicao de status invalida:<br>344: : nenhuma linha atualizada (sem permissao ou fora da empresa)<br>345: : a quantidade recebida mudou no banco desde a abertura do pedido (outra conferencia… |
| src/pages/relatorios/Relatorios.tsx | 5 | 151: nao informado<br>154: sem solicitacao<br>162: nao informado<br>277: Chamado - Relatorios Customizados (Promo Supply)<br>278: Descreva aqui o relatorio/visao especifica que voce precisa: - Modulo: Relatorios - … |
| src/vendor/promo-tarefas/hooks/tasks/useMyWorkItems.ts | 5 | 313: O horario do aviso ja passou<br>357: O horario do aviso ja passou<br>358: So quem criou a tarefa ou o chefe do responsavel muda o prazo<br>556: Aviso adiado para amanha, 9h<br>564: O horario do aviso ja passou |
| src/components/compras/CotacaoManualModal.tsx | 4 | 169: Selecione um fornecedor cadastrado. Fornecedor novo precisa ser cadastrado em Fornec…<br>174: O fornecedor selecionado nao esta na lista de ativos.<br>225: Nenhum fornecedor ativo cadastrado: cadastre em Fornecedores antes de lancar a cotac…<br>226: Fornecedor novo precisa ser cadastrado em Fornecedores antes da cotacao, para entrar… |
| src/components/compras/NeuralFollowUpMonitor.tsx | 4 | 30: data invalida<br>50: [REG] Nenhum follow-up registrado para esta cotacao.<br>65: [REG] Situacao informada pelo agendador:<br>108: Follow-up de Cotacao |
| src/components/compras/SupplierInteractionLog.tsx | 4 | 25: data invalida<br>45: Historico de Follow-up<br>54: . O sistema registra aqui os follow-ups enviados pelo agendador (cotacoes pendentes …<br>97: O aviso e automatico: o agendador verifica cotacoes pendentes a cada execucao. |
| src/features/auth/hooks/useAuth.tsx | 4 | 232: Nao foi possivel carregar os dados da sua conta (<br>247: Nao foi possivel carregar os dados da sua conta.<br>336: Sua sessao expirou. Entre novamente para continuar.<br>361: Sua sessao foi encerrada em outra aba. |
| src/hooks/useFornecedores.ts | 4 | 288: Nao foi possivel conferir o historico do fornecedor. Exclusao cancelada.<br>293: credito(s) de fornecedor<br>297: registro(s) do historico de qualificacao<br>303: Fornecedor com historico nao pode ser excluido: |
| src/hooks/useWebAuthn.ts | 4 | 244: O login por passkey nao devolveu o link de sessao<br>251: O login por passkey nao devolveu token de sessao<br>261: Nao foi possivel abrir a sessao com a passkey<br>266: O login por passkey nao abriu sessao |
| src/lib/negotiationOutreach.ts | 4 | 31: a demanda em negociacao<br>50: Nosso cenario alvo de fechamento e<br>57: Consegue avaliar e responder com a melhor condicao?<br>78: Limite maximo de recuo: |
| src/pages/admin/SSOConfig.tsx | 4 | 129: Token SCIM gerado: copie agora, ele nao sera exibido de novo<br>255: Token (visivel apenas agora)<br>269: Token ativo. Gerar um novo invalida o anterior imediatamente.<br>270: Nenhum token ativo. O IdP recebe 401 ate gerar um. |
| src/pages/pedidos/PedidoDetailsDialog.tsx | 4 | 93: Follow-up automatico enviado ao fornecedor pelo agendador (cotacao sem resposta ha m…<br>105: nao lida<br>412: Previsao de entrega:<br>848: Pedido cancelado nao pode mais ser excluido. O motivo fica registrado no pedido. |
| src/pages/recebimento/entradaEstoque.ts | 4 | 72: Nao foi possivel ler os itens do pedido:<br>89: Nao foi possivel conferir as entradas ja lancadas:<br>101: Nao foi possivel ler o estoque:<br>144: Nao foi possivel vincular o produto ao item: |
| src/components/compras/BulkOperationsPreview.tsx | 3 | 246: Falha ao desfazer parte da operacao<br>250: Operacao desfeita com sucesso<br>254: Erro ao desfazer a operacao |
| src/components/compras/DigitalSignature.tsx | 3 | 346: Comprovante nao encontrado<br>531: Disponivel apos a assinatura<br>617: O desenho, o hash SHA-256 do documento, a data/hora e o usuario que assinou sao grav… |
| src/components/compras/DynamicApprovalMatrix.tsx | 3 | 116: solicitacao(oes) agora tem aprovador designado<br>117: Nenhuma solicitacao sem aprovador<br>119: Nao foi possivel reprocessar as solicitacoes sem aprovador |
| src/components/compras/NovaSolicitacaoModal.tsx | 3 | 121: Nao foi possivel conferir o saldo do centro de custo. A solicitacao nao foi enviada …<br>124: Saldo insuficiente no centro de custo: a solicitacao nao foi enviada.<br>146: Nao foi possivel gravar o valor. Tente novamente. |
| src/components/compras/PendingApprovalsList.tsx | 3 | 135: solicitacao(oes) agora tem aprovador designado<br>138: Nenhuma regra de alcada aplicavel: cadastre a regra em Solicitacoes > Matriz de Apro…<br>141: Nao foi possivel reprocessar as solicitacoes sem aprovador |
| src/components/compras/executive/PriceVarianceAnalysis.tsx | 3 | 30: Ainda nao ha dois precos cotados para o mesmo produto no periodo. A variacao aparece…<br>105: tem variacao de<br>106: Sem variacao relevante no periodo. |
| src/features/auth/components/ProtectedRoute.tsx | 3 | 50: Seu login funcionou, mas a conta ainda nao esta vinculada a nenhuma empresa — por is…<br>71: Nao foi possivel carregar sua conta<br>72: Isso nao significa que falta vinculo de empresa nem que algum dado foi perdido: a le… |
| src/features/pedidos/hooks/usePedidos.ts | 3 | 286: item(ns) NAO foram:<br>376: Transicao invalida para<br>380: ; os demais nao aceitam essa transicao. |
| src/pages/admin-telemetria/AdminTelemetria.tsx | 3 | 198: sem cenarios<br>215: % dos cenarios<br>219: cenario(s) com falha de integridade |
| src/pages/admin/AlertDetail.tsx | 3 | 177: Consulta de diagnostico<br>179: SQL de diagnostico<br>190: Correcao sugerida |
| src/pages/admin/DeveloperDocs.tsx | 3 | 11: # Guia de Arquitetura - Promo Supply ## 🗺️ Mapa de Pastas e Responsabilidades O proj…<br>155: # Guia de Excelência e Perfeição em Engenharia de Software Full Stack Este projeto s…<br>420: Seguranca RLS |
| src/pages/admin/cambio.ts | 3 | 54: Ja existe cotacao desse par, nessa data e fonte.<br>55: Moeda nao cadastrada em currencies.<br>56: Sem permissao: so administradores gravam cotacoes. |
| src/pages/documentos/DocumentosFiscais.tsx | 3 | 172: Sessao expirada: entre novamente para enviar a nota.<br>265: Mais de um pedido do mesmo fornecedor com este valor: escolha manual necessaria.<br>269: Fornecedor da nota nao identificado: importe o XML ou vincule manualmente. |
| src/pages/documentos/revisaoFiscal.ts | 3 | 58: Informe o numero da nota (so digitos).<br>75: Data de emissao invalida.<br>83: Valor total invalido: informe um valor maior que zero. |
| src/pages/pedidos/pedidosHelpers.ts | 3 | 29: ATENCAO<br>30: CRITICO<br>70: Pedido sem data de previsao |
| src/pages/solicitacoes/Solicitacoes.tsx | 3 | 140: Solicitacoes<br>147: Filtros avancados<br>606: dia(s) ate a data necessaria |
| src/components/pagamentos/PagamentoDetailModal.tsx | 2 | 114: Pagamento nao encontrado: recarregue a lista.<br>115: Credito nao encontrado: recarregue a lista. |
| src/components/pedidos/TriagemRecebimentoCard.tsx | 2 | 60: Veio menos do que a OC aprovou. A parcela do saldo continua retida ate uma nova tria…<br>66: Ha peca reprovada ou resultado divergente. Confira o lote com o conferente; enquanto… |
| src/hooks/useApprovalWorkflow.ts | 2 | 353: Regra de alcada sem aprovador designado<br>359: Regra de alcada encontrada, mas sem aprovador designado. A solicitacao ficou pendent… |
| src/hooks/useCatalogoPim.ts | 2 | 177: codigo do fornecedor<br>181: codigo do fornecedor |
| src/lib/creditoFornecedor.ts | 2 | 94: O banco nao aceita status "parcial" a partir do status atual deste pagamento. Aprove…<br>96: Aprove o pagamento antes de aplicar o credito de devolucao. |
| src/lib/sourcingAnalytics.ts | 2 | 51: Critico<br>218: Critico |
| src/pages/configuracoes/ConfiguracoesCentroCusto.tsx | 2 | 387: Centro de custo sem orcamento cadastrado para o periodo<br>388: Sem orcamento |
| src/pages/documentos/leituraXmlFiscal.ts | 2 | 72: O arquivo nao e um XML valido de NF-e. Nada foi importado.<br>102: numero da nota (nNF) |
| src/pages/pedidos/Pedidos.tsx | 2 | 385: Seus pedidos aparecerao aqui depois que uma cotacao for aprovada e o pedido for gera…<br>390: Ver cotacoes |
| src/pages/portal-fornecedor/PortalFornecedor.tsx | 2 | 38: Convite desabilitado: o acesso do fornecedor depende de papel e vinculo de empresa a…<br>84: Este fornecedor nao possui e-mail cadastrado. Adicione o e-mail antes de enviar o li… |
| src/components/compras/BuscaAutomatica.tsx | 1 | 93: Consultando catalogo... |
| src/components/compras/PurchaseClimateWidget.tsx | 1 | 190: Tempo medio de conclusao: |
| src/components/compras/SolicitacaoCard.tsx | 1 | 337: Quantidade a comprar: inclui a sobra para perda de producao (2% ou 3% em vidro/porce… |
| src/components/compras/SourcingHistoryConsole.tsx | 1 | 922: Critico |
| src/components/compras/UrgentItemsList.tsx | 1 | 77: Item sem solicitacao vinculada: abra o detalhe para notificar. |
| src/components/pagamentos/ThreeWayMatchPanel.tsx | 1 | 123: Nota fiscal de fornecedor diferente do pedido. Confira o vinculo antes de pagar. |
| src/features/layout/components/SLASettingsPanel.tsx | 1 | 98: Nao foi possivel salvar as regras por fornecedor |
| src/features/pedidos/exclusaoPedido.ts | 1 | 19: Pedido com checklist de recebimento nao pode ser excluido: a conferencia do recebime… |
| src/hooks/useSupplierSlaConfig.ts | 1 | 49: Sessao expirada: entre novamente para salvar as regras. |
| src/pages/admin/HealthDashboard.tsx | 1 | 131: desistiu apos tentativas |
| src/pages/catalogo-spot/CatalogoSpot.tsx | 1 | 94: Nao foi possivel alterar a quantidade no carrinho SPOT |
| src/pages/gerar-ordem/gerarOrdemHelpers.ts | 1 | 34: nao informada na cotacao |
| src/pages/qualificacao/QualificacaoFornecedores.tsx | 1 | 106: Nao foi possivel abrir o documento: |
| src/pages/recebimento/recebimentoChecklist.ts | 1 | 99: pedido nao encontrado |
| src/pages/solicitacoes/solicitacoesHelpers.ts | 1 | 40: Gestor nao identificado |
| src/pages/sourcing/Sourcing.tsx | 1 | 55: Nao foi possivel ler os eventos de sourcing |
| src/services/auditService.ts | 1 | 17: A acao foi concluida, mas nao entrou na trilha de auditoria. Avise um administrador. |
| src/vendor/promo-tarefas/components/tasks/avisos/ModelosAvisoDialog.tsx | 1 | 209: A tarefa {titulo} está parada desde {prazo}. |
| src/vendor/promo-tarefas/hooks/tasks/workItemAggregates.ts | 1 | 324: Amanha |
| src/vendor/promo-tarefas/lib/secureRandom.ts | 1 | 44: tamanho precisa ser inteiro > 0 e alfabeto nao pode ser vazio |

### E. Mensagens de erro

| Medida | Valor |
|---|---|
| Avisos de erro/atenção (`toast.error`, `toast.warning`, `toast` com título) | 558 |
| Mostram a mensagem técnica do sistema ou do banco | 143 (25,6%): 95 direto (sem 6 casos com texto próprio) e 48 por meio de variável (`+ msg`) |
| Genéricos ("Erro ao…", "Falha…", "Não foi possível…") sem dizer o que fazer | 82 (14,7%) |
| Mensagem técnica exibida dentro da tela (`error.message` no JSX) | 43 |

Pior caso: `src/pages/auth/Auth.tsx:199` mostra a mensagem em inglês do Supabase no login para tudo que não seja senha errada. Só "Erro: " + mensagem crua: src/hooks/useSourcingWorkflow.ts:131,228,287,370,399,422; src/hooks/useLicitacoes.ts:121,134,242,309,380; src/hooks/useDevolucoes.ts:459,570,736.

Modelo proposto: **o que não deu certo + o que fazer**. "Não foi possível salvar o pedido. Tente de novo; se continuar, avise o suporte." Detalhe técnico só no registro. As funções `mensagemDuplicidadeFornecedor` (src/hooks/useFornecedores.ts:237) e `mensagemDuplicidadeCentroCusto` (src/pages/configuracoes/ConfiguracoesCentroCusto.tsx:218) já fazem isso e servem de base para um tradutor único.

#### E.1 Mensagem técnica crua em aviso

| Arquivo:linha | Conteúdo |
|---|---|
| src/components/admin/InstallReportPanel.tsx:54 | `{ title: "Falha ao atualizar relatório", description: result.error instanceof Error ? result.error.…` |
| src/components/admin/telemetry/SystemAlertsView.tsx:49 | `"Falha ao resolver alerta", { description: error.message }` |
| src/components/compras/AISupplierSuggestion.tsx:82 | `"Falha ao gerar sugestao de fornecedores: " + message` |
| src/components/compras/ContractModal.tsx:323 | `errorMessage` |
| src/components/compras/DigitalSignature.tsx:276 | `{ title: 'Erro ao registrar assinatura', description: msg, variant: 'destructive' }` |
| src/components/compras/NovaSolicitacaoModal.tsx:461 | `'Erro ao criar solicitação: ' + msg` |
| src/components/compras/SavingsGoalPanel.tsx:132 | `'Não foi possível salvar a meta: ${err.message}'` |
| src/components/compras/UrgentItemsList.tsx:92 | `err instanceof Error ? err.message : 'Falha ao notificar o comprador.'` |
| src/components/compras/contract/ContractPenaltiesTab.tsx:154 | `error instanceof Error ? error.message : "Erro ao salvar a multa"` |
| src/components/compras/dashboard/UrgencyDetailsSheet.tsx:85 | `error instanceof Error ? error.message : "Falha ao enviar a notificação."` |
| src/components/pagamentos/PagamentoDetailModal.tsx:216 | `{ title: "Erro", description: (err as Error).message, variant: "destructive" }` |
| src/components/security/AccountLockoutsPanel.tsx:18 | `'Erro ao liberar conta: ' + (error as Error).message` |
| src/components/security/SecretRotationPanel.tsx:142 | `e instanceof Error ? e.message : 'Não foi possível gravar o segredo'` |
| src/components/security/SecretRotationPanel.tsx:159 | `e instanceof Error ? e.message : 'Não foi possível registrar a rotação'` |
| src/components/security/SecretRotationPanel.tsx:174 | `e instanceof Error ? e.message : 'Não foi possível remover o segredo'` |
| src/features/cotacoes/hooks/useCotacoes.ts:158 | `'Erro ao adicionar cotação: ' + msg` |
| src/features/cotacoes/hooks/useCotacoes.ts:183 | `'Erro ao atualizar: ' + msg` |
| src/features/cotacoes/hooks/useCotacoes.ts:257 | `'Erro ao selecionar: ' + msg` |
| src/features/cotacoes/hooks/useCotacoes.ts:303 | `'Erro ao recusar: ' + msg` |
| src/features/cotacoes/hooks/useCotacoes.ts:346 | `'Erro ao marcar em análise: ' + msg` |
| src/features/cotacoes/hooks/useCotacoes.ts:380 | `'Erro ao reabrir: ' + msg` |
| src/features/cotacoes/hooks/useCotacoes.ts:404 | `mensagemExclusaoCotacaoComPedido(err) ?? 'Erro ao excluir: ' + msg` |
| src/features/cotacoes/hooks/useCotacoesComerciais.ts:133 | `'Erro ao salvar cotação: ' + erro.message` |
| src/features/cotacoes/hooks/useCotacoesComerciais.ts:151 | `'Erro ao salvar cotação: ' + msg` |
| src/features/cotacoes/hooks/useCotacoesComerciais.ts:163 | `'Erro ao excluir: ' + erro.message` |
| src/features/pedidos/hooks/usePedidos.ts:285 | `'Pedido ${data.numero} foi gravado, mas os ${itensToInsert.length} item(ns) NAO foram: ${itensError…` |
| src/features/pedidos/hooks/usePedidos.ts:305 | `'Erro ao criar pedido: ' + msg` |
| src/features/pedidos/hooks/usePedidos.ts:332 | `'Erro ao atualizar: ' + msg` |
| src/features/pedidos/hooks/usePedidos.ts:404 | `'Erro ao atualizar pedidos: ' + msg` |
| src/features/pedidos/hooks/usePedidos.ts:444 | `'Erro ao excluir pedidos: ' + msg` |
| src/features/pedidos/hooks/usePedidos.ts:487 | `'Erro ao excluir: ' + msg` |
| src/features/solicitacoes/hooks/useSolicitacoes.ts:372 | `'Erro ao criar solicitação: ' + msg` |
| src/features/solicitacoes/hooks/useSolicitacoes.ts:388 | `'Erro ao atualizar: ' + msg` |
| src/features/solicitacoes/hooks/useSolicitacoes.ts:451 | `'Erro ao excluir: ' + msg` |
| src/features/solicitacoes/hooks/useSolicitacoes.ts:482 | `'Erro ao excluir: ' + msg` |
| src/features/solicitacoes/hooks/useSolicitacoes.ts:537 | `'Erro ao atualizar: ' + msg` |
| src/hooks/useCategorias.ts:72 | `'Não foi possível criar a categoria: ' + erro.message` |
| src/hooks/useCategorias.ts:106 | `'Não foi possível atualizar a categoria: ' + erro.message` |
| src/hooks/useCategoryStrategies.ts:80 | `e.message \|\| 'Erro ao salvar estratégia'` |
| src/hooks/useCategoryStrategies.ts:99 | `e.message \|\| 'Erro ao excluir estratégia'` |
| src/hooks/useComprovantesFornecedor.ts:72 | `'Não foi possível marcar como enviado: ' + msg` |
| src/hooks/useContactNotes.ts:97 | `'Erro ao adicionar nota: ' + errorMessage` |
| src/hooks/useContactNotes.ts:118 | `'Erro ao atualizar nota: ' + errorMessage` |
| src/hooks/useContactNotes.ts:139 | `'Erro ao excluir nota: ' + errorMessage` |
| src/hooks/useDevolucoes.ts:290 | `'Erro ao criar devolução: ' + (err instanceof Error ? err.message : 'Erro desconhecido')` |
| src/hooks/useDevolucoes.ts:382 | `'Status gravado, mas a entrada no estoque falhou: ${movErro.message}'` |
| src/hooks/useDevolucoes.ts:406 | `revertido ? '${motivo} Status mantido em "${dev.status}".' : '${motivo} Status NAO revertido: a dev…` |
| src/hooks/useDevolucoes.ts:459 | `'Erro: ' + (err instanceof Error ? err.message : 'Erro desconhecido')` |
| src/hooks/useDevolucoes.ts:489 | `'Erro ao salvar dados de envio: ' + mensagem` |
| src/hooks/useDevolucoes.ts:529 | `'Erro ao salvar o aceite: ' + mensagem` |
| src/hooks/useDevolucoes.ts:570 | `'Erro: ' + (err instanceof Error ? err.message : 'Erro desconhecido')` |
| src/hooks/useDevolucoes.ts:619 | `'Erro ao salvar as fotos: ' + updateError.message` |
| src/hooks/useDevolucoes.ts:647 | `'Erro ao remover a foto: ' + updateError.message` |
| src/hooks/useDevolucoes.ts:736 | `'Erro: ' + (err instanceof Error ? err.message : 'Erro desconhecido')` |
| src/hooks/useEstoque.ts:113 | `"Erro ao registrar movimentação: " + err.message` |
| src/hooks/useEstoque.ts:137 | `"Erro ao vincular ao estoque: " + err.message` |
| src/hooks/useFornecedores.ts:237 | `mensagemDuplicidadeFornecedor(err) ?? 'Erro ao cadastrar fornecedor: ' + errorMessage` |
| src/hooks/useFornecedores.ts:262 | `mensagemDuplicidadeFornecedor(err) ?? 'Erro ao atualizar: ' + errorMessage` |
| src/hooks/useFornecedores.ts:327 | `'Erro ao excluir: ' + errorMessage` |
| src/hooks/useGuidedBuying.ts:71 | `'Erro no assistente: ' + message` |
| src/hooks/useLiberarColeta.ts:64 | `'Coleta não liberada: ' + msg` |
| src/hooks/useLicitacoes.ts:121 | `'Erro: ' + (err instanceof Error ? err.message : 'desconhecido')` |
| src/hooks/useLicitacoes.ts:134 | `'Erro: ' + (err instanceof Error ? err.message : 'desconhecido')` |
| src/hooks/useLicitacoes.ts:162 | `'Erro: ' + (typeof motivo === 'string' && motivo ? motivo : 'desconhecido')` |
| src/hooks/useLicitacoes.ts:242 | `'Erro: ' + (err instanceof Error ? err.message : 'desconhecido')` |
| src/hooks/useLicitacoes.ts:254 | `'Erro ao salvar avaliação: ' + error.message` |
| src/hooks/useLicitacoes.ts:309 | `'Erro: ' + (err instanceof Error ? err.message : 'desconhecido')` |
| src/hooks/useLicitacoes.ts:380 | `'Erro: ' + err.message` |
| src/hooks/useLicitacoes.ts:493 | `'Erro ao enviar lance: ' + (err instanceof Error ? err.message : 'Erro desconhecido')` |
| src/hooks/useMFA.ts:86 | `'Erro ao configurar MFA: ' + error.message` |
| src/hooks/useMFA.ts:143 | `'Código inválido: ' + error.message` |
| src/hooks/useMFA.ts:187 | `'Código inválido: ' + error.message` |
| src/hooks/useMFA.ts:228 | `'Erro ao desativar MFA: ' + error.message` |
| src/hooks/usePagamentos.ts:177 | `'Erro ao atualizar: ' + msg` |
| src/hooks/usePagamentos.ts:228 | `'Erro ao atualizar pagamentos: ' + msg` |
| src/hooks/usePagamentos.ts:265 | `'Erro ao excluir: ' + msg` |
| src/hooks/usePagamentos.ts:300 | `'Erro ao excluir pagamentos: ' + msg` |
| src/hooks/usePedidoOcorrencias.ts:82 | `'Não foi possível encerrar a ocorrência: ' + msg` |
| src/hooks/useSavedFilters.ts:103 | `'Não foi possível salvar o filtro: ' + msg` |
| src/hooks/useSavedFilters.ts:140 | `'Não foi possível mudar o padrão: ' + msg` |
| src/hooks/useSavedFilters.ts:160 | `'Não foi possível apagar o filtro: ' + msg` |
| src/hooks/useSolicitarPagamento.ts:70 | `'Pagamento não pedido: ' + msg` |
| src/hooks/useSourcingPipeline.ts:82 | `e.message \|\| msg` |
| src/hooks/useSourcingWorkflow.ts:131 | `'Erro: ' + err.message` |
| src/hooks/useSourcingWorkflow.ts:228 | `'Erro: ' + err.message` |
| src/hooks/useSourcingWorkflow.ts:287 | `'Erro: ' + err.message` |
| src/hooks/useSourcingWorkflow.ts:370 | `'Erro: ' + err.message` |
| src/hooks/useSourcingWorkflow.ts:399 | `'Erro: ' + err.message` |
| src/hooks/useSourcingWorkflow.ts:422 | `'Erro: ' + err.message` |
| src/hooks/useSpotIntegration.ts:77 | `'Erro SPOT: ' + msg` |
| src/hooks/useSupplierQualification.ts:103 | `'Erro ao salvar requisito: ${e.message}'` |
| src/hooks/useSupplierQualification.ts:126 | `'Erro ao alterar requisito: ${e.message}'` |
| src/hooks/useSupplierQualification.ts:157 | `'Erro ao atualizar documento: ${e.message}'` |
| src/hooks/useSupplierQualification.ts:223 | `e.message` |
| src/hooks/useSupplierQualification.ts:273 | `'Erro ao bloquear fornecedor: ${e.message}'` |
| src/hooks/useSupplierQualification.ts:284 | `'Erro ao desbloquear fornecedor: ${e.message}'` |
| src/hooks/useWebAuthn.ts:165 | `err.message \|\| 'Falha ao registrar passkey'` |
| src/hooks/useWebAuthn.ts:280 | `err.message \|\| 'Falha na autenticação'` |
| src/hooks/useXbzIntegration.ts:411 | `'XBZ: ${message}'` |
| src/pages/acompanhamento/Acompanhamento.tsx:274 | `'Erro ao atualizar pedido: ${resultado.error.message}'` |
| src/pages/admin/AlertSubscriptionsPanel.tsx:112 | `'Falha: ${(e as Error).message}'` |
| src/pages/admin/CambioCotacoes.tsx:151 | `"Falha na conversão: " + ((err as { message?: string }).message ?? "erro desconhecido")` |
| src/pages/admin/DependencyHealth.tsx:342 | `{ title: "Erro", description: msg, variant: "destructive" }` |
| src/pages/admin/ERPConnections.tsx:203 | `"Erro ao salvar conexão: " + (err as Error).message` |
| src/pages/admin/ERPConnections.tsx:215 | `"Erro ao alterar status: " + error.message` |
| src/pages/admin/ERPConnections.tsx:235 | `"Erro ao excluir conexão: " + (err as Error).message` |
| src/pages/admin/ERPConnections.tsx:249 | `"JSON inválido: " + (err as Error).message` |
| src/pages/admin/ERPConnections.tsx:264 | `"Erro ao salvar campos: " + (err as Error).message` |
| src/pages/admin/ERPConnections.tsx:300 | `"Erro ao sincronizar: " + error.message` |
| src/pages/admin/FilaEventosPanel.tsx:101 | `"Não foi possível reenfileirar: " + msg` |
| src/pages/admin/HealthDashboard.tsx:298 | `"Falha ao resolver alerta", { description: err.message }` |
| src/pages/admin/LoginLockoutsPanel.tsx:29 | `mensagem(e)` |
| src/pages/admin/ManutencaoParticoesCard.tsx:42 | `msg` |
| src/pages/admin/PunchOutCatalogs.tsx:140 | `"Erro ao salvar catálogo: " + (err as Error).message` |
| src/pages/admin/PunchOutCatalogs.tsx:167 | `"Erro ao iniciar PunchOut: " + (err as Error).message` |
| src/pages/admin/SSOConfig.tsx:65 | `'Erro ao salvar configuração: ' + error.message` |
| src/pages/admin/SSOConfig.tsx:126 | `'Erro ao gerar token SCIM: ' + error.message` |
| src/pages/admin/StorageMigration.tsx:66 | `{ title: "Erro", description: msg, variant: "destructive" }` |
| src/pages/admin/Usuarios.tsx:69 | `mensagem(e)` |
| src/pages/admin/Usuarios.tsx:78 | `mensagem(e)` |
| src/pages/admin/Usuarios.tsx:95 | `mensagem(e)` |
| src/pages/admin/WorkflowAdmin.tsx:152 | `error.message` |
| src/pages/admin/WorkflowAdmin.tsx:172 | `error.message` |
| src/pages/admin/WorkflowAdmin.tsx:207 | `error.message` |
| src/pages/admin/WorkflowEtapasDialog.tsx:67 | `e.message` |
| src/pages/auth/Auth.tsx:199 | `error.message` |
| src/pages/configuracoes/ConfiguracoesCentroCusto.tsx:218 | `mensagemDuplicidadeCentroCusto(error, codigo) ?? 'Erro ao salvar: ' + (error as Error).message` |
| src/pages/configuracoes/ConfiguracoesCentroCusto.tsx:232 | `mensagemExclusaoCentroCusto(error) ?? 'Erro ao excluir: ' + (error as Error).message` |
| src/pages/documentos/DocumentosFiscais.tsx:231 | `"Erro ao processar com IA: " + message` |
| src/pages/documentos/DocumentosFiscais.tsx:325 | `"Erro ao manifestar: " + message` |
| src/pages/documentos/RevisaoDocumentoFiscalDialog.tsx:88 | `"Erro ao gravar a revisão: " + mensagem` |
| src/pages/fornecedores/Fornecedores.tsx:201 | `'Fornecedor salvo, mas as categorias não foram gravadas: ' + (err instanceof Error ? err.message : …` |
| src/pages/gerar-ordem/GerarOrdem.tsx:431 | `{ title: "Ordem salva, mas a solicitação não foi atualizada", description: statusError.message, var…` |
| src/pages/kanban/KanbanWorkflow.tsx:121 | `err.message \|\| "Erro ao atualizar status"` |
| src/pages/negociacao-ia/NegociacaoIA.tsx:148 | `err.message \|\| "Erro ao analisar negociação"` |
| src/pages/pedidos/PedidoDetailsDialog.tsx:275 | `'Erro ao atualizar produção: ' + (err as Error).message` |
| src/pages/pedidos/PedidoDetailsDialog.tsx:303 | `'Erro ao atualizar a previsão: ' + (err as Error).message` |
| src/pages/perfil/MeuPerfil.tsx:65 | `e instanceof Error ? e.message : "Erro inesperado."` |
| src/pages/portal-fornecedor/PortalFornecedor.tsx:101 | `'Falha ao enviar o link de acesso', { description: err instanceof Error ? err.message : 'Tente nova…` |
| src/pages/qualificacao/QualificacaoFornecedores.tsx:106 | `'Nao foi possivel abrir o documento: ${(e as Error).message}'` |
| src/pages/recebimento/RecebimentoOffline.tsx:366 | `'Recebimento salvo, mas o vinculo do produto falhou: ${erro}'` |
| src/pages/recompra/RecompraInteligente.tsx:175 | `error instanceof Error ? error.message : "Erro ao gerar sugestões"` |
| src/pages/sourcing/QuestionarioRFxTab.tsx:69 | `err instanceof Error ? err.message : "Não foi possível gravar a pergunta."` |

#### E.2 Mensagem técnica dentro da tela

| Arquivo:linha | Conteúdo |
|---|---|
| src/components/auditoria/SecurityDefinerPanel.tsx:134 | `baseline.error instanceof Error ? baseline.error.message : 'Erro desconhecido ao ler o in…` |
| src/components/auditoria/SecurityDefinerPanel.tsx:150 | `varredura.error instanceof Error ? varredura.error.message : 'Erro desconhecido.'` |
| src/components/auditoria/AuditIntegrityPanel.tsx:63 | `error instanceof Error ? error.message : String(error)` |
| src/components/auditoria/RlsCompliancePanel.tsx:64 | `error instanceof Error ? error.message : String(error)` |
| src/components/ui/error-boundary.tsx:147 | `error.message` |
| src/components/feedback/GlobalErrorBoundary.tsx:27 | `error.message` |
| src/components/compras/SLABySupplierAnalysis.tsx:241 | `error instanceof Error ? error.message : 'Erro desconhecido ao consultar os pedidos.'` |
| src/components/compras/ProdutoPersonalizacoes.tsx:106 | `error instanceof Error ? ': ${error.message}' : '.'` |
| src/components/compras/KpiSeriesPanel.tsx:120 | `error instanceof Error ? error.message : 'erro desconhecido'` |
| src/components/compras/SavingsGoalPanel.tsx:266 | `erroMeta?.message` |
| src/components/compras/PrazoAceiteFornecedorPanel.tsx:78 | `q.error instanceof Error ? q.error.message : "Erro desconhecido"` |
| src/components/security/SecretRotationPanel.tsx:235 | `segredos.error instanceof Error ? segredos.error.message : 'Erro desconhecido.'` |
| src/components/security/MFASettings.tsx:154 | `erroFatores.message` |
| src/components/security/AccountLockoutsPanel.tsx:36 | `(lockouts.error as Error).message` |
| src/features/layout/components/ModuleErrorBoundary.tsx:118 | `error.message` |
| src/pages/catalogo-spot/SpotPedidosEspelhoPanel.tsx:75 | `error instanceof Error ? error.message : String(error)` |
| src/pages/admin/StorageMigration.tsx:124 | `String((error as Error).message)` |
| src/pages/admin/FilaEventosPanel.tsx:148 | `saude.error instanceof Error ? saude.error.message : "Erro desconhecido ao ler a fila de …` |
| src/pages/admin/FilaEventosPanel.tsx:244 | `travadas.error instanceof Error ? travadas.error.message : "erro desconhecido"` |
| src/pages/admin/FilaEventosPanel.tsx:310 | `legada.error instanceof Error ? legada.error.message : "erro desconhecido"` |
| src/pages/admin/DbHealthPanel.tsx:72 | `(q.error as Error).message` |
| src/pages/admin/CambioCotacoes.tsx:197 | `(moedasQ.error as Error).message` |
| src/pages/admin/CambioCotacoes.tsx:274 | `(cotacoesQ.error as Error).message` |
| src/pages/admin/HealthDashboard.tsx:427 | `(query.error as Error).message` |
| src/pages/admin/WorkflowEtapasDialog.tsx:143 | `error?.message \|\| "Erro desconhecido ao consultar o banco."` |
| src/pages/admin/PunchOutSessionsPanel.tsx:139 | `error instanceof Error ? error.message : String(error)` |
| src/pages/admin/PunchOutSessionsPanel.tsx:212 | `detalhe.error instanceof Error ? detalhe.error.message : String(detalhe.error)` |
| src/pages/admin/ScimProvisioningLog.tsx:158 | `log.error instanceof Error ? log.error.message : "Erro desconhecido ao ler o histórico."` |
| src/pages/admin/HistoricoSaudeBancoPanel.tsx:136 | `erro instanceof Error ? erro.message : "Erro desconhecido"` |
| src/pages/admin/WebhookEventsPanel.tsx:85 | `error instanceof Error ? error.message : String(error)` |
| src/pages/admin/AlertDetail.tsx:247 | `String((error as Error).message ?? error)` |
| src/pages/admin/ScanRunsSlaCard.tsx:95 | `(query.error as Error).message` |
| src/pages/admin/ScanRunsSlaCard.tsx:154 | `(query.error as Error).message` |
| src/pages/admin/ScanRunsSlaCard.tsx:221 | `(query.error as Error).message` |
| src/pages/admin/CronHeartbeatsPanel.tsx:131 | `batimentos.error instanceof Error ? batimentos.error.message : "Erro desconhecido ao ler …` |
| src/pages/admin/CronHeartbeatsPanel.tsx:150 | `alertas.error instanceof Error ? alertas.error.message : "erro desconhecido"` |
| src/pages/compliance/BudgetAuditPanel.tsx:68 | `error instanceof Error ? error.message : String(error)` |
| src/pages/catalogo-xbz/XbzAuditoriaTab.tsx:100 | `error instanceof Error ? error.message : String(error)` |
| src/pages/catalogo-xbz/XbzEspelhoTab.tsx:85 | `error instanceof Error ? error.message : String(error)` |
| src/pages/catalogo-xbz/XbzHistoricoPedidoDialog.tsx:37 | `error instanceof Error ? error.message : String(error)` |
| src/pages/pagamentos/TrilhaFinanceiraPanel.tsx:133 | `trilha.error instanceof Error ? trilha.error.message : 'Erro desconhecido.'` |
| src/pages/sourcing/AuctionRoom.tsx:334 | `bidsError.message` |
| src/pages/estoque/GestaoEstoque.tsx:377 | `(extrato.error as Error)?.message` |

#### E.3 Genérica, sem orientação

| Arquivo | Qtd | Linha: texto |
|---|---|---|
| src/components/compras/PendingApprovalsList.tsx | 1 | 141: 'Nao foi possivel reprocessar as solicitacoes sem aprovador' |
| src/components/compras/BulkOperationsPreview.tsx | 1 | 246: 'Falha ao desfazer parte da operacao' |
| src/components/compras/PenaltyEscalationConfigPanel.tsx | 1 | 82: 'Erro ao criar regra' |
| src/components/compras/SolicitacaoAnexos.tsx | 1 | 47: "Não foi possível abrir o anexo." |
| src/components/compras/DynamicApprovalMatrix.tsx | 1 | 119: 'Nao foi possivel reprocessar as solicitacoes sem aprovador' |
| src/components/compras/NovaSolicitacaoModal.tsx | 1 | 236: "Não foi possível interpretar o texto da solicitação." |
| src/components/compras/SupplierBonificationsPanel.tsx | 2 | 116: 'Erro ao registrar bonificação'<br>134: 'Erro ao alterar a bonificação' |
| src/components/compras/ContractDetailsModal.tsx | 4 | 174: 'Erro ao enviar documento'<br>187: 'Erro ao abrir o documento'<br>221: 'Erro ao excluir documento'<br>255: "Erro ao gerar PDF do contrato" |
| src/components/compras/DigitalSignature.tsx | 3 | 225: { title: 'Erro ao registrar solicitação', variant: 'destructive' }<br>303: { title: 'Erro ao cancelar solicitação', variant: 'destructive' }<br>333: { title: 'Erro ao reenviar solicitação', variant: 'destructive' } |
| src/components/compras/dashboard/UrgencyDetailsSheet.tsx | 1 | 198: "Erro ao atualizar status." |
| src/components/notifications/NotificationSettingsPanel.tsx | 2 | 50: "Erro ao enviar notificação de teste."<br>68: "Erro ao verificar alertas." |
| src/components/security/GeoWhitelistPanel.tsx | 4 | 40: 'Erro ao alterar configuração'<br>66: 'Erro ao adicionar país'<br>76: 'Erro ao remover país'<br>85: 'Erro ao alterar status' |
| src/components/security/ActiveSessionsPanel.tsx | 2 | 37: 'Erro ao encerrar sessão'<br>47: 'Erro ao encerrar as outras sessões' |
| src/components/security/PermissionMatrix.tsx | 1 | 88: 'Erro ao salvar permissões' |
| src/components/security/MFASettings.tsx | 1 | 33: 'Erro ao iniciar configuração MFA' |
| src/components/security/BlockedCountriesPanel.tsx | 2 | 69: 'Erro ao bloquear país'<br>82: 'Erro ao desbloquear' |
| src/components/security/IPWhitelistPanel.tsx | 2 | 43: 'Erro ao adicionar IP'<br>52: 'Erro ao remover IP' |
| src/components/security/BlockedIPsPanel.tsx | 2 | 55: 'Erro ao bloquear IP'<br>64: 'Erro ao desbloquear IP' |
| src/components/security/PasswordResetRequestsPanel.tsx | 2 | 51: 'Erro ao criar solicitação'<br>77: 'Erro ao processar solicitação' |
| src/hooks/usePagamentos.ts | 2 | 238: 'Não foi possível conferir o histórico do pagamento. Exclusão cancelada.'<br>275: 'Não foi possível conferir o histórico dos pagamentos. Exclusão cancelada.' |
| src/hooks/useGlobalUndo.ts | 2 | 28: 'Não foi possível desfazer a ação'<br>44: 'Não foi possível refazer a ação' |
| src/hooks/useDashboardFilters.ts | 3 | 80: 'Erro ao salvar filtro favorito'<br>98: 'Erro ao remover filtro'<br>127: 'Erro ao definir filtro padrão' |
| src/hooks/useDevolucoes.ts | 1 | 546: 'Nao foi possivel conferir o credito da devolucao. Exclusao cancelada.' |
| src/hooks/useBudgetManagement.ts | 3 | 86: 'Erro ao criar orçamento'<br>108: 'Erro ao atualizar orçamento'<br>125: 'Erro ao remover orçamento' |
| src/hooks/useApprovalWorkflow.ts | 3 | 378: 'Erro ao criar workflow de aprovação — salvo para reprocessamento'<br>487: 'Erro ao aprovar — salvo para reprocessamento'<br>557: 'Erro ao rejeitar — salvo para reprocessamento' |
| src/hooks/useFornecedores.ts | 1 | 288: 'Nao foi possivel conferir o historico do fornecedor. Exclusao cancelada.' |
| src/hooks/useApprovalRules.ts | 4 | 82: 'Erro ao salvar regra'<br>93: 'Erro ao excluir regra'<br>129: 'Erro ao salvar delegação'<br>140: 'Erro ao excluir delegação' |
| src/hooks/useWebAuthn.ts | 1 | 304: 'Falha ao remover passkey' |
| src/hooks/useCategorias.ts | 2 | 146: 'Não foi possível conferir o uso da categoria. Exclusão cancelada.'<br>160: 'Não foi possível excluir a categoria. Se ela já foi usada, arquive em vez de e… |
| src/features/pedidos/hooks/usePedidos.ts | 2 | 415: 'Não foi possível conferir o recebimento dos pedidos. Exclusão cancelada.'<br>455: 'Não foi possível conferir o recebimento do pedido. Exclusão cancelada.' |
| src/features/solicitacoes/hooks/useSolicitacoes.ts | 2 | 435: 'Não foi possível conferir o histórico da solicitação. Exclusão cancelada.'<br>461: 'Não foi possível conferir o histórico das solicitações. Exclusão cancelada.' |
| src/vendor/promo-tarefas/hooks/tasks/useWorkItemNotifications.ts | 2 | 142: 'Erro ao adiar o aviso'<br>162: 'Erro ao concluir a tarefa' |
| src/vendor/promo-tarefas/hooks/tasks/useMyWorkItems.ts | 7 | 314: 'Erro ao criar tarefa'<br>359: 'Erro ao atualizar tarefa'<br>442: 'Erro ao mover tarefa'<br>472: 'Erro ao reordenar tarefas'<br>518: 'Erro ao remover tarefa'<br>554: 'Erro ao adiar o aviso'<br>569: 'Erro ao definir o aviso' |
| src/pages/catalogo-spot/spotHelpers.ts | 1 | 61: 'Não foi possível abrir o link' |
| src/pages/catalogo-spot/CatalogoSpot.tsx | 2 | 72: 'Não foi possível identificar o produto SPOT para adicionar ao carrinho'<br>94: 'Nao foi possivel alterar a quantidade no carrinho SPOT' |
| src/pages/admin-telemetria/AdminTelemetria.tsx | 2 | 101: "Erro ao limpar dados antigos"<br>133: "Falha ao executar simulação de sistema." |
| src/pages/admin-telemetria/telemetriaHelpers.ts | 1 | 150: "Erro ao gerar PDF" |
| src/pages/recebimento/RecebimentoOffline.tsx | 1 | 216: "Erro ao buscar pedidos" |
| src/pages/auth/Auth.tsx | 2 | 402: 'Erro ao entrar com Google'<br>536: 'Não foi possível alterar a senha. O link pode ter expirado — solicite outro.' |
| src/pages/compliance/ComplianceDashboard.tsx | 1 | 51: "Erro ao carregar dados de compliance" |
| src/pages/documentos/DocumentosFiscais.tsx | 2 | 274: "Erro na conciliação"<br>339: "Não foi possível abrir o arquivo da nota." |
| src/pages/sourcing/QuestionarioRFxTab.tsx | 1 | 80: "Não foi possível remover a pergunta." |

### F. Formatos

#### F.1 Datas: causa do "22 DEC 2026"

`format()` do date-fns sem `{ locale: ptBR }` escreve o mês em inglês ("Dec"); a classe `uppercase` do elemento transforma em "DEC". São 6 lugares:

| Arquivo:linha | Padrão | Tem `uppercase` | Correção |
|---|---|---|---|
| src/pages/pedidos/Pedidos.tsx:451 | dd MMM yyyy | sim | `formatDate()` |
| src/pages/pedidos/PedidoDetailsDialog.tsx:395 | dd MMM yyyy | sim | `formatDate()` |
| src/pages/pedidos/PedidoDetailsDialog.tsx:405 | dd MMM yyyy | sim | `formatDate()` |
| src/pages/pedidos/PedidoDetailsDialog.tsx:412 | dd MMM yyyy | sim | `formatDate()` |
| src/pages/pagamentos/Pagamentos.tsx:299 | dd MMM yyyy | não ("22 Dec 2026") | `formatDate()` |
| src/components/compras/DemandPredictionPanel.tsx:126 | MMM yyyy | não (eixo do gráfico) | `MMM/yy` com `ptBR` |

Também: src/pages/contratos/Contratos.tsx:264 usa "dd MMM yyyy" já em português, fora do padrão dd/mm/aaaa. `new Date(data)` em coluna só-data mostra o dia anterior no Brasil (explicado em src/lib/utils.ts:36-41); src/pages/pedidos/Pedidos.tsx:451, src/pages/pedidos/PedidoDetailsDialog.tsx:395 e src/pages/pagamentos/Pagamentos.tsx:299 leem assim. NÃO VERIFICADO se essas colunas chegam com hora; `formatDate()` resolve os dois casos.

Padrões em uso (`format(` com padrão literal): dd/MM/yyyy 23, dd/MM/yyyy HH:mm 8, dd/MM/yy 7, dd/MM/yyyy HH:mm:ss 6, dd/MM 7, dd MMM yyyy 6, P 5, MMM/yy 5, dd/MM HH:mm 4, dd/MM/yy HH:mm 3, HH:mm:ss 3, outros 12. Padrão único proposto: **dd/mm/aaaa**, **dd/mm/aaaa hh:mm**, e **mmm/aa** só em gráfico.

Calendário: as 2 instâncias de `<Calendar>` passam `ptBR` (src/components/compras/ContractModal.tsx:480,512), mas `src/components/ui/calendar.tsx` não define idioma padrão: a próxima que esquecer sai em inglês. Os 34 campos `type="date"` e semelhantes seguem o idioma do navegador, não o do sistema.

#### F.2 Número e percentual

`toFixed`: 175 usos. **145 vão para a tela ou arquivo exportado**; 121 deles mostram ponto ("12.5%") no lugar de vírgula. 18 são cálculo (manter), 2 são chave interna (src/components/ui/sparkline.tsx:129), 6 vão para log e 4 passam por troca ou remoção manual de ponto. Não existe função única de percentual nem de decimal.

| Arquivo | Qtd | Linhas (casas) |
|---|---|---|
| src/components/compras/SourcingHistoryConsole.tsx | 21 | 585 (1), 721 (1), 732 (1), 739 (1), 740 (1), 769 (1), 787 (1), 911 (1), 1038 (1), 1099 (1), 1125 (1), 1166 (1), 1185 (0), 1193 (0), 1200 (1), 1274 (1), 1292 (1), 1295 (1), 1295 (1), 1295 (1), 1309 (1) |
| src/components/compras/SupplierRankingPanel.tsx | 5 | 88 (1), 114 (0), 119 (1), 251 (1), 256 (1) |
| src/components/compras/AdvancedProcurementKPIs.tsx | 5 | 62 (1), 70 (1), 120 (1), 121 (1), 493 (0) |
| src/pages/historico/HistoricoCompras.tsx | 5 | 339 (1), 349 (1), 355 (1), 359 (1), 365 (1) |
| src/components/compras/executive/ExecutiveChartsRow.tsx | 4 | 123 (0), 168 (0), 204 (1), 214 (0) |
| src/components/compras/executive/ExecutiveMetricCard.tsx | 4 | 46 (1), 94 (1), 123 (1), 137 (0) |
| src/pages/relatorios/RelatoriosCharts.tsx | 4 | 89 (1), 140 (0), 160 (1), 169 (0) |
| src/pages/sourcing/RFxDetails.tsx | 4 | 266 (1), 370 (1), 372 (1), 517 (1) |
| src/components/compras/executive/ExecutiveTablesRow.tsx | 3 | 79 (1), 152 (0), 169 (1) |
| src/components/compras/SLADistributionChart.tsx | 3 | 102 (1), 290 (1), 336 (0) |
| src/components/pagamentos/PagamentoExportPanel.tsx | 3 | 24 (2), 25 (2), 26 (2) |
| src/features/aprovacoes/components/ApprovalStats.tsx | 3 | 49 (1), 95 (1), 101 (1) |
| src/pages/compliance/ComplianceDashboard.tsx | 3 | 128 (1), 238 (1), 354 (1) |
| src/pages/buyer/BuyerPerformanceDashboard.tsx | 3 | 282 (0), 300 (0), 318 (0) |
| src/pages/orcamentos/Orcamentos.tsx | 3 | 258 (1), 276 (1), 318 (0) |
| src/pages/historico/HistoricoSourcingTab.tsx | 3 | 346 (1), 390 (1), 450 (0) |
| src/components/admin/InstallReportPanel.tsx | 2 | 39 (1), 40 (2) |
| src/components/compras/ComparadorCotacoes.tsx | 2 | 229 (1), 314 (0) |
| src/components/compras/KpiSeriesPanel.tsx | 2 | 175 (1), 182 (1) |
| src/components/compras/PurchaseClimateWidget.tsx | 2 | 190 (1), 273 (1) |
| src/components/compras/PriceHistoryModal.tsx | 2 | 202 (1), 379 (1) |
| src/components/compras/SupplierBonificationsPanel.tsx | 2 | 192 (1), 247 (1) |
| src/components/compras/EnhancedKpiCard.tsx | 2 | 61 (1), 137 (0) |
| src/components/compras/enhanced-kpi/EnhancedKpiHelpers.tsx | 2 | 50 (1), 81 (1) |
| src/components/compras/SavingsGoalPanel.tsx | 2 | 217 (1), 333 (1) |
| src/components/compras/KPITargetsConfig.tsx | 2 | 201 (1), 202 (1) |
| src/components/compras/SpendAnalytics.tsx | 2 | 71 (0), 117 (1) |
| src/features/solicitacoes/anexos.ts | 2 | 60 (kb < 10 ? 1 : 0), 62 (mb < 10 ? 1 : 0) |
| src/pages/admin/DependencyHealth.tsx | 2 | 981 (1), 1103 (1) |
| src/pages/admin/HistoricoSaudeBancoPanel.tsx | 2 | 147 (1), 203 (1) |
| src/pages/admin-telemetria/AdminTelemetria.tsx | 2 | 197 (1), 215 (0) |
| src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx | 2 | 167 (1), 180 (1) |
| src/pages/licitacoes/LicitacaoDetailDialog.tsx | 2 | 187 (1), 276 (1) |
| src/pages/sourcing/AuctionRoom.tsx | 2 | 179 (1), 358 (1) |
| src/stores/buyerAlertsStore.ts | 1 | 199 (1) |
| src/components/admin/DependencyHealthBadge.tsx | 1 | 200 (1) |
| src/components/ui/indicators/MiscIndicators.tsx | 1 | 54 (1) |
| src/components/ui/indicators/ProgressAndTrend.tsx | 1 | 90 (1) |
| src/components/compras/BuyerPerformanceAlerts.tsx | 1 | 156 (0) |
| src/components/compras/executive/ExecutiveDrillDownModal.tsx | 1 | 179 (1) |
| src/components/compras/price-comparator/priceComparatorHelpers.ts | 1 | 192 (1) |
| src/components/compras/SourcingIntelligenceWidget.tsx | 1 | 121 (1) |
| src/components/compras/ExecutiveDashboard.tsx | 1 | 313 (1) |
| src/components/compras/StrategicQuoteTable.tsx | 1 | 65 (1) |
| src/components/compras/CostCenterPerformanceAnalysis.tsx | 1 | 245 (1) |
| src/components/compras/SupplierEcosystemSection.tsx | 1 | 198 (1) |
| src/components/compras/DashboardInsights.tsx | 1 | 86 (1) |
| src/components/compras/SupplierScorecard.tsx | 1 | 165 (1) |
| src/components/compras/VisualComparadorCotacoes.tsx | 1 | 172 (1) |
| src/components/fornecedores/FornecedorMobileCard.tsx | 1 | 209 (1) |
| src/components/pagamentos/PagamentoDetailModal.tsx | 1 | 267 (0) |
| src/components/pagamentos/PagamentoFinancialDashboard.tsx | 1 | 44 (1) |
| src/components/licitacoes/ReverseAuctionRoom.tsx | 1 | 275 (2) |
| src/components/security/RateLimitDashboard.tsx | 1 | 164 (1) |
| src/lib/pedidoPagamento.ts | 1 | 107 (2) |
| src/vendor/promo-tarefas/hooks/tasks/workItemAggregates.ts | 1 | 305 (1) |
| src/pages/admin/FiscalDashboard.tsx | 1 | 59 (1) |
| src/pages/admin/historicoSaudeBanco.ts | 1 | 95 (1) |
| src/pages/admin-telemetria/telemetriaHelpers.ts | 1 | 25 (1) |
| src/pages/recompra/RecompraInteligente.tsx | 1 | 308 (0) |
| src/pages/portal-fornecedor/PortalFornecedor.tsx | 1 | 151 (1) |
| src/pages/aprovacoes/Aprovacoes.tsx | 1 | 157 (1) |
| src/pages/documentos/limiteArquivoFiscal.ts | 1 | 17 (valor < 100 ? 1 : 0) |
| src/pages/catalogo-produtos/CatalogoProdutos.tsx | 1 | 283 (1) |
| src/pages/buyer/BuyerComparisonView.tsx | 1 | 29 (1) |
| src/pages/historico/HistoricoHelpers.tsx | 1 | 14 (1) |
| src/pages/historico/HistoricoFornecedoresTab.tsx | 1 | 77 (1) |

Cálculo (não mexer): src/components/compras/price-comparator/priceComparatorHelpers.ts:109, src/components/compras/price-comparator/priceComparatorHelpers.ts:151, src/components/compras/price-comparator/priceComparatorHelpers.ts:172, src/components/compras/price-comparator/priceComparatorHelpers.ts:177, src/hooks/usePriceVariance.ts:53, src/features/aprovacoes/components/ApprovalStats.tsx:41, src/lib/imageCompression.ts:209, src/pages/gerar-ordem/GerarOrdem.tsx:259, src/pages/aprovacoes/aprovacoesData.ts:184, src/pages/aprovacoes/aprovacoesData.ts:227, src/pages/cotacao/cotacaoHelpers.ts:68, src/pages/cotacao/cotacaoHelpers.ts:69, src/pages/cotacao/cotacaoHelpers.ts:71, src/pages/solicitacoes/solicitacoesHelpers.ts:183, src/pages/solicitacoes/solicitacoesHelpers.ts:184, src/pages/relatorio-negociacoes/useRelatorioNegociacoes.ts:191, src/pages/relatorio-negociacoes/useRelatorioNegociacoes.ts:230, src/pages/relatorio-negociacoes/useRelatorioNegociacoes.ts:261.

#### F.3 `toLocale*String` sem `pt-BR` (9)

src/components/ui/chart.tsx:330; src/components/licitacoes/ReverseAuctionRoom.tsx:349,416,420; src/components/security/RateLimitDashboard.tsx:121,239; src/pages/estoque/GestaoEstoque.tsx:169,275,281. Com `pt-BR`: 154. Comando: `grep -rnE "toLocale(Date\|Time)?String\(\)" src --include=*.tsx --include=*.ts \| grep -v __tests__`.

#### F.4 "R$" escrito à mão

| Arquivo:linha | Problema |
|---|---|
| src/components/compras/CotacaoManualModal.tsx:185 | `+R$ ${formData.frete}` com o número cru: "R$ 1500.5" |
| src/components/compras/price-history/priceHistoryHelpers.ts:41 | monta "R$" à parte do formatador |
| src/lib/negotiationOutreach.ts:26 | idem, em mensagem enviada ao fornecedor |
| src/pages/admin/SourcingPipeline.tsx:79-80 | "R$ 1,2M"; o resto do sistema usa "R$ 1,2 mi" |
| src/components/licitacoes/ReverseAuctionRoom.tsx:269-275 | prefixo "R$" com sugestão em ponto ("1500.00") ou "0,01", conforme o caso |
| src/components/pagamentos/PagamentoExportPanel.tsx:24-26 | CSV com ponto: planilha em português lê como texto ou milhar |
| src/pages/gerar-ordem/GerarOrdem.tsx:714,733 | prefixo ao lado do campo: aceitável |

#### F.5 Funções formatadoras duplicadas

**Única fonte recomendada: `src/lib/utils.ts`.** `formatCurrency` (:26) já tem 333 chamadas em 114 arquivos. Faltam nela `formatPercent` e `formatNumber`, e a opção de mostrar "—" quando não há valor (hoje devolve "R$ 0,00", e várias cópias nasceram por isso).

| Tipo | Nome | Onde | Chamadas | Destino |
|---|---|---|---|---|
| Moeda | formatCurrency | src/lib/utils.ts:26 | 333 | **manter** |
| Moeda | formatCurrencyCompact | src/lib/utils.ts:32 | 25 | **manter** |
| Moeda | formatMoney | src/components/compras/executive/ExecutiveAIInsights.tsx:29 | 3 | trocar |
| Moeda | moeda | src/components/compras/ProdutoPersonalizacoes.tsx:7 | 1 | trocar |
| Moeda | formatBRL | src/components/compras/price-history/priceHistoryHelpers.ts:38 | 6 ou mais, em src/components/compras/PriceHistoryModal.tsx | trocar |
| Moeda | formatCurrency | src/components/compras/DynamicApprovalMatrix.tsx:68 | 5 | trocar |
| Moeda | formatarBRL | src/components/compras/SupplierEcosystemSection.tsx:16 | 2 | trocar |
| Moeda | formatCurrency | src/components/compras/ProductSupplierManager.tsx:22 | 1 | trocar |
| Moeda | formatCurrency | src/pages/catalogo-produtos/CatalogoProdutos.tsx:40 | 3 | trocar |
| Moeda | formatCurrency | src/lib/exportData.ts:21 | 6 colunas | já usa a oficial por dentro; manter |
| Moeda | formatarBRL | src/lib/negotiationOutreach.ts:24 | 3 | trocar |
| Moeda | formatBRL | src/pages/catalogo-xbz/xbzHelpers.ts:36 | 7 | trocar |
| Moeda | metaLabel | src/pages/admin/SourcingPipeline.tsx:77 | 2 | trocar |
| Moeda | (sem nome) | src/hooks/catalogoPaginacao.ts:81 | - | trocar |
| Várias moedas | formatarNaMoeda | src/pages/cotacao/moedaDaCotacao.ts:53 | 3 | manter: dólar e euro |
| Várias moedas | moeda | src/pages/sourcing/RegistrarPropostaDialog.tsx:72 | 2 | usar formatarNaMoeda |
| Data | formatDate | src/lib/utils.ts:47 | 14 | **manter** |
| Data | formatDateTime | src/lib/utils.ts:50 | 21 | **manter** |
| Data | formatDateBR | src/lib/dateUtils.ts:28 | 12 | trocar por formatDate com "—" para vazio |
| Data e hora | dataHora | src/components/auditoria/SecurityDefinerPanel.tsx:50 | 4 | trocar |
| Data e hora | dataHora | src/pages/admin/FilaEventosPanel.tsx:56 | 2 | trocar |
| Data e hora | dataHora | src/pages/admin/ScimProvisioningLog.tsx:49 | 1 | trocar |
| Data e hora | dataHora | src/pages/admin/WebhookEventsPanel.tsx:26 | 2 | trocar |
| Data e hora | dataHora | src/pages/admin/CronHeartbeatsPanel.tsx:46 | 2 | trocar |
| Data e hora | dataHora | src/pages/compliance/BudgetAuditPanel.tsx:26 | 2 | trocar |
| Data e hora | dataHora | src/pages/pagamentos/TrilhaFinanceiraPanel.tsx:53 | 2 | trocar |
| Data e hora | formatDateTime | src/pages/admin/ScanRunsSlaCard.tsx:51 | 4 | trocar |
| Data e hora | formatarData | src/pages/admin/LoginLockoutsPanel.tsx:16 | 2 | trocar |
| Data e hora | formatarEnvio | src/components/compras/NeuralFollowUpMonitor.tsx:27 | 2 | trocar |
| Data e hora | formatarQuando | src/components/compras/SupplierInteractionLog.tsx:22 | 2 | trocar |
| Data | dataBR | src/components/security/SecretRotationPanel.tsx:68 | 4 | trocar |
| Data | formatarData | src/pages/admin/cambio.ts:45 | 2 | trocar |
| Data | formatXbzDate | src/pages/catalogo-xbz/xbzHelpers.ts:30 | 6 | trocar, mantendo a leitura da data da XBZ |
| Data | (duas) | src/lib/exportData.ts:28,34 | colunas | usar as oficiais |
| Número | formatNumber | src/components/compras/executive/executiveDashboardData.ts:41 | 1 | mover para src/lib/utils.ts |
| Indicador | formatValue | src/components/compras/executive/ExecutiveMetricCard.tsx:43; src/components/compras/EnhancedKpiCard.tsx:56; src/components/compras/enhanced-kpi/EnhancedKpiHelpers.tsx:47; src/pages/buyer/BuyerComparisonView.tsx:23 | 1 por tela | unificar |
| Tamanho de arquivo | (quatro) | src/components/admin/InstallReportPanel.tsx:36; src/lib/imageCompression.ts:204; src/features/solicitacoes/anexos.ts:60; src/pages/documentos/limiteArquivoFiscal.ts:17 | - | unificar |

Além das funções, há moeda formatada no próprio ponto de uso (`style: 'currency'`), somando 29 linhas no projeto com as de cima. Sem função: src/components/compras/ActiveSourcingWidget.tsx:60; src/components/compras/SourcingHistoryConsole.tsx:1153,1172; src/hooks/useDevolucoes.ts:451,732; src/pages/recebimento/RecebimentoOffline.tsx:412; src/pages/solicitacoes/Solicitacoes.tsx:606; src/pages/sourcing/AuctionRoom.tsx:173; src/pages/sourcing/Sourcing.tsx:126; src/pages/sourcing/RFxDetails.tsx:234,262,366,491,497,715. Comando: `grep -rnE "style: ?['\"]currency" src \| grep -v __tests__`.

### G. Máscaras pt-BR nos campos

| Dado | Campo (arquivo:linha) | Máscara ao digitar |
|---|---|---|
| CNPJ | src/components/compras/FornecedorModal.tsx:210 | sim (:140) |
| CNPJ | src/pages/catalogo-xbz/XbzCredenciaisDialog.tsx:87 | **não** ("Somente números") |
| CPF | src/pages/catalogo-xbz/XbzPortadorDialog.tsx:113 | **não**: o exemplo mostra pontos, mas o campo guarda o que for digitado (:116). `formatarCpf` existe em src/pages/catalogo-xbz/xbzHelpers.ts:116 |
| Placa | src/pages/catalogo-xbz/XbzPortadorDialog.tsx:140 | não (:143); validada ao salvar |
| Telefone | src/components/compras/FornecedorModal.tsx:351 | sim (:149) |
| WhatsApp | src/components/compras/FornecedorModal.tsx:361 | sim (:149) |
| Telefone | src/pages/perfil/MeuPerfil.tsx:98 (campo `phone`, :20) | **não** |
| Telefone | src/pages/admin/Usuarios.tsx:316 (campo `phone`, :312) | **não** |
| CEP | nada encontrado: não há campo de CEP | - |

`grep -rniE "\bcep\b" src/components src/pages src/features --include=*.tsx` não devolve nada. Formatação só de leitura: `formatCnpj` (src/features/empresas/components/EmpresaBadge.tsx:36). Proposta: um arquivo único de máscaras com CNPJ, CPF, telefone e moeda, partindo de src/components/compras/FornecedorModal.tsx:140-160.

#### G.1 Valores em dinheiro: nenhum campo tem máscara, e a leitura muda de tela para tela

Resultado calculado executando as expressões de cada arquivo com o mesmo texto:

| Digitado | Cotações comerciais (src/pages/cotacao/CotacoesComerciais.tsx:101-102), proposta de concorrência (src/pages/sourcing/RegistrarPropostaDialog.tsx:32), multa (src/components/compras/contract/ContractPenaltiesTab.tsx:98) | Leilão (src/pages/sourcing/AuctionRoom.tsx:120), projetos (src/lib/sourcingPipeline.ts:40) | Orçamentos (src/pages/orcamentos/Orcamentos.tsx:61,77), correção de valor (src/components/compras/NovaSolicitacaoModal.tsx:534) |
|---|---|---|---|
| 1500,50 | 1500,50 | 1500,50 | 1500,50 |
| 1.500 | **1,50** | **1,50** | 1500,00 |
| 1.500,50 | inválido | 1500,50 | 1500,50 |
| 1500.50 | 1500,50 | 1500,50 | **150.050,00** |

**Defeito de dado em Orçamentos:** ao editar, o campo é preenchido com ponto (`String(Number(b.valor_total))`, src/pages/orcamentos/Orcamentos.tsx:56) e lido de volta apagando o ponto (:61). Um orçamento de R$ 1.500,55 vira R$ 150.055,00 se a pessoa abrir e salvar sem mexer no valor. Só não ocorre com valor inteiro. Provado pela expressão, não testado na tela.

A regra segura já existe em `src/pages/documentos/revisaoFiscal.ts:40-50` (`valorMonetarioDigitado` recusa "1.500", que tem três casas após o ponto).

| Tipo de campo | Onde |
|---|---|
| `type="number"` (sem milhar; a vírgula depende do navegador) | src/components/compras/CotacaoManualModal.tsx:234,282; src/components/compras/contract/ContractItemsEditor.tsx:67; src/components/compras/contract/ContractSLASection.tsx:41; src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:452; src/components/compras/approval/ApprovalRuleModal.tsx:91,95; src/components/compras/approval/ApprovalDelegationModal.tsx:95; src/components/licitacoes/ReverseAuctionRoom.tsx:270; src/pages/gerar-ordem/GerarOrdem.tsx:715,734; src/pages/configuracoes/ConfiguracoesCentroCusto.tsx:273,277; src/pages/licitacoes/Licitacoes.tsx:229,235; src/pages/licitacoes/LicitacaoDetailDialog.tsx:240; src/pages/sourcing/RFxCreate.tsx:490,627; src/pages/devolucoes/DevolucoesModals.tsx:272 |
| Texto livre, sem máscara | src/components/compras/contract/ContractPenaltiesTab.tsx:261; src/components/compras/NovaSolicitacaoModal.tsx:596; src/pages/admin/SourcingPipelineDialogs.tsx:116,222,229; src/pages/documentos/RevisaoDocumentoFiscalDialog.tsx:173; src/pages/cotacao/CotacoesComerciais.tsx:244,252; src/pages/orcamentos/Orcamentos.tsx:185,380; src/pages/sourcing/AuctionRoom.tsx:260; src/pages/sourcing/RegistrarPropostaDialog.tsx:97,126 |

O exemplo dentro do campo também varia: "0,00", "0.00" (src/pages/configuracoes/ConfiguracoesCentroCusto.tsx:273,277) e "100.000,00" (src/pages/orcamentos/Orcamentos.tsx:185).

### H. Botões e rótulos

985 botões analisados (inclui vendor); 70 só têm ícone e nenhum nome para leitor de tela.

#### H.1 Botão sem verbo ou ambíguo

| Arquivo:linha | Hoje | Proposta |
|---|---|---|
| src/pages/aprovacoes/Aprovacoes.tsx:174 | Config (aba) | Configurar |
| src/pages/solicitacoes/Solicitacoes.tsx:408 | REGRAS | Configurar regras |
| src/pages/solicitacoes/Solicitacoes.tsx:449 | LIST | Ver em lista |
| src/pages/solicitacoes/Solicitacoes.tsx:429 | KANBAN | Ver em quadro |
| src/pages/acompanhamento/Acompanhamento.tsx:345,353 | LISTA, KANBAN | Ver em lista, Ver em quadro |
| src/pages/acompanhamento/Acompanhamento.tsx:636 | HISTÓRICO DE LOGS | Ver histórico |
| src/pages/acompanhamento/Acompanhamento.tsx:480 | FILTROS AVANÇADOS | Filtrar |
| src/pages/cotacao/Cotacao.tsx:462 | ADD QUOTE | Adicionar cotação |
| src/pages/licitacoes/Licitacoes.tsx:192 | SALA AO VIVO | Entrar na sala |
| src/pages/pedidos/PedidoDetailsDialog.tsx:492 | E-MAIL CRIPTOGRAFADO | Enviar e-mail |
| src/pages/pedidos/PedidoDetailsDialog.tsx:495 | HUB DE COMUNICAÇÃO | Conversar com o fornecedor |
| src/pages/relatorios/Relatorios.tsx:224 | CSV | Exportar CSV |
| src/pages/admin-telemetria/AdminTelemetria.tsx:159,160 | CSV, PDF | Exportar CSV, Exportar PDF |
| src/pages/relatorios/RelatoriosCharts.tsx:254 | FULL REPORT | Ver relatório completo |
| src/pages/estoque/GestaoEstoque.tsx:432,439,446 | Entrada, Saída, Ajuste | Registrar entrada, saída, ajuste |
| src/pages/catalogo-xbz/CatalogoXbz.tsx:67 | Credenciais | Configurar credenciais |
| src/pages/fornecedores/Fornecedores.tsx:239 | Categorias | Gerenciar categorias |
| src/pages/documentos/DocumentosFiscais.tsx:483 | Arquivo | Baixar arquivo |
| src/pages/negociacao-ia/NegociacaoIA.tsx:551,559 | WhatsApp, E-mail | Enviar por WhatsApp, Enviar por e-mail |
| src/pages/admin/ERPConnections.tsx:412 | Sync Forn. | Sincronizar fornecedores |
| src/pages/admin/WorkflowAdmin.tsx:386,481 | Logs de Auditoria, Etapas | Ver histórico, Editar etapas |
| src/pages/admin/HealthDashboard.tsx:805 | Detalhes | Ver detalhes |
| src/pages/admin/DependencyHealth.tsx:975 | Log completo | Ver registro completo |
| src/pages/auth/Auth.tsx:392,415 | Google, Passkey | Entrar com Google, Entrar com chave de acesso |
| src/pages/sourcing/RFxCreate.tsx:786 | Próximo Passo | Avançar |
| src/components/compras/NovaSolicitacaoModal.tsx:765 | PRÓXIMO | Avançar |
| src/components/compras/AISupplierSuggestion.tsx:174 | Run / Rerun Supplier Analysis | Analisar fornecedores |
| src/components/compras/BuyerPerformanceAlerts.tsx:86 | Alertas | Ver alertas |
| src/components/compras/DigitalSignature.tsx:371 | Assinatura Digital | Assinar documento |
| src/components/compras/EnhancedBulkActionsBar.tsx:178 | Ações em Massa | Aplicar a todos |
| src/components/compras/FilterFavoritesManager.tsx:79,150 | SAVE PRESET, FAVORITES | Salvar filtro, Ver filtros salvos |
| src/components/compras/RankingCotacoes.tsx:164 | Weight Config | Ajustar pesos |
| src/components/compras/SolicitacaoCard.tsx:394 | Contexto | Ver contexto |
| src/components/compras/SourcingHistoryConsole.tsx:1052,1070,1216 | Deep Scan, Audit Log, Dossiê Completo | Analisar, Exportar histórico, Gerar dossiê |
| src/components/compras/SupplierRiskAnalysis.tsx:168 | Análise de Risco | Analisar risco |
| src/components/compras/BulkOperationsPreview.tsx:350,358 | Excel, PDF | Exportar Excel, Exportar PDF |
| src/components/compras/approval/WorkflowDLQPanel.tsx:79 | Retry | Reprocessar |
| src/components/fornecedores/FornecedorMobileCard.tsx:269,283 | Email, WhatsApp | Enviar e-mail, Enviar WhatsApp |
| src/components/pedidos/PedidoMobileCard.tsx:231 | Detalhes | Ver detalhes |
| src/components/filtros/SavedFiltersMenu.tsx:79 | Filtros salvos | Ver filtros salvos |
| src/features/layout/components/GuidedBuyingAssistant.tsx:39 | IA | Abrir assistente |

Confirmações que não dizem o que será confirmado: nada encontrado com botão escrito só "OK", "Sim", "Confirmar" ou "Continuar".

