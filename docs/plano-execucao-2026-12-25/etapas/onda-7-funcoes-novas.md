# Onda 7 — Funções planejadas e não iniciadas (E152 a E171)

> Parte do [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Códigos `CP-*`, `RB-*` e `ST` estão nas Regras globais (seção 4 do plano).

**Objetivo de negócio:** entregar (ou encerrar de vez, por decisão) o que foi planejado e não começou: pedido na SPOT pela API, PunchOut, portal do fornecedor, resultados de IA guardados e contrato em PDF.
**Depende de:** Ondas 5 e 6 e das decisões D25–D28. **Paralelismo:** SPOT é uma fila com ramos (E152→E153→E155; E152→E154; E152→E156→E157→E158→E159; E157→E160; E157→E161→E163; E162→E163); PunchOut, portal, IA e PDF são independentes. **Fecha com:** E171.
**Regra da onda:** tudo aqui é esforço grande e depende de escolha do dono; sem a decisão, a etapa não começa e o item fica `bloqueado (Dxx)`.

### E152 — SPOT: registrar a decisão e as pré-condições do pedido pela API
- **Rastreio:** B5-993, B5-1003, B5-1006
- **Onda / ordem:** Onda 7 · depende de: E005 · paralelo com: E165, E166
- **Objetivo de negócio:** o dono decide se vale concluir o pedido SPOT feito de dentro do sistema e em que condições.
- **Tipo · Risco · Esforço · Aprovação humana:** docs · R0 · P · sim
- **Decisão pendente:** D25
- **Contexto mínimo (da auditoria):** plano SPOT/Stricker (seção B.5): o primeiro pedido real depende de autorização do dono e das etapas 4.2/4.3 (B5-993); a tela `/catalogo-spot` continua no menu, lendo do PIM, e o plano pedia removê-la (B5-1003); a decisão recomendada de a extensão do navegador alimentar a sessão não foi executada (B5-1006). O Anexo H lista "credencial SPOT" como pendente por decisão; a sincronização de pedidos roda e devolveu 0 pedidos.
- **Escopo — fazer:** gravar em `execucao/DECISOES.md`: seguir ou não com o pedido pela API; manter ou remover a tela de catálogo SPOT; quem mantém a extensão do navegador; quem autoriza o primeiro pedido real.
- **Escopo — NÃO fazer:** qualquer mudança de código; pedido de teste.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/execucao/DECISOES.md`
- **Checklist de conclusão:**
  - [ ] Resposta de D25 registrada (quem/quando) com os 4 pontos
  - [ ] Resultado registrado + decisão de fluxo: E153–E164 liberadas, ou `encerrada por decisão`, uma a uma
  - [ ] Inventário atualizado: B5-1003 → resolvido (E152) com a opção escolhida; B5-993 e B5-1006 seguem até E157 e E154
  - [ ] CP-R0 completo
- **Evidência a anexar:** registro da resposta.
- **Rollback:** RB-R0
- **Se travar:** ST; sem resposta: E153–E164 ficam `bloqueada (D25)`.

### E153 — SPOT: retirar o login automático com usuário e senha
- **Rastreio:** B5-977, B5-978
- **Onda / ordem:** Onda 7 · depende de: E152 · paralelo com: E154, E156
- **Objetivo de negócio:** acaba o risco de a conta da empresa na SPOT ser bloqueada por um robô entrando com senha a partir de servidor fora do Brasil.
- **Tipo · Risco · Esforço · Aprovação humana:** edge · R2 · P · sim
- **Decisão pendente:** D25
- **Contexto mínimo (da auditoria):** `spot-proxy/index.ts`: `loginToSpot` segue existindo e é chamado como recurso (`:147,150-156,276,880-881`), lendo usuário e senha de variável de ambiente (B5-977, B5-978). Presente no HEAD de 25/12.
- **Escopo — fazer:** remover `loginToSpot` e a ação `login`; sem sessão válida, a função responde 409 e a tela explica como renovar a sessão.
- **Escopo — NÃO fazer:** apagar os secrets (fica para o dono, depois de E154 funcionar); mexer nas ações de pedidos/financeiro/estoque.
- **Arquivos/objetos esperados:** `supabase/functions/spot-proxy/index.ts`; tela do catálogo/painel SPOT (mensagem de sessão)
- **Checklist de conclusão:**
  - [ ] 🔄 Ocorrências de `loginToSpot` reconfirmadas no HEAD
  - [ ] Resposta de D25 registrada (quem/quando) — até E154, as ações que dependem de sessão respondem 409
  - [ ] `git grep -n "loginToSpot\|SPOT_PASSWORD" supabase/functions` devolve 0
  - [ ] Teste Deno: sem sessão → 409 com mensagem clara
  - [ ] Inventário atualizado: B5-977, B5-978 → resolvido (E153)
  - [ ] CP-R2 completo
- **Evidência a anexar:** grep, teste e resposta real da função.
- **Rollback:** RB-R2
- **Se travar:** ST.

### E154 — SPOT: receber a sessão enviada pela extensão do navegador
- **Rastreio:** B5-997, B5-1006
- **Onda / ordem:** Onda 7 · depende de: E152 · paralelo com: E153, E156
- **Objetivo de negócio:** a sessão da SPOT usada pelo sistema é a do próprio comprador, renovada sem robô.
- **Tipo · Risco · Esforço · Aprovação humana:** edge · R3 · M · sim
- **Decisão pendente:** D25
- **Contexto mínimo (da auditoria):** não existe função `spot-session-ingest` (B5-997, confirmado no HEAD de 25/12); o plano pede a função, a versão 1.1 da extensão e um teste de IP de saída no Brasil (B5-1006).
- **Escopo — fazer:** função que recebe a sessão da extensão, autenticada por segredo próprio, validando formato e validade e gravando onde o `spot-proxy` já lê; teste Deno sem rede. A extensão em si é mantida fora deste repositório: registrar o que ela precisa enviar.
- **Escopo — NÃO fazer:** guardar a sessão em log; aceitar chamada sem o segredo; alterar a extensão.
- **Arquivos/objetos esperados:** `supabase/functions/spot-session-ingest/index.ts` (novo), `supabase/config.toml` (entrada da função), secret novo da função
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) para o secret e o deploy
  - [ ] Teste Deno: sem segredo → 401; sessão malformada → 400; válida → gravada
  - [ ] Após o deploy: 1 envio real pela extensão renova a sessão e `spot-proxy` volta a responder 200 (ou "aguardando a extensão v1.1", com o responsável nomeado)
  - [ ] Inventário atualizado: B5-997, B5-1006 → resolvido (E154)
  - [ ] CP-R3 completo
- **Evidência a anexar:** teste e respostas reais (sem conteúdo de sessão).
- **Rollback:** RB-R2 (remover a função e o secret)
- **Se travar:** ST.

### E155 — SPOT: limpar ações sem uso, ligar o botão de sincronizar e corrigir os textos
- **Rastreio:** B3-394, B3-398, B3-399, B3-400, B4-725, B5-1004
- **Onda / ordem:** Onda 7 · depende de: E153 · paralelo com: E162
- **Objetivo de negócio:** a área SPOT do sistema mostra só o que funciona e diz a verdade sobre de onde vêm os dados.
- **Tipo · Risco · Esforço · Aprovação humana:** edge · R2 · M · sim
- **Decisão pendente:** D25
- **Contexto mínimo (da auditoria):** `spot-proxy/index.ts:27-36,832-881` ainda tem as ações de busca, catálogo, carrinho, checkout e login (B5-1004) — presentes no HEAD de 25/12; 5 ações do hook `useSpotIntegration.ts` e `extractSpotProductId` sem consumidor (B3-400); `useTriggerSpotSync` existe e nenhum botão o chama (B3-394, B3-399); o texto da tela fala em "cache local / sincronização diária" (B3-398); `spot_customization_options` sem uso e falta confirmar que pedido fechado no portal vira linha em `spot_pedidos` (B4-725).
- **Escopo — fazer:** remover as 9 ações do plano (ficam pedidos, financeiro e estoque) e os 5 exports órfãos; botão "Sincronizar agora" no painel, respeitando a cota diária; texto atualizado; registrar `spot_customization_options` como sem uso.
- **Escopo — NÃO fazer:** remover a tela (segue a decisão de E152); apagar tabela.
- **Arquivos/objetos esperados:** `supabase/functions/spot-proxy/index.ts`, `src/hooks/useSpotIntegration.ts` ⚠ confirmar caminho na execução, `src/pages/catalogo-spot/SpotSyncPanel.tsx`, `src/pages/catalogo-spot/CatalogoSpot.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lista das ações da função e dos exports do hook no HEAD, com "tem consumidor?"
  - [ ] `git grep -nE "addToCart|removeFromCart|updateCartQty" supabase/functions/spot-proxy` devolve 0
  - [ ] Teste: botão dispara 1 sincronização e mostra a cota usada; cota esgotada → botão desabilitado
  - [ ] Inventário atualizado: os 6 IDs → resolvido (E155)
  - [ ] CP-R2 completo
- **Evidência a anexar:** grep, teste e captura do painel.
- **Rollback:** RB-R2
- **Se travar:** ST.

### E156 — SPOT: completar a estrutura de dados do pedido
- **Rastreio:** B5-990
- **Onda / ordem:** Onda 7 · depende de: E152 · paralelo com: E153, E154
- **Objetivo de negócio:** o pedido SPOT guardado no sistema tem número, origem e vínculo com o pedido interno, o que permite rastrear e conciliar.
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · M · sim
- **Decisão pendente:** D25
- **Contexto mínimo (da auditoria):** B5-990: `spot_pedidos` tinha 18 colunas, sem `order_stamp`, `order_number`, `origem`, `pedido_id` e `raw_response`; faltam as tabelas específicas do item 3.4 do plano SPOT.
- **Escopo — fazer:** conferir a estrutura atual em produção; migration aditiva (colunas/tabelas novas, sem alterar as existentes) com RLS por empresa e reversão.
- **Escopo — NÃO fazer:** apagar ou renomear coluna existente; preencher dados antigos (E164).
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_spot_pedidos_schema_completo.sql`, `supabase/rollbacks/<novo>_revert.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Colunas atuais de `spot_pedidos` em produção registradas
  - [ ] Aprovação humana registrada (quem/quando) antes de aplicar
  - [ ] Após o apply: colunas novas presentes, RLS ativa nas tabelas novas e `types.ts` sincronizado
  - [ ] Inventário atualizado: B5-990 → resolvido (E156)
  - [ ] CP-R3 completo
- **Evidência a anexar:** estrutura antes/depois e run da migration.
- **Rollback:** RB-R3
- **Se travar:** ST.

### E157 — SPOT: pedido validado antes de sair, homologação obrigatória e sem envio em dobro
- **Rastreio:** B3-636, B5-991, B5-992
- **Onda / ordem:** Onda 7 · depende de: E156 · paralelo com: E162
- **Objetivo de negócio:** nenhum pedido errado ou duplicado chega ao fornecedor por falha do sistema.
- **Tipo · Risco · Esforço · Aprovação humana:** edge · R2 · M · sim
- **Decisão pendente:** D25
- **Contexto mínimo (da auditoria):** `spot-api/index.ts:433-488` monta o pedido sem contrato tipado nem validação de SKU ativo, múltiplo, área e cores (B5-991); `:449-452` deixa o modo de teste a critério de quem chama, e o reenvio pela mesma referência interna não é bloqueado antes de chamar a SPOT (B5-992); `SpotProxyContract` está cadastrado em `_shared/contracts.ts:104,134` e não é usado (B3-636).
- **Escopo — fazer:** contrato tipado do pedido com as validações do plano e testes Deno sem rede; modo de teste forçado por variável de ambiente fora de produção; bloqueio de reenvio pela referência interna antes da chamada; ligar ou remover `SpotProxyContract`.
- **Escopo — NÃO fazer:** enviar pedido real; mudar preços ou regras comerciais.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/spot_order_contract.ts` (novo), `supabase/functions/spot-api/index.ts`, `supabase/functions/_shared/contracts.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 3 pontos reconfirmados no HEAD
  - [ ] Testes Deno: SKU inativo, quantidade fora do múltiplo e referência repetida são recusados antes da chamada externa
  - [ ] 1 pedido em modo de teste aceito pela SPOT (resposta registrada, sem dados sensíveis)
  - [ ] Primeiro pedido real: autorização do dono registrada (quem/quando) ou marcado "aguardando o dono" (fecha B5-993)
  - [ ] Inventário atualizado: B3-636, B5-991, B5-992 → resolvido (E157); B5-993 → resolvido (E152, E157)
  - [ ] CP-R2 completo
- **Evidência a anexar:** testes e resposta do pedido de teste.
- **Rollback:** RB-R2
- **Se travar:** ST.

### E158 — SPOT: detalhe, rastreio e cancelamento do pedido
- **Rastreio:** B5-995
- **Onda / ordem:** Onda 7 · depende de: E157 · paralelo com: E160
- **Objetivo de negócio:** o comprador acompanha e cancela o pedido SPOT sem abrir o portal do fornecedor.
- **Tipo · Risco · Esforço · Aprovação humana:** edge · R2 · G · sim
- **Decisão pendente:** D25
- **Contexto mínimo (da auditoria):** B5-995: a sincronização já grava status e rastreio a partir da lista de pedidos, mas o detalhe (`OrderDetailsV1`) nunca é chamado, não há cancelamento (`CancelOrderV1`) com confirmação nem os 2 alertas previstos.
- **Escopo — fazer:** consulta de detalhe para pedidos abertos; cancelamento com confirmação na tela e registro do resultado; os 2 alertas do plano.
- **Escopo — NÃO fazer:** cancelar pedido real como teste sem o dono indicar qual.
- **Arquivos/objetos esperados:** `supabase/functions/spot-api/index.ts`, tela de detalhe do pedido SPOT ⚠ confirmar caminho na execução
- **Checklist de conclusão:**
  - [ ] 🔄 Ausência das 2 chamadas reconfirmada no HEAD
  - [ ] Testes Deno das 2 ações com respostas simuladas (sucesso e erro)
  - [ ] Teste de tela: cancelar exige confirmação; recusar a confirmação não chama a função
  - [ ] Inventário atualizado: B5-995 → resolvido (E158)
  - [ ] CP-R2 completo (verificação em produção em modo de teste, ou "não verificado em produção" com o motivo)
- **Evidência a anexar:** testes e captura.
- **Rollback:** RB-R2
- **Se travar:** ST.

### E159 — SPOT: enviar a arte depois e aprovar maquetes
- **Rastreio:** B5-994
- **Onda / ordem:** Onda 7 · depende de: E157, E158 · paralelo com: E160
- **Objetivo de negócio:** a aprovação da arte de gravação acontece dentro do sistema, com fila do que está esperando.
- **Tipo · Risco · Esforço · Aprovação humana:** edge · R3 · G · sim
- **Decisão pendente:** D25
- **Contexto mínimo (da auditoria):** B5-994: nenhuma ocorrência das ações de ordem de serviço e de maquetes (`ServiceOrderV1`, `ApprovalMockups`, `ApproveMockup`, `NotApproveMockup`); o plano pede as 3 ações, a fila "Maquetes SPOT" e uma rotina a cada 30 minutos.
- **Escopo — fazer:** as 3 ações na função `spot-api`; tela/fila de maquetes; rotina agendada por migration (aprovação) dentro da cota da API.
- **Escopo — NÃO fazer:** aprovar maquete automaticamente.
- **Arquivos/objetos esperados:** `supabase/functions/spot-api/index.ts`, tela de maquetes (nova), `supabase/migrations/<novo>_cron_spot_maquetes.sql`
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) antes da rotina agendada
  - [ ] Testes Deno das 3 ações com respostas simuladas
  - [ ] Fila mostra maquetes pendentes de 1 pedido de teste; aprovar/reprovar exige clique do usuário
  - [ ] Inventário atualizado: B5-994 → resolvido (E159)
  - [ ] CP-R3 completo
