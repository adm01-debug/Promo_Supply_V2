# Onda 3 — Rotinas, alertas e integrações (E062 a E083)

> Parte do [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Códigos `CP-*`, `RB-*` e `ST` estão nas Regras globais (seção 4 do plano).

**Objetivo de negócio:** o que o sistema promete fazer sozinho (avisar, agendar, registrar, integrar) passa a acontecer de fato — ou fica registrado como desligado de propósito.
**Depende de:** E003 (foto da produção). **Paralelismo:** E062→E063/E064; E066→E067; E069→E070/E071/E072; as demais são independentes. **Fecha com:** E083.

### E062 — Push: provar a chave pública e uma inscrição real
- **Rastreio:** B4-727
- **Onda / ordem:** Onda 3 · depende de: E003 · paralelo com: E066, E069
- **Objetivo de negócio:** saber se algum usuário consegue, hoje, receber aviso no celular ou no navegador.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B4-727: o caminho de push está completo no código (`useRealPushNotifications.ts:93-94` exige `VITE_VAPID_PUBLIC_KEY`), mas havia zero inscrição real em produção. Em 25/12 existe o workflow `provisionar-vapid.yml`.
- **Escopo — fazer:** conferir se a variável está no build da Vercel (só o nome), se os secrets VAPID existem nas edges (só nomes) e contar linhas da tabela de inscrições.
- **Escopo — NÃO fazer:** rodar o workflow de provisionamento; enviar push a usuários reais.
- **Arquivos/objetos esperados:** `execucao/E062.md`; tabela de inscrições de push ⚠ confirmar nome na execução
- **Checklist de conclusão:**
  - [ ] 🔄 Presença da variável no build e dos secrets registrada (sem valores)
  - [ ] Contagem de inscrições em produção registrada com data
  - [ ] Resultado registrado + decisão de fluxo: sem chave → pedir ao dono o run de `provisionar-vapid.yml` (aprovação) antes de E063/E064
  - [ ] Inventário atualizado: B4-727 → resolvido (E062) se houver inscrição real; senão segue aberto até E064
  - [ ] CP-L completo
- **Evidência a anexar:** consulta de contagem e lista de nomes de variáveis.
- **Rollback:** RB-L
- **Se travar:** ST.

### E063 — Push também nos alertas em lote (o canal de maior volume)
- **Rastreio:** B2-336
- **Onda / ordem:** Onda 3 · depende de: E062 · paralelo com: E064, E068
- **Objetivo de negócio:** alerta grave (atraso, estouro) chega no aparelho, não só no sininho da tela.
- **Tipo · Risco · Esforço · Aprovação humana:** edge · R2 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B2-336: `_shared/notifications.ts` dispara push em `insertNotification` (`maybeSendPush`), mas `insertNotificationsBatch`, usada pelo `alert-dispatcher`, não dispara para ninguém.
- **Escopo — fazer:** chamar o envio de push no lote para as prioridades já previstas em `PUSH_PRIORITIES`, com limite por execução.
- **Escopo — NÃO fazer:** mudar regras de quais alertas existem; enviar push de prioridade baixa.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/notifications.ts`, `supabase/functions/alert-dispatcher/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Reconfirmado no HEAD que o lote não chama `maybeSendPush`
  - [ ] Teste Deno: lote com 1 alerta crítico → 1 chamada de push; alerta baixo → 0
  - [ ] Após o deploy, 1 execução real do `alert-dispatcher` sem erro no log
  - [ ] Inventário atualizado: B2-336 → resolvido (E063)
  - [ ] CP-R2 completo
- **Evidência a anexar:** saída do teste e trecho do log.
- **Rollback:** RB-R2
- **Se travar:** ST.

### E064 — Botão "Notificação de teste" exercitando o caminho real
- **Rastreio:** B3-488
- **Onda / ordem:** Onda 3 · depende de: E062 · paralelo com: E063, E068
- **Objetivo de negócio:** o usuário aperta "testar" e descobre na hora se o aviso chega no aparelho dele.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R2 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B3-488: `NotificationSettingsPanel.tsx:35-54` (`handleTestNotification`) só cria uma notificação local do navegador; o envio servidor→aparelho só é exercitado por alerta real.
- **Escopo — fazer:** o botão chama a edge `send-push-notification` para o próprio usuário e mostra sucesso ou o erro devolvido.
- **Escopo — NÃO fazer:** permitir testar para outro usuário.
- **Arquivos/objetos esperados:** `src/components/notifications/NotificationSettingsPanel.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Função local reconfirmada no HEAD
  - [ ] Conta de QA inscrita recebe o push de teste em produção (captura)
  - [ ] Sem inscrição ativa, o botão mostra a causa (teste)
  - [ ] Inventário atualizado: B3-488 → resolvido (E064); B4-727 → resolvido (E062, E064)
  - [ ] CP-R2 completo
- **Evidência a anexar:** captura do push recebido.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E065 — E-mail e Slack: provisionar os segredos que faltam
- **Rastreio:** PEN-06
- **Onda / ordem:** Onda 3 · depende de: E003, E005 · paralelo com: E073, E075
- **Objetivo de negócio:** os avisos por e-mail e Slack que o sistema já sabe montar passam a sair.
- **Tipo · Risco · Esforço · Aprovação humana:** config · R3 · P · sim
- **Decisão pendente:** D09
- **Contexto mínimo (da auditoria):** caderno de pendências, varredura de 13/12 (PEN-06): faltam os secrets `RESEND_API_KEY` e `SLACK_WEBHOOK_URL` nas edges (os `SEFAZ_*` também faltam, mas a parte fiscal é tratada em E079).
- **Escopo — fazer:** com D09, o dono cria as contas/chaves e grava os secrets; o agente confere os nomes e dispara 1 envio de teste para o próprio dono.
- **Escopo — NÃO fazer:** colocar chave em código, commit, PR ou evidência; contratar serviço pelo dono.
- **Arquivos/objetos esperados:** secrets `RESEND_API_KEY`, `SLACK_WEBHOOK_URL` do projeto Supabase
- **Checklist de conclusão:**
  - [ ] 🔄 Lista de nomes de secrets lida (E003) mostra a falta
  - [ ] Aprovação humana registrada (quem/quando), com a opção de D09
  - [ ] Após provisionar: 1 e-mail e 1 mensagem de Slack de teste entregues (ou canal marcado `encerrado por decisão`)
  - [ ] Inventário atualizado: PEN-06 → resolvido (E065)
  - [ ] CP-R3 completo
- **Evidência a anexar:** confirmação de entrega (sem chaves).
- **Rollback:** RB-R3 (apagar o secret)
- **Se travar:** ST; sem resposta em D09: não iniciar.

### E066 — Varreduras de saúde do banco: conferir o que realmente está agendado
- **Rastreio:** B3-640, B3-646, B4-737, B4-752, B4-753, B4-862
- **Onda / ordem:** Onda 3 · depende de: E003 · paralelo com: E062, E069
- **Objetivo de negócio:** lista honesta de quais vigias do banco estão ligados.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** em 28/11 havia 25 jobs ativos e, das ~37 funções `scan_*`, só `scan-particoes-semanal` rodava; `run-all-health-scans-hourly` e os watchdogs não estavam no agendador (B4-752, B4-862); a contagem "70 definidos × 18 vivos" estava desatualizada (B4-753). O caderno de pendências registra 43 jobs ativos em 13/12 e 3 varreduras religadas (PRs #1202–#1204).
- **Escopo — fazer:** cruzar `cron.job` (E003) com os `cron.schedule` das migrations e com as funções `scan_*` existentes; montar a tabela função × agendada? × última execução.
- **Escopo — NÃO fazer:** agendar ou desagendar qualquer coisa.
- **Arquivos/objetos esperados:** `execucao/E066.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Tabela função × agenda × última execução, com data da leitura
  - [ ] Contagem "jobs definidos em migrations × jobs vivos" recalculada (fecha B4-753)
  - [ ] Resultado registrado + decisão de fluxo: lista do que E067 deve agendar ou registrar como desligado
  - [ ] Inventário atualizado: B4-753 → resolvido (E066)
  - [ ] CP-L completo
- **Evidência a anexar:** consulta de `cron.job` e a tabela.
- **Rollback:** RB-L
- **Se travar:** ST.

### E067 — Varreduras de saúde: agendar as escolhidas e registrar as desligadas
- **Rastreio:** B3-640, B3-646, B4-737, B4-752, B4-862
- **Onda / ordem:** Onda 3 · depende de: E066, E005 · paralelo com: E070, E074
- **Objetivo de negócio:** os vigias que o dono quer ligados rodam; os demais deixam de ser prometidos na documentação.
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · M · sim
- **Decisão pendente:** D05
- **Contexto mínimo (da auditoria):** ver E066; a auditoria pede "agendar ou registrar decisão formal de não agendar" (B4-752) e aponta que `DOCS/MELHORIAS_PENDENTES.md:36` afirma um agendamento que não existe.
- **Escopo — fazer:** migration com `cron.schedule` só das varreduras aprovadas em D05, em frequência que caiba no plano Free; lista das desligadas em `docs/pendencias/_indice.md`.
- **Escopo — NÃO fazer:** ligar todas as ~37 de uma vez; apagar funções `scan_*`; corrigir o texto do DOCS (E183).
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_cron_varreduras_saude.sql`, `supabase/rollbacks/<novo>_revert.sql`, `docs/pendencias/_indice.md`
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) com a lista de D05
  - [ ] Cada job novo tem 1 execução com sucesso em `cron.job_run_details`
  - [ ] Cada varredura não agendada consta como "desligada por decisão" no caderno de pendências
  - [ ] Inventário atualizado: B3-640, B3-646, B4-737, B4-752, B4-862 → resolvido (E066, E067)
  - [ ] CP-R3 completo
- **Evidência a anexar:** `cron.job` antes/depois.
- **Rollback:** RB-R3 (`cron.unschedule` dos jobs criados)
- **Se travar:** ST; sem resposta em D05: não agendar e registrar todas como desligadas.

### E068 — Escalonamento de aprovações com uma única fonte
- **Rastreio:** B3-648, B4-884
- **Onda / ordem:** Onda 3 · depende de: E003 · paralelo com: E063, E064
- **Objetivo de negócio:** a cobrança de aprovação parada não é disparada duas vezes (uma pelo navegador de quem está com a tela aberta, outra pelo servidor).
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `useApprovalWorkflow.ts:28,518` mantém um `setInterval` de 60 s para escalonar, enquanto o job `approval-escalation-check` já faz o mesmo no servidor (B3-648, B4-884). Presente no HEAD de 25/12 (`:31`).
- **Escopo — fazer:** confirmar em E003 que o job do servidor está ativo e rodando; remover o `setInterval` do navegador.
- **Escopo — NÃO fazer:** alterar prazos de escalonamento (Onda 6).
- **Arquivos/objetos esperados:** `src/hooks/useApprovalWorkflow.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Job do servidor ativo com execução recente (consulta registrada)
  - [ ] `git grep -n "setInterval" src/hooks/useApprovalWorkflow.ts` devolve 0
  - [ ] Testes do hook passam
  - [ ] Inventário atualizado: B3-648, B4-884 → resolvido (E068)
  - [ ] CP-R1 completo
- **Evidência a anexar:** consulta do job e saída dos testes.
- **Rollback:** RB-R1
- **Se travar:** ST; se o job do servidor não estiver ativo, não remover o do navegador e registrar.

### E069 — Migrations prontas aguardando autorização: conferir quais faltam aplicar
- **Rastreio:** PEN-01
- **Onda / ordem:** Onda 3 · depende de: E003 · paralelo com: E062, E066
- **Objetivo de negócio:** o dono recebe a lista curta e exata do que ele precisa autorizar no banco.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** o caderno de pendências e os Anexos F/H citam migrations escritas e não aplicadas por falta de autorização: `20261205040000`, `20261213220000`, `20261214170000`, `20261214180000` e `20261215120000` (esta ligada ao barramento, E072). Os 5 arquivos existem no HEAD de 25/12.
- **Escopo — fazer:** para cada arquivo de `supabase/migrations` sem registro de aplicação (lista de E003), dizer em 1 linha o que muda no banco, o risco e se há reversão.
- **Escopo — NÃO fazer:** aplicar; editar migration.
- **Arquivos/objetos esperados:** `execucao/E069.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lista "arquivo × aplicado em produção?" com data da leitura
  - [ ] Cada pendente tem resumo em linguagem de negócio, risco e caminho de reversão
  - [ ] Resultado registrado + decisão de fluxo: lista entregue ao dono para D10; itens já aplicados saem de E070
  - [ ] CP-L completo
- **Evidência a anexar:** consulta do ledger de migrations.
- **Rollback:** RB-L
- **Se travar:** ST.

### E070 — Aplicar as migrations autorizadas pelo dono
- **Rastreio:** PEN-01
- **Onda / ordem:** Onda 3 · depende de: E069, E005 · paralelo com: E067, E074
- **Objetivo de negócio:** correções de permissão e integridade já escritas deixam de ficar paradas na gaveta.
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · M · sim
- **Decisão pendente:** D10
- **Contexto mínimo (da auditoria):** ver E069; o canal oficial é o workflow `aplicar-migration-prod.yml` (arquivo igual ao da `main` + aprovação do environment `banco-producao`).
- **Escopo — fazer:** aplicar, uma por vez e na ordem do nome, somente as migrations que D10 autorizar; conferir o efeito de cada uma por consulta.
- **Escopo — NÃO fazer:** aplicar em lote; aplicar migration editada depois da autorização; aplicar por fora do workflow.
- **Arquivos/objetos esperados:** migrations listadas em E069 (sem edição); ledger de migrations de produção
- **Checklist de conclusão:**
  - [ ] Aprovação humana registrada (quem/quando) por migration
  - [ ] Reversão de cada uma identificada antes do apply
  - [ ] Run do workflow verde por migration e consulta pós-apply registrada
  - [ ] Inventário atualizado: PEN-01 → resolvido (E069, E070) ou lista do que o dono recusou
  - [ ] CP-R3 completo
- **Evidência a anexar:** links dos runs e consultas.
- **Rollback:** RB-R3
- **Se travar:** ST; falha em uma migration interrompe a fila.

### E071 — Aposentar a fila antiga de integração (`integration_outbox`)
- **Rastreio:** PEN-02
- **Onda / ordem:** Onda 3 · depende de: E069 · paralelo com: E072, E078
- **Objetivo de negócio:** sai do banco e do código uma fila que ninguém mais processa e que confunde quem investiga problema de integração.
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · M · sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** caderno de pendências (PEN-02): o worker da fila está "inativo por decisão" e a aposentadoria ficou planejada como PR própria, com roteiro de 5 passos (inclui retirar a cláusula `WHERE NOT EXISTS` da migration `20261121153000`).
- **Escopo — fazer:** seguir o roteiro do caderno; contar as linhas da tabela antes; remover gatilhos/funções/edge `process-outbox` e a tabela, com reversão e cópia dos dados se houver linhas.
- **Escopo — NÃO fazer:** tocar no barramento novo de eventos (E072); apagar dados sem a contagem e a cópia.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_aposenta_integration_outbox.sql`, `supabase/functions/process-outbox/`, `docs/pendencias/_indice.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Roteiro relido no caderno e contagem de linhas registrada
  - [ ] Aprovação humana registrada (quem/quando) — envolve deleção de dado
  - [ ] Cópia dos dados guardada (ou tabela vazia comprovada)
  - [ ] Após o apply: `to_regclass('public.integration_outbox')` é nulo e nenhuma rotina falha por falta dela (24 h de log)
  - [ ] Inventário atualizado: PEN-02 → resolvido (E071)
  - [ ] CP-R3 completo
- **Evidência a anexar:** contagem, run da migration e log.
- **Rollback:** RB-R3 (recriar pela reversão + restaurar a cópia)
- **Se travar:** ST.

### E072 — Barramento de eventos (saída): segredos e migration
- **Rastreio:** PEN-03
- **Onda / ordem:** Onda 3 · depende de: E069, E005 · paralelo com: E071, E078
- **Objetivo de negócio:** os outros sistemas da empresa passam a receber os eventos de compra que este sistema já sabe emitir.
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · M · sim
- **Decisão pendente:** D10
- **Contexto mínimo (da auditoria):** caderno de pendências (PEN-03): a saída de eventos foi construída (PR #1217), mas a migration `20261215120000` e os secrets de destino aguardam o dono. Existem workflows de provisionamento de secret e de teste diário do barramento.
- **Escopo — fazer:** com D10: rodar o workflow de provisionamento do secret (pelo dono/aprovação), aplicar a migration pelo canal oficial e conferir 1 evento entregue no destino.
- **Escopo — NÃO fazer:** criar eventos novos; alterar o contrato do kit de eventos.
- **Arquivos/objetos esperados:** `supabase/migrations/20261215120000_*.sql` (sem edição); workflows `provisionar-secret-eventos-estoki.yml` e `teste-diario-barramento-*.yml` (execução)
- **Checklist de conclusão:**
  - [ ] 🔄 Estado atual (secret existe? migration aplicada?) registrado
  - [ ] Aprovação humana registrada (quem/quando)
  - [ ] Run do teste diário do barramento verde após a ativação
  - [ ] Inventário atualizado: PEN-03 → resolvido (E072)
  - [ ] CP-R3 completo
- **Evidência a anexar:** links dos runs.
- **Rollback:** RB-R3
- **Se travar:** ST; sem resposta em D10: não iniciar.

### E073 — Canal de migration: confirmar a trava de aprovação no GitHub
- **Rastreio:** B1-271
- **Onda / ordem:** Onda 3 · depende de: E001 · paralelo com: E065, E075
- **Objetivo de negócio:** garantir que ninguém (nem agente) altera o banco de produção sem um humano aprovar.
- **Tipo · Risco · Esforço · Aprovação humana:** config · R3 · P · sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B1-271: o workflow já exige arquivo igual ao da `main` e environment (PR #600), mas a auditoria não pôde confirmar que o environment `banco-producao` existe com revisor obrigatório e restrito à `main`.
- **Escopo — fazer:** ler o environment pela API do GitHub (revisores, branches permitidas); se faltar revisor/restrição, o dono configura.
- **Escopo — NÃO fazer:** editar o workflow.
- **Arquivos/objetos esperados:** environment `banco-producao` do repositório
- **Checklist de conclusão:**
  - [ ] 🔄 Configuração lida e registrada (revisores, branches)
  - [ ] Aprovação humana registrada (quem/quando) se houver mudança
  - [ ] Leitura final mostra ≥ 1 revisor obrigatório e restrição à `main`
  - [ ] Inventário atualizado: B1-271 → resolvido (E073)
  - [ ] CP-R3 completo
- **Evidência a anexar:** resposta da API (sem dados pessoais além do login do revisor).
- **Rollback:** RB-R3
- **Se travar:** ST.

### E074 — Registro de migrations: produção e repositório sempre iguais
- **Rastreio:** B3-692, B4-893
- **Onda / ordem:** Onda 3 · depende de: E003 · paralelo com: E067, E070
- **Objetivo de negócio:** acaba a dúvida "essa mudança de banco já foi aplicada ou não?".
- **Tipo · Risco · Esforço · Aprovação humana:** ci · R3 · M · sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B4-893: o registro (`schema_migrations`) foi reconciliado uma vez (14 → 354 linhas) e voltou a divergir porque nenhum fluxo grava nele após o apply; B3-692: estado não reverificado. Em 25/12 existe o workflow `ledger-drift.yml`.
- **Escopo — fazer:** medir a divergência atual (E003); conferir o que `ledger-drift.yml` e `aplicar-migration-prod.yml` já fazem; se o apply não grava no registro, propor a correção no workflow em PR para aprovação.
- **Escopo — NÃO fazer:** mergear mudança de workflow sem aprovação; inserir linhas no registro à mão sem autorização.
- **Arquivos/objetos esperados:** `.github/workflows/aplicar-migration-prod.yml`, `.github/workflows/ledger-drift.yml`; `supabase_migrations.schema_migrations`
- **Checklist de conclusão:**
  - [ ] 🔄 Divergência atual (arquivos sem registro) listada
  - [ ] Aprovação humana registrada (quem/quando) antes de mergear mudança de CI ou reconciliar
  - [ ] Após a correção: 1 migration aplicada pelo canal aparece no registro sem ação manual
  - [ ] Inventário atualizado: B3-692, B4-893 → resolvido (E074)
  - [ ] CP-R3 completo
- **Evidência a anexar:** consulta do registro antes/depois e run do workflow.
- **Rollback:** RB-R3 (reverter o commit do workflow)
- **Se travar:** ST.

### E075 — Coleta de contexto: credencial da Management API funcionando
- **Rastreio:** B1-322, B4-895, B4-896
- **Onda / ordem:** Onda 3 · depende de: E003 · paralelo com: E065, E073
- **Objetivo de negócio:** a "foto" automática da produção volta a trazer a lista real de funções publicadas e de segredos (só nomes).
- **Tipo · Risco · Esforço · Aprovação humana:** config · R3 · P · sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B1-322: o código da coleta foi corrigido (PR #500), mas a Management API respondia 401 em todas as chamadas (`docs/contexto/supabase/errors.md`), o que impede comparar função publicada × repositório (B4-895) e listar secrets (B4-896).
- **Escopo — fazer:** conferir o último run de `contexto.yml` e o `errors.md` da branch `contexto`; se ainda 401, o dono renova o `SUPABASE_ACCESS_TOKEN`; rodar a coleta e comparar funções publicadas × pasta `supabase/functions`.
- **Escopo — NÃO fazer:** imprimir o token; editar a branch `contexto` à mão.
- **Arquivos/objetos esperados:** secret `SUPABASE_ACCESS_TOKEN` do GitHub; branch `contexto` (`docs/contexto/supabase/errors.md`, `edge-functions.md`)
- **Checklist de conclusão:**
  - [ ] 🔄 Último `errors.md` lido e registrado
  - [ ] Aprovação humana registrada (quem/quando) se o token for renovado
  - [ ] Coleta seguinte sem erro 401 e `edge-functions.md` sem o aviso de "versão anterior"
  - [ ] Tabela função publicada × repositório registrada (fecha B4-895)
  - [ ] Inventário atualizado: B1-322, B4-895, B4-896 → resolvido (E075)
  - [ ] CP-R3 completo
- **Evidência a anexar:** run do workflow e trecho do `errors.md`.
- **Rollback:** RB-R3
- **Se travar:** ST.

### E076 — Inventário semanal: arquivos gerados em dia e PR automática abrindo
- **Rastreio:** B3-691, B3-700, B3-701, B3-703, B4-881, B4-892, B4-897
- **Onda / ordem:** Onda 3 · depende de: E001 · paralelo com: E077, E079
- **Objetivo de negócio:** o mapa de rotas, funções e tabelas que os agentes consultam deixa de ficar velho.
- **Tipo · Risco · Esforço · Aprovação humana:** ci · R3 · P · sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** em 29/11 `inventario/estado/` só tinha `edges.json` e `rotas.json`; faltavam `banco.json` e `tabelas-uso.json` (B3-691, B3-700, B3-701, B4-881, B4-892); `rotas.json` estava desatualizado (B3-703); o workflow semanal dependia de o repositório permitir que o Actions crie PR (B4-897). Em 25/12 `banco.json` já existe.
- **Escopo — fazer:** rodar os geradores em modo `--check`; atualizar o que estiver velho; conferir se o último run semanal abriu PR; se a configuração do repositório bloquear, o dono libera; alinhar o `inventario/README.md` sobre `tabelas-uso.json`.
- **Escopo — NÃO fazer:** alterar o workflow; corrigir o projeto antigo citado no README (E186).
- **Arquivos/objetos esperados:** `inventario/estado/rotas.json`, `inventario/estado/banco.json`, `inventario/README.md`; configuração "Actions pode criar PR" do repositório
- **Checklist de conclusão:**
  - [ ] 🔄 `ls inventario/estado/` e saída dos `--check` registrados
  - [ ] `node scripts/inventario/gerar-rotas.mjs --check` sai com código 0
  - [ ] Último run de `inventario-estado-semanal.yml` abriu PR (link) ou aprovação humana registrada para liberar a configuração
  - [ ] Inventário atualizado: os 7 IDs → resolvido (E076)
  - [ ] CP-R3 completo (ou CP-R0, se só houve atualização de arquivo)
- **Evidência a anexar:** saída dos comandos e link do run.
- **Rollback:** RB-R0
- **Se travar:** ST.

### E077 — Painéis de dependências: gerar os arquivos ou tirar os painéis
- **Rastreio:** B3-496, B3-497, B3-498, B4-899
- **Onda / ordem:** Onda 3 · depende de: E005 · paralelo com: E076, E079
- **Objetivo de negócio:** a área de administração não mostra painel congelado há meses nem painel que sempre dá erro.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · M · sim
- **Decisão pendente:** D11
- **Contexto mínimo (da auditoria):** `public/dependency-health.json` com `generatedAt` de 31/08 e workflow de regeneração inexistente (B3-496); `InstallReportPanel` e `DateFnsUsagePanel` buscam arquivos que não existem e a ajuda promete script/CI que não existem (B3-497, B3-498, B4-899). Tudo presente no HEAD de 25/12.
- **Escopo — fazer:** D11 = (A) remover os 2 painéis sem arquivo e mostrar a data real no selo de dependências; ou (B) criar os geradores — nesse caso a parte de workflow vai em PR separada para aprovação (CI).
- **Escopo — NÃO fazer:** criar workflow sem aprovação.
- **Arquivos/objetos esperados:** `src/components/admin/DependencyHealthBadge.tsx`, `src/components/admin/InstallReportPanel.tsx`, `src/components/admin/InstallReportHelp.tsx`, `src/components/admin/DateFnsUsagePanel.tsx`, `src/pages/admin/DependencyHealth.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Os 3 pontos reconfirmados no HEAD
  - [ ] Resposta de D11 registrada (quem/quando)
  - [ ] Nenhum painel da página faz requisição que devolve 404 (aba de rede capturada)
  - [ ] Inventário atualizado: B3-496, B3-497, B3-498, B4-899 → resolvido (E077)
  - [ ] CP-R1 completo
- **Evidência a anexar:** captura da aba de rede.
- **Rollback:** RB-R1
- **Se travar:** ST; sem resposta em D11: aplicar (A), que é reversível.

### E078 — Script de simulação do sistema com chamada compatível
- **Rastreio:** B3-558
- **Onda / ordem:** Onda 3 · depende de: E002 · paralelo com: E071, E072
- **Objetivo de negócio:** o comando de simulação que a documentação manda rodar deixa de falhar sempre.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R1 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B3-558: `package.json:29` (`test:simulate`) envia chave de serviço, mas a função `system-simulation` exige JWT de administrador (`index.ts:13`) e espera outra ação no corpo (`:48`).
- **Escopo — fazer:** o script passa a ler um JWT de admin de variável de ambiente e a mandar a ação aceita pela função; documentar o uso em 3 linhas.
- **Escopo — NÃO fazer:** afrouxar a exigência de admin na função; gravar token em arquivo.
- **Arquivos/objetos esperados:** `package.json` (script `test:simulate`)
- **Checklist de conclusão:**
  - [ ] 🔄 Script e função reconfirmados no HEAD
  - [ ] `git grep -n "SERVICE_ROLE" package.json` devolve 0
  - [ ] 1 execução com JWT de admin de QA devolve 200 (saída sem o token)
  - [ ] Inventário atualizado: B3-558 → resolvido (E078)
  - [ ] CP-R1 completo
- **Evidência a anexar:** saída da execução.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E079 — Fiscal: a função responde a verdade quando o envio falha
- **Rastreio:** B3-555, B4-747
- **Onda / ordem:** Onda 3 · depende de: E002 · paralelo com: E076, E077
- **Objetivo de negócio:** ninguém recebe "sucesso, agendado para reprocessamento" de um envio fiscal que falhou e que nada vai reprocessar.
- **Tipo · Risco · Esforço · Aprovação humana:** edge · R2 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `fiscal-orchestrator/index.ts:148-163` grava `status: 'failed'` e devolve `success: true` com a mensagem de reprocessamento, sem reprocessador (B3-555, B4-747). A função não tem chamador na tela; o caderno de pendências registra a decisão de mantê-la documentada (⚠ confirmar o item no `_indice.md` na execução). Os secrets `SEFAZ_*` não estão provisionados.
- **Escopo — fazer:** `success` passa a refletir o resultado real e a mensagem diz que não há reprocessamento automático.
- **Escopo — NÃO fazer:** criar reprocessador, agenda ou tela fiscal; provisionar `SEFAZ_*`.
- **Arquivos/objetos esperados:** `supabase/functions/fiscal-orchestrator/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Trecho reconfirmado no HEAD
  - [ ] Teste Deno: envio que falha devolve `success: false` e status HTTP de erro
  - [ ] Inventário atualizado: B3-555, B4-747 → resolvido (E079)
  - [ ] CP-R2 completo
- **Evidência a anexar:** saída do teste.
- **Rollback:** RB-R2
- **Se travar:** ST.

### E080 — XBZ: cancelar pedido pela tela e limpar as ações sem uso
- **Rastreio:** B3-397, PEN-07
- **Onda / ordem:** Onda 3 · depende de: E002 · paralelo com: E081, E082
- **Objetivo de negócio:** o comprador cancela um pedido na XBZ sem sair do sistema; o que não tem uso sai do código.
- **Tipo · Risco · Esforço · Aprovação humana:** codigo · R2 · M · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** B3-397: 10 ações de `useXbzIntegration.ts` (entre elas `cancelarPedido:542`) e 2 constantes de tipos sem consumidor; o caderno de pendências (PEN-07) registra o cancelamento XBZ como função pronta sem tela.
- **Escopo — fazer:** botão "Cancelar na XBZ" no detalhe do pedido XBZ, com confirmação e registro do resultado; remover as ações e constantes que continuarem sem consumidor (listar uma a uma na PR).
- **Escopo — NÃO fazer:** reativar busca de catálogo pela XBZ (catálogo vem do PIM); cancelar pedido real como teste sem o dono indicar qual.
- **Arquivos/objetos esperados:** `src/hooks/useXbzIntegration.ts`; tela de detalhe do pedido XBZ ⚠ confirmar caminho na execução
- **Checklist de conclusão:**
  - [ ] 🔄 Lista das 10 ações com "tem consumidor? (arquivo:linha)" no HEAD
  - [ ] Teste: confirmar o diálogo chama `cancelarPedido` com o número certo; cancelar o diálogo não chama
  - [ ] Nenhuma ação exportada do hook fica sem consumidor (`git grep` por ação registrado)
  - [ ] Inventário atualizado: B3-397, PEN-07 → resolvido (E080)
  - [ ] CP-R2 completo (verificação em produção com pedido indicado pelo dono, ou marcado "não verificado em produção")
- **Evidência a anexar:** teste e lista de ações.
- **Rollback:** RB-R1
- **Se travar:** ST.

### E081 — XBZ: pedidos pagos sem débito correspondente — levantar e decidir
- **Rastreio:** OBS-H-01
- **Onda / ordem:** Onda 3 · depende de: E003, E005 · paralelo com: E080, E082
- **Objetivo de negócio:** dinheiro pago ao fornecedor sem lançamento correspondente é conferido por alguém do financeiro.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · P · sim
- **Decisão pendente:** D12
- **Contexto mínimo (da auditoria):** caderno de pendências, mapa de alertas de 14/12 (OBS-H-01): alertas abertos de pedidos XBZ pagos sem débito registrado (é dinheiro; a auditoria lista os números dos pedidos no caderno).
- **Escopo — fazer:** listar os alertas abertos desse tipo com pedido, valor e data; entregar ao dono/financeiro; registrar a decisão D12 sobre o tratamento.
- **Escopo — NÃO fazer:** lançar, estornar ou fechar alerta por conta própria.
- **Arquivos/objetos esperados:** `execucao/E081.md`; tabela de alertas (leitura)
- **Checklist de conclusão:**
  - [ ] 🔄 Lista atual de alertas do tipo, com totais (consulta registrada)
  - [ ] Lista entregue ao dono (registro de quando e para quem)
  - [ ] Resultado registrado + decisão de fluxo: resposta de D12 anotada; correção de sistema, se o dono pedir, vira etapa nova aprovada
  - [ ] Inventário atualizado: OBS-H-01 → resolvido (E081) ou `aguardando D12`
  - [ ] CP-L completo
- **Evidência a anexar:** consulta e registro da entrega.
- **Rollback:** RB-L
- **Se travar:** ST.

### E082 — Histórico das rotinas agendadas: limite de retenção
- **Rastreio:** OBS-F-04
- **Onda / ordem:** Onda 3 · depende de: E003 · paralelo com: E080, E081
- **Objetivo de negócio:** o banco para de gastar espaço (e chegar perto do limite do plano) guardando histórico antigo de rotinas.
- **Tipo · Risco · Esforço · Aprovação humana:** migration · R3 · P · sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** Anexo F, achado em aberto (OBS-F-04): 17% do banco era a tabela `cron.job_run_details`.
- **Escopo — fazer:** medir o tamanho atual; migration com rotina diária que apaga execuções com mais de N dias (N proposto = 30, confirmado na aprovação); reversão = desagendar.
- **Escopo — NÃO fazer:** apagar o histórico inteiro; mexer em outras tabelas de log.
- **Arquivos/objetos esperados:** `supabase/migrations/<novo>_retencao_cron_job_run_details.sql`; `cron.job_run_details`
- **Checklist de conclusão:**
  - [ ] 🔄 Tamanho e número de linhas atuais registrados
  - [ ] Aprovação humana registrada (quem/quando), com o N de dias — envolve deleção de dado
  - [ ] Após 1 execução: nenhuma linha com mais de N dias e tamanho menor (consulta)
  - [ ] Inventário atualizado: OBS-F-04 → resolvido (E082)
  - [ ] CP-R3 completo
- **Evidência a anexar:** consultas antes/depois.
- **Rollback:** RB-R3 (`cron.unschedule`; dado apagado não volta)
- **Se travar:** ST.

### E083 — Verificação da Onda 3
- **Rastreio:** estrutural (§6, verificação de onda); cobre os IDs de E062–E082
- **Onda / ordem:** Onda 3 · depende de: E062, E063, E064, E065, E066, E067, E068, E069, E070, E071, E072, E073, E074, E075, E076, E077, E078, E079, E080, E081, E082 · paralelo com: nenhuma
- **Objetivo de negócio:** uma página dizendo quais rotinas e integrações estão ligadas, com prova de execução.
- **Tipo · Risco · Esforço · Aprovação humana:** leitura · R0 · P · não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** os itens de rotinas, alertas, CI de contexto e integrações do Anexo B (seções 4, 5, 6, 10 e 11) e do caderno de pendências foram distribuídos em E062–E082.
- **Escopo — fazer:** reler `cron.job` e a lista de funções publicadas; conferir status no CSV e na matriz.
- **Escopo — NÃO fazer:** corrigir pendência (volta para a etapa de origem).
- **Arquivos/objetos esperados:** `execucao/E083.md`
- **Checklist de conclusão:**
  - [ ] Cada job criado na onda tem execução com sucesso nas últimas 24 h (ou no último ciclo)
  - [ ] Cada etapa da onda está `concluída`, `bloqueada (Dxx)` ou `encerrada por decisão` no CSV
  - [ ] Resultado registrado + decisão de fluxo: lista do que segue aberto e por quê
  - [ ] CP-L completo
- **Evidência a anexar:** consulta de `cron.job_run_details` resumida.
- **Rollback:** RB-L
- **Se travar:** ST.
