# Onda 2 — Número fictício ou errado na tela, parte 2 (E046 a E061)

> Parte do [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Códigos `CP-*`, `RB-*` e `ST` estão nas Regras globais (seção 4 do plano). Objetivo e regra da onda: ver a parte 1.

**Paralelismo:** E048→E049 (mesmo arquivo `GerarOrdem.tsx`) e E051→E052→E053 (mesmo arquivo `Solicitacoes.tsx`) são sequenciais; as demais correm em paralelo. **Fecha com:** E061.

### E046 — Operações em massa: desfazer para todas as ações e fim da economia inventada
- **Rastreio:** B3-442, B3-450, B3-572
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E044, E047
- **Objetivo de negócio:** quem aplica uma ação em lote consegue desfazer qualquer uma delas, e não lê promessa de "até 22%" sem base.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `BulkOperationsPreview.tsx:186-194` só guarda o estado anterior para `change-status` (B3-572); `:291` texto fixo "até 22%" (B3-442) — presente no HEAD de 25/12 (`:294`); `EnhancedBulkActionsBar.tsx` estima economia com multiplicador fixo de 15% (B3-450).
- **Escopo — fazer:** guardar o estado anterior também em `mark-shipped`, `mark-paid`, `approve` e `deactivate`, ou esconder o "Desfazer" onde não houver reversão; remover os dois percentuais fixos.
- **Escopo — NÃO fazer:** desfazer exclusão (a tela já avisa que é irreversível).
- **Arquivos/objetos esperados:** `src/components/compras/BulkOperationsPreview.tsx`, `src/components/compras/EnhancedBulkActionsBar.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 3 pontos reconfirmados no HEAD
  - [ ] Teste por ação: aplicar → desfazer → registro volta ao estado anterior
  - [ ] `git grep -nE "22%|0\.15" src/components/compras/BulkOperationsPreview.tsx src/components/compras/EnhancedBulkActionsBar.tsx` devolve 0
  - [ ] Inventário atualizado: B3-442, B3-450, B3-572 → resolvido (E046)
  - [ ] CP-R1 completo
- **Evidência a anexar:** saída dos testes.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E047 — Detalhe do pedido: regra da 1ª peça, aba de auditoria e erro visível
- **Rastreio:** B1-295, B3-374, B3-375
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E044, E046
- **Objetivo de negócio:** a exigência de "auditoria de 1ª peça" não depende de a descrição conter a palavra "boné", e falha de leitura não se disfarça de "sem registro".
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `PedidoDetailsDialog.tsx:177,204`: as consultas lançam erro mas a tela não lê `isError` (B1-295); `:464` decide a regra por `includes('boné')` (B3-374) — presente no HEAD de 25/12 (`:668`); a aba "LOG DE AUDITORIA" é só um texto de espera (B3-375).
- **Escopo — fazer:** estado de erro com "tentar de novo" nas 2 consultas; trocar a substring por campo real do produto/categoria (⚠ confirmar na execução qual campo existe; se não existir, exibir o alerta para todos e registrar achado); aba lendo `audit_logs` do pedido com carregando/vazio/erro.
- **Escopo — NÃO fazer:** criar coluna nova para a regra da 1ª peça (seria R3).
- **Arquivos/objetos esperados:** `src/pages/pedidos/PedidoDetailsDialog.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 3 pontos reconfirmados no HEAD
  - [ ] `git grep -n "includes('boné')" src/` devolve 0
  - [ ] Teste: consulta com erro mostra mensagem de erro, não "nenhuma interação"
  - [ ] Aba de auditoria lista eventos reais de 1 pedido (captura + consulta)
  - [ ] Inventário atualizado: B1-295, B3-374, B3-375 → resolvido (E047)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste, captura e consulta.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E048 — Gerar Ordem de Compra: número real e condição de pagamento real
- **Rastreio:** B3-377, B5-946
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E050, E054
- **Objetivo de negócio:** a OC que vai para o fornecedor por PDF, WhatsApp ou e-mail sai com número de verdade, não "A DEFINIR".
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `GerarOrdem.tsx`: o número da OC é sempre "A DEFINIR" (B3-377) — presente no HEAD de 25/12 (`:241`); "À vista via PIX" é literal (B5-946) — presente em `:767`.
- **Escopo — fazer:** gravar o pedido antes de emitir e usar o número gravado nos 3 canais; condição de pagamento vinda da cotação/fornecedor ou campo obrigatório na tela.
- **Escopo — NÃO fazer:** criar sequência/numerador novo no banco (se não existir um, parar: é R3); tratar preço zero (E049).
- **Arquivos/objetos esperados:** `src/pages/gerar-ordem/GerarOrdem.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 2 literais reconfirmados no HEAD
  - [ ] `git grep -n "A DEFINIR\|À vista via PIX" src/pages/gerar-ordem` devolve 0
  - [ ] OC de teste: o número do PDF = número do registro em `pedidos` (consulta)
  - [ ] Inventário atualizado: B3-377 → resolvido (E048); B5-946 → parcial (fecha em E060)
  - [ ] CP-R1 completo
- **Evidência a anexar:** PDF de teste e consulta.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E049 — Gerar Ordem de Compra: cotação vencedora sem preço bloqueia a emissão
- **Rastreio:** B1-281, B1-282
- **Onda / ordem:** Onda 2 · depende de: E048, E005 · paralelo com: E050, E054
- **Objetivo de negócio:** nenhuma OC sai com valor "estimado" no lugar do preço fechado com o fornecedor.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · sim
- **Decisão pendente:** D08
- **Contexto mínimo (da auditoria):** `GerarOrdem.tsx:146-147`: se a cotação vencedora tem `valor_unitario` 0, a tela usa `valor_estimado ÷ quantidade` e as travas de `:264` e `:669` deixam passar; o banco não impede preço 0 (B1-281, B1-282).
- **Escopo — fazer:** com D08 = bloquear: remover o recurso ao valor estimado, de modo que as travas existentes impeçam a OC.
- **Escopo — NÃO fazer:** criar restrição `CHECK` no banco (R3, fora desta etapa).
- **Arquivos/objetos esperados:** `src/pages/gerar-ordem/GerarOrdem.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Recurso ao valor estimado reconfirmado no HEAD
  - [ ] Resposta de D08 registrada (quem/quando)
  - [ ] Teste: cotação com preço 0 → botão de gerar OC desabilitado e mensagem clara
  - [ ] Inventário atualizado: B1-281, B1-282 → resolvido (E049)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e captura.
- **Rollback:** RB-R1
- **Se travar:** ST; sem resposta em D08: não iniciar.

### E050 — Kanban: prazo medido pela data de necessidade
- **Rastreio:** B3-384
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E048, E054
- **Objetivo de negócio:** o cartão fica vermelho quando o pedido vai atrasar para quem pediu, não só porque passou de 72 horas.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `KanbanWorkflow.tsx:69-73`: `getSLAStatus` usa só `created_at` com limiares fixos de 72h/48h e ignora `data_necessidade`.
- **Escopo — fazer:** calcular o estado pelo tempo restante até `data_necessidade`; sem data, manter 72h/48h como regra nomeada e documentada no código.
- **Escopo — NÃO fazer:** criar configuração de SLA por empresa.
- **Arquivos/objetos esperados:** `src/pages/kanban/KanbanWorkflow.tsx`
- **Checklist de conclusão:**
  - [x] 🔄 Função reconfirmada no HEAD
  - [x] Teste: com data de necessidade amanhã → crítico; em 10 dias → normal; sem data → regra de horas
  - [x] Inventário atualizado: B3-384 → resolvido (E050)
  - [x] CP-R1 completo
- **Evidência a anexar:** saída do teste.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E051 — Solicitações: indicadores do topo sobre o total, não só a página
- **Rastreio:** B3-367, B3-535, B3-550, B4-803, B4-848
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E055, E056
- **Objetivo de negócio:** os totais do topo da tela de Solicitações batem com o banco, mesmo com mais de uma página.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `Solicitacoes.tsx:182-190` soma só `filteredSolicitacoes` em memória; o hook `useSolicitacoesKPIs` (`useSolicitacoes.ts:438`) existe e não tem chamador (B3-367, B3-550, B4-803, B4-848) — confirmado no HEAD de 25/12; lote sem validar transição (B3-535).
- **Escopo — fazer:** usar `useSolicitacoesKPIs` na tela; validar a transição de status na ação em lote com o mesmo mapa da ação individual.
- **Escopo — NÃO fazer:** criar RPC nova.
- **Arquivos/objetos esperados:** `src/pages/solicitacoes/Solicitacoes.tsx`, `src/features/solicitacoes/hooks/useSolicitacoes.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 `git grep -n "useSolicitacoesKPIs(" src --include=*.tsx` registrado
  - [ ] KPI total da tela = `count` do banco para a empresa (consulta)
  - [ ] Teste: lote com transição inválida é recusado
  - [ ] Inventário atualizado: os 5 IDs → resolvido (E051)
  - [ ] CP-R1 completo
- **Evidência a anexar:** consulta e teste.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E052 — Solicitações: filtro avançado que realmente filtra
- **Rastreio:** B1-294, B3-370, B3-452
- **Onda / ordem:** Onda 2 · depende de: E051 · paralelo com: E055, E056
- **Objetivo de negócio:** marcar uma empresa ou prioridade no filtro muda a lista.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** as opções já vêm do banco, mas `Solicitacoes.tsx:426` passa `onApply={() => {}}` e `:149-166` ignora `advancedFilters.empresas` (B1-294, B3-370); faltam campos de vendedor/fornecedor/tipo na interface (B3-452).
- **Escopo — fazer:** aplicar empresas, prioridades, período e valor na lista (de preferência por id da empresa); remover do contrato os filtros sem campo na interface.
- **Escopo — NÃO fazer:** adicionar filtros novos além dos 4 existentes.
- **Arquivos/objetos esperados:** `src/pages/solicitacoes/Solicitacoes.tsx`, `src/components/compras/FiltrosAvancados.tsx`
- **Checklist de conclusão:**
  - [x] `onApply` vazio reconfirmado no HEAD -- nao existe mais em `src/`
  - [x] Teste: selecionar 1 vendedor → só solicitações dele (`solicitacoesFiltroAvancado.test.tsx`, 2 casos: filtro e reabertura)
  - [x] `git grep -n "onApply={() => {}}" src/` devolve 0
  - [x] Inventário atualizado: B1-294, B3-370, B3-452 → resolvido (E052)
  - [x] CP-R1 completo
- **Evidência a anexar:** teste e gravação.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E053 — Cartão de solicitação: gestos e botões que gravam, erro visível e HTML válido
- **Rastreio:** B1-296, B3-463, B3-592, B3-593, B5-952
- **Onda / ordem:** Onda 2 · depende de: E052 · paralelo com: E057, E058
- **Objetivo de negócio:** aprovar ou rejeitar deslizando o cartão no celular realmente aprova ou rejeita.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `SolicitacaoCard.tsx:118-156`: sem callbacks do pai, os gestos só mostram aviso (B3-463); botão secundário sem ação (B3-592); "View Details" de ENTREGUE sem rota (B3-593); `<button>` dentro de `<button>` (B5-952); `Solicitacoes.tsx:175-179` ignora o `erro` do hook de fluxos (B1-296).
- **Escopo — fazer:** passar `onApprove/onReject/onArchive` reais (ou desligar o gesto para quem não pode aprovar); rota de detalhe; corrigir o aninhamento; mostrar erro de consulta do fluxo.
- **Escopo — NÃO fazer:** mudar regra de quem aprova (Onda 6).
- **Arquivos/objetos esperados:** `src/components/compras/SolicitacaoCard.tsx`, `src/pages/solicitacoes/Solicitacoes.tsx`
- **Checklist de conclusão:**
  - [x] 🔄 Os 5 pontos reconfirmados no HEAD
  - [x] Teste: gesto de aprovar chama a mutação e o status muda no banco de teste/mock
  - [x] Teste de renderização sem aviso de `<button>` aninhado
  - [x] Inventário atualizado: os 5 IDs → resolvido (E053)
  - [x] CP-R1 completo
- **Evidência a anexar:** testes e gravação no celular.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E054 — Nova solicitação: "Fast Track" pela alçada real e fim do rótulo "Neural"
- **Rastreio:** B3-477, B3-478
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E048, E050
- **Objetivo de negócio:** a tela não promete aprovação automática abaixo de R$ 1.000 se a regra do banco for outra.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `SolicitacaoReviewStep.tsx:139,145` repete `valorEstimado < 1000`, enquanto o banco passou a aceitar alçada configurável (migration `20261128200000`) (B3-478); `SolicitacaoFormSteps.tsx:174` rotula como "Risco de Atraso (Neural)" um if/else de datas (B3-477). No HEAD de 25/12 há 21 ocorrências de "Neural" em telas.
- **Escopo — fazer:** ler o limite efetivo de `approval_rules`/centro de custo; renomear os rótulos "Neural" desta tela para o que são (regra de prazo).
- **Escopo — NÃO fazer:** alterar a regra de alçada (Onda 6); renomear "Neural" fora do fluxo de nova solicitação.
- **Arquivos/objetos esperados:** `src/components/compras/solicitacao/SolicitacaoReviewStep.tsx`, `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx`, `src/components/**/NovaSolicitacaoModal.tsx` ⚠ confirmar caminho na execução
- **Checklist de conclusão:**
  - [ ] 🔄 Os 2 pontos reconfirmados no HEAD
  - [ ] `git grep -n "< 1000" src/components/compras/solicitacao` devolve 0
  - [ ] `git grep -ci neural` nos 3 arquivos devolve 0
  - [ ] Inventário atualizado: B3-477, B3-478 → resolvido (E054)
  - [ ] CP-R1 completo
- **Evidência a anexar:** grep e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E055 — Aprovações: variação calculada, erro visível e selos de "IA" honestos
- **Rastreio:** B1-293, B3-469, B3-476, B3-524
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E051, E056
- **Objetivo de negócio:** quem aprova não vê "0 pendentes" quando a consulta falhou, nem "94% de confiança" que ninguém calculou.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** falha de leitura dos fluxos vira zero nos cards (B1-293); `ApprovalStats.tsx:57,65` variações "+2.3%" e "-0.8h" fixas (B3-524); `VisualComparadorCotacoes.tsx:95-98` justificativa e `confidence: 94` fixos (B3-469); selo "IA Decision Support Active" decorativo em `ApprovalModals.tsx:157-158` (B3-476).
- **Escopo — fazer:** estado de erro nos cards; variação calculada ou removida; remover justificativa/confiança fixas e o selo, ou calcular a partir dos scores reais do comparador.
- **Escopo — NÃO fazer:** chamar IA nova para justificar.
- **Arquivos/objetos esperados:** `src/features/aprovacoes/components/ApprovalStats.tsx`, `src/components/compras/pending-approvals/ApprovalModals.tsx`, `src/components/compras/VisualComparadorCotacoes.tsx`, `src/pages/aprovacoes/` (tratamento de erro)
- **Checklist de conclusão:**
  - [ ] 🔄 Os 4 pontos reconfirmados no HEAD
  - [ ] Teste: consulta com erro → card mostra erro, não 0
  - [ ] `git grep -nE "\+2\.3%|-0\.8h|confidence: 94" src/` devolve 0
  - [ ] Inventário atualizado: B1-293, B3-469, B3-476, B3-524 → resolvido (E055)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e capturas.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E056 — Comparadores de cotação: estratégia escolhida gravada e "Escolha da IA" real
- **Rastreio:** B3-371, B3-446
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E051, E055
- **Objetivo de negócio:** a estratégia escolhida para a compra fica registrada, e os motivos da "escolha da IA" não são frases fixas.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `StrategicQuoteTable.tsx:40-42`: `handleSelectStrategy` só mostra aviso, sem gravar (B3-371); no comparador de cotações a seleção já grava, mas os 2 itens de "Escolha da IA" são fixos (B3-446).
- **Escopo — fazer:** gravar a estratégia em campo já existente da cotação/solicitação (⚠ confirmar na execução qual; se não houver, remover o botão e registrar achado); calcular os motivos a partir dos dados comparados ou remover o bloco.
- **Escopo — NÃO fazer:** criar coluna nova (R3).
- **Arquivos/objetos esperados:** `src/components/compras/StrategicQuoteTable.tsx`, `src/components/compras/ComparadorCotacoes.tsx` ⚠ confirmar caminho na execução
- **Checklist de conclusão:**
  - [ ] 🔄 Os 2 pontos reconfirmados no HEAD
  - [ ] Escolher estratégia → valor lido de volta do banco (consulta) ou botão ausente
  - [ ] Inventário atualizado: B3-371, B3-446 → resolvido (E056)
  - [ ] CP-R1 completo
- **Evidência a anexar:** consulta e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E057 — Roteiro de produção: etapas com estado real
- **Rastreio:** B3-459
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E053, E058
- **Objetivo de negócio:** "Layout aprovado / 1ª peça / produção" mostra o andamento do pedido, não uma lista decorativa.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `ProductionRoutingEngine.tsx:36-38,48-50,60-62`: 3 blocos com `steps` de status fixos (`completed/pending/upcoming`).
- **Escopo — fazer:** derivar o estado de cada etapa de dado do pedido (⚠ confirmar na execução quais campos existem); sem dado, mostrar as etapas sem estado e com a legenda "modelo de roteiro".
- **Escopo — NÃO fazer:** criar controle de produção novo.
- **Arquivos/objetos esperados:** `src/components/compras/ProductionRoutingEngine.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Blocos fixos reconfirmados no HEAD
  - [ ] `git grep -n "status: 'completed'" src/components/compras/ProductionRoutingEngine.tsx` devolve 0
  - [ ] Inventário atualizado: B3-459 → resolvido (E057)
  - [ ] CP-R1 completo
- **Evidência a anexar:** captura antes/depois.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E058 — Fornecedores: total do mês, última compra, estrelas e menu da linha
- **Rastreio:** B3-415, B3-416, B3-466
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E053, E057
- **Objetivo de negócio:** a lista de fornecedores mostra quanto se comprou de cada um e a avaliação real; o botão "..." faz algo.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `Fornecedores.tsx:285-287` botão de menu sem ação (B3-415); `fornecedorHelpers.ts:43-44` `totalMes: 0, ultimaCompra: '-'` (B3-416); `SupplierEcosystemSection.tsx:19-25,74` lê `rating`, coluna que não existe — a real é `avaliacao` (B3-466).
- **Escopo — fazer:** calcular total do mês e última compra a partir de `pedidos`; ler `avaliacao`; menu com as ações que já existem na tela (editar, histórico) ou remover o botão.
- **Escopo — NÃO fazer:** criar ações novas (desativar/excluir).
- **Arquivos/objetos esperados:** `src/pages/fornecedores/Fornecedores.tsx`, `src/pages/fornecedores/fornecedorHelpers.ts`, `src/components/compras/SupplierEcosystemSection.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 3 pontos reconfirmados no HEAD
  - [ ] Total do mês de 1 fornecedor = soma dos pedidos dele no mês (consulta)
  - [ ] `git grep -n "totalMes: 0" src/` devolve 0
  - [ ] Inventário atualizado: B3-415, B3-416, B3-466 → resolvido (E058)
  - [ ] CP-R1 completo
- **Evidência a anexar:** consulta e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E059 — Inteligência de fornecedor: tirar previsão de preço fixa e fórmula arbitrária
- **Rastreio:** B3-417, B3-467, B3-590, B3-610, B4-766
- **Onda / ordem:** Onda 2 · depende de: E002 · paralelo com: E060
- **Objetivo de negócio:** o sistema para de afirmar que "o alumínio deve subir 8%" sem nenhuma fonte.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `SupplierIntelligenceConsole.tsx:24` `costEfficiency` por fórmula marcada como mock; `:169-175` texto fixo de previsão (B3-467, B3-590, B3-610, B4-766) — em 25/12 o texto do alumínio não aparece mais no HEAD; `SupplierPerformance.tsx` só monta 4 componentes cuja camada de dados não foi conferida (B3-417).
- **Escopo — fazer:** provar a remoção do texto; trocar ou remover o eixo de "eficiência de custo"; passar fornecedor/categoria na navegação para `/gerar-ordem`; registrar, por componente filho, se usa dado real.
- **Escopo — NÃO fazer:** integrar série de preço de commodity.
- **Arquivos/objetos esperados:** `src/components/compras/SupplierIntelligenceConsole.tsx`, `src/pages/fornecedores/SupplierPerformance.tsx` (leitura)
- **Checklist de conclusão:**
  - [ ] 🔄 `git grep -n "mocked logic\|deve subir" src/components/compras/SupplierIntelligenceConsole.tsx` registrado e, ao final, 0
  - [ ] Veredito "dado real / fictício" para Scorecard, RiskHeatMap, Ranking e Alertas (fecha B3-417)
  - [ ] Inventário atualizado: os 5 IDs → resolvido (E059)
  - [ ] CP-R1 completo
- **Evidência a anexar:** grep, vereditos e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E060 — Textos de protótipo: "Gestão de Estoque 10/10" e selo de movimentações
- **Rastreio:** B3-373, B3-435, B5-946
- **Onda / ordem:** Onda 2 · depende de: E048 · paralelo com: E059
- **Objetivo de negócio:** títulos e selos das telas ficam profissionais e sem número inventado.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `GestaoEstoque.tsx:113-114` título "Gestão de Estoque 10/10" e "monitoramento neural" (B3-435) — presente no HEAD de 25/12 (`:129`); `Pedidos.tsx:221-223` selo "4 Novas Movimentações" fixo (B3-373) — em 25/12 não aparece mais.
- **Escopo — fazer:** trocar o título/subtítulo; provar a remoção do selo (ou ligá-lo a contagem real).
- **Escopo — NÃO fazer:** revisar textos de outras telas.
- **Arquivos/objetos esperados:** `src/pages/estoque/GestaoEstoque.tsx`, `src/pages/pedidos/Pedidos.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 2 literais reconfirmados no HEAD
  - [ ] `git grep -n "10/10\|Novas Movimenta" src/pages` devolve 0
  - [ ] Inventário atualizado: B3-373, B3-435, B5-946 → resolvido (E048, E060)
  - [ ] CP-R1 completo
- **Evidência a anexar:** grep e capturas.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E061 — Verificação da Onda 2
- **Rastreio:** estrutural (§6, verificação de onda); cobre os IDs de E030–E060
- **Onda / ordem:** Onda 2 · depende de: E030, E031, E032, E033, E034, E035, E036, E037, E038, E039, E040, E041, E042, E043, E044, E045, E046, E047, E048, E049, E050, E051, E052, E053, E054, E055, E056, E057, E058, E059, E060 · paralelo com: nenhuma
- **Objetivo de negócio:** garantia, com varredura, de que não sobrou número de enfeite nas telas tratadas.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** os itens "dado fictício/literal" do Anexo B (lotes L01–L06, botões e mocks) foram distribuídos em E030–E060.
- **Escopo — fazer:** rodar de novo todos os `git grep` das etapas da onda em um único script; conferir status no CSV e na matriz.
- **Escopo — NÃO fazer:** corrigir pendência (volta para a etapa de origem).
- **Arquivos/objetos esperados:** `execucao/E061.md`
- **Checklist de conclusão:**
  - [ ] Todos os greps de E030–E060 devolvem 0 (ou a exceção está justificada na etapa)
  - [ ] Cada etapa da onda está `concluída`, `bloqueada (Dxx)` ou `encerrada por decisão` no CSV
  - [ ] Resultado registrado + decisão de fluxo: lista do que segue aberto e por quê
  - [ ] CP-L completo
- **Evidência a anexar:** saída do script de varredura.
- **Rollback:** RB-L
- **Se travar:** ST.