- **Evidência a anexar:** testes, captura e execução da rotina.
- **Rollback:** RB-R3 (`cron.unschedule` + revert)
- **Se travar:** ST.

### E160 — SPOT: nota fiscal e fatura anexadas ao pedido
- **Rastreio:** B5-998
- **Onda / ordem:** Onda 7 · depende de: E157 · paralelo com: E158, E159
- **Objetivo de negócio:** a nota e o boleto da SPOT ficam junto do pedido, com aviso de vencimento.
- **Tipo · Risco · Esforço · Aprovação humana:** edge · R2 · M · sim
- **Decisão pendente:** D25
- **Contexto mínimo (da auditoria):** B5-998: o `spot-proxy` tem a ação `financial`, mas sem casar pelo número do pedido, sem baixar o PDF para o armazenamento e sem alerta de fatura vencida.
- **Escopo — fazer:** casar documento × pedido pelo número; guardar o PDF em bucket privado existente; alerta de vencida pelo caminho de alertas existente.
- **Escopo — NÃO fazer:** criar bucket público; lançar pagamento automaticamente.
- **Arquivos/objetos esperados:** `supabase/functions/spot-proxy/index.ts`, bucket `fiscal-documents` (uso), tela do pedido
- **Checklist de conclusão:**
  - [ ] 🔄 Estado da ação `financial` reconfirmado no HEAD
  - [ ] Teste Deno: documento com número conhecido é ligado ao pedido certo; sem correspondência fica "não casado"
  - [ ] PDF de 1 documento real acessível só por usuário da empresa (link assinado)
  - [ ] Inventário atualizado: B5-998 → resolvido (E160)
  - [ ] CP-R2 completo
