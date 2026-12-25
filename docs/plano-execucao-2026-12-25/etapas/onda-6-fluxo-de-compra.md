# Onda 6 — Fluxo de compra e alçada (E132 a E151)

> Parte do [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Códigos `CP-*`, `RB-*` e `ST` estão nas Regras globais (seção 4 do plano).

**Objetivo de negócio:** quem aprova o quê, o que acontece numa devolução e como o orçamento é consumido passam a seguir regra definida pelo dono, gravada no banco.
**Depende de:** Onda 5 (rede de proteção) e das decisões D21–D24. **Paralelismo:** a alçada é uma fila (E132→E133→E134→E136→E137→E138); E141→E142; o restante é independente. **Fecha com:** E151.
**Regra da onda:** nenhuma etapa inventa papel, pessoa, limite ou regra: sem a resposta do dono, a etapa não começa.

### E132 — Alçada: registrar quem ocupa cada papel e como a cotação vencedora se comporta
- **Rastreio:** B1-279, B1-280, B4-723, PEN-04
- **Onda / ordem:** Onda 6 · depende de: E005 · paralelo com: E140, E149
- **Objetivo de negócio:** a regra de aprovação por valor deixa de depender de um dado que só o dono tem.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · P · sim
- **Decisão pendente:** D21
- **Contexto mínimo (da auditoria):** caderno de pendências, item `alcada-135` (PEN-04): a função de alçada (faixas 2.500 / 10.000 / 50.000, subida por prazo de 4 h e 12 h, mínimo de 3 cotações) está pronta e só é usada como rótulo; em produção `user_roles` tinha 7 `buyer` e 5 `admin`, sem Coordenador, Diretor ou Sócio, e `approval_rules` tinha 1 regra pega-tudo. B1-280: falta a decisão (a) escolher cotação só registra o vencedor, ou (b) aprova sozinha abaixo de um limite. B4-723: o fluxo de aprovação existe e tem uso real zero.
- **Escopo — fazer:** obter e gravar em `execucao/DECISOES.md`: nome das pessoas por papel e por empresa; opção (a) ou (b) e o limite; confirmação das faixas e prazos.
- **Escopo — NÃO fazer:** deduzir papéis pelo banco; alterar qualquer regra.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/execucao/DECISOES.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Contagem atual de `user_roles` por papel e de `approval_rules` registrada
  - [ ] Resposta de D21 registrada (quem/quando) com os 3 blocos: pessoas, opção a/b, faixas
  - [ ] Resultado registrado + decisão de fluxo: E133–E138 liberadas ou mantidas `bloqueada (D21)`
  - [ ] CP-R0 completo
- **Evidência a anexar:** registro da resposta e consultas de contagem.
- **Rollback:** RB-R0
- **Se travar:** ST; sem resposta: a alçada segue como rótulo e as etapas E133–E139 não começam.

### E133 — Alçada: criar os papéis e marcar as pessoas
- **Rastreio:** PEN-04
- **Onda / ordem:** Onda 6 · depende de: E132 · paralelo com: E135, E140
- **Objetivo de negócio:** Coordenador, Diretor e Sócio passam a existir no sistema, ligados a pessoas reais.
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · M · sim
- **Decisão pendente:** D21
- **Contexto mínimo (da auditoria):** item 1 do que falta em `alcada-135`: o mapa papel → usuário; o caderno indica o caminho técnico: estender os valores aceitos em `user_roles.role` e marcar as pessoas na tela de usuários.
- **Escopo — fazer:** migration que acrescenta os papéis aprovados aos valores aceitos (com reversão); um administrador marca as pessoas indicadas em D21 pela tela de usuários.
- **Escopo — NÃO fazer:** criar usuário; dar papel a quem o dono não indicou; mexer em policies.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_user_roles_papeis_alcada.sql`, `supabase/rollbacks/<novo>_revert.sql`; tabela `user_roles`
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes de aplicar
  - [ ] Após o apply: `user_roles` tem exatamente as pessoas de D21 em cada papel novo (consulta)
  - [ ] Papéis antigos (`buyer`, `admin`) com a mesma contagem de antes
  - [ ] Inventário atualizado: PEN-04 → parcial (E133: item 1)
  - [ ] CP-R3 completo
- **Evidência a anexar:** run da migration e consulta de contagem (sem e-mails).
- **Rollback:** RB-R3
- **Se travar:** ST.

### E134 — Alçada: cadastrar as faixas e ensinar a regra a achar os aprovadores pelo papel
- **Rastreio:** PEN-04
- **Onda / ordem:** Onda 6 · depende de: E133 · paralelo com: E141, E144
- **Objetivo de negócio:** uma compra de R$ 30 mil cai para o papel certo, e não para "o primeiro administrador".
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R3 · M · sim
- **Decisão pendente:** D21
- **Contexto mínimo (da auditoria):** o caderno registra que o mecanismo é configurável pela tela (Aprovações → Regras, tabela `approval_rules`) e que, se o papel for usado em `aprovadores`, `src/hooks/approvalAprovadores.ts` precisa resolver papel → usuários da empresa; alerta: trocar a regra pega-tudo por faixas sem aprovador trava toda compra.
- **Escopo — fazer:** resolver papel → usuários da empresa no hook; cadastrar as 4 faixas aprovadas pela tela; manter a regra pega-tudo ativa até E137.
- **Escopo — NÃO fazer:** desativar a regra pega-tudo; mudar o gatilho de auto-aprovação (E137).
- **Arquivos/objetos esperados:** `src/hooks/approvalAprovadores.ts`; linhas novas em `approval_rules` (dado de produção)
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) para o cadastro das faixas
  - [ ] Teste: valor em cada faixa → lista de aprovadores = pessoas do papel naquela empresa
  - [ ] Cada faixa cadastrada tem ao menos 1 aprovador resolvido (consulta)
  - [ ] Inventário atualizado: PEN-04 → parcial (E134: faixas)
  - [ ] CP-R3 completo
- **Evidência a anexar:** teste e consulta das regras.
- **Rollback:** RB-R3 (desativar as faixas novas pela tela; a pega-tudo segue valendo)
- **Se travar:** ST.

### E135 — Alçada: coletar evento, fornecedor homologado e última compra
- **Rastreio:** PEN-04
- **Onda / ordem:** Onda 6 · depende de: E132 · paralelo com: E133, E140
- **Objetivo de negócio:** a regra de alçada decide com as informações que ela precisa, em vez de supor.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** item 3 de `alcada-135`: a função espera "é para evento?", "fornecedor homologado?" e "última compra", que não são coletados (o rótulo supõe `fornecedorHomologado: true`); a contagem de cotações já é real desde 14/12. Em 25/12 existem migrations de homologação de fornecedor (`20261231160000`): conferir se há de onde ler.
- **Escopo — fazer:** campo "compra para evento" na solicitação (usando coluna existente ⚠ confirmar na execução); homologação lida da estrutura existente; última compra do mesmo item calculada do histórico; passar os 3 valores reais ao cálculo.
- **Escopo — NÃO fazer:** criar coluna nova (se faltar, parar: R3); mudar as faixas.
- **Arquivos/objetos esperados:** `src/features/aprovacoes/alcadaSolicitacao.ts` (chamadores), `src/components/compras/pending-approvals/pendingApprovalsData.ts`, formulário de nova solicitação
- **Checklist de conclusão:**
  - [ ] 🔄 Origem atual de cada um dos 3 valores registrada (suposto / real)
  - [ ] `git grep -n "fornecedorHomologado: true" src/` devolve 0
  - [ ] Teste: solicitação de evento acima do limite de evento sobe de faixa
  - [ ] Inventário atualizado: PEN-04 → parcial (E135: entradas)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e captura do rótulo.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E136 — Alçada: aprovação parada sobe de nível sozinha (4 h e 12 h)
- **Rastreio:** PEN-04
- **Onda / ordem:** Onda 6 · depende de: E134, E068 · paralelo com: E142, E145
- **Objetivo de negócio:** pedido parado na mesa de alguém não trava a compra: depois do prazo, sobe para o nível seguinte.
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · M · sim
- **Decisão pendente:** D21
- **Contexto mínimo (da auditoria):** item 2 de `alcada-135`: nada reavalia a alçada com o tempo; a função `calcularEscalonamentoAlcada` já define a subida por prazo. Existe a rotina de servidor de escalonamento (`check-approval-escalations`), fonte única após E068.
- **Escopo — fazer:** a rotina de servidor existente passa a aplicar a subida por prazo das faixas (ou nova agenda dedicada), com registro em `approval_history`; migration/agenda com reversão.
- **Escopo — NÃO fazer:** reintroduzir verificação pelo navegador; mudar os prazos aprovados em D21.
- **Arquivos/objetos esperados:** `supabase/functions/check-approval-escalations/index.ts`; `supabase/migrations/<novo>_alcada_escalonamento_prazo.sql` (se houver agenda nova)
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes de aplicar
  - [ ] Teste Deno: etapa pendente há 5 h → sobe 1 nível; há 13 h → sobe 2; dentro do prazo → não muda
  - [ ] Após o deploy: 1 execução real registrada sem erro e sem escalonamento indevido (consulta)
  - [ ] Inventário atualizado: PEN-04 → parcial (E136: prazo)
  - [ ] CP-R3 completo
- **Evidência a anexar:** teste, log da execução e consulta.
- **Rollback:** RB-R3
- **Se travar:** ST.

### E137 — Alçada: ajustar a auto-aprovação e aposentar a regra pega-tudo
- **Rastreio:** PEN-04
- **Onda / ordem:** Onda 6 · depende de: E134, E136 · paralelo com: E143, E146
- **Objetivo de negócio:** só é aprovado automaticamente o que o dono definiu como valor baixo; o resto passa pelas faixas.
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · M · sim
- **Decisão pendente:** D21
- **Contexto mínimo (da auditoria):** itens 4 e 5 de `alcada-135`: o gatilho `auto_approve_low_value_solicitacao` (migration `20261128200000`) usa o menor entre `approval_rules.valor_min` e `cost_centers.approval_threshold`, com legado de R$ 1.000; a regra "Alçada padrão" (0 a 999.999.999, um único admin) veio do backfill `20261205140000`.
- **Escopo — fazer:** migration que alinha o gatilho ao limite aprovado em D21 e desativa a regra pega-tudo, depois de confirmar que toda faixa tem aprovador; reversão que reativa a regra.
- **Escopo — NÃO fazer:** apagar a regra (desativar basta); aplicar sem a conferência das faixas.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_alcada_auto_aprovacao_e_regra_padrao.sql`, `supabase/rollbacks/<novo>_revert.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Consulta: nenhuma faixa ativa sem aprovador resolvido
  - [ ] Aprovação humana registrada (quem/quando) antes de aplicar
  - [ ] Solicitação de teste abaixo do limite é auto-aprovada; acima, gera etapa para o papel da faixa (banco de teste ou conta de QA)
  - [ ] Inventário atualizado: PEN-04 → resolvido (E132–E137)
  - [ ] CP-R3 completo
- **Evidência a anexar:** run da migration e as 2 solicitações de teste.
- **Rollback:** RB-R3 (reativar a regra pega-tudo pela reversão)
- **Se travar:** ST; qualquer compra travada sem aprovador = rollback imediato.

### E138 — Cotação vencedora deixa de aprovar a solicitação por fora da alçada
- **Rastreio:** B1-279, B1-280
- **Onda / ordem:** Onda 6 · depende de: E137 · paralelo com: E147, E148
- **Objetivo de negócio:** escolher o fornecedor vencedor não é mais um atalho que pula a aprovação por valor.
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · M · sim
- **Decisão pendente:** D21
- **Contexto mínimo (da auditoria):** B1-279/B1-280: a trava para solicitação com fluxo existe (migration `20261126115421`), mas, sem fluxo, a seleção da cotação aprova sem consultar `approval_rules`; com zero fluxos, esse é o caminho de toda compra.
- **Escopo — fazer:** conforme a opção de D21: (a) a seleção só registra o vencedor e abre a aprovação pelas faixas; ou (b) aprova direto só abaixo do limite. Migration nos gatilhos de `cotacoes`, com reversão; ajustar a mensagem da tela.
- **Escopo — NÃO fazer:** alterar solicitações já aprovadas.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_cotacao_vencedora_respeita_alcada.sql`, `supabase/rollbacks/<novo>_revert.sql`; `src/pages/cotacao/Cotacao.tsx` (mensagem)
- **Checklist de conclusão:**
  - [ ] 🔄 Definição atual dos 2 gatilhos de `cotacoes` em produção registrada
  - [ ] Aprovação humana registrada (quem/quando) antes de aplicar
  - [ ] Teste: selecionar cotação acima do limite → solicitação fica "em aprovação" com etapa para o papel certo
  - [ ] Inventário atualizado: B1-279, B1-280, B4-723 → resolvido (E132, E138)
  - [ ] CP-R3 completo
- **Evidência a anexar:** run da migration e teste.
- **Rollback:** RB-R3
- **Se travar:** ST.

### E139 — Solicitações importadas paradas: medir a fila e dar o destino que o dono escolher
- **Rastreio:** PEN-14
- **Onda / ordem:** Onda 6 · depende de: E003, E132 · paralelo com: E149, E150
- **Objetivo de negócio:** a fila de aprovações mostra só o que é compra de verdade em andamento.
- **Tipo · Risco · Esforço · Aprovação humana:** config · R3 · P · sim
- **Decisão pendente:** D21
- **Contexto mínimo (da auditoria):** `docs/pendencias/auditoria-consolidada-2026-12-05.md`, item 3 (PEN-14): 287 solicitações `pendente`, 281 delas importadas em 24/11 como "Compra p/ pedido …"; última cotação e último pedido em 06/08.
- **Escopo — fazer:** medir a fila hoje (quantas, de quando, de que origem); com a decisão do dono: manter, arquivar ou cancelar as importadas — por rotina revisada, com lista dos ids guardada antes.
- **Escopo — NÃO fazer:** apagar solicitações; mudar status sem a lista de ids e a aprovação.
- **Arquivos/objetos esperados:** `execucao/E139.md` (lista de ids afetados); tabela `solicitacoes` (dado de produção)
- **Checklist de conclusão:**
  - [ ] 🔄 Contagem atual por status, origem e mês registrada
  - [ ] Aprovação humana registrada (quem/quando) com o destino escolhido
  - [ ] Lista dos ids e do status anterior guardada antes da mudança
  - [ ] Contagem depois confere com o esperado
  - [ ] Inventário atualizado: PEN-14 → resolvido (E139)
  - [ ] CP-R3 completo
- **Evidência a anexar:** consultas antes/depois.
- **Rollback:** RB-R3 (restaurar o status anterior pela lista guardada)
- **Se travar:** ST; sem resposta: só a medição é entregue.

### E140 — Devolução: escolher o pedido também na tela principal
- **Rastreio:** B3-378, B4-712
- **Onda / ordem:** Onda 6 · depende de: E002 · paralelo com: E132, E149
- **Objetivo de negócio:** toda devolução fica amarrada ao pedido que a originou.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `DevolucoesModals.tsx:33-67`: o modal grava `pedido_id` quando aberto pelo detalhe do pedido; pela tela de Devoluções não há seletor, e a devolução nasce sem pedido.
- **Escopo — fazer:** campo obrigatório de seleção de pedido (busca por número/fornecedor) no modal aberto pela tela de Devoluções.
- **Escopo — NÃO fazer:** alterar o efeito da devolução (E141/E142).
- **Arquivos/objetos esperados:** `src/pages/devolucoes/DevolucoesModals.tsx`, `src/pages/devolucoes/Devolucoes.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Ausência do seletor reconfirmada no HEAD
  - [ ] Teste: salvar sem pedido é bloqueado; com pedido, grava `pedido_id`
  - [ ] Inventário atualizado: B3-378, B4-712 → resolvido (E140)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E141 — Devolução: registrar o que ela deve fazer com estoque, pedido e pagamento
- **Rastreio:** B1-291
- **Onda / ordem:** Onda 6 · depende de: E005 · paralelo com: E134, E144
- **Objetivo de negócio:** fica escrito, pelo dono, o que uma devolução aprovada muda no resto do sistema.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · P · sim
- **Decisão pendente:** D22
- **Contexto mínimo (da auditoria):** B1-291: o erro ao gerar crédito já é tratado (`useDevolucoes.ts:217-242`); faltam decisões do dono: de qual localização sai a baixa de estoque (a devolução não guarda localização), e o que muda no pedido e no pagamento. O Anexo H mantém o item aberto por decisão.
- **Escopo — fazer:** levar ao dono as perguntas da auditoria com as opções e gravar as respostas em `execucao/DECISOES.md`, em formato de regra testável.
- **Escopo — NÃO fazer:** implementar; supor a localização de estoque.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/execucao/DECISOES.md`
- **Checklist de conclusão:**
  - [ ] Resposta de D22 registrada (quem/quando) para estoque, pedido e pagamento
  - [ ] Cada resposta escrita como regra "quando X, então Y" verificável
  - [ ] Resultado registrado + decisão de fluxo: E142 liberada ou `bloqueada (D22)`
  - [ ] CP-R0 completo
- **Evidência a anexar:** registro da resposta.
- **Rollback:** RB-R0
- **Se travar:** ST.

### E142 — Devolução: aplicar o efeito decidido
- **Rastreio:** B1-291
- **Onda / ordem:** Onda 6 · depende de: E141, E140 · paralelo com: E136, E145
- **Objetivo de negócio:** devolução aprovada baixa estoque e ajusta pedido e pagamento do jeito que o dono definiu, sem lançamento manual.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R3 · G · sim
- **Decisão pendente:** D22
- **Contexto mínimo (da auditoria):** ver E141; hoje a devolução gera só o crédito do fornecedor.
- **Escopo — fazer:** implementar as regras gravadas em E141; se exigir coluna nova (ex.: localização na devolução), migration com reversão; operação em uma única transação no banco.
- **Escopo — NÃO fazer:** regra que o dono não escreveu; reprocessar devoluções antigas.
- **Arquivos/objetos esperados:** `src/hooks/useDevolucoes.ts`; se necessário `supabase/migrations/<novo>_devolucao_efeitos.sql` + reversão
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes de qualquer migration
  - [ ] 1 teste por regra de E141 (estoque, pedido, pagamento) passando
  - [ ] Falha no meio não deixa efeito parcial (teste de erro)
  - [ ] Inventário atualizado: B1-291 → resolvido (E141, E142)
  - [ ] CP-R3 completo
- **Evidência a anexar:** testes e, se houver, run da migration.
- **Rollback:** RB-R3
- **Se travar:** ST.

### E143 — Botão "Autorizar redespacho": dizer o que ele realmente faz
- **Rastreio:** B3-576
- **Onda / ordem:** Onda 6 · depende de: E141 · paralelo com: E137, E146
- **Objetivo de negócio:** o comprador não aperta "redespacho" esperando reenvio e abre, sem saber, uma devolução.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · sim
- **Decisão pendente:** D22
- **Contexto mínimo (da auditoria):** `PedidoDetailsDialog.tsx:557-566`: o botão abre o modal de Devolução/Troca; não existe "redespacho" como conceito no sistema, e a auditoria pede confirmar com o dono se isso atende.
- **Escopo — fazer:** D22 = (A) renomear o botão para "Devolução / troca" (recomendação); (B) reexpedição de verdade: fora deste plano, vira projeto próprio.
- **Escopo — NÃO fazer:** criar fluxo de reexpedição.
- **Arquivos/objetos esperados:** `src/pages/pedidos/PedidoDetailsDialog.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Reconfirmado no HEAD
  - [ ] Resposta de D22 registrada (quem/quando)
  - [ ] Rótulo do botão = ação executada (captura)
  - [ ] Inventário atualizado: B3-576 → resolvido (E143)
  - [ ] CP-R1 completo
- **Evidência a anexar:** captura.
- **Rollback:** RB-R1
- **Se travar:** ST; sem resposta: aplicar (A).

### E144 — Pagamento com crédito do fornecedor: tudo ou nada
- **Rastreio:** B1-298
- **Onda / ordem:** Onda 6 · depende de: E003 · paralelo com: E134, E141
- **Objetivo de negócio:** não existe pagamento "abatido" com o crédito consumido e o pagamento sem atualizar (ou o contrário).
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · M · sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B1-298: pagamento parcial e abatimento por crédito foram liberados; resta a meia-transação: em `PagamentoDetailModal.tsx:168-172` o `UPDATE` de pagamentos não confere se alterou linha (falta `.select('id')` e o estorno do crédito quando 0 linhas), ao contrário de `usePagamentos.ts:196`.
- **Escopo — fazer:** (1) na tela, tratar 0 linhas como erro com estorno, como o hook já faz; (2) mover consumo do crédito + atualização do pagamento para uma função única no banco (migration com reversão), chamada pelos dois pontos.
- **Escopo — NÃO fazer:** mudar as transições de status de pagamento.
- **Arquivos/objetos esperados:** `src/components/pagamentos/PagamentoDetailModal.tsx`, `src/hooks/usePagamentos.ts` ⚠ confirmar caminho na execução, `supabase/migrations/<novo>_rpc_abater_credito_pagamento.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Trecho reconfirmado no HEAD
  - [ ] Aprovação humana registrada (quem/quando) antes da migration
  - [ ] Teste: falha na atualização do pagamento → crédito intacto; sucesso → os dois mudam
  - [ ] Inventário atualizado: B1-298 → resolvido (E144)
  - [ ] CP-R3 completo
- **Evidência a anexar:** teste e run da migration.
- **Rollback:** RB-R3
- **Se travar:** ST; se a aprovação da migration demorar, entregar só a parte (1) em PR própria e manter o ID parcial.

### E145 — Orçamento: lançamentos que mexem no saldo do centro de custo
- **Rastreio:** B4-731
- **Onda / ordem:** Onda 6 · depende de: E005, E003 · paralelo com: E136, E142
- **Objetivo de negócio:** o saldo do centro de custo cai quando a compra é aprovada, em vez de ficar parado no valor inicial.
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · G · sim
- **Decisão pendente:** D23
- **Contexto mínimo (da auditoria):** B4-731: nenhum ponto do código gravava em `budget_transactions` (0 linhas) e os saldos de `cost_centers` não mudavam; o Anexo H lista o item como pendente por decisão. Em 25/12 existe `ExtratoCentroCustoDialog.tsx` lendo `budget_transactions` e comentário citando gatilho que alimenta a tabela: reconfirmar o que já grava.
- **Escopo — fazer:** medir o estado atual (há gatilho? há linhas?); com D23: em que momento o orçamento é comprometido e consumido (aprovação, pedido, pagamento) e implementar a gravação nesse(s) ponto(s) por gatilho/função com reversão.
- **Escopo — NÃO fazer:** recalcular saldos históricos sem aprovação; bloquear compra por falta de saldo sem o dono pedir.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_budget_transactions_lancamentos.sql` + reversão; tabelas `budget_transactions`, `cost_centers`
- **Checklist de conclusão:**
  - [ ] 🔄 Contagem de `budget_transactions` e lista de gatilhos que escrevem nela registradas
  - [ ] Resposta de D23 e aprovação humana registradas (quem/quando)
  - [ ] Teste: aprovar compra de valor V em centro de custo com saldo S → 1 lançamento e saldo S − V
  - [ ] Inventário atualizado: B4-731 → resolvido (E145)
  - [ ] CP-R3 completo
- **Evidência a anexar:** consultas e teste.
- **Rollback:** RB-R3
- **Se travar:** ST; sem resposta em D23: entregar só a medição.

### E146 — Excluir pedido e checklist de recebimento: provar a guarda e registrar o que não é usado
- **Rastreio:** B1-297, B4-732
- **Onda / ordem:** Onda 6 · depende de: E070 · paralelo com: E137, E143
- **Objetivo de negócio:** pedido em andamento não pode ser apagado nem por quem chama o banco direto.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B1-297: a tela só exclui pedido `pendente`/`cancelado`, mas faltava a guarda no banco; no HEAD de 25/12 existem as migrations `20261201210100` e `20261205040000` (esta na fila de E069/E070). B4-732: `receiving_checklists` segue sem nenhum fluxo que grave (só leituras antes de excluir pedido); o recebimento vive em `pedidoComplementar.ts`.
- **Escopo — fazer:** conferir em produção se o gatilho de guarda existe e recusa exclusão fora dos 2 status; registrar `receiving_checklists` como tabela sem uso no caderno de pendências (ligar × remover: recomendação = manter vazia e documentada; remover é R3 e depende do dono).
- **Escopo — NÃO fazer:** criar fluxo de checklist; apagar a tabela.
- **Arquivos/objetos esperados:** `execucao/E146.md`; gatilhos de `public.pedidos` (leitura)
- **Checklist de conclusão:**
  - [ ] 🔄 Gatilho de guarda presente e habilitado em produção (consulta) — ou apontado como pendente de E070
  - [ ] Contagem de `receiving_checklists` registrada
  - [ ] Resultado registrado + decisão de fluxo: guarda ausente → volta para E070; tabela sem uso → anotada em E196
  - [ ] Inventário atualizado: B1-297, B4-732 → resolvido (E146)
  - [ ] CP-L completo
- **Evidência a anexar:** consultas.
- **Rollback:** RB-L
- **Se travar:** ST.

### E147 — Vínculo usuário × organização sem uso: ligar ou remover
- **Rastreio:** B4-735
- **Onda / ordem:** Onda 6 · depende de: E005 · paralelo com: E138, E148
- **Objetivo de negócio:** some a dúvida sobre qual tabela diz a que empresa o usuário pertence.
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · P · sim
- **Decisão pendente:** D24
- **Contexto mínimo (da auditoria):** B4-735: `user_organizations` tem 0 linhas e nenhum código lê ou grava nela (confirmado no HEAD de 25/12); a empresa do usuário vem de outro lugar.
- **Escopo — fazer:** D24 = (A) remover a tabela por migration com reversão (recomendação, se nada depender dela); (B) adotá-la: fora deste plano (muda a arquitetura de multiempresa).
- **Escopo — NÃO fazer:** migrar o modelo de multiempresa.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_remove_user_organizations.sql`, `supabase/rollbacks/<novo>_revert.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 0 linhas e 0 dependências (policies, funções, chaves) confirmadas em produção
  - [ ] Resposta de D24 e aprovação humana registradas (quem/quando)
  - [ ] Após o apply: tabela ausente e `types.ts` sincronizado pelo workflow
  - [ ] Inventário atualizado: B4-735 → resolvido (E147) ou `encerrado por decisão`
  - [ ] CP-R3 completo
- **Evidência a anexar:** consultas e run da migration.
- **Rollback:** RB-R3
- **Se travar:** ST; sem resposta em D24: manter a tabela e registrar como "sem uso".

### E148 — Telas que ainda leem produto do cadastro local passam a ler do PIM
- **Rastreio:** B5-938
- **Onda / ordem:** Onda 6 · depende de: E045, E058 · paralelo com: E138, E147
- **Objetivo de negócio:** todas as telas mostram o mesmo produto, vindo da fonte única (PIM), sem cadastro paralelo.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R2 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B5-938 (plano "só compras, catálogo no Promo Gifts", Anexo A): histórico, recompra e catálogo SPOT já migraram; a auditoria lista como restantes o comparador de preços / `SupplierEcosystemSection`, o `NovaSolicitacaoModal` e a remoção de `/catalogo-produtos`. O caderno de pendências (12/12) registra que `produtos` ficou como espelho de leitura.
- **Escopo — fazer:** listar no HEAD as telas que ainda consultam `produtos` local para escolha/exibição; migrar para `useCatalogoPim`; tratar a rota `/catalogo-produtos` conforme o plano de origem (redirecionar ou remover, registrando qual).
- **Escopo — NÃO fazer:** escrever no PIM; apagar a tabela espelho.
- **Arquivos/objetos esperados:** `src/components/**/NovaSolicitacaoModal.tsx` ⚠ confirmar caminho na execução, `src/components/compras/SupplierEcosystemSection.tsx`, `src/routes/AppRoutes.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lista "tela × fonte de produto" no HEAD registrada
  - [ ] Nenhuma tela da lista consulta `from('produtos')` para seleção (grep registrado, exceto o espelho de leitura documentado)
  - [ ] Nova solicitação criada com produto do PIM em produção (conta de QA) — ou marcada "não verificado em produção" com o motivo
  - [ ] Inventário atualizado: B5-938 → resolvido (E148)
  - [ ] CP-R2 completo
- **Evidência a anexar:** grep e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E149 — Status de solicitação validado por uma lista única
- **Rastreio:** B3-536, B4-851
- **Onda / ordem:** Onda 6 · depende de: E051 · paralelo com: E132, E140
- **Objetivo de negócio:** a tela não manda para o banco um status que não existe.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `SolicitacaoStatusSchema` (`solicitacao.schemas.ts:3`) só é usado no próprio teste; `updateStatus`/`bulkUpdateStatus` não validam com ele (confirmado no HEAD de 25/12).
- **Escopo — fazer:** validar o status com o schema nas 2 funções antes de gravar; conferir que a lista do schema é igual à aceita pelo banco.
- **Escopo — NÃO fazer:** mudar a lista de status.
- **Arquivos/objetos esperados:** `src/features/solicitacoes/hooks/useSolicitacoes.ts`, `src/features/solicitacoes/schemas/solicitacao.schemas.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Reconfirmado no HEAD
  - [ ] Teste: status inválido é recusado antes da chamada ao banco
  - [ ] Lista do schema = lista do banco (consulta registrada)
  - [ ] Inventário atualizado: B3-536, B4-851 → resolvido (E149)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e consulta.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E150 — Conectores de ERP: filtro de empresa explícito e prova do isolamento
- **Rastreio:** B3-358
- **Onda / ordem:** Onda 6 · depende de: E003 · paralelo com: E139, E149
- **Objetivo de negócio:** a tela de conexões de ERP só traz as conexões da empresa do usuário, com duas travas em vez de uma.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `ERPConnections.tsx:83-102`: as consultas a `erp_connections` e `erp_sync_log` fazem `select('*')` sem filtro de empresa; o isolamento depende só das regras do banco, não conferidas na auditoria (sem filtro no HEAD de 25/12).
- **Escopo — fazer:** acrescentar o filtro de empresa nas 2 consultas; conferir em produção que as policies das 2 tabelas filtram por empresa.
- **Escopo — NÃO fazer:** alterar policies (se estiverem frouxas, parar: R3 e achado).
- **Arquivos/objetos esperados:** `src/pages/admin/ERPConnections.tsx`; policies de `erp_connections` e `erp_sync_log` (leitura)
- **Checklist de conclusão:**
  - [ ] 🔄 Consultas sem filtro reconfirmadas no HEAD
  - [ ] Texto das policies das 2 tabelas registrado com veredito
  - [ ] Teste: a consulta é montada com o filtro de empresa
  - [ ] Inventário atualizado: B3-358 → resolvido (E150)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e consulta das policies.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E151 — Verificação da Onda 6
- **Rastreio:** estrutural (§6, verificação de onda); cobre os IDs de E132–E150
- **Onda / ordem:** Onda 6 · depende de: E132, E133, E134, E135, E136, E137, E138, E139, E140, E141, E142, E143, E144, E145, E146, E147, E148, E149, E150 · paralelo com: nenhuma
- **Objetivo de negócio:** prova de que uma compra percorre o caminho novo de ponta a ponta sem travar.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** os itens de alçada, devolução, pagamento e orçamento do Anexo B (seções 2 e 4) e do caderno de pendências foram distribuídos em E132–E150.
- **Escopo — fazer:** rodar o teste de ponta a ponta de E117 (se existir) e uma compra de teste por faixa; conferir que nenhuma solicitação ficou sem aprovador; conferir CSV e matriz.
- **Escopo — NÃO fazer:** corrigir pendência (volta para a etapa de origem).
- **Arquivos/objetos esperados:** `execucao/E151.md`
- **Checklist de conclusão:**
  - [ ] Consulta: 0 solicitações "em aprovação" sem etapa pendente com aprovador
  - [ ] Cada etapa da onda está `concluída`, `bloqueada (Dxx)` ou `encerrada por decisão` no CSV
  - [ ] Resultado registrado + decisão de fluxo: lista do que segue aberto e por quê
  - [ ] CP-L completo
- **Evidência a anexar:** consultas e resultado do teste.
- **Rollback:** RB-L
- **Se travar:** ST.
