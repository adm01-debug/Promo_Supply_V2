# Onda 5 — Base de testes, CI e banco (E110 a E131)

> Parte do [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Códigos `CP-*`, `RB-*` e `ST` estão nas Regras globais (seção 4 do plano).

**Objetivo de negócio:** o sistema passa a ter rede de proteção — teste que roda sozinho, backup fora do fornecedor e banco que aguenta crescer — antes de mexer no fluxo de compra (Onda 6) e nas funções novas (Onda 7).
**Depende de:** E002, E003 e, para CI, de E006 (senha de QA nova). **Paralelismo:** E110→E111→E112 (mesmo workflow); E111→E117/E118; E121→E122; as demais são independentes. **Fecha com:** E131.

### E110 — Decisão e preparo de um banco de teste separado da produção
- **Rastreio:** B3-652, B4-887
- **Onda / ordem:** Onda 5 · depende de: E005 · paralelo com: E119, E120
- **Objetivo de negócio:** testes e agentes param de usar o banco onde estão os pedidos de verdade.
- **Tipo · Risco · Esforço · Aprovação humana:** config · R3 · M · sim
- **Decisão pendente:** D18
- **Contexto mínimo (da auditoria):** B4-887: não existe banco local nem de teste; tudo fala com produção (`docs/agentes/banco.md:6,18`); B3-652: a suíte de isolamento entre empresas só roda à mão e contra produção. O Anexo H lista "banco de teste" como pendente por decisão do dono.
- **Escopo — fazer:** registrar D18; se (A): o dono cria o projeto de teste, o agente aplica nele as migrations do repositório, cria as contas de QA e grava os endereços/chaves como secrets de CI (sem valores no repositório); se (B): registrar o risco aceito e marcar E112, E117 e E118 conforme o "se não houver resposta".
- **Escopo — NÃO fazer:** copiar dados reais de produção para o banco de teste; criar projeto pago sem aprovação.
- **Arquivos/objetos esperados:** projeto Supabase de teste (novo); secrets de CI ⚠ confirmar nomes na execução; `docs/agentes/banco.md` (1 parágrafo sobre o ambiente)
- **Checklist de conclusão:**
  - [ ] Resposta de D18 registrada (quem/quando)
  - [ ] Se (A): contagem de migrations aplicadas no banco de teste = contagem do repositório, e 0 linhas em tabelas de negócio
  - [ ] Aprovação humana registrada (quem/quando) para a criação do projeto e dos secrets
  - [ ] Inventário atualizado: B3-652, B4-887 → resolvido (E110) ou `encerrado por decisão`
  - [ ] CP-R3 completo
- **Evidência a anexar:** resposta do dono e consulta de contagem.
- **Rollback:** RB-R3 (pausar/apagar o projeto de teste e remover os secrets)
- **Se travar:** ST; sem resposta em D18: não criar nada e seguir com as etapas que não dependem dela.

### E111 — CI: credenciais de QA no cofre e testes das funções em modo estrito
- **Rastreio:** B1-318
- **Onda / ordem:** Onda 5 · depende de: E006, E110 · paralelo com: E113
- **Objetivo de negócio:** os 13 testes que hoje são pulados em silêncio passam a rodar — ou a falhar de forma visível.
- **Tipo · Risco · Esforço · Aprovação humana:** ci · R3 · P · sim
- **Decisão pendente:** D18
- **Contexto mínimo (da auditoria):** B1-318: `main.yml:119-185` já lê `QA_USER_*`/`QA_ADMIN_*` e tem o modo estrito, mas os secrets não estavam cadastrados no GitHub (decisão do dono). Em 25/12 `QA_TESTS_STRICT` aparece em `main.yml:177`.
- **Escopo — fazer:** o dono cadastra os secrets (apontando para o banco de teste, se D18 = A); conferir no próximo run quantos testes rodaram e quantos foram pulados; ligar o modo estrito.
- **Escopo — NÃO fazer:** imprimir secrets no log; apontar os testes de escrita para produção.
- **Arquivos/objetos esperados:** secrets `QA_USER_EMAIL`, `QA_USER_PASSWORD`, `QA_ADMIN_EMAIL`, `QA_ADMIN_PASSWORD` do GitHub; variável do modo estrito em `.github/workflows/main.yml` (só se precisar mudar o valor)
- **Checklist de conclusão:**
  - [ ] 🔄 Estado atual do passo de testes Deno no último run registrado (rodados/pulados)
  - [ ] Aprovação humana registrada (quem/quando)
  - [ ] Run seguinte: 0 testes pulados por falta de credencial
  - [ ] Inventário atualizado: B1-318 → resolvido (E111)
  - [ ] CP-R3 completo
- **Evidência a anexar:** link do run e contagem.
- **Rollback:** RB-R3 (desligar o modo estrito)
- **Se travar:** ST.

### E112 — CI: teste de isolamento entre empresas rodando de verdade
- **Rastreio:** B3-634, B3-656, B3-670, B3-674, B3-675, B4-859
- **Onda / ordem:** Onda 5 · depende de: E110, E111 · paralelo com: E113
- **Objetivo de negócio:** toda mudança é testada automaticamente contra o risco de uma empresa ver dado de outra.
- **Tipo · Risco · Esforço · Aprovação humana:** ci · R3 · M · sim
- **Decisão pendente:** D18
- **Contexto mínimo (da auditoria):** a suíte `tests-rls/rls-isolation.test.ts` existe e `npm run test:rls` está no `package.json`, mas nenhum workflow a chamava e os secrets `RLS_TEST_USER_A/B` não existiam; o que roda no CI é a auditoria estática `scripts/rls-audit.ts --strict`. Vários documentos afirmam o contrário. Em 25/12 `test:rls` já é citado em `main.yml:123`: conferir se executa ou só comenta.
- **Escopo — fazer:** com D18 = A: 2 usuários de teste em empresas diferentes no banco de teste, secrets cadastrados e passo `test:rls` no CI (PR de workflow para aprovação). Com D18 = B: manter só a auditoria estática e registrar.
- **Escopo — NÃO fazer:** rodar a suíte de escrita contra produção no CI; corrigir os documentos (E179/E183).
- **Arquivos/objetos esperados:** `.github/workflows/main.yml`, secrets `RLS_TEST_USER_A`/`RLS_TEST_USER_B` ⚠ confirmar nomes na execução, `tests-rls/`
- **Checklist de conclusão:**
  - [ ] 🔄 O que `main.yml` faz hoje com `test:rls` registrado (linha e efeito)
  - [ ] Aprovação humana registrada (quem/quando) antes do merge do workflow
  - [ ] Run do CI mostra a suíte executada com N testes e 0 pulados
  - [ ] Inventário atualizado: os 6 IDs → resolvido (E112); a correção dos textos fecha em E179/E183
  - [ ] CP-R3 completo
- **Evidência a anexar:** link do run.
- **Rollback:** RB-R3 (reverter o commit do workflow)
- **Se travar:** ST.

### E113 — Testes das funções com nome fora do padrão passam a ser coletados
- **Rastreio:** B3-671, B3-687, B4-749, B4-861
- **Onda / ordem:** Onda 5 · depende de: E002 · paralelo com: E111, E112
- **Objetivo de negócio:** dois arquivos de teste que existem e nunca rodam passam a rodar.
- **Tipo · Risco · Esforço · Aprovação humana:** teste · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `supabase/functions/tests/fuzzing_suite.ts` e `integration_suite.ts` não terminam em `_test.ts`/`.test.ts`, então `deno test supabase/functions/` não os coleta; documentos afirmam "sem regressões" sobre eles. Em 25/12 `main.yml:194` cita `fuzzing`: conferir se já é chamado explicitamente.
- **Escopo — fazer:** renomear para o padrão (ou confirmar a chamada explícita); garantir que, sem credencial, os casos que precisam de rede são pulados de forma visível.
- **Escopo — NÃO fazer:** reescrever os testes.
- **Arquivos/objetos esperados:** `supabase/functions/tests/fuzzing_suite.ts`, `supabase/functions/tests/integration_suite.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Saída de `deno test supabase/functions/ --no-run` (ou do último run) mostrando se os 2 arquivos são coletados
  - [ ] Após a mudança, os 2 aparecem na lista de testes executados no CI
  - [ ] Inventário atualizado: B3-671, B3-687, B4-749, B4-861 → resolvido (E113)
  - [ ] CP-R1 completo
- **Evidência a anexar:** trecho do log do CI.
- **Rollback:** RB-R1
- **Se travar:** ST; se os testes falharem ao rodar pela primeira vez, registrar as falhas como herdadas e não mascarar.

### E114 — Testes das funções de servidor que não têm nenhum
- **Rastreio:** B3-683, B4-750
- **Onda / ordem:** Onda 5 · depende de: E079, E113 · paralelo com: E115, E116
- **Objetivo de negócio:** cada função de servidor tem ao menos um teste que pega o erro mais básico antes de ir para produção.
- **Tipo · Risco · Esforço · Aprovação humana:** teste · R1 · G · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B4-750: 18 das 41 funções tinham teste próprio; B3-683: `ai-negotiation` sem teste e `erp-sync` com 1 teste estreito; prioridade para as que têm defeito aberto (`system-simulation`, `fiscal-orchestrator`). O caderno de pendências registra 47 funções em 13/12.
- **Escopo — fazer:** listar as funções sem teste no HEAD; para cada uma, 1 teste Deno de contrato (sem token → 401; corpo inválido → 4xx; caminho feliz com dependência simulada); começar pelas 4 citadas.
- **Escopo — NÃO fazer:** alterar o comportamento das funções (defeito encontrado vira achado).
- **Arquivos/objetos esperados:** `supabase/functions/<função>/index.test.ts` (novos)
- **Checklist de conclusão:**
  - [ ] 🔄 Lista "função × tem teste?" no HEAD registrada
  - [ ] As 4 funções prioritárias têm teste que passa no CI
  - [ ] Nenhuma função da lista fica sem teste (ou o motivo está registrado por função)
  - [ ] Inventário atualizado: B3-683, B4-750 → resolvido (E114)
  - [ ] CP-R1 completo
- **Evidência a anexar:** lista antes/depois e link do run.
- **Rollback:** RB-R1
- **Se travar:** ST; pode ser entregue em mais de uma PR, uma por grupo de funções, todas registradas nesta etapa.

### E115 — Testes mínimos das telas sem teste
- **Rastreio:** B4-898
- **Onda / ordem:** Onda 5 · depende de: E002 · paralelo com: E114, E116
- **Objetivo de negócio:** uma tela que quebra ao abrir é pega pelo teste, não pelo usuário.
- **Tipo · Risco · Esforço · Aprovação humana:** teste · R1 · G · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B4-898: `docs/contexto/codigo/testes.json` listava 37 telas, 45 hooks e 23 funções sem teste (melhorou em relação a 20/11, mas segue aberto).
- **Escopo — fazer:** para cada tela da lista atual: 1 teste que renderiza, 1 do estado de erro e 1 do estado vazio; prioridade para as telas alteradas nas Ondas 2 e 4.
- **Escopo — NÃO fazer:** perseguir percentual de cobertura; testar detalhe visual.
- **Arquivos/objetos esperados:** `src/pages/**/__tests__/*.test.tsx` (novos)
- **Checklist de conclusão:**
  - [ ] 🔄 Lista atual de telas sem teste (do `testes.json` da branch `contexto` ou recalculada) registrada
  - [ ] Cada tela da lista tem os 3 testes ou o motivo registrado
  - [ ] Suíte completa passa no CI
  - [ ] Inventário atualizado: B4-898 → parcial (E115: telas); fecha com E116
  - [ ] CP-R1 completo
- **Evidência a anexar:** lista antes/depois e link do run.
- **Rollback:** RB-R1
- **Se travar:** ST; pode ser entregue em mais de uma PR por grupo de telas.

### E116 — Testes mínimos dos hooks de dados sem teste
- **Rastreio:** B4-898
- **Onda / ordem:** Onda 5 · depende de: E002 · paralelo com: E114, E115
- **Objetivo de negócio:** os pontos onde o sistema lê e grava dados têm teste de sucesso e de falha.
- **Tipo · Risco · Esforço · Aprovação humana:** teste · R1 · G · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** ver E115 (45 hooks sem teste em 29/11).
- **Escopo — fazer:** para cada hook da lista atual: 1 teste do caminho feliz, 1 de erro da consulta e, quando grava, 1 da invalidação de cache.
- **Escopo — NÃO fazer:** alterar os hooks (defeito encontrado vira achado).
- **Arquivos/objetos esperados:** `src/hooks/__tests__/*.test.ts(x)`, `src/features/**/hooks/__tests__/*.test.ts(x)` (novos)
- **Checklist de conclusão:**
  - [ ] 🔄 Lista atual de hooks sem teste registrada
  - [ ] Cada hook da lista tem os testes ou o motivo registrado
  - [ ] Suíte completa passa no CI
  - [ ] Inventário atualizado: B4-898 → resolvido (E114, E115, E116)
  - [ ] CP-R1 completo
- **Evidência a anexar:** lista antes/depois e link do run.
- **Rollback:** RB-R1
- **Se travar:** ST; pode ser entregue em mais de uma PR por grupo de hooks.

### E117 — Teste de ponta a ponta logado: solicitação → aprovação → contrato
- **Rastreio:** B3-668, B3-685, B4-858, B4-891
- **Onda / ordem:** Onda 5 · depende de: E110, E111 · paralelo com: E118, E121
- **Objetivo de negócio:** o caminho principal de uma compra é exercitado inteiro, automaticamente, a cada mudança.
- **Tipo · Risco · Esforço · Aprovação humana:** teste · R1 · G · sim
- **Decisão pendente:** D18
- **Contexto mínimo (da auditoria):** os specs de `tests-e2e/` param antes de salvar a solicitação e só conferem navegação (B3-685); 6 specs planejados em documento (`rfx-lifecycle` etc.) nunca foram criados (B3-668, B4-858, B4-891). Em 25/12 há 8 specs mais `fixtures` e `global-setup`.
- **Escopo — fazer:** com D18 = A: 1 spec logado que cria solicitação, aprova com outro usuário e chega ao contrato, limpando o que criou, contra o banco de teste; decidir, spec a spec, criar ou riscar do documento os 6 planejados.
- **Escopo — NÃO fazer:** rodar spec que grava contra produção.
- **Arquivos/objetos esperados:** `tests-e2e/fluxo-compra-completo.spec.ts` (novo), `tests-e2e/global-setup.*`
- **Checklist de conclusão:**
  - [ ] 🔄 Lista dos specs existentes e do que cada um cobre registrada
  - [ ] Aprovação humana registrada (quem/quando): D18 = A e banco de teste pronto
  - [ ] O spec passa 3 vezes seguidas no CI e não deixa registro órfão (consulta no banco de teste)
  - [ ] Destino dos 6 specs planejados registrado (criado / retirado do documento em E183)
  - [ ] Inventário atualizado: B3-668, B3-685, B4-858, B4-891 → resolvido (E117)
  - [ ] CP-R1 completo
- **Evidência a anexar:** links dos 3 runs.
- **Rollback:** RB-R1
- **Se travar:** ST; com D18 = B ou sem resposta: não iniciar; os 4 IDs ficam `bloqueado (D18)`.

### E118 — Teste de ponta a ponta dos erros e simulações de ERP/fiscal
- **Rastreio:** B3-684, B3-686
- **Onda / ordem:** Onda 5 · depende de: E111 · paralelo com: E117, E121
- **Objetivo de negócio:** quando um serviço externo responde erro, o usuário vê mensagem clara — e isso é testado.
- **Tipo · Risco · Esforço · Aprovação humana:** teste · R1 · M · sim
- **Decisão pendente:** D18
- **Contexto mínimo (da auditoria):** não há simulações globais de ERP/fiscal em `src/test/setup.ts` (B3-684); o único teste de erro em `tests-e2e/` só aborta a chamada, sem simular 4xx/5xx (B3-686).
- **Escopo — fazer:** spec com respostas 401, 403, 404 e 500 simuladas nas chamadas principais; simulações reutilizáveis de ERP e fiscal no setup dos testes unitários.
- **Escopo — NÃO fazer:** chamar ERP/SEFAZ reais em teste.
- **Arquivos/objetos esperados:** `tests-e2e/estados-de-erro.spec.ts` (novo), `src/test/setup.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Ausência das simulações e do spec reconfirmada no HEAD
  - [ ] Aprovação humana registrada (quem/quando) para o uso da sessão de QA no CI
  - [ ] O spec cobre os 4 códigos e passa no CI
  - [ ] Inventário atualizado: B3-684, B3-686 → resolvido (E118)
  - [ ] CP-R1 completo
- **Evidência a anexar:** link do run.
- **Rollback:** RB-R1
- **Se travar:** ST; sem sessão de QA no CI (E111), entregar só as simulações unitárias e manter B3-686 aberto.

### E119 — Teste com dados aleatórios passa a ser reproduzível
- **Rastreio:** B5-941
- **Onda / ordem:** Onda 5 · depende de: E002 · paralelo com: E110, E120
- **Objetivo de negócio:** quando esse teste falhar, dá para repetir a falha e corrigir.
- **Tipo · Risco · Esforço · Aprovação humana:** teste · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `src/lib/__tests__/safeDisplay.test.ts:71-74` gera textos com `Math.random()` sem semente; a auditoria cita um gerador determinístico disponível na mesma pasta.
- **Escopo — fazer:** trocar por gerador com semente fixa e imprimir a semente na falha.
- **Escopo — NÃO fazer:** alterar a função testada.
- **Arquivos/objetos esperados:** `src/lib/__tests__/safeDisplay.test.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Reconfirmado no HEAD
  - [ ] `git grep -n "Math.random" src/lib/__tests__/safeDisplay.test.ts` devolve 0
  - [ ] Inventário atualizado: B5-941 → resolvido (E119)
  - [ ] CP-R1 completo
- **Evidência a anexar:** saída do teste.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E120 — Dois índices redundantes que ficaram de fora da limpeza
- **Rastreio:** B1-315
- **Onda / ordem:** Onda 5 · depende de: E003 · paralelo com: E110, E119
- **Objetivo de negócio:** menos custo de gravação e de espaço em duas tabelas centrais (pedidos e solicitações).
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · P · sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B1-315: a migration `20261127190000` removeu 24 índices redundantes, mas `idx_pedidos_tenant` e `idx_solicitacoes_tenant`, que cumprem o mesmo critério, ficaram.
- **Escopo — fazer:** conferir em produção se os 2 ainda existem e qual índice os cobre; migration de remoção com `IF EXISTS` e reversão que recria; ou registrar por que ficam.
- **Escopo — NÃO fazer:** remover índice sem outro que cubra a mesma coluna inicial.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_dropa_idx_tenant_redundantes.sql`, `supabase/rollbacks/<novo>_revert.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Definição dos 2 índices e do índice que os cobre lida em produção
  - [ ] Aprovação humana registrada (quem/quando) antes de aplicar
  - [ ] Após o apply, os 2 nomes não aparecem em `pg_indexes` e a consulta principal das 2 telas segue usando índice (plano registrado)
  - [ ] Inventário atualizado: B1-315 → resolvido (E120)
  - [ ] CP-R3 completo
- **Evidência a anexar:** consultas antes/depois.
- **Rollback:** RB-R3
- **Se travar:** ST.

### E121 — Painel executivo: contas feitas no banco, não no navegador
- **Rastreio:** B1-311
- **Onda / ordem:** Onda 5 · depende de: E003, E040 · paralelo com: E117, E118
- **Objetivo de negócio:** o painel do diretor continua rápido e correto quando houver milhares de pedidos.
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · M · sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B1-311: a permissão de execução da função `get_dashboard_kpis` foi dada (migration `20261128090000`), mas os painéis seguem baixando tabelas inteiras e somando no navegador (partes 2 e 3 do item PERF-03 em aberto).
- **Escopo — fazer:** função(ões) de agregação por período e empresa que devolvam o que o painel executivo mostra, com checagem de empresa do chamador; migration + reversão.
- **Escopo — NÃO fazer:** mudar a tela (E122); criar visão materializada sem medir a necessidade.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_rpc_painel_executivo.sql`, `supabase/rollbacks/<novo>_revert.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Lista do que o painel baixa hoje (tabelas e volume) registrada
  - [ ] Aprovação humana registrada (quem/quando) antes de aplicar
  - [ ] Resultado da função = soma manual por consulta para 1 mês de referência
  - [ ] Chamada com empresa de outro grupo é recusada
  - [ ] CP-R3 completo
- **Evidência a anexar:** consultas de conferência e run da migration.
- **Rollback:** RB-R3
- **Se travar:** ST.

### E122 — Painel executivo usando a agregação do banco
- **Rastreio:** B1-311
- **Onda / ordem:** Onda 5 · depende de: E121 · paralelo com: E123, E124
- **Objetivo de negócio:** a tela deixa de baixar tabelas inteiras para mostrar meia dúzia de números.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** ver E121; o hook `useExecutiveDashboardData.ts` busca todas as linhas (`fetchAllRows`) e agrega no navegador.
- **Escopo — fazer:** o hook passa a chamar a função de E121; manter os mesmos números na tela.
- **Escopo — NÃO fazer:** mudar o desenho do painel.
- **Arquivos/objetos esperados:** `src/hooks/useExecutiveDashboardData.ts`
- **Checklist de conclusão:**
  - [ ] Números do painel antes e depois iguais para o mesmo período (captura + consulta)
  - [ ] Aba de rede: o painel não faz mais requisição paginada de tabela inteira
  - [ ] Inventário atualizado: B1-311 → resolvido (E121, E122)
  - [ ] CP-R1 completo
- **Evidência a anexar:** capturas e aba de rede.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E123 — Acompanhamento de pedidos sem o teto de 1.000 linhas
- **Rastreio:** B1-317
- **Onda / ordem:** Onda 5 · depende de: E002 · paralelo com: E122, E124
- **Objetivo de negócio:** contadores e indicadores do Acompanhamento não ficam errados quando a empresa passar de 1.000 pedidos.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B1-317: o tratamento de erro foi feito, mas `Acompanhamento.tsx:101` consulta pedidos sem intervalo (teto implícito de 1.000 da API) e todos os contadores saem dessa lista.
- **Escopo — fazer:** paginação no servidor para a lista e contagem por `count` para os indicadores.
- **Escopo — NÃO fazer:** criar função nova no banco (se a contagem exigir, parar: R3).
- **Arquivos/objetos esperados:** `src/pages/acompanhamento/Acompanhamento.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Consulta sem intervalo reconfirmada no HEAD
  - [ ] Teste: 1.200 pedidos simulados → indicador mostra 1.200 e a lista pagina
  - [ ] Inventário atualizado: B1-317 → resolvido (E123)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E124 — Pagamentos e devoluções: filtro de status aplicado no servidor
- **Rastreio:** OBS-F-05
- **Onda / ordem:** Onda 5 · depende de: E097 · paralelo com: E122, E123
- **Objetivo de negócio:** a paginação dessas duas telas passa a ser real, e o filtro "pendentes" não esconde itens que estão em outra página.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Anexo F (OBS-F-05): os itens de paginação de Pagamentos e Devoluções foram "fechados por outro caminho"; o próprio anexo registra que o paginador real depende de mover o filtro de status para o servidor.
- **Escopo — fazer:** filtro de status na consulta das 2 telas; paginação com contagem total.
- **Escopo — NÃO fazer:** mudar regras de pagamento ou devolução (Onda 6).
- **Arquivos/objetos esperados:** `src/pages/pagamentos/Pagamentos.tsx`, `src/pages/devolucoes/` ⚠ confirmar caminho na execução, hooks de dados das 2 telas
- **Checklist de conclusão:**
  - [ ] 🔄 Onde o filtro de status é aplicado hoje (arquivo:linha) registrado
  - [ ] Teste: 30 itens (10 pendentes espalhados) + filtro "pendente" → 10 itens e total 10
  - [ ] Inventário atualizado: OBS-F-05 → resolvido (E124)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste e captura.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E125 — Recompra inteligente: analisar os itens mais recentes
- **Rastreio:** B3-441
- **Onda / ordem:** Onda 5 · depende de: E002 · paralelo com: E126, E127
- **Objetivo de negócio:** a sugestão de recompra olha as compras mais recentes, não 500 itens quaisquer.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `RecompraInteligente.tsx:79-83`: a consulta de `pedido_itens` usa `limit(500)` sem ordenação.
- **Escopo — fazer:** ordenar por data (mais recentes primeiro) antes do limite; avisar na tela quando o limite for atingido.
- **Escopo — NÃO fazer:** mudar o cálculo da sugestão.
- **Arquivos/objetos esperados:** `src/pages/recompra/RecompraInteligente.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Reconfirmado no HEAD
  - [ ] Teste: a consulta é montada com ordenação decrescente por data
  - [ ] Inventário atualizado: B3-441 → resolvido (E125)
  - [ ] CP-R1 completo
- **Evidência a anexar:** teste.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E126 — Gatilho "pedido entregue": provar que funciona em produção
- **Rastreio:** B3-389
- **Onda / ordem:** Onda 5 · depende de: E003 · paralelo com: E125, E127
- **Objetivo de negócio:** certeza de que, ao marcar a entrega, a solicitação de origem muda de status sozinha.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B3-389: o gatilho `trg_pedido_entregue_status` é criado na migration `20260317213152_…:71-72`; a execução de ponta a ponta em produção não foi verificada.
- **Escopo — fazer:** conferir que o gatilho existe e está ativo; achar pedidos entregues recentes e conferir o status da solicitação de cada um.
- **Escopo — NÃO fazer:** alterar pedido real para testar.
- **Arquivos/objetos esperados:** `execucao/E126.md`; gatilho `trg_pedido_entregue_status` (leitura)
- **Checklist de conclusão:**
  - [ ] 🔄 Gatilho presente e habilitado (consulta ao catálogo)
  - [ ] Amostra de até 10 pedidos entregues: N com solicitação no status esperado, M divergentes (listados por id)
  - [ ] Resultado registrado + decisão de fluxo: 0 divergentes → baixa; com divergentes → "Achados fora de escopo"
  - [ ] Inventário atualizado: B3-389 → resolvido (E126)
  - [ ] CP-L completo
- **Evidência a anexar:** consultas.
- **Rollback:** RB-L
- **Se travar:** ST.

### E127 — Regras de acesso que ainda usam a função antiga de organização
- **Rastreio:** B3-660
- **Onda / ordem:** Onda 5 · depende de: E003 · paralelo com: E125, E126
- **Objetivo de negócio:** saber se alguma regra de acesso do banco ainda depende de uma função que os documentos dão como substituída.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B3-660: `get_my_organization()` aparece em migrations recentes (ex.: `20261126140000`); não foi verificado no banco se as policies em vigor ainda a usam.
- **Escopo — fazer:** listar, em produção, as policies cujo texto cita a função; comparar com a função recomendada pelos documentos de banco.
- **Escopo — NÃO fazer:** alterar policy (qualquer troca é R3 e vira etapa nova aprovada).
- **Arquivos/objetos esperados:** `execucao/E127.md`; `pg_policies` (leitura)
- **Checklist de conclusão:**
  - [ ] 🔄 Lista de policies que citam a função, por tabela, com data
  - [ ] Veredito: uso legítimo (função vigente) ou resíduo — com a referência do documento de banco
  - [ ] Resultado registrado + decisão de fluxo: resíduo → "Achados fora de escopo" com proposta de migration
  - [ ] Inventário atualizado: B3-660 → resolvido (E127)
  - [ ] CP-L completo
- **Evidência a anexar:** consulta.
- **Rollback:** RB-L
- **Se travar:** ST.

### E128 — Sourcing: campos de situação com valores validados pelo banco
- **Rastreio:** B3-663
- **Onda / ordem:** Onda 5 · depende de: E003 · paralelo com: E129, E130
- **Objetivo de negócio:** um evento de cotação não fica com situação inválida por erro de digitação de código.
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · P · sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B3-663: `sourcing_events.status` já usa tipo enumerado e `sourcing_pipeline.status` tem `CHECK`; as colunas citadas no achado original (`stage`, `decision`) não existem com esse nome. Falta conferir se alguma coluna de situação das tabelas de sourcing ficou sem validação.
- **Escopo — fazer:** listar em produção as colunas de situação/estágio/decisão das tabelas `sourcing_*` e a validação de cada uma; só se houver coluna sem validação: migration com `CHECK` (valores existentes conferidos antes) e reversão.
- **Escopo — NÃO fazer:** renomear colunas; converter texto em enum.
- **Arquivos/objetos esperados:** `execucao/E128.md`; se necessário `supabase/migrations/<novo>_sourcing_check_status.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Tabela "coluna × validação × valores distintos existentes" registrada
  - [ ] Se houver migration: aprovação humana registrada (quem/quando) e 0 linhas violando a regra antes do apply
  - [ ] Inventário atualizado: B3-663 → resolvido (E128)
  - [ ] CP-R3 completo (ou CP-L, se nenhuma coluna precisou de mudança)
- **Evidência a anexar:** consulta e, se houver, run da migration.
- **Rollback:** RB-R3
- **Se travar:** ST.

### E129 — Backup diário guardado fora da Supabase
- **Rastreio:** B3-623, B3-626, B4-857, OBS-H-04
- **Onda / ordem:** Onda 5 · depende de: E005 · paralelo com: E128, E130
- **Objetivo de negócio:** se o fornecedor do banco falhar ou a conta for perdida, a empresa tem cópia de ontem em outro lugar.
- **Tipo · Risco · Esforço · Aprovação humana:** ci · R3 · M · sim
- **Decisão pendente:** D19
- **Contexto mínimo (da auditoria):** em 29/11 o script de backup não existia (B3-623, B4-857) e o plano/PITR não era verificável (B3-626). O Anexo H registra que `scripts/backup/backup-db.sh` foi criado e que falta o agendamento diário (OBS-H-04); o workflow `backup-sentinela.yml` só confere, semanalmente e em leitura; o plano da Supabase é o Free (sem PITR).
- **Escopo — fazer:** com D19: destino da cópia definido pelo dono (bucket/conta), secrets cadastrados, workflow agendado que roda o script, cifra e envia; 1 teste de restauração em banco descartável.
- **Escopo — NÃO fazer:** guardar cópia no próprio repositório; contratar armazenamento pelo dono.
- **Arquivos/objetos esperados:** `.github/workflows/backup-diario.yml` (novo, nome a confirmar), `scripts/backup/backup-db.sh`; secrets do destino
- **Checklist de conclusão:**
  - [ ] 🔄 Estado atual (script existe? algum workflow o executa?) registrado
  - [ ] Aprovação humana registrada (quem/quando) com o destino e a retenção
  - [ ] 1 run agendado concluído com arquivo no destino (nome, tamanho, data)
  - [ ] 1 restauração de teste: contagem de linhas de 3 tabelas = produção na hora do backup
  - [ ] Inventário atualizado: B3-623, B3-626, B4-857, OBS-H-04 → resolvido (E129); o texto do documento de backup fecha em E178
  - [ ] CP-R3 completo
- **Evidência a anexar:** link do run e resultado da restauração.
- **Rollback:** RB-R3 (desabilitar o workflow)
- **Se travar:** ST; sem resposta em D19: não iniciar; risco registrado no relatório final.

### E130 — Atualizações automáticas de dependências e cota do CI
- **Rastreio:** PEN-05, OBS-H-02
- **Onda / ordem:** Onda 5 · depende de: E005 · paralelo com: E128, E129
- **Objetivo de negócio:** correções de segurança de bibliotecas voltam a chegar, e o CI não para no meio do mês por falta de minutos.
- **Tipo · Risco · Esforço · Aprovação humana:** ci · R3 · P · sim
- **Decisão pendente:** D20
- **Contexto mínimo (da auditoria):** caderno de pendências (PEN-05): as PRs do Dependabot estão paradas aguardando decisão do dono; Anexo H (OBS-H-02): a cota do GitHub Actions esgotou.
- **Escopo — fazer:** medir o consumo de minutos por workflow no mês; propor cortes (frequência de agendados) e a política para o Dependabot; aplicar o que D20 aprovar em PR de CI.
- **Escopo — NÃO fazer:** mergear atualização de versão maior sem teste; desligar verificação de segurança para economizar minutos.
- **Arquivos/objetos esperados:** `.github/dependabot.yml` ⚠ confirmar existência na execução, `.github/workflows/*.yml` (agendas)
- **Checklist de conclusão:**
  - [ ] 🔄 Tabela "workflow × minutos no mês" e lista de PRs do Dependabot abertas registradas
  - [ ] Resposta de D20 e aprovação humana registradas (quem/quando)
  - [ ] Após a mudança: consumo projetado abaixo da cota e 0 PR de segurança do Dependabot sem tratamento há mais de 14 dias
  - [ ] Inventário atualizado: PEN-05, OBS-H-02 → resolvido (E130)
  - [ ] CP-R3 completo
- **Evidência a anexar:** tabela de consumo e links.
- **Rollback:** RB-R3 (reverter o commit de CI)
- **Se travar:** ST; sem resposta em D20: entregar só a medição.

### E131 — Verificação da Onda 5
- **Rastreio:** estrutural (§6, verificação de onda); cobre os IDs de E110–E130
- **Onda / ordem:** Onda 5 · depende de: E110, E111, E112, E113, E114, E115, E116, E117, E118, E119, E120, E121, E122, E123, E124, E125, E126, E127, E128, E129, E130 · paralelo com: nenhuma
- **Objetivo de negócio:** confirmação de que a rede de proteção está de pé antes das mudanças de regra de negócio.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** os itens de testes, CI, desempenho de banco e backup do Anexo B e dos Anexos F/H foram distribuídos em E110–E130.
- **Escopo — fazer:** reexecutar a linha de base de E002 e comparar; conferir último backup e último run do CI; conferir CSV e matriz.
- **Escopo — NÃO fazer:** corrigir pendência (volta para a etapa de origem).
- **Arquivos/objetos esperados:** `execucao/E131.md`
- **Checklist de conclusão:**
  - [ ] Totais de teste/lint/typecheck comparados com E002 (nenhuma falha nova)
  - [ ] Cada etapa da onda está `concluída`, `bloqueada (Dxx)` ou `encerrada por decisão` no CSV
  - [ ] Resultado registrado + decisão de fluxo: lista do que segue aberto e por quê
  - [ ] CP-L completo
- **Evidência a anexar:** comparação com a linha de base.
- **Rollback:** RB-L
- **Se travar:** ST.