- **Evidência a anexar:** teste e captura.
- **Rollback:** RB-R2
- **Se travar:** ST.

### E161 — SPOT: trazer para o sistema os pedidos feitos direto no portal
- **Rastreio:** B5-999
- **Onda / ordem:** Onda 7 · depende de: E156, E157 · paralelo com: E164
- **Objetivo de negócio:** pedido feito por fora não fica invisível para o financeiro e para o acompanhamento.
- **Tipo · Risco · Esforço · Aprovação humana:** edge · R2 · M · sim
- **Decisão pendente:** D25
- **Contexto mínimo (da auditoria):** B5-999: não há marcação de origem "portal" nem rotina de importação com eliminação de duplicados pelo número; a coluna `origem` entra em E156.
- **Escopo — fazer:** rotina (na sincronização existente) que cria o registro com origem "portal" quando o número não existe, sem duplicar.
- **Escopo — NÃO fazer:** criar pedido interno de compra automaticamente sem regra do dono.
- **Arquivos/objetos esperados:** `supabase/functions/spot-api/index.ts`
- **Checklist de conclusão:**
  - [ ] Teste Deno: 2 execuções com a mesma lista → 0 duplicados; pedido novo do portal → 1 linha com origem "portal"
  - [ ] Após o deploy: contagem por origem em `spot_pedidos` registrada
  - [ ] Inventário atualizado: B5-999 → resolvido (E161)
  - [ ] CP-R2 completo
