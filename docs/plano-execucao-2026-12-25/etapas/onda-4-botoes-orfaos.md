# Onda 4 — Botões sem ação e código órfão (E084 a E109)

> Parte do [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Códigos `CP-*`, `RB-*` e `ST` estão nas Regras globais (seção 4 do plano).

**Objetivo de negócio:** todo botão visível faz o que diz, e o que não tem função sai da tela e do código.
**Depende de:** E002 e da Onda 2 (várias telas são as mesmas). **Regra da onda:** para cada órfão a escolha é binária — **ligar** ou **remover**; a recomendação está na etapa e, quando muda o que o usuário pode fazer, é decisão do dono (D13–D17).
**Paralelismo:** E089→E090 (mesmo arquivo); E108 por último (toca arquivos de E092, E097 e E106). **Fecha com:** E109.

### E084 — Chat com fornecedor: presença e contador de não lidas reais
- **Rastreio:** B3-530
- **Onda / ordem:** Onda 4 · depende de: E002 · paralelo com: E086, E087
- **Objetivo de negócio:** o comprador vê quem está realmente online e quantas mensagens não leu.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `SupplierChat.tsx:65-73`: `online: index % 3 === 0`, `unreadCount: 0` e última mensagem indefinida; a infraestrutura de presença já existe no mesmo arquivo (`:148-183`). O Anexo H registra a presença como implementada: reconfirmar.
- **Escopo — fazer:** provar a presença real; calcular não lidas e última mensagem a partir das mensagens gravadas.
- **Escopo — NÃO fazer:** criar tabela nova de leitura (se faltar onde marcar "lida", parar: é R3).
- **Arquivos/objetos esperados:** `src/features/layout/components/SupplierChat.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 `git grep -n "index % 3\|unreadCount: 0" src/features/layout/components/SupplierChat.tsx` registrado e, ao final, 0
  - [ ] Teste: 2 mensagens novas de um fornecedor → contador 2; abrir a conversa → 0
  - [ ] Inventário atualizado: B3-530 → resolvido (E084)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e gravação.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E085 — Chat com fornecedor: botões do cabeçalho e do rodapé (ligar ou remover)
- **Rastreio:** B3-531, B3-596, B3-597, B3-598, B3-599, B3-600, B3-601, B3-602, B3-603
- **Onda / ordem:** Onda 4 · depende de: E005 · paralelo com: E088, E094
- **Objetivo de negócio:** somem do chat os ícones de telefone, vídeo, anexo e emoji que não fazem nada.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · sim
- **Decisão pendente:** D13
- **Contexto mínimo (da auditoria):** `ChatArea.tsx`: selo "IA INSIGHT" decorativo (`:130`); sem ação: Phone (`:132`), Video (`:135`), "Ver perfil completo", "Histórico de cotações", "Análise de performance", "Bloquear fornecedor" (`:145-149`), Paperclip (`:221`), Smile (`:240`).
- **Escopo — fazer:** recomendação (D13 = A): ligar os 3 itens que só navegam (perfil, histórico de cotações, performance, com o fornecedor no filtro) e remover os demais e o selo. Se D13 = B: implementar os escolhidos pelo dono, um por PR adicional.
- **Escopo — NÃO fazer:** integrar telefonia/vídeo; criar bloqueio de fornecedor sem regra definida pelo dono.
- **Arquivos/objetos esperados:** `src/features/layout/components/chat/ChatArea.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 9 pontos reconfirmados no HEAD
  - [ ] Resposta de D13 registrada (quem/quando)
  - [ ] Teste: cada item de menu restante navega para rota existente com o fornecedor certo
  - [ ] Nenhum `<Button>`/item de menu do arquivo fica sem `onClick` (revisão registrada)
  - [ ] Inventário atualizado: os 9 IDs → resolvido (E085)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e captura do chat.
- **Rollback:** RB-R1
- **Se travar:** ST; sem resposta em D13: aplicar a opção A (reversível).

### E086 — Botões flutuantes que se cobrem no celular
- **Rastreio:** B3-532, B5-966, B5-967
- **Onda / ordem:** Onda 4 · depende de: E005 · paralelo com: E084, E087
- **Objetivo de negócio:** no celular, o assistente de compra, as ações rápidas e a barra de ações em massa não ficam um por cima do outro.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · sim
- **Decisão pendente:** D14
- **Contexto mínimo (da auditoria):** `GuidedBuyingAssistant.tsx:37,47-48`: fechado já não colide, mas o painel aberto cobre os botões de Ações Rápidas e Voltar ao Topo (B3-532, B5-966); a barra de ações em massa pode cobrir os botões em 360×640 (B5-967). A auditoria marca como decisão do dono onde ancorar.
- **Escopo — fazer:** com D14: esconder os botões flutuantes enquanto o painel ou a barra em massa estiverem abertos (recomendação), ou reposicionar conforme o dono escolher.
- **Escopo — NÃO fazer:** redesenhar os componentes.
- **Arquivos/objetos esperados:** `src/features/layout/components/GuidedBuyingAssistant.tsx`, componente `QuickActionsFAB` ⚠ confirmar caminho na execução
- **Checklist de conclusão:**
  - [ ] 🔄 Sobreposição reproduzida em 360×640 (captura "antes")
  - [ ] Resposta de D14 registrada (quem/quando)
  - [ ] Capturas "depois" em 360×640 e 1280×800 sem sobreposição nos 3 cenários
  - [ ] Inventário atualizado: B3-532, B5-966, B5-967 → resolvido (E086)
  - [ ] CP-R1 completo
- **Evidência a anexar:** capturas antes/depois.
- **Rollback:** RB-R1
- **Se travar:** ST; sem resposta em D14: aplicar a recomendação.

### E087 — Paleta de comandos: atalho único e nomes que dizem o que fazem
- **Rastreio:** B3-528, B4-758
- **Onda / ordem:** Onda 4 · depende de: E002 · paralelo com: E084, E086
- **Objetivo de negócio:** Ctrl+K abre uma coisa só, e "Exportar" não leva a uma tela que não exporta.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `CommandPalette.tsx`: "Sair" já desloga; resta a colisão do atalho Ctrl/Cmd+K com `AdvancedSearch` (B3-528); os itens Exportar/Notificações/Ajuda (`:158,177,179`) só navegam para páginas, sem executar a ação nomeada (B4-758).
- **Escopo — fazer:** um único dono do atalho; renomear os 3 itens para "Ir para …" ou ligá-los à ação real existente.
- **Escopo — NÃO fazer:** criar exportação nova.
- **Arquivos/objetos esperados:** `src/features/layout/components/CommandPalette.tsx`, componente `AdvancedSearch` ⚠ confirmar caminho na execução
- **Checklist de conclusão:**
  - [ ] 🔄 Colisão reconfirmada no HEAD (2 ouvintes do mesmo atalho)
  - [ ] Teste: Ctrl+K abre exatamente 1 componente
  - [ ] Inventário atualizado: B3-528, B4-758 → resolvido (E087)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E088 — Cartão "IA Advisor" em Solicitações: ligar ou remover
- **Rastreio:** B3-368, B3-454, B3-584, B3-585
- **Onda / ordem:** Onda 4 · depende de: E053 · paralelo com: E085, E094
- **Objetivo de negócio:** sai da tela um cartão de "IA" com dois botões que não respondem.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `IAAdvisor.tsx:40-45`: "Ver Insights" e "Ação Rápida" sem `onClick`; o componente está montado em `Solicitacoes.tsx:379`.
- **Escopo — fazer:** recomendação = remover o componente e sua montagem (não há dado nem ação por trás); alternativa = ligar "Ver Insights" a uma rota de insights existente e remover "Ação Rápida".
- **Escopo — NÃO fazer:** criar motor de recomendação.
- **Arquivos/objetos esperados:** `src/components/compras/IAAdvisor.tsx`, `src/pages/solicitacoes/Solicitacoes.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Botões sem ação reconfirmados no HEAD
  - [ ] `git grep -n IAAdvisor src/` devolve 0 (ou os 2 botões têm destino testado)
  - [ ] Inventário atualizado: B3-368, B3-454, B3-584, B3-585 → resolvido (E088)
  - [ ] CP-R1 completo
- **Evidência a anexar:** grep e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E089 — Evento de cotação (RFx): convites, cancelar, chat e detalhe da resposta
- **Rastreio:** B3-409, B3-578, B3-579, B3-580, B3-581, B3-582, B3-583
- **Onda / ordem:** Onda 4 · depende de: E002 · paralelo com: E096, E100
- **Objetivo de negócio:** quem conduz uma cotação consegue gerenciar convidados, cancelar o evento e abrir a resposta de cada fornecedor.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · G · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `RFxDetails.tsx` sem `onClick`: ícone de detalhe por resposta (`:209-211`), "Gerenciar Convites", "Chat com Fornecedores", "Cancelar Evento" (`:255-267`), "Gerar Tabela Comparativa Automática" e "Cobrar Fornecedores Pendentes (WhatsApp)" (`:307-312`). O Anexo H registra a adjudicação do RFx e o disparo de RFQ como implementados.
- **Escopo — fazer:** convites lendo/gravando `sourcing_invitations`; cancelar com confirmação e status cancelado para quem criou o evento ou admin; chat abrindo o chat existente com o fornecedor; detalhe da resposta em diálogo; tabela comparativa ligada à comparação já existente ou removida; "Cobrar via WhatsApp" removido (não há telefone nem integração no fluxo).
- **Escopo — NÃO fazer:** integrar WhatsApp; mudar policies (se o cancelamento exigir, parar: R3).
- **Arquivos/objetos esperados:** `src/pages/sourcing/RFxDetails.tsx`; tabelas `sourcing_invitations` e do evento (leitura/escrita pela API existente)
- **Checklist de conclusão:**
  - [ ] 🔄 Os 6 botões reconfirmados no HEAD
  - [ ] Testes: adicionar convite grava 1 linha; cancelar muda o status; usuário sem permissão não vê "Cancelar"
  - [ ] Nenhum botão do arquivo sem `onClick` (revisão registrada)
  - [ ] Inventário atualizado: os 7 IDs → resolvido (E089)
  - [ ] CP-R1 completo
- **Evidência a anexar:** testes e gravação do fluxo.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E090 — Evento de cotação (RFx): aba Histórico e texto de "Análise de IA"
- **Rastreio:** B3-396, B3-408, B3-410
- **Onda / ordem:** Onda 4 · depende de: E089 · paralelo com: E097, E098
- **Objetivo de negócio:** a aba "Histórico" mostra o que aconteceu no evento, e uma frase montada por regra não é vendida como análise de IA.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `RFxDetails.tsx:295-302`: "Análise de IA" é um texto-modelo (B3-396); existe a aba `history` sem conteúdo (`:113`) (B3-408); B3-410 são os mesmos 2 botões tratados em E089.
- **Escopo — fazer:** renomear o bloco para "Resumo das respostas"; preencher a aba com os eventos do RFx (criação, convites, respostas, adjudicação) com carregando/vazio/erro.
- **Escopo — NÃO fazer:** chamar IA.
- **Arquivos/objetos esperados:** `src/pages/sourcing/RFxDetails.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 2 pontos reconfirmados no HEAD
  - [ ] Teste: aba Histórico lista os eventos de 1 RFx de exemplo
  - [ ] `git grep -n "Análise de IA" src/pages/sourcing/RFxDetails.tsx` devolve 0
  - [ ] Inventário atualizado: B3-396, B3-408, B3-410 → resolvido (E089, E090)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E091 — Criar evento de cotação: pesos somando 100% e promessa de e-mail verdadeira
- **Rastreio:** B3-406, B3-407
- **Onda / ordem:** Onda 4 · depende de: E002 · paralelo com: E089, E096
- **Objetivo de negócio:** não se lança cotação com critérios que somam 80% ou 130%, nem se promete e-mail que não sai.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `RFxCreate.tsx:369-370`: a soma dos pesos só muda a cor do selo, sem bloquear `handleCreate` (B3-407); `:492` selo "E-mail automático será enviado no lançamento", mas a criação só insere os convites (B3-406).
- **Escopo — fazer:** bloquear o lançamento com soma ≠ 100; remover o selo de e-mail — ou, se E065 estiver concluída, disparar o aviso pelo caminho de notificação existente.
- **Escopo — NÃO fazer:** criar serviço de e-mail próprio.
- **Arquivos/objetos esperados:** `src/pages/sourcing/RFxCreate.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 2 pontos reconfirmados no HEAD
  - [ ] Teste: soma 90 → botão Lançar desabilitado com mensagem; soma 100 → habilitado
  - [ ] Selo de e-mail ausente, ou 1 e-mail de convite de teste entregue (evidência)
  - [ ] Inventário atualizado: B3-406, B3-407 → resolvido (E091)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E092 — Portal do fornecedor: aba Sourcing honesta enquanto o convite está desligado
- **Rastreio:** B3-413
- **Onda / ordem:** Onda 4 · depende de: E002 · paralelo com: E093, E101
- **Objetivo de negócio:** a aba não sugere que o fornecedor vê suas cotações quando isso ainda não está ativo.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `PortalFornecedor.tsx:414-441`: a aba "Sourcing" só tem texto e um botão de link mágico; a listagem real de convites depende do papel de fornecedor, desligado de propósito (`CONVITE_FORNECEDOR_HABILITADO = false`, presente no HEAD de 25/12 em `:36`).
- **Escopo — fazer:** com a chave desligada, mostrar o estado "em ativação" e esconder o botão; a listagem real entra em E166 (D27).
- **Escopo — NÃO fazer:** ligar a chave; criar papel de fornecedor.
- **Arquivos/objetos esperados:** `src/pages/portal-fornecedor/PortalFornecedor.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Chave e aba reconfirmadas no HEAD
  - [ ] Teste: com a chave desligada o botão não é renderizado
  - [ ] Inventário atualizado: B3-413 → parcial (E092); conclui em E166 se D27 = ativar, senão `encerrado por decisão`
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E093 — Leilão: proteção contra lance no último segundo — real ou sem promessa
- **Rastreio:** B3-411
- **Onda / ordem:** Onda 4 · depende de: E005 · paralelo com: E092, E101
- **Objetivo de negócio:** o aviso "o leilão se estende 1 minuto se houver lance no fim" passa a ser verdade, ou sai da sala de leilão.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R3 · M · sim
- **Decisão pendente:** D15
- **Contexto mínimo (da auditoria):** `AuctionRoom.tsx:231-241` promete extensão automática; nenhum código altera `closes_at` ao receber lance.
- **Escopo — fazer:** D15 = (A) remover o aviso (mudança só de tela); ou (B) implementar a extensão no banco, na gravação do lance dos últimos 60 s, com migration e reversão.
- **Escopo — NÃO fazer:** implementar a extensão só no navegador (não é confiável).
- **Arquivos/objetos esperados:** `src/pages/sourcing/AuctionRoom.tsx`; se (B): `supabase/migrations/<novo>_leilao_extensao_fim.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Aviso e ausência de extensão reconfirmados no HEAD
  - [ ] Resposta de D15 registrada; aprovação humana registrada (quem/quando) antes de migration, se (B)
  - [ ] Se (A): `git grep -ni "sniping" src/pages/sourcing` devolve 0. Se (B): lance aos 30 s finais estende `closes_at` em 60 s (teste no banco de teste ou consulta)
  - [ ] Inventário atualizado: B3-411 → resolvido (E093)
  - [ ] CP-R3 completo se (B); CP-R1 se (A)
- **Evidência a anexar:** resposta do dono e teste.
- **Rollback:** RB-R3 / RB-R1
- **Se travar:** ST; sem resposta em D15: aplicar (A).

### E094 — Contratos: abrir a edição, menu da linha e contagem de ativos
- **Rastreio:** B3-436, B3-437, B3-438, B4-728
- **Onda / ordem:** Onda 4 · depende de: E002 · paralelo com: E085, E088
- **Objetivo de negócio:** dá para editar um contrato pela tela, e o selo "Ativos" conta só os ativos.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `Contratos.tsx:72,270`: o modal de edição existe mas nada chama `setIsEditModalOpen(true)` (B3-436); `:256-258` botão de menu sem ação (B3-437); `:128` "{contracts.length} Ativos" usa a lista total (B3-438); B4-728 pedia também assinatura real — em 25/12 `DigitalSignature.tsx` já usa a tabela `signature_requests`.
- **Escopo — fazer:** menu da linha com "Editar" abrindo o modal; selo usando `activeContracts.length`; provar a assinatura real e dar baixa da parte.
- **Escopo — NÃO fazer:** mexer no fluxo de assinatura.
- **Arquivos/objetos esperados:** `src/pages/contratos/Contratos.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 3 pontos reconfirmados no HEAD
  - [ ] Teste: menu → Editar abre o modal com os dados do contrato e salva
  - [ ] Teste: 3 contratos (2 ativos) → selo "2 Ativos"
  - [ ] Inventário atualizado: B3-436, B3-437, B3-438, B4-728 → resolvido (E094)
  - [ ] CP-R1 completo
- **Evidência a anexar:** testes e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E095 — Código morto e ligações que já mudaram: provar no HEAD e dar baixa
- **Rastreio:** B3-376, B3-429, B3-453, B3-457, B3-481, B3-482, B3-612, B4-781, B4-782, B4-793, B4-794, B4-819, B4-820, B5-942, B5-943, B5-944, B5-964, B5-969, B5-972
- **Onda / ordem:** Onda 4 · depende de: E002 · paralelo com: E104, E105
- **Objetivo de negócio:** tirar da lista de pendências, com prova, 19 itens que a varredura de 25/12 indica já resolvidos — e separar os que não estão.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** em 29/11 eram código morto ou órfão: `gerarEtapasEnhanced` (B3-376, B5-969), `relatorioNegociacoesData.ts` (B3-429, B4-819), `HistoricoComprasModal` (B3-453, B4-781), `OrderPreviewModal` (B3-457, B4-782), `TargetProgressRing` (B3-481, B4-794), `mockPendingApprovals` (B3-482, B3-612, B4-820), `ui/status-indicators.tsx` (B4-793), ciclo de import em solicitações (B5-942), `PageTransition` duplicado (B5-943), formatadores divergentes em `exportData.ts:17` (B5-944), `FornecedorModal` sem `aria-invalid` (B5-964), link do README para `DOCS/pendencias` (B5-972). Em 25/12, por `git grep`: os 4 primeiros nomes mortos somem ou aparecem ligados (`HistoricoComprasModal` em `Fornecedores.tsx`, `OrderPreviewModal` em `PedidoDetailsDialog.tsx`), o ciclo e o link sumiram e `aria-invalid` existe.
- **Escopo — fazer:** para cada ID, 1 linha com o comando e o resultado no HEAD; classificar: resolvido / ainda presente.
- **Escopo — NÃO fazer:** corrigir o que ainda estiver presente (B5-944 corrige-se em E099; o resto vira achado com etapa nova aprovada).
- **Arquivos/objetos esperados:** `execucao/E095.md`
- **Checklist de conclusão:**
  - [ ] 🔄 19 linhas "ID · comando · resultado · veredito" em `execucao/E095.md`
  - [ ] Para os modais religados: arquivo:linha do consumidor real
  - [ ] Resultado registrado + decisão de fluxo: itens ainda presentes listados em "Achados fora de escopo" ou encaminhados (B5-944 → E099)
  - [ ] Inventário atualizado: cada um dos 19 IDs → resolvido (E095) ou reaberto com o motivo
  - [ ] CP-L completo
- **Evidência a anexar:** saída dos comandos.
- **Rollback:** RB-L
- **Se travar:** ST.

### E096 — Orçamentos: editar um orçamento pela tela
- **Rastreio:** B3-386
- **Onda / ordem:** Onda 4 · depende de: E002 · paralelo com: E089, E091
- **Objetivo de negócio:** corrigir o valor de um orçamento sem precisar apagar e criar de novo.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `Orcamentos.tsx:36` recebe `updateBudget` do hook e nunca o usa; não há botão nem diálogo de edição.
- **Escopo — fazer:** botão "Editar" por linha reaproveitando o formulário de criação e chamando `updateBudget`.
- **Escopo — NÃO fazer:** lançamentos de orçamento (E145).
- **Arquivos/objetos esperados:** `src/pages/orcamentos/Orcamentos.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Ausência do fluxo reconfirmada no HEAD
  - [ ] Teste: editar o valor → `updateBudget` chamado com o id e o novo valor; lista atualiza
  - [ ] Estados de erro e carregando no diálogo (teste)
  - [ ] Inventário atualizado: B3-386 → resolvido (E096)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e gravação.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E097 — Pagamentos: versão para celular alcançável
- **Rastreio:** B3-439
- **Onda / ordem:** Onda 4 · depende de: E002 · paralelo com: E090, E098
- **Objetivo de negócio:** quem abre Pagamentos no celular vê cartões legíveis em vez de uma tabela espremida.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `Pagamentos.tsx:12` importa `PagamentoMobileCard` e `:56` calcula `isMobile`, mas nenhum dos dois é usado na renderização.
- **Escopo — fazer:** renderizar os cartões quando `isMobile`; manter a tabela no desktop.
- **Escopo — NÃO fazer:** mudar regras de aprovação de pagamento.
- **Arquivos/objetos esperados:** `src/pages/pagamentos/Pagamentos.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Import sem uso reconfirmado no HEAD
  - [ ] Teste: largura de celular → cartões; desktop → tabela
  - [ ] Inventário atualizado: B3-439 → resolvido (E097)
  - [ ] CP-R1 completo
- **Evidência a anexar:** capturas em 360×640 e 1280×800.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E098 — Exportações CSV: proteção contra fórmula em todos os exportadores
- **Rastreio:** B3-649
- **Onda / ordem:** Onda 4 · depende de: E002 · paralelo com: E090, E097
- **Objetivo de negócio:** uma planilha exportada do sistema não executa fórmula escondida em nome de fornecedor ou observação.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `src/lib/exportData.ts:32-37` já escapa valores iniciados por `= + - @`; os exportadores de `PagamentoExportPanel.tsx` e `telemetriaHelpers.ts` não usam a mesma proteção.
- **Escopo — fazer:** os dois exportadores passam a usar a função de escape de `exportData.ts`; teste com valores maliciosos.
- **Escopo — NÃO fazer:** mudar colunas ou formato dos arquivos.
- **Arquivos/objetos esperados:** `src/components/pagamentos/PagamentoExportPanel.tsx` ⚠ confirmar caminho na execução, `src/**/telemetriaHelpers.ts` ⚠ confirmar caminho na execução
- **Checklist de conclusão:**
  - [ ] 🔄 Lista de pontos que geram CSV no HEAD (`git grep -n "text/csv" src/`) registrada
  - [ ] Teste por exportador: célula iniciada por `=` sai prefixada/escapada
  - [ ] Todos os pontos da lista usam o mesmo escape
  - [ ] Inventário atualizado: B3-649 → resolvido (E098)
  - [ ] CP-R1 completo
- **Evidência a anexar:** saída dos testes.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E099 — Exportação de solicitações, fornecedores, cotações e pagamentos: ligar ou remover
- **Rastreio:** B3-566, B4-816
- **Onda / ordem:** Onda 4 · depende de: E098, E005 · paralelo com: E102, E103
- **Objetivo de negócio:** ou as 4 telas ganham o botão "Exportar" que já está pronto por baixo, ou o código parado sai.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · sim
- **Decisão pendente:** D16
- **Contexto mínimo (da auditoria):** `src/lib/exportData.ts:91,104,119,132` define colunas de exportação para solicitação, fornecedor, cotação e pagamento sem nenhum consumidor além do teste (presente no HEAD de 25/12); `pedidoColumns` já é usado. O mesmo arquivo formata moeda sem limite de casas (`:17`, item B5-944, encaminhado por E095).
- **Escopo — fazer:** D16 = (A) remover os 4 conjuntos e o teste; ou (B) ligar o botão Exportar nas telas escolhidas. Em ambos: usar o formatador de moeda canônico de `@/lib/utils`.
- **Escopo — NÃO fazer:** criar formatos novos (XLSX, PDF).
- **Arquivos/objetos esperados:** `src/lib/exportData.ts`; se (B): as telas escolhidas
- **Checklist de conclusão:**
  - [ ] 🔄 Conjuntos sem consumidor reconfirmados no HEAD
  - [ ] Resposta de D16 registrada (quem/quando)
  - [ ] Nenhum conjunto de colunas exportado fica sem consumidor (`git grep` registrado)
  - [ ] Teste: valor 1234.567 exporta com 2 casas
  - [ ] Inventário atualizado: B3-566, B4-816 → resolvido (E099); B5-944 → resolvido (E095, E099)
  - [ ] CP-R1 completo
- **Evidência a anexar:** grep e teste.
- **Rollback:** RB-R1
- **Se travar:** ST; sem resposta em D16: aplicar (A).

### E100 — Documentação do desenvolvedor na tela: link do repositório, status e conteúdo
- **Rastreio:** B2-330, B3-364, B3-365, B3-366, B3-613, B4-771, B4-890
- **Onda / ordem:** Onda 4 · depende de: E002 · paralelo com: E089, E096
- **Objetivo de negócio:** a página de documentação interna não mostra "100% tipado" sem medir nem um botão "Ver Repo" que abre a página inicial do GitHub.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `DeveloperDocs.tsx:10-11`: o conteúdo é uma cópia fixa em texto, que diverge de `DOCS/` (B2-330, B3-364, B3-613); `:260` "Ver Repo" abre `https://github.com` (B3-365, B4-890); `:375-394` card "Status do Projeto" com selos fixos (B3-366, B4-771). O Anexo H trata o card como "exemplo, não dívida": reconfirmar se está rotulado assim.
- **Escopo — fazer:** link para o repositório real; card de status removido ou rotulado como exemplo; conteúdo gerado dos arquivos de `DOCS/` no build (import do `.md`) em vez de cópia.
- **Escopo — NÃO fazer:** reescrever os documentos (Onda 8).
- **Arquivos/objetos esperados:** `src/pages/admin/DeveloperDocs.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 3 pontos reconfirmados no HEAD
  - [ ] `git grep -n "window.open('https://github.com'" src/` devolve 0
  - [ ] Alterar 1 linha de um `.md` de origem muda a página no build (prova local registrada)
  - [ ] Inventário atualizado: os 7 IDs → resolvido (E100)
  - [ ] CP-R1 completo
- **Evidência a anexar:** captura e diff de prova.
- **Rollback:** RB-R1
- **Se travar:** ST; se importar `.md` exigir dependência nova, parar e manter a cópia com aviso de "cópia de <data>".

### E101 — Administração de fluxos: editor visual e aba de monitoramento
- **Rastreio:** B3-362, B3-363, B3-573, B4-770
- **Onda / ordem:** Onda 4 · depende de: E005 · paralelo com: E092, E093
- **Objetivo de negócio:** a tela deixa de anunciar um "editor visual" que não existe e passa a mostrar os fluxos em andamento.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · sim
- **Decisão pendente:** D17
- **Contexto mínimo (da auditoria):** `WorkflowAdmin.tsx:267-275` "Workflow Designer Canvas" é um bloco estático (B3-362, B3-573); a aba de monitoramento (`:343,351`) é texto fixo sem consulta (B3-363); a gravação de modelos em `workflow_templates` é real (B4-770).
- **Escopo — fazer:** D17 = (A) remover o bloco do editor visual (recomendação); a aba de monitoramento passa a listar as instâncias de fluxo reais com carregando/vazio/erro. D17 = (B) editor visual: fora deste plano, vira projeto próprio.
- **Escopo — NÃO fazer:** construir editor de nós.
- **Arquivos/objetos esperados:** `src/pages/admin/WorkflowAdmin.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 2 blocos estáticos reconfirmados no HEAD
  - [ ] Resposta de D17 registrada (quem/quando)
  - [ ] Aba de monitoramento lista instâncias reais (consulta de conferência)
  - [ ] Veredito de B4-770 registrado (gravação real confirmada)
  - [ ] Inventário atualizado: B3-362, B3-363, B3-573, B4-770 → resolvido (E101)
  - [ ] CP-R1 completo
- **Evidência a anexar:** captura e consulta.
- **Rollback:** RB-R1
- **Se travar:** ST; sem resposta em D17: aplicar (A).

### E102 — Acessibilidade: opção de fonte para dislexia que realmente troca a fonte
- **Rastreio:** B3-489
- **Onda / ordem:** Onda 4 · depende de: E002 · paralelo com: E099, E103
- **Objetivo de negócio:** quem liga a opção "fonte para dislexia" vê a fonte mudar.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** a opção aplica `font-family: OpenDyslexic`, mas a fonte nunca é carregada (sem `@font-face` nem arquivo) — confirmado no HEAD de 25/12.
- **Escopo — fazer:** ligar × remover. Recomendação: incluir o arquivo da fonte no próprio projeto, se a licença permitir redistribuição (⚠ confirmar na execução); caso contrário remover a opção.
- **Escopo — NÃO fazer:** carregar fonte de servidor de terceiros sem aprovação.
- **Arquivos/objetos esperados:** `src/components/**/AdvancedAccessibility.tsx` ⚠ confirmar caminho na execução; CSS global; `public/fonts/` (se ligar)
- **Checklist de conclusão:**
  - [ ] 🔄 Ausência de `@font-face` reconfirmada no HEAD
  - [ ] Com a opção ligada, a fonte computada do corpo é a nova (captura das ferramentas do navegador) — ou a opção não existe mais
  - [ ] Licença da fonte registrada, se incluída
  - [ ] Inventário atualizado: B3-489 → resolvido (E102)
  - [ ] CP-R1 completo
- **Evidência a anexar:** captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E103 — Rotas "animadas": dar o nome certo
- **Rastreio:** B3-345
- **Onda / ordem:** Onda 4 · depende de: E002 · paralelo com: E099, E102
- **Objetivo de negócio:** quem mantém o código não procura uma animação que não existe.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `src/routes/AppRoutes.tsx:86` define `AnimatedRoutes` sem `AnimatePresence` nem `motion`.
- **Escopo — fazer:** renomear o componente para o que ele é (rotas da aplicação); atualizar as referências.
- **Escopo — NÃO fazer:** adicionar animação de transição.
- **Arquivos/objetos esperados:** `src/routes/AppRoutes.tsx` e quem o importa
- **Checklist de conclusão:**
  - [ ] 🔄 Reconfirmado no HEAD
  - [ ] `git grep -n AnimatedRoutes src/` devolve 0
  - [ ] Inventário atualizado: B3-345 → resolvido (E103)
  - [ ] CP-R1 completo
- **Evidência a anexar:** grep e typecheck.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E104 — Compliance: indicador de carregamento e painéis dentro de aba
- **Rastreio:** B3-352, B3-353
- **Onda / ordem:** Onda 4 · depende de: E002 · paralelo com: E095, E105
- **Objetivo de negócio:** a tela de Compliance não parece vazia enquanto carrega nem empilha formulários soltos no fim da página.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `ComplianceDashboard.tsx:35,54`: o estado `loading` é definido e nunca lido (B3-352); `:370-376`: `SupplierBonificationsPanel` e `PenaltyEscalationConfigPanel` ficam fora das abas (B3-353).
- **Escopo — fazer:** esqueleto de carregamento usando `loading`; mover os 2 painéis para uma aba "Configurações".
- **Escopo — NÃO fazer:** alterar o conteúdo dos painéis.
- **Arquivos/objetos esperados:** `src/pages/compliance/ComplianceDashboard.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 2 pontos reconfirmados no HEAD
  - [ ] Teste: enquanto carrega aparece o esqueleto; os 2 painéis só aparecem na aba nova
  - [ ] Inventário atualizado: B3-352, B3-353 → resolvido (E104)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E105 — Saúde do sistema: link de detalhe sem recarregar a aplicação
- **Rastreio:** B3-357
- **Onda / ordem:** Onda 4 · depende de: E002 · paralelo com: E095, E104
- **Objetivo de negócio:** abrir o detalhe de um alerta não recarrega o sistema inteiro.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `HealthDashboard.tsx:797` usa `<a href="/admin/health/alerts/...">` em vez do `<Link>` do roteador.
- **Escopo — fazer:** trocar por `<Link>`; conferir se a rota de destino existe (se não existir, remover o link e registrar).
- **Escopo — NÃO fazer:** criar a página de detalhe.
- **Arquivos/objetos esperados:** `src/pages/admin/HealthDashboard.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Reconfirmado no HEAD
  - [ ] `git grep -n '<a href={`/admin' src/pages/admin/HealthDashboard.tsx` devolve 0
  - [ ] Inventário atualizado: B3-357 → resolvido (E105)
  - [ ] CP-R1 completo
- **Evidência a anexar:** grep e gravação do clique.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E106 — Centros de custo: linha de "vazio/carregando" ocupando a tabela toda
- **Rastreio:** B3-355
- **Onda / ordem:** Onda 4 · depende de: E002 · paralelo com: E107
- **Objetivo de negócio:** a mensagem de tabela vazia fica centralizada, não espremida em metade das colunas.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `ConfiguracoesCentroCusto.tsx:295,301` usam `colSpan={4}` e a tabela tem 7 colunas (`:283-289`).
- **Escopo — fazer:** `colSpan` igual ao número de colunas (de preferência derivado do cabeçalho).
- **Escopo — NÃO fazer:** mudar colunas.
- **Arquivos/objetos esperados:** `src/pages/configuracoes/ConfiguracoesCentroCusto.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Reconfirmado no HEAD
  - [ ] `git grep -n "colSpan={4}" src/pages/configuracoes/ConfiguracoesCentroCusto.tsx` devolve 0
  - [ ] Inventário atualizado: B3-355 → resolvido (E106)
  - [ ] CP-R1 completo
- **Evidência a anexar:** captura da tabela vazia.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E107 — Urgências: mostrar quem pediu
- **Rastreio:** B3-470
- **Onda / ordem:** Onda 4 · depende de: E002 · paralelo com: E106
- **Objetivo de negócio:** ao abrir uma solicitação urgente, aparece o nome de quem pediu em vez de "Desconhecido".
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `UrgencyDetailsSheet.tsx`: escalar e alertar já gravam notificação real; a consulta de detalhes não seleciona `solicitante`, que aparece sempre como "Desconhecido".
- **Escopo — fazer:** incluir o solicitante na consulta e exibi-lo.
- **Escopo — NÃO fazer:** alterar o fluxo de escalonamento.
- **Arquivos/objetos esperados:** `src/components/compras/dashboard/UrgencyDetailsSheet.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Reconfirmado no HEAD
  - [ ] Teste: solicitação com solicitante → nome exibido; sem → "não informado"
  - [ ] Inventário atualizado: B3-470 → resolvido (E107)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E108 — Imports e variáveis sem uso em 10 arquivos
- **Rastreio:** B3-349, B3-356, B3-440, B4-823, B4-824, B4-825, B4-826, B4-827, B4-828, B4-829, B4-830, B4-831, B4-832
- **Onda / ordem:** Onda 4 · depende de: E092, E097, E106 · paralelo com: nenhuma
- **Objetivo de negócio:** menos ruído no código e no lint; nenhuma mudança visível para o usuário.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** o eslint apontava imports/variáveis sem uso em: `ComprasDashboard.tsx`, `Seguranca.tsx`, `ConfiguracoesCentroCusto.tsx` (MainLayout), `SourcingPipeline.tsx`, `CatalogoSpot.tsx`, `PortalFornecedor.tsx`, `QualificacaoFornecedores.tsx`, `Licitacoes.tsx`, `Pagamentos.tsx` (17 símbolos) e `useSolicitacoes.ts` (`fetchAllRows`).
- **Escopo — fazer:** rodar o eslint nesses 10 arquivos e remover só o que ele aponta como não usado.
- **Escopo — NÃO fazer:** refatorar, reordenar imports ou tocar em outros arquivos.
- **Arquivos/objetos esperados:** os 10 arquivos acima (caminhos em `src/pages/**` e `src/features/solicitacoes/hooks/`)
- **Checklist de conclusão:**
  - [ ] 🔄 Saída do eslint "antes" nos 10 arquivos registrada
  - [ ] Saída "depois": 0 avisos de `no-unused-vars` nos 10 arquivos
  - [ ] Diff só remove linhas de import/declaração
  - [ ] Inventário atualizado: os 13 IDs → resolvido (E108)
  - [ ] CP-R1 completo
- **Evidência a anexar:** saída do eslint antes/depois.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E109 — Verificação da Onda 4
- **Rastreio:** estrutural (§6, verificação de onda); cobre os IDs de E084–E108
- **Onda / ordem:** Onda 4 · depende de: E084, E085, E086, E087, E088, E089, E090, E091, E092, E093, E094, E095, E096, E097, E098, E099, E100, E101, E102, E103, E104, E105, E106, E107, E108 · paralelo com: nenhuma
- **Objetivo de negócio:** garantia de que não sobrou botão morto nas telas tratadas.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** os itens "botão sem ação", "órfão" e "import morto" do Anexo B (lotes de botões/mocks e seção 8) foram distribuídos em E084–E108.
- **Escopo — fazer:** rodar o guarda de órfãos do repositório (`npm run guards`) e a contagem de botões sem ação usada pelo caderno de pendências; conferir CSV e matriz.
- **Escopo — NÃO fazer:** corrigir pendência (volta para a etapa de origem).
- **Arquivos/objetos esperados:** `execucao/E109.md`
- **Checklist de conclusão:**
  - [ ] Guards passam e a contagem de botões sem ação está registrada
  - [ ] Cada etapa da onda está `concluída`, `bloqueada (Dxx)` ou `encerrada por decisão` no CSV
  - [ ] Resultado registrado + decisão de fluxo: lista do que segue aberto e por quê
  - [ ] CP-L completo
- **Evidência a anexar:** saída dos guards.
- **Rollback:** RB-L
- **Se travar:** ST.