- **Evidência a anexar:** teste e consulta.
- **Rollback:** RB-R2
- **Se travar:** ST.

### E162 — SPOT: cotação com gravação (técnica, local, cores, prazo) vinda do PIM
- **Rastreio:** B5-984, B5-985, B5-986, B5-987, B5-989
- **Onda / ordem:** Onda 7 · depende de: E152 · paralelo com: E155, E157
- **Objetivo de negócio:** o comprador monta o preço de um brinde gravado com técnica, local e prazo corretos, sem planilha paralela.
- **Tipo · Risco · Esforço · Aprovação humana:** edge · R2 · G · sim
- **Decisão pendente:** D25
- **Contexto mínimo (da auditoria):** `useCatalogoPim.ts` lê `v_compras_catalogo` e `v_compras_precos_faixa`, mas não declara todas as colunas do plano e falta confirmar no PIM as 5 faixas reais (B5-984, B5-985); a view `v_compras_personalizacao` não existe nem está na lista de tabelas liberadas da ponte (`external-bridge-allowlist.ts:21-25`) (B5-986, B5-987); não existe `buscarPersonalizacoes` nem a tela de técnica → local → cores/área → preço + prazo (B5-989). Confirmado no HEAD de 25/12.
- **Escopo — fazer:** conferir no PIM (somente leitura) o que as views já entregam; liberar a view de personalização na ponte com teste de recusa para tabela não listada; tipar os retornos; `buscarPersonalizacoes` e a tela de cotação com gravação.
- **Escopo — NÃO fazer:** criar ou alterar view no PIM por aqui (é outro repositório: registrar o pedido ao responsável); copiar catálogo para este banco.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/external-bridge-allowlist.ts`, `src/hooks/useCatalogoPim.ts`, tela de cotação SPOT (nova)
- **Checklist de conclusão:**
  - [ ] 🔄 Colunas reais das 2 views e existência da 3ª no PIM registradas (consulta somente leitura)
  - [ ] Teste Deno: view liberada responde; tabela fora da lista → 403/400
  - [ ] Teste de tela: técnica + local + cores → preço e prazo exibidos; sem dado → "sob consulta"
  - [ ] Inventário atualizado: os 5 IDs → resolvido (E162), ou `aguardando PIM` com o responsável nomeado
  - [ ] CP-R2 completo
- **Evidência a anexar:** consultas, testes e captura.
- **Rollback:** RB-R2
- **Se travar:** ST; sem a view no PIM, entregar a parte de tipos/allowlist e manter B5-986 e B5-989 abertos.

### E163 — SPOT: conferir o estoque na hora de emitir o pedido
- **Rastreio:** B5-1000
- **Onda / ordem:** Onda 7 · depende de: E157, E161, E162 · paralelo com: E164
- **Objetivo de negócio:** não se emite pedido de item que acabou de zerar no fornecedor.
- **Tipo · Risco · Esforço · Aprovação humana:** edge · R2 · M · sim
- **Decisão pendente:** D25
- **Contexto mínimo (da auditoria):** B5-1000: existe uma checagem de estoque antiga no `spot-proxy` (`handleStockCheck`), não ligada ao passo de emissão nem ao registro do que foi conferido. O Anexo G classifica a consulta de armazéns direto na SPOT como obsoleta: o estoque de catálogo vem do PIM.
- **Escopo — fazer:** no passo de emissão, ler o estoque da view do PIM, bloquear ou avisar conforme a regra do plano e gravar no pedido o que foi visto (quantidade e hora).
- **Escopo — NÃO fazer:** consultar armazéns direto na SPOT para catálogo.
- **Arquivos/objetos esperados:** `supabase/functions/spot-api/index.ts`, `src/hooks/useCatalogoPim.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Onde a emissão confere estoque hoje (arquivo:linha) registrado
  - [ ] Teste Deno: item sem estoque → emissão recusada com mensagem; com estoque → segue e grava a conferência
  - [ ] Inventário atualizado: B5-1000 → resolvido (E163)
  - [ ] CP-R2 completo
- **Evidência a anexar:** teste.
- **Rollback:** RB-R2
- **Se travar:** ST.

### E164 — SPOT: conciliar códigos de produto e preencher a referência do PIM nos registros antigos
- **Rastreio:** B5-1001, B5-1002
- **Onda / ordem:** Onda 7 · depende de: E156 · paralelo com: E161, E163
- **Objetivo de negócio:** itens SPOT já comprados passam a apontar para o produto certo do PIM, o que destrava histórico e recompra.
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · M · sim
- **Decisão pendente:** D25
- **Contexto mínimo (da auditoria):** não existe script de conciliação de SKUs em `scripts/` (B5-1001); as colunas `pim_product_id`/`pim_variant_id` existem em `pedido_itens`, mas não se sabe quantos registros antigos de SPOT estão sem preenchimento (B5-1002).
- **Escopo — fazer:** script somente leitura que gera o relatório casados / só aqui / só no PIM; com aprovação, atualização dos registros casados sem ambiguidade, guardando a lista de ids e valores anteriores.
- **Escopo — NÃO fazer:** preencher casos ambíguos; apagar registro.
- **Arquivos/objetos esperados:** `scripts/spot/reconciliar-skus.mjs` (novo, nome a confirmar), `execucao/E164.md` (relatório); tabela `pedido_itens` (dado de produção)
- **Checklist de conclusão:**
  - [ ] 🔄 Contagem de itens SPOT com referência nula registrada
  - [ ] Relatório com os 3 grupos anexado
  - [ ] Aprovação humana registrada (quem/quando) antes da atualização em produção — alteração em massa de dado
  - [ ] Depois: contagem de nulos = só os ambíguos listados
  - [ ] Inventário atualizado: B5-1001, B5-1002 → resolvido (E164)
  - [ ] CP-R3 completo
- **Evidência a anexar:** relatório e consultas antes/depois.
- **Rollback:** RB-R3 (restaurar pelos valores anteriores guardados)
- **Se travar:** ST.

### E165 — PunchOut: conexão real com o catálogo do fornecedor ou nome honesto
- **Rastreio:** B3-359, B3-391, B3-570, B4-741, B4-748
- **Onda / ordem:** Onda 7 · depende de: E005 · paralelo com: E152, E166
- **Objetivo de negócio:** "Testar conexão" do catálogo externo testa de verdade — ou a tela deixa claro que só monta o endereço.
- **Tipo · Risco · Esforço · Aprovação humana:** edge · R2 · M · sim
- **Decisão pendente:** D26
- **Contexto mínimo (da auditoria):** `punchout-setup/index.ts:106-147`: o cXML é montado em memória (comentário "Simplified for MVP") e a função devolve `mock_redirect` ao navegador, sem enviar nada ao fornecedor; nenhum catálogo real cadastrado. `mock_redirect` segue no HEAD de 25/12 (`:151`).
- **Escopo — fazer:** D26 = (A) envio real do cXML ao endereço do fornecedor e tratamento da resposta, testado com um fornecedor indicado pelo dono; ou (B) renomear o campo e o botão para o que fazem e documentar a limitação.
- **Escopo — NÃO fazer:** cadastrar catálogo fictício em produção.
- **Arquivos/objetos esperados:** `supabase/functions/punchout-setup/index.ts`, `src/pages/admin/PunchOutCatalogs.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Trecho reconfirmado no HEAD
  - [ ] Resposta de D26 registrada (quem/quando)
  - [ ] `git grep -n mock_redirect supabase/functions src` devolve 0
  - [ ] Se (A): teste Deno com resposta simulada do fornecedor (sucesso e erro) e 1 teste real com o fornecedor indicado
  - [ ] Inventário atualizado: os 5 IDs → resolvido (E165)
  - [ ] CP-R2 completo
- **Evidência a anexar:** testes e resposta real (se A).
- **Rollback:** RB-R2
- **Se travar:** ST; sem resposta em D26: aplicar (B).

### E166 — Portal do fornecedor: papel de fornecedor e convite funcionando
- **Rastreio:** B2-329, B3-574, B4-740, B4-756
- **Onda / ordem:** Onda 7 · depende de: E005, E092 · paralelo com: E152, E165
- **Objetivo de negócio:** o fornecedor entra no portal por convite e vê só as cotações e pedidos dele.
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · G · sim
- **Decisão pendente:** D27
- **Contexto mínimo (da auditoria):** o convite por link foi ligado e depois desligado (`CONVITE_FORNECEDOR_HABILITADO = false`, `PortalFornecedor.tsx:38`; presente no HEAD de 25/12) porque não existe o papel de fornecedor nos papéis do sistema nem um vínculo controlado com a empresa fornecedora.
- **Escopo — fazer:** com D27 = ativar: papel de fornecedor (migration com reversão), regras de acesso que limitem o fornecedor aos próprios convites/pedidos, convite que cria o vínculo, lista real de convites de cotação na aba Sourcing (completa B3-413) e só então ligar a chave.
- **Escopo — NÃO fazer:** ligar a chave antes das regras de acesso testadas; dar a fornecedor acesso a qualquer tela interna.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_papel_fornecedor_e_rls.sql` + reversão, `src/pages/portal-fornecedor/PortalFornecedor.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Chave desligada e ausência do papel reconfirmadas
  - [ ] Resposta de D27 e aprovação humana registradas (quem/quando) antes da migration
  - [ ] Teste de isolamento: fornecedor A não lê convite/pedido do fornecedor B nem dados internos
  - [ ] Convite de teste → fornecedor entra e vê 1 convite de cotação
  - [ ] Inventário atualizado: B2-329, B3-574, B4-740, B4-756 → resolvido (E166); B3-413 → resolvido (E092, E166)
  - [ ] CP-R3 completo
- **Evidência a anexar:** testes de isolamento e gravação do fluxo.
- **Rollback:** RB-R3 (desligar a chave primeiro; depois a reversão da migration)
- **Se travar:** ST; D27 = não ativar: os 4 IDs ficam `encerrado por decisão` e o botão é removido.

### E167 — Previsão de demanda por IA: guardar o resultado
- **Rastreio:** B3-551
- **Onda / ordem:** Onda 7 · depende de: E003 · paralelo com: E168, E169, E170
- **Objetivo de negócio:** a previsão gerada pode ser consultada depois e comparada com o que aconteceu.
- **Tipo · Risco · Esforço · Aprovação humana:** edge · R2 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B3-551: `ai-demand-prediction/index.ts` não grava nada (sem insert/update); a chamada de IA e o aviso de "resposta de reserva" já estão corretos. Confirmado no HEAD de 25/12.
- **Escopo — fazer:** gravar cada previsão (entrada resumida, resultado, modelo, data, empresa) em tabela existente adequada (⚠ confirmar na execução qual; ex.: a de previsões de gasto, hoje vazia); a tela lista as previsões anteriores.
- **Escopo — NÃO fazer:** criar tabela nova (se não houver adequada, parar: R3); gravar resposta de reserva como se fosse da IA.
- **Arquivos/objetos esperados:** `supabase/functions/ai-demand-prediction/index.ts`, painel de previsão de demanda ⚠ confirmar caminho na execução
- **Checklist de conclusão:**
  - [ ] 🔄 Ausência de gravação reconfirmada no HEAD
  - [ ] Teste Deno: resposta da IA → 1 linha gravada; resposta de reserva → nenhuma linha (ou marcada como reserva)
  - [ ] Após o deploy: 1 previsão com a conta de QA aparece na lista
  - [ ] Inventário atualizado: B3-551 → resolvido (E167)
  - [ ] CP-R2 completo
- **Evidência a anexar:** teste e consulta.
- **Rollback:** RB-R2
- **Se travar:** ST.

### E168 — Negociação por IA: provar que roda e que o resultado fica guardado
- **Rastreio:** B3-552, B4-733
- **Onda / ordem:** Onda 7 · depende de: E030 · paralelo com: E167, E169
- **Objetivo de negócio:** certeza de que a análise de negociação funciona em produção e deixa registro.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R2 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B3-552: a função `ai-negotiation` não grava; quem grava é a tela (`NegociacaoIA.tsx:86,108`, em `negotiation_analyses`); B4-733: as tabelas de negociação e recompra tinham 0 linhas e a existência da chave do provedor de IA não foi verificada.
- **Escopo — fazer:** conferir o nome do secret do provedor (E003); rodar 1 análise com a conta de QA; conferir a linha gravada com o modelo real (após E030); se a tela falhar ao gravar, mostrar o erro.
- **Escopo — NÃO fazer:** mover a gravação para a função sem necessidade; rodar análises em lote (custo).
- **Arquivos/objetos esperados:** `src/pages/negociacao-ia/NegociacaoIA.tsx`; tabela `negotiation_analyses` (1 linha de QA)
- **Checklist de conclusão:**
  - [ ] 🔄 Secret do provedor presente (só o nome) e contagem atual das 2 tabelas registradas
  - [ ] 1 análise de QA gera 1 linha com modelo, data e empresa corretos (consulta)
  - [ ] Teste: erro ao gravar aparece para o usuário
  - [ ] Inventário atualizado: B3-552, B4-733 → resolvido (E168)
  - [ ] CP-R2 completo
- **Evidência a anexar:** consulta e captura.
- **Rollback:** RB-R1
- **Se travar:** ST; sem a chave do provedor, registrar e avisar o dono (provisionar é R3).

### E169 — Risco de fornecedor por IA: resposta validada antes de usar
- **Rastreio:** B3-657, B4-874
- **Onda / ordem:** Onda 7 · depende de: E002 · paralelo com: E167, E168, E170
- **Objetivo de negócio:** uma resposta malformada da IA não quebra a tela nem vira "risco" errado.
- **Tipo · Risco · Esforço · Aprovação humana:** edge · R2 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `ai-supplier-risk/index.ts:148` faz `JSON.parse` direto da resposta da IA; o contrato `SupplierRiskContract` previsto nunca foi criado em `_shared/contracts.ts`.
- **Escopo — fazer:** contrato de validação da resposta; resposta inválida → erro tratado e mensagem "análise indisponível".
- **Escopo — NÃO fazer:** mudar o prompt ou o modelo.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/contracts.ts`, `supabase/functions/ai-supplier-risk/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Reconfirmado no HEAD
  - [ ] Teste Deno: resposta válida passa; campo faltando ou texto solto → erro tratado (não 500 sem mensagem)
  - [ ] Inventário atualizado: B3-657, B4-874 → resolvido (E169)
  - [ ] CP-R2 completo
- **Evidência a anexar:** teste.
- **Rollback:** RB-R2
- **Se travar:** ST.

### E170 — Contrato: gerar PDF de verdade ou dar o nome certo à função
- **Rastreio:** B3-659, B4-875
- **Onda / ordem:** Onda 7 · depende de: E005 · paralelo com: E167, E169
- **Objetivo de negócio:** quem clica em "gerar PDF do contrato" recebe um PDF — ou o botão diz "visualizar".
- **Tipo · Risco · Esforço · Aprovação humana:** edge · R2 · M · sim
- **Decisão pendente:** D28
- **Contexto mínimo (da auditoria):** `generate-contract-pdf/index.ts:165-252` monta HTML e devolve `{ html, contract_number }`; nenhum PDF é gerado (confirmado no HEAD de 25/12).
- **Escopo — fazer:** D28 = (A) gerar o PDF no servidor e guardá-lo no bucket de documentos (pode exigir biblioteca nova: avisar na PR); ou (B) renomear função/botão para "visualizar contrato" e oferecer "imprimir/salvar como PDF" do navegador.
- **Escopo — NÃO fazer:** mudar o texto do contrato.
- **Arquivos/objetos esperados:** `supabase/functions/generate-contract-pdf/index.ts`, `src/components/compras/ContractDetailsModal.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Reconfirmado no HEAD
  - [ ] Resposta de D28 registrada (quem/quando)
  - [ ] Se (A): arquivo devolvido começa com `%PDF` e abre com o conteúdo do contrato de teste; se (B): nenhum rótulo "PDF" para algo que é HTML
  - [ ] Inventário atualizado: B3-659, B4-875 → resolvido (E170)
  - [ ] CP-R2 completo
- **Evidência a anexar:** arquivo de teste ou captura.
- **Rollback:** RB-R2
- **Se travar:** ST; sem resposta em D28: aplicar (B).

### E171 — Verificação da Onda 7
- **Rastreio:** estrutural (§6, verificação de onda); cobre os IDs de E152–E170
- **Onda / ordem:** Onda 7 · depende de: E152, E153, E154, E155, E156, E157, E158, E159, E160, E161, E162, E163, E164, E165, E166, E167, E168, E169, E170 · paralelo com: nenhuma
- **Objetivo de negócio:** lista clara do que foi entregue, do que foi encerrado por decisão e do que espera terceiros (PIM, extensão, fornecedor).
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** os itens do plano SPOT/Stricker (seção B.5), PunchOut, portal do fornecedor, IA persistida e contrato do Anexo B foram distribuídos em E152–E170.
- **Escopo — fazer:** conferir CSV e matriz; listar dependências externas ainda abertas com o responsável; conferir que nenhuma função nova ficou sem teste e sem entrada em `config.toml`.
- **Escopo — NÃO fazer:** corrigir pendência (volta para a etapa de origem).
- **Arquivos/objetos esperados:** `execucao/E171.md`
- **Checklist de conclusão:**
  - [ ] Cada etapa da onda está `concluída`, `bloqueada (Dxx)`, `aguardando terceiro` ou `encerrada por decisão` no CSV
  - [ ] Lista de dependências externas com responsável e data do último contato
  - [ ] Resultado registrado + decisão de fluxo: lista do que segue aberto e por quê
  - [ ] CP-L completo
- **Evidência a anexar:** resumo da onda.
- **Rollback:** RB-L
- **Se travar:** ST.
