# 🎯 AUDITORIA TÉCNICA — Promo Supply V2 (20 dimensões)

> **Aplicação real do arsenal** `docs/arsenal-auditoria/PROMPT_AUDITORIA_SISTEMA_v2.md` no próprio sistema.
> **Alvo:** `main` `c56fba1` (código lido em `53f124f`; a diferença entre os dois é `types.ts`, 2 migrations e `ledger.json`) · **Data:** 2026-12-25 · **Substitui** a edição de 2026-11-14 (`main` `7b270fb9`, nota 6,8).
> **Evidência:** arquivo:linha, consulta somente leitura ao banco de produção (`lmypcdfsrgfftzhxawao`, 25/12 entre 05:55 e 06:50 UTC), API do GitHub e da Vercel, e o retrato gerado na branch `contexto` (25/12 05:14 UTC).
> **O que esta auditoria não fez:** não alterou código, banco nem configuração; não explorou nenhuma falha (as duas P0 foram confirmadas por leitura do código e da política ativa no banco); não executou as suítes de teste (o estado dos testes vem do CI da `main`).
> **Regras desta edição:** segredo só por arquivo e linha, nunca o valor; nenhum dado pessoal; o prompt cita 22 dimensões e descreve 20, então são 20.

---

## Resumo para decisão

**Nota geral ponderada: 5,0 / 10.** Em 14/11 era 6,8. A queda não mede piora: 12 das 15 etapas do plano anterior foram resolvidas. Mede profundidade. A edição anterior não leu as 50 funções de servidor linha a linha nem consultou o banco; esta leu e consultou.

**As 3 lacunas mais graves**

1. **Tomada de conta pelo login por passkey (P0, S-01).** Um usuário interno autenticado consegue receber um link de sessão de outra conta, inclusive de administrador. Exige conta interna; o cadastro público está desligado. Em produção há 0 passkeys e 0 desafios gravados: sem sinal de uso nem de abuso.
2. **Fila antiga de integração aceita linha gravada pelo usuário (P0, S-02).** Um usuário interno autenticado consegue fazer o servidor chamar um endereço à escolha e entregar um evento assinado com o segredo do barramento a outro sistema (Finance, Estoki). A fila tem 0 linhas e nenhum produtor; o cron dela continua ativo.
3. **Sem backup provado e sem ambiente de teste.** PITR desligado, restauração nunca testada, e tudo (CI, sondas diárias, testes) roda contra o banco de produção.

Logo atrás: credenciais antigas no histórico de um repositório público sem rotação documentada, e o retrato de segurança do banco publicado a cada hora numa branch pública.

**O que está bom de verdade:** RLS em 176 de 176 tabelas, `anon` sem nenhum grant de tabela, segregação de função e ordem de aprovação cobradas no banco, trilha de auditoria com cadeia de hash, 0 funções `SECURITY DEFINER` sem `search_path`, 574 migrations = 574 linhas no ledger, 66 de 66 actions fixadas por SHA, secret scanning com push protection, 0 alertas abertos de code scanning e de Dependabot, `main` verde.

---

## Fase 0 — Inventário

| Item | Valor | Evidência |
|---|---|---|
| Repo | `adm01-debug/Promo_Supply_V2`, **público**, branch `main`, criado em 2026-05-11 | API do GitHub (`GET /repos/...`) |
| Arquivos | 2.754 rastreados | `git ls-files \| wc -l` em `53f124f` |
| Front | Vite + React 19 + TypeScript 5.9 + Tailwind/shadcn + TanStack Query + Zustand + i18next; 1.400 arquivos TS/TSX, 245.460 linhas (161.805 sem teste) | `find src -name "*.ts" -o -name "*.tsx"` + `wc -l` |
| Rotas | 67 `<Route` em `src/routes/AppRoutes.tsx` | `grep -c "<Route"` |
| Banco | Supabase, PostgreSQL 17.6, projeto `lmypcdfsrgfftzhxawao`, região us-west-2, 160 MB | `select version()`, `pg_database_size` |
| Tabelas | 176 em `public`, 176 com RLS, 410 políticas (75 restritivas), 16 com RLS e sem política | `pg_class`, `pg_policies` |
| Objetos | 515 funções (268 `SECURITY DEFINER`), 246 gatilhos, 670 índices, 9 views + 1 materializada, 48 crons ativos | `pg_proc`, `pg_trigger`, `pg_indexes`, `cron.job` |
| Migrations | 574 arquivos em `c56fba1` = 574 linhas no ledger (última versão `20270103090000`) | `git ls-tree` + `supabase_migrations.schema_migrations` |
| Edge functions | 50 funções em Deno, 36.274 linhas, 82 arquivos de teste; 50 publicadas e ativas | `ls supabase/functions`, retrato `supabase/edge-functions.md` |
| Storage | 5 buckets (4 privados, `product-images` público) | retrato `supabase/storage.md` |
| Workflows | 21 | `ls .github/workflows/*.yml` |
| Testes | 526 arquivos Vitest (~4.850 casos), 82 arquivos Deno (753 casos), 21 provas SQL, 8 specs Playwright (32 testes) | contagem estática; não executados nesta auditoria |
| Deploy | Vercel, projeto `promo-supply-v2`; merge na `main` publica em produção | API da Vercel |
| Último deploy | 2026-12-25 06:07 UTC, commit `c56fba1`, estado READY | `list_deployments target=production` |
| CI na `main` | `c56fba1`: 11 checks com sucesso, 2 pulados | `statusCheckRollup` |
| Uso real | 14 usuários (4 ativos em 30 dias), 1 organização, 1 empresa; 296 solicitações, 34 pedidos, 61 cotações, 3 pagamentos, 1.954 fornecedores, 8.159 produtos | `count(*)` em produção |
| Ritmo | 1.030 commits desde 20/11; 1.024 merges na `main` em 34 dias, mediana de 20 por dia | `git log` |
| Auditoria anterior | esta mesma, edição de 2026-11-14 | histórico do arquivo |

---

## Fase 1 — 20 dimensões (nota + evidência + gap + ação)

As ações citadas como `A-nn` estão detalhadas na Fase 2. Os achados `S-nn` estão no Anexo A.

### 1. ARQUITETURA — **5** (peso ×2)

**Evidências**
- Front por feature só em parte: o ADR `DOCS/ADR/0001-feature-based-architecture.md` cobre 7,5% das linhas. Há 251 chamadas `supabase.from` em 86 arquivos `.tsx` (acesso a dado dentro da tela) e 267 escritas feitas pelo cliente, 82 delas em `.tsx`.
- 0 ciclos de import em tempo de execução, com guard no CI (`scripts/ci/check-ciclos-import.mjs`, `.github/workflows/guards.yml:100`).
- Servidor com núcleo comum em `supabase/functions/_shared/` (autenticação, CORS, rate limit, logger, idempotência).
- Duas filas de eventos convivem: o kit novo (`outbox`, `outbox_entregas`, `eventos-despachante`, `eventos-inbox`) e a fila antiga (`integration_outbox` + `process-outbox`), que não tem produtor (0 linhas em produção) e ainda roda por cron (job 18, `outbox-worker-1min`).
- Regra crítica no lugar certo só em parte: transição de status, segregação de função e ordem de aprovação estão em gatilhos e políticas do banco; criação de pedido e cálculo de total estão na tela (dimensão 6).
- 74 das 176 tabelas estão vazias em produção (42%): módulos inteiros sem uso (SCIM, punchout, ERP, fiscal, workflow por instância).
- Sem tipos compartilhados entre tela e funções; 6 versões de `supabase-js` nas funções e nenhum `deno.json` ou lock.
- O desenho multiempresa existe (75 políticas restritivas) e nunca foi exercitado: há 1 empresa.

**Gaps para 10/10:** acesso a dado fora das telas; uma só fila de eventos; módulos sem uso decididos (ligar ou remover); ADR para as decisões novas (kit de eventos, barramento entre sistemas).

**Ações:** A-07, A-26, A-30.

### 2. AUTENTICAÇÃO — **3** (peso ×3)

**Evidências**
- Bom: JWT conferido no servidor (`supabase/functions/_shared/security.ts:196-210`); cadastro público desligado, usuário anônimo desligado, confirmação de e-mail ligada (retrato `supabase/auth.md:29-30,150`); webhooks entre sistemas com HMAC, carimbo de tempo e comparação em tempo constante (`_shared/promo-tarefas/assinatura.ts:64-85`); `verifyCronSecret` agora nega por padrão (`_shared/security.ts:275-297`, P0 de 14/11 resolvida).
- **P0 (S-01) — tomada de conta pelo login por passkey.** Condição: qualquer usuário autenticado. Causa: a etapa final do login escolhe o desafio pelo e-mail que vem no corpo do pedido (`supabase/functions/webauthn-authenticate/index.ts:138-146`) e gera o link de sessão para esse mesmo e-mail (`:217-223`, devolvido em `:248-254`), não para o dono da credencial conferida (`:181`). A tabela de desafios aceita INSERT do próprio usuário com e-mail livre (política `Users can create their own challenges`, `supabase/migrations/20260108121914_c65220f2-3087-4c98-8977-516da335701e.sql:92-99`, conferida ativa em `pg_policies`). Estado em produção: 0 passkeys, 0 desafios.
- MFA: TOTP habilitado no projeto e **0 de 14 usuários com fator**, incluindo os 5 administradores. A exigência do segundo fator só existe na tela e falha aberta (`src/lib/mfaSessao.ts:22-31`); nenhuma política ou função do banco consulta o nível `aal` (0 referências em `supabase/`).
- Bloqueio por tentativas nunca armou: `account_lockouts` tem 4 linhas e nenhuma com `locked_until` preenchido. O gancho de senha só nega se já houver bloqueio e registra a falha sem IP; `log_login_attempt` só bloqueia por IP quando há IP; `record_failed_login`, a única função que grava o bloqueio, exige `service_role` ou o próprio e-mail. A contagem que existe é feita na tela (`src/pages/auth/Auth.tsx:135-141,173-189,208-218`; `src/hooks/useAccountLockout.ts:63-69,90-97`). Há 13 falhas de login registradas, 2 delas gravadas pelo gancho do servidor (IP vazio).
- Sessão sem prazo máximo e sem expiração por inatividade (`sessions_timebox: 0`, `sessions_inactivity_timeout: 0`); captcha desligado.
- 12 funções sem JWT no `supabase/config.toml` e 17 publicadas sem JWT no gateway. As 5 além do declarado são `process-outbox`, `run-audit`, `system-simulation`, `telemetry` e `webauthn-register`. Cada uma tem autenticação própria (Anexo B), mas a diferença entre repositório e produção não é cobrada por máquina.
- Enumeração de usuário no início do login por passkey (`webauthn-authenticate/index.ts:80,91,115-133`); `listUsers()` lê só a primeira página (`:74`). `webauthn-register` não confere o e-mail do corpo com o do JWT (`:76-82`).

**Gaps para 10/10:** passkey que amarra desafio, credencial e conta no servidor; MFA obrigatório para administrador, cobrado no banco; bloqueio que arma no servidor; sessão com prazo.

**Ações:** A-01, A-06.

### 3. AUTORIZAÇÃO — **5** (peso ×3)

**Evidências**
- Bom: RLS em 176 de 176 tabelas; `anon` sem nenhum grant de tabela em `public`; só 2 políticas com `true` literal para `authenticated` (`currencies` e `exchange_rates`, leitura); papéis em `user_roles` com `has_role`, administrador limitado ao próprio grupo; escrita em `cost_centers` restrita a admin e coordinator no banco, o que cobre a rota sem papel na tela (`src/routes/AppRoutes.tsx:186`).
- Aprovação cobrada no banco: a política `approval_steps_aprovador_decide_etapa` e a função `aprovador_pode_decidir_etapa` exigem etapa atual e aprovador diferente do solicitante. Medido: 0 etapas aprovadas pelo próprio solicitante.
- **P0 (S-02) — fila antiga de integração.** Condição: qualquer usuário autenticado. Causa: a política `outbox_authenticated_enqueue` permite INSERT em `integration_outbox` e a tabela não restringe `target` nem `endpoint`; o worker usa o endereço da linha quando ele não começa por `env:` (`supabase/functions/process-outbox/destino.ts:24`), assina com o segredo do barramento quando o alvo é `finance` ou `estoki` (`:43-47,76-85`) e envia (`process-outbox/index.ts:73-92`). Cron ativo (job 18). Estado em produção: 0 linhas.
- 43 das 50 funções usam a chave `service_role`, que passa por cima da RLS; papel e empresa dependem de cada função conferir. Não conferem: `workflow-engine`, que decide sem papel nem aprovador e chama a segregação de função com `entity_id` vazio (`workflow-engine/index.ts:128-169`; sem chamador na tela hoje); `scim-v2`, sem escopo de empresa (`scim-v2/index.ts:151,158,185,245,267`); `check-sla-alerts`, que aceita qualquer JWT para a varredura global (`:104-109`); `fiscal-orchestrator`, sem papel (`:86-146`, latente: os segredos fiscais não existem); funções administrativas com admin global (`_shared/security.ts:377-380`).
- 9 funções `SECURITY DEFINER` executáveis por `anon`: `check_login_access`, `current_tenant_id`, `get_email_lockout_status`, `get_my_organization`, `get_user_grupo_id`, `has_role`, `is_account_locked`, `log_login_attempt`, `tenant_in_my_group`. O caso `has_role` era P0 em 14/11 e continua aberto (`has_function_privilege('anon', ...)` = true).
- 4 views sem `security_invoker`: `evento_fila_motivos`, `evento_fila_saude`, `evento_rota_entrada`, `evento_rota_saude`.
- A rejeição de etapa não confere a ordem (só a aprovação confere); `solicitacoes_update_admin_coord` deixa admin e coordinator mudarem o status direto, sujeito ao gatilho de transição.
- Papéis em uso: 5 admin e 9 buyer. Cinco dos 7 papéis do enum nunca foram atribuídos e 36% dos usuários são administradores.
- 8 rotas sem papel na tela.
- Vazamento entre empresas latente (hoje há 1 empresa): relatório semanal, pedidos SPOT e carrinho do portal SPOT não separam empresa (`weekly-report/index.ts:33-38,70-74`, `spot-api/index.ts:551`, `spot-proxy/index.ts:501-516`).

**Gaps para 10/10:** nenhuma função com chave de serviço decide sem conferir papel e empresa; `anon` sem EXECUTE em função que não precisa; papéis de menor privilégio realmente usados.

**Ações:** A-02, A-09, A-11.

### 4. BANCO DE DADOS — **7** (peso ×2)

**Evidências**
- 0 tabelas sem chave primária; 315 FKs, todas com ON DELETE explícito (213 RESTRICT, 80 CASCADE, 22 SET NULL); 165 CHECKs; 54 UNIQUEs; 0 colunas `timestamp` sem fuso (386 `timestamptz`); 0 colunas de dinheiro em ponto flutuante; 0 funções `SECURITY DEFINER` sem `search_path`.
- Migrations versionadas com ledger: 574 = 574 (P0 de 14/11 resolvida); `ledger-drift.yml` confere sha256. As versões usam data futura para ordenar (última `20270103090000`).
- Rollback escrito para 132 de 572 migrations (23,1%).
- Sobra: 74 tabelas vazias; 157 índices não únicos nunca usados (3,5 MB); 33 colunas de valor em `numeric` sem escala (38 com escala); 16 de 35 colunas `status` em texto sem CHECK; 1 FK sem índice (`fornecedor_homologacao_checklist.tenant_id`); `btree_gist` em `public`; 14 políticas chamam `auth.uid()` sem subselect.
- Conexão: `max_connections` 60, com 25 em uso na medição; pooler em modo transação disponível na porta 6543; `statement_timeout` de 120 s.
- Exposição: rede do banco aberta a `0.0.0.0/0` e `ssl_enforcement` desligado (retrato `supabase/project-config.md`); PITR desligado.
- Consultas mais caras vindas da API (`pg_stat_statements`): lista de fornecedores com média de 1.269 ms e máximo de 3.241 ms em 62 chamadas, numa tabela de 1.954 linhas; `pg_timezone_names` com 873 ms em 81 chamadas; solicitações filtradas com 363 ms de média e 2.466 ms de máximo.
- `types.ts` gerado do banco pelo pipeline (`types-sync.yml`); PR automática #1401 aberta em 25/12.

**Gaps para 10/10:** backup com restauração provada; rede fechada e SSL obrigatório; rollback para toda migration destrutiva; sobra removida; valores com escala e status com CHECK.

**Ações:** A-03, A-14, A-18, A-26.

### 5. CI/CD — **6** (peso ×1)

**Evidências**
- 21 workflows; 66 de 66 `uses:` fixados por SHA; 0 `pull_request_target`; permissões mínimas no topo; CodeQL configurado (default setup, semanal, 5 linguagens); secret scanning e push protection ligados; atualizações de segurança do Dependabot ligadas; 0 alertas abertos de code scanning e de Dependabot; 1 alerta de secret scanning, resolvido como falso positivo (`scripts/ci/inventario-types/banco.unit.mjs:18`).
- `main` verde em `c56fba1`.
- Proteção da `main`: o único check obrigatório é `Contratos da automação local`, que não roda lint, typecheck nem teste do app (`.github/workflows/automation-local.yml:40-45`). Zero revisões exigidas, `enforce_admins` desligado, sem rulesets. O pipeline real é informativo e o merge publica em produção.
- Segredos de produção no nível do repositório (28 nomes, entre eles `SUPABASE_DB_URL` e `SUPABASE_ACCESS_TOKEN`), lidos por workflow que roda em `pull_request` (`main.yml:18-19,75,173-176,192,288-289`). Só `aplicar-migration-prod.yml:70` usa `environment`, e o ambiente `banco-producao` permite autoaprovação (`prevent_self_review: false`, `can_admins_bypass: true`). Os ambientes `Production`, `Preview` e `copilot` não têm regra.
- `SUPABASE_SERVICE_ROLE_KEY` é lido pelo `main.yml` e não existe entre os 28 segredos: a suíte de RLS entre empresas não roda (dimensão 17).
- Build de produção só depois do merge (`guards.yml:199`); `bun install` sem lock congelado (`main.yml:30,33,113,280`); `package-lock.json` com 1.132 de 1.362 entradas sem `integrity`; `main.yml` sem `timeout`, `concurrency` e cache, com nome herdado de outro projeto ("Freight Quest CI/CD").
- `deploy-edge-functions.yml` apaga de produção toda função que não esteja no repositório, sem teto (`:168-178,238-275`); 5 workflows de provisionar segredo sem `environment`.
- `continue-on-error` em `inventario-estado-semanal.yml:140,188` e `types-sync.yml:518`.
- Segredos com nome de resto de teste: `ZZ_QA_SQL` e `ZZ_QA_SQL2` (criados em 28/11).
- 1 deploy de produção com estado BLOCKED na Vercel em 25/12 (commit `dcea2a0`, #1397); os 4 seguintes ficaram READY. Causa não investigada.

**Gaps para 10/10:** os testes do app bloqueando o merge; build antes do merge; segredo de produção só em ambiente protegido; lock congelado.

**Ações:** A-05, A-25.

### 6. DATA INTEGRITY — **5** (peso ×3)

**Evidências**
- Forte no banco: gatilhos de transição de status em solicitações, pedidos, cotações e pagamentos; guardas `guard_pedido_exige_solicitacao_aprovada`, `guard_pedido_item_congelado`, `guard_pedido_exclusao_por_status`, `guard_pedido_cancelamento_exige_motivo`, `guard_workflow_status_legitimo`, `validar_decisao_approval_step`; numeração por gatilho (`assign_numero_sequencial`); `audit_logs` só de acréscimo, com cadeia de hash (`z_audit_logs_append_only`, `z_audit_logs_hash`, `z_audit_logs_no_truncate`, `tr_enforce_audit_integrity`).
- Pedido de compra criado pela tela em 5 a 6 escritas separadas, sem transação, com total em ponto flutuante (`src/features/pedidos/hooks/usePedidos.ts:192-300`, `:263`, `:286`; `src/pages/gerar-ordem/GerarOrdem.tsx:245-246,395,424-432`).
- **Medido em produção:** dos 34 pedidos, 28 não têm item. Dos 6 com itens, em 5 o `valor_total` do pedido não bate com itens + frete − desconto (razão total/itens entre 0,83 e 1,04). Não existe gatilho que recalcule o total, e o pedido não tem coluna de imposto: se a diferença for imposto, ele não fica registrado.
- Número de reserva `PED-${Date.now()}` quando a numeração falha (`usePedidos.ts:215`, `src/hooks/useSolicitacoes.ts:301`, `src/components/compras/NovaSolicitacaoModal.tsx:338`).
- Aprovação em um clique é UPDATE direto mais trilha gravada à parte (`src/features/aprovacoes/decidirSolicitacao.ts:75-84,101-115`); o fechamento do workflow e o histórico não leem o erro (`src/hooks/useApprovalWorkflow.ts:459,469,473,510,511,543`). **Medido:** `approval_history` tem 0 linhas para 294 workflows; `audit_logs` tem 88 linhas no total (20 create, 52 update, 6 delete, 10 view) para 296 solicitações e 34 pedidos. A trilha é gravada pelo cliente.
- Datas: coluna DATE lida com `new Date()` mostra o vencimento um dia antes no fuso do Brasil (`src/pages/pagamentos/Pagamentos.tsx:299`, `PagamentoDetailModal.tsx:315`; 62 casos em 34 arquivos); "hoje" calculado em UTC em 42 pontos.
- Idempotência por hash do corpo guardada por 90 dias: repetir um pedido legítimo igual dentro de 90 dias devolve a resposta antiga (`_shared/idempotency.ts:28-43,87-93`). Escalonamento de aprovação em 4 escritas sem transação (`check-approval-escalations/index.ts:96-175`). Retry de POST no pedido ao fornecedor SPOT (`spot-api/index.ts:417-425`).
- A sonda diária do CI publica um evento de prazo contra um pedido real de produção e a limpeza não devolve o valor anterior (`.github/workflows/teste-diario-barramento-kit.yml:70-76,89-102,139-147` → `supabase/functions/eventos-inbox/index.ts:115` → `supabase/migrations/20261215140000_recebe_prazo_prometido_do_champions.sql:114-115`).
- Sem restauração provada (dimensão 20): uma perda de dado hoje não tem caminho de volta testado.
- Mojibake de 14/11 corrigido: 0 de 6 linhas em `sourcing_event_lots.nome`.

**Gaps para 10/10:** pedido criado numa transação no banco, com total derivado dos itens; trilha gravada pelo banco; data sem fuso tratada como data; nenhuma sonda sobre registro real.

**Ações:** A-07, A-10, A-12, A-13, A-22.

### 7. DOCUMENTAÇÃO — **6** (peso ×1)

**Evidências**
- Material vivo e conferido por máquina: `AGENTS.md`, `docs/agentes/`, contexto gerado a cada hora na branch `contexto`, `docs/ci/README.md` e `docs/mapa/MATRIZ_EDGE_TABELA.md` gerados e cobrados por `--check`, guard de link quebrado em `.md`.
- `README.md` da raiz ainda é o modelo do Lovable ("Welcome to your Lovable project"); 2 ADRs, ambos defasados; 1 runbook, que é modelo; sem CHANGELOG, OpenAPI, CODEOWNERS, modelo de PR e LICENSE.
- 20 contradições entre documento e código. As que mais atrapalham: três versões do rito de DDL (`AGENTS.md:103,114` × `docs/agentes/banco.md:86-91` × `docs/agentes/github-ci.md:106` × `aplicar-migration-prod.yml:3,210-268`); `contexto.yml:25` e `guards.yml:11,197-198` dizem "repo privado" e o repositório é público; `branch-hygiene-audit.yml:7,24` diz que code scanning está desligado; `types-sync.yml:490-491` diz que não há branch protection; `supabase/config.toml` diz "GET público" para `dependency-health` e o código exige JWT; `teste-diario-barramento-kit.yml:2` diz 09:53 UTC e o cron é 10:47.
- Este próprio documento ficou parado de 14/11 a 25/12 com 9 etapas resolvidas sem registro.

**Gaps para 10/10:** README real; um só rito de DDL; contradições zeradas; ADR e runbook de verdade.

**Ações:** A-23, A-24.

### 8. INFRA / DEVOPS — **4** (peso ×1)

**Evidências**
- Vercel (Vite, Node 24, proteção por SSO em `all_except_custom_domains`) e Supabase gerenciado em us-west-2. Sem domínio próprio: endereços `*.vercel.app`.
- Ambiente único: não há banco local nem homologação (`AGENTS.md:97-99`). O CI roda contra produção, inclusive tentativa de login (`tests-e2e/auth-navigation.spec.ts:28-32`) e tentativa de INSERT em `audit_logs` (`tests-rls/rls-isolation.test.ts:84-91`). Duas sondas diárias escrevem em produção.
- Infra como código parcial: `supabase/config.toml`, migrations e `vercel.json`. Configuração de Auth, rede e backup fica só no painel; o retrato `contexto` registra e não aplica.
- Banco exposto à internet sem exigir SSL; PITR desligado (dimensão 4).
- Banco em us-west-2 para usuários no Brasil (latência não medida).
- Cabeçalhos em `vercel.json`: CSP com `'unsafe-inline'` em `script-src` e curinga `https://*.supabase.co` (`vercel.json:9`, `index.html:45`); CSP Report-Only sem `report-to` (`vercel.json:13`); `Referrer-Policy`, `Permissions-Policy` e `X-Frame-Options` presentes.
- Rollback de tela disponível: os deploys anteriores constam como candidatos na Vercel.
- E-mail transacional pelo SMTP padrão do provedor (`smtp_host` nulo, `rate_limit_email_sent` 2).

**Gaps para 10/10:** ambiente de teste separado; rede e SSL do banco fechados; configuração de painel versionada; SMTP próprio.

**Ações:** A-10, A-14, A-20.

### 9. LOGGING / MONITORING — **5** (peso ×1)

**Evidências**
- `EdgeLogger` com id de requisição; `telemetry_logs` (73.688 linhas, 44 MB) com função de retenção; `edge_function_calls`; `system_alerts` com despacho por `alert-dispatcher` (com lease).
- 17 das 50 funções não usam `EdgeLogger`; 69 `console.*` crus; 31 leituras cruas de `x-request-id`; 20 respostas devolvem a mensagem de exceção crua ao cliente; 61 toasts na tela mostram `error.message` cru.
- Em 24 h, 550 de 1.440 chamadas do `alert-dispatcher` e cerca de 40% das chamadas dos outros crons ficaram sem código de resposta registrado em `edge_function_calls`.
- Dado pessoal em log: e-mail no follow-up de cotação (`check-cotacao-followup/index.ts:173,176`); endpoint de push (`send-push-notification/webpush.ts:309,317,350,361`).
- O cron `edge-sync-check-respostas` falhou 296 vezes seguidas, de 23/12 17:00 a 24/12 17:35 UTC (coluna inexistente em `system_alerts`), até ser corrigido.
- Segredos de canal de alerta lidos pelo código e ausentes (`RESEND_API_KEY`, `SLACK_WEBHOOK_URL`). Os alertas HIGH e CRITICAL constam como `delivered`; o destino não foi verificado.

**Gaps para 10/10:** log padrão nas 50 funções; nenhum erro cru ao cliente; toda chamada de cron com resultado registrado; dado pessoal fora do log.

**Ações:** A-16.

### 10. OBSERVABILIDADE — **5** (peso ×1)

**Evidências**
- Existe: `health-dashboard`, `dependency-health`, scanners de saúde do banco (drift de `SECURITY DEFINER`, consulta lenta), `backup-sentinela.yml`, sondas diárias do barramento, `notifica-falha-main.yml` (abre issue quando a `main` quebra) e o retrato `contexto` a cada hora.
- Sem rastreio de erro na tela nem nas funções: o código não inicializa Sentry (`vite.config.ts:165-167`, `sourcemap: false`). Existe conta Sentry do dono; os projetos dela não foram listados nesta auditoria.
- Sem tracing distribuído, sem SLO, Web Analytics da Vercel desligado. Monitor externo de disponibilidade: não verificado fora do repositório.
- 88 alertas em 7 dias (36 CRITICAL, 41 HIGH, 10 MEDIUM, 1 LOW), 13 ainda abertos, para 4 usuários ativos: risco de fadiga de alerta.
- `notifica-falha-main.yml` não vigia `teste-diario-barramento-kit` nem `dependency-review`.

**Gaps para 10/10:** erro de tela e de função rastreado com contexto; alerta com dono e limiar revisto; indicador de saúde do fluxo de compra.

**Ações:** A-15.

### 11. LÓGICA DE NEGÓCIO — **5** (peso ×1)

**Evidências**
- Fluxo solicitação → aprovação → cotação → pedido → pagamento com regra no banco: transições, segregação de função, ordem de etapas e autoaprovação abaixo do piso (`auto_approve_low_value_solicitacao`: piso = menor entre `approval_rules.valor_min` e `cost_centers.approval_threshold`, padrão R$ 1.000).
- **Uso real:** 296 solicitações, 287 pendentes. 294 workflows e 294 etapas, todos pendentes, nenhuma etapa decidida. 1 solicitação aprovada e 2 concluídas. 34 pedidos (24 entregues), 61 cotações, 3 pagamentos. O workflow por etapas nunca completou um ciclo em produção; a aprovação em um clique é o caminho usado.
- Alçada DD-135 (R$ 2.500 / 5.000 / 10.000 / 50.000) só existe como rótulo na tela (`src/features/aprovacoes/alcadaSolicitacao.ts:32-49`, `pendingApprovalsData.ts:61-70`). No banco há o piso de autoaprovação e 4 linhas em `approval_rules`.
- Rejeição sem conferir estado (`src/hooks/useApprovalWorkflow.ts:500-503`).
- XBZ: todas as escritas respondem 501 (`_shared/xbz_client.ts:114-116,520-531`, `xbz-proxy/index.ts:309-369`) e a tela ainda chama (`src/hooks/useXbzIntegration.ts:530,564`). `erp-sync` não persiste o que lê. `punchout-setup` é simulação. `generate-contract-pdf` devolve HTML com razão social fixa (`:175`).
- SPOT: pedido ao fornecedor sem vínculo com pedido aprovado e sem schema (`spot-api/index.ts:608-611`).
- Validador de CNPJ só numérico, dentro de hook e sem teste (`src/hooks/useFornecedores.ts:106-120`); o formato alfanumérico da Receita Federal não passa.

**Gaps para 10/10:** um caminho de aprovação, com alçada cobrada no banco; nenhum botão que termina em 501; pedido ao fornecedor só a partir de pedido aprovado.

**Ações:** A-12, A-19.

### 12. MANUTENIBILIDADE — **6** (peso ×1)

**Evidências**
- 240 arquivos com mais de 200 linhas, 46 com mais de 500 e 3 com mais de 1.000; 26 componentes ou hooks com corpo de 500 linhas ou mais; 596 literais de status em 101 arquivos; 0 TODO.
- 3 lockfiles (`bun.lock`, `bun.lockb` parado desde 20/11, `package-lock.json`); 11 dependências sem uso.
- Catraca de lint (727 avisos de base em `scripts/ci/lint-ratchet.baseline.json`), guard de componente órfão e de ciclo de import.
- Histórico: 98,6% dos commits no padrão; 55% são `fix`; 0 reverts; 5 commits sem PR identificável (`5f273a0`, `77ddaeb`, `c048d0d`, `4452533`, `4813eb0`).
- Sem Prettier, husky e `.editorconfig`. Funções sem `deno.json`.

**Gaps para 10/10:** arquivos menores; status em um só lugar; um lockfile; formatação automática.

**Ações:** A-27.

### 13. OPERACIONALIDADE — **5** (peso ×1)

**Evidências**
- 48 crons ativos; no histórico retido, 45.121 execuções com sucesso e 932 com falha (98%).
- Segredos lidos pelo código e ausentes: `RESEND_API_KEY`, `SLACK_WEBHOOK_URL`, `APP_URL`, `SEFAZ_*`, `PROMO_TAREFAS_WEBHOOK_SECRETS`, `PROMO_EVENTOS_CRON_SECRET`.
- Rate limit em 19 das 50 funções, e ele falha aberto (`_shared/rate_limit.ts:34-38`); 4 `fetch` sem timeout.
- Sem feature flag de execução; sem rito de incidente (`DOCS/SECURITY.md:94` manda abrir issue pública); o runbook é modelo.
- Ferramentas de carga e de migração ainda publicadas em produção: `system-simulation`, sem teto de iterações (`:23-28`), e `migrate-storage-paths`, cujo padrão não é simulação (`:116`).
- Migrations aplicadas no merge; DDL manual por `aplicar-migration-prod.yml` com confirmação digitada.

**Gaps para 10/10:** todo segredo lido existe ou a função está desligada; rate limit que nega na falha; runbook e rito de incidente; ferramenta de uso único fora de produção.

**Ações:** A-22, A-23, A-26.

### 14. PERFORMANCE — **5** (peso ×1)

**Evidências**
- Banco pequeno (160 MB), e a lista de fornecedores leva 1.269 ms em média (dimensão 4).
- 179 leituras sem limite na tela, 52 delas com `*`; `fetchAllRows` pagina sem `order` (`src/lib/paginatedFetch.ts:41`) sobre um `max_rows` de 1.000.
- Sem orçamento de bundle (o script citado em `scripts/ci/check-bundle-secrets.mjs:6` não existe); sem tratamento de chunk velho depois de deploy, com cerca de 20 deploys por dia.
- N+1 em `admin-usuarios` (`:67-71`); `weekly-report` sem paginação (`:33-38`).
- Teste de carga existe, nunca rodou e aponta para produção (`src/tests/load/backend-stress.yml:2`).
- 14 políticas com `auth.uid()` sem subselect; 157 índices sem uso.

**Gaps para 10/10:** as consultas do dia a dia abaixo de 200 ms; leitura sempre paginada e ordenada; orçamento de bundle no CI; carga medida fora de produção.

**Ações:** A-18.

### 15. QUALIDADE DE CÓDIGO — **6** (peso ×1)

**Evidências**
- `strict` ligado; ESLint com catraca; 3 `any` em código de produção; 0 TODO; mensagem de commit conferida no CI (`scripts/ci/commit-msg-lint.mjs`).
- 33 `await supabase...` com o erro ignorado; 101 `as unknown as` em 60 arquivos; 5 `console.*` na tela.
- Nenhuma revisão, humana ou automática, é obrigatória antes do merge (dimensão 5).
- 24 arquivos de teste (107 casos) só conferem o texto do código-fonte.
- BOM e mojibake em `supabase/functions/punchout-encrypt/index.ts:1,29`.

**Gaps para 10/10:** nenhum erro ignorado; revisão obrigatória; formatação automática.

**Ações:** A-05, A-27, A-29.

### 16. SEGURANÇA — **3** (peso ×3)

**Evidências**
- Bom: nenhum segredo real na árvore atual; secret scanning com push protection; 0 alertas abertos; CORS por lista de origens (`_shared/security.ts:65-82`); AES-256-GCM para credenciais de ERP e punchout; nenhum SQL dinâmico; `external-db-bridge` com lista fechada de 2 views; `anon` sem grant de tabela; XSS de 14/11 no `spot-proxy` resolvido (0 `innerHTML`).
- **P0:** S-01 (dimensão 2) e S-02 (dimensão 3).
- **P1 — SSRF com leitura (S-06):** `erp-sync` busca o endereço gravado na conexão sem validar destino e devolve parte da resposta (`_shared/erp_connector.ts:149-163`, `erp-sync/index.ts:99-101,111`). Condição: admin ou coordinator.
- **P1 — credenciais no histórico de um repositório público (S-09):** senha de conta de QA como valor padrão em `supabase/functions/telemetry/index.test.ts` no commit `5ae1935` (removida em `07960cf`); `.env` e a chave de acesso do antigo `migrate-helper` em tags `arquivo/*` (`docs/auditoria/TAGS_ARQUIVO_AUDITORIA_261224.md:30,44-47`). O `migrate-helper` devolvia a chave de serviço e a URL do banco a quem tivesse aquela chave. A rotação não está documentada (`docs/agentes/deploy.md:34-39`).
- **P1 — retrato de segurança em branch pública:** `contexto.yml:49,229,411-412` publica a cada hora lints de segurança, políticas, grants, nomes do Vault e configuração de Auth. O YAML ainda diz "repo privado" (`:25`).
- **P1 — segredo de produção ao alcance de workflow de PR** (dimensão 5) e **banco aberto à internet sem SSL obrigatório** (dimensão 4).
- **P2:** 19 achados (S-11 a S-29) no Anexo A. Os de maior alcance: chaves de serviço de outros dois sistemas (CRM e catálogo) guardadas como segredo deste (S-14); credencial de fornecedor em query string e em fila do banco (S-15, S-16); rate limit que falha aberto (S-17); documento fiscal enviado a provedor externo de IA sem registro de base legal (S-28).
- Tela: CSP com `'unsafe-inline'` em `script-src`; cache do React Query em `localStorage`, em claro, por 24 h (`src/App.tsx:39-46`, `src/lib/query-client.ts:46-49`); `robots: index, follow` num sistema interno; `DOMPurify.sanitize` aplicado a texto puro (`src/components/compras/NovaSolicitacaoModal.tsx:331-332`; 0 registros afetados em produção).

**Gaps para 10/10:** as duas P0 fechadas; destino de toda chamada de saída validado; histórico e branch pública sem material sensível, com rotação registrada; CSP sem `unsafe-inline`.

**Ações:** A-01, A-02, A-04, A-08, A-14, A-20, A-21.

### 17. TESTES — **6** (peso ×2)

**Evidências**
- Volume: 526 arquivos Vitest (~4.850 casos; 85 de fornecedor excluídos) com cobertura mínima de 54/47/48/56 (`vitest.config.ts:64-69`); 82 arquivos Deno (753 casos); 21 provas SQL; 8 specs Playwright (32 testes).
- E2E: 0 testes autenticados (`playwright.config.ts:3-8`); 12 dos 32 em `/__dev/*`. O fluxo de compra não é exercitado de ponta a ponta.
- RLS entre empresas não roda no CI (`tests-rls/rls-isolation.test.ts:103-106` × `main.yml:130-132`; o segredo necessário não existe).
- 22 das 50 funções sem teste, entre elas `webauthn-authenticate`, `spot-api`, `xbz-proxy` e as 4 de IA.
- 24 arquivos (107 casos) só conferem texto do código-fonte.
- Tudo roda contra produção; o teste de carga nunca rodou.

**Gaps para 10/10:** E2E logado do fluxo de compra; RLS entre empresas no CI; teste nas funções que autenticam e nas que compram; ambiente de teste.

**Ações:** A-10, A-29.

### 18. TIPAGEM — **7** (peso ×2)

**Evidências**
- `strict: true`; `types.ts` (12.502 linhas, 184 tabelas) gerado do banco e sincronizado por PR automática; 3 `any` em produção.
- Sem `noUncheckedIndexedAccess`; 101 `as unknown as`; sem tipos comuns entre tela e funções; tipos de formulário escritos à mão (Zod em 2 de 110 telas); funções sem lock e com 6 versões do cliente; `TelemetryContract` importado e não usado (`telemetry/index.ts:8`).

**Gaps para 10/10:** contrato único entre tela e função; índice sempre checado; casts justificados.

**Ações:** A-28.

### 19. VALIDAÇÃO — **5** (peso ×2)

**Evidências**
- Banco: 165 CHECKs e gatilhos de validação; buckets com limite de 5 a 25 MB e lista de MIME em 4 de 5 (`tarefas-anexos` sem lista).
- Funções: Zod em 12 de 50. Sem teto de corpo antes da autenticação em 3 receptores públicos (`punchout-receive/index.ts:119`, `_shared/promo-tarefas/http.ts:61`, `receive-os-sync/index.ts:174`). XML do punchout montado por interpolação (`punchout-setup/index.ts:124,128,136`). HTML de e-mail sem escape (`check-cotacao-followup/index.ts:149-158`).
- Endereços de destino (webhook, ERP, push, fila antiga) sem validação (dimensão 16).
- Tela: React Hook Form e `@hookform/resolvers` instalados e sem uso; Zod em 2 de 110 telas; 2 uploads sem conferir tamanho e tipo no cliente (`ContractDetailsModal.tsx:149`, `NovaSolicitacaoModal.tsx:431`); CNPJ (dimensão 11).

**Gaps para 10/10:** schema em toda entrada de servidor; teto de corpo; formulário de escrita com schema compartilhado.

**Ações:** A-08, A-17.

### 20. OPERAÇÕES (PROCESSOS) — **4** (peso ×1)

**Evidências**
- Backup: PITR desligado. O backup físico gerenciado consta como habilitado (`walg_enabled: true`), mas a sentinela registrou lista de backups vazia em 11/12 (`backup-sentinela.yml:13-18`). `scripts/backup/backup-db.sh` existe e não está agendado. Restauração nunca testada (`DOCS/BACKUP_STRATEGY.md:157`).
- Deploy automático no merge, cerca de 20 por dia, sem canário; rollback de tela pela Vercel; rollback de banco escrito para 23% das migrations.
- Sem rito de incidente, sem plantão, sem pós-incidente.
- Acesso: 5 administradores em 14 usuários, sem MFA, sem revisão periódica documentada.

**Gaps para 10/10:** restauração testada com data; rito de incidente; revisão de acesso; deploy com freio para mudança de risco.

**Ações:** A-03, A-06, A-23.

---

## Fase 2 — Consolidação

### Scorecard

```
╔══════════════════════════════════╦═══════╦═══════════════════════════════════════════╗
║ DIMENSÃO                         ║ NOTA  ║ GAP PRINCIPAL PARA 10/10                  ║
╠══════════════════════════════════╬═══════╬═══════════════════════════════════════════╣
║ 1.  Arquitetura                  ║  5/10 ║ Dados fora da tela; 1 só fila de eventos  ║
║ 2.  Autenticação                 ║  3/10 ║ Passkey segura, MFA admin, bloqueio real  ║
║ 3.  Autorização                  ║  5/10 ║ Função de servidor checar papel e empresa ║
║ 4.  Banco de Dados               ║  7/10 ║ Backup provado, rede fechada, menos sobra ║
║ 5.  CI/CD                        ║  6/10 ║ Testes do app bloquearem o merge          ║
║ 6.  Data Integrity               ║  5/10 ║ Pedido atômico e total calculado no banco ║
║ 7.  Documentação                 ║  6/10 ║ README real, 1 só rito de migration       ║
║ 8.  Infraestrutura / DevOps      ║  4/10 ║ Ambiente de teste separado da produção    ║
║ 9.  Logging / Monitoring         ║  5/10 ║ Log padrão nas 50 funções, sem erro cru   ║
║ 10. Observabilidade              ║  5/10 ║ Rastreio de erro de tela e de servidor    ║
║ 11. Lógica de Negócio            ║  5/10 ║ 1 caminho de aprovação com alçada real    ║
║ 12. Manutenibilidade             ║  6/10 ║ Arquivos menores, status em 1 só lugar    ║
║ 13. Operacionalidade             ║  5/10 ║ Runbook de incidente, segredos completos  ║
║ 14. Performance                  ║  5/10 ║ Lista de fornecedores abaixo de 200 ms    ║
║ 15. Qualidade de Código          ║  6/10 ║ Erro nunca ignorado; revisão de PR        ║
║ 16. Segurança                    ║  3/10 ║ Fechar 2 P0 e a exposição no repo público ║
║ 17. Testes                       ║  6/10 ║ E2E logado e RLS entre empresas no CI     ║
║ 18. Tipagem / Type Safety        ║  7/10 ║ Tipos comuns tela x servidor; menos cast  ║
║ 19. Validação                    ║  5/10 ║ Schema em toda entrada de servidor        ║
║ 20. Operações (Processos)        ║  4/10 ║ Restore testado e rito de incidente       ║
╠══════════════════════════════════╬═══════╬═══════════════════════════════════════════╣
║ NOTA GERAL PONDERADA             ║5,0/10 ║ soma 165 / pesos 33                       ║
╚══════════════════════════════════╩═══════╩═══════════════════════════════════════════╝
```

**Cálculo:** ×3 (Segurança 3 + Autenticação 3 + Autorização 5 + Data Integrity 5) = 48 · ×2 (Banco 7 + Tipagem 7 + Validação 5 + Testes 6 + Arquitetura 5) = 60 · ×1 (CI/CD 6 + Documentação 6 + Infra 4 + Logging 5 + Observabilidade 5 + Lógica 5 + Manutenibilidade 6 + Operacionalidade 5 + Performance 5 + Qualidade 6 + Operações 4) = 57 → 165 / 33 = **5,0**.

| Dimensão | 14/11 | 25/12 | Por que mudou |
|---|---|---|---|
| Autenticação | 8 | 3 | Leitura do fluxo de passkey, do bloqueio e do MFA; antes só a existência deles foi contada |
| Segurança | 5 | 3 | As P0 de 14/11 fecharam; apareceram 2 novas P0 e a exposição em repositório público |
| Data Integrity | 7 | 5 | Consulta ao banco: total de pedido divergente, histórico de aprovação vazio |
| Testes | 8 | 6 | Leitura do que os testes provam: 0 E2E logado, RLS entre empresas fora do CI |
| Banco de Dados | 7 | 7 | Ledger resolvido; backup e rede abertos pesam contra |
| Demais | 6 a 8 | 4 a 7 | Mesmo motivo: medição em vez de contagem |

### Top 10 ações por ROI

```
[P0] [AUTENTICAÇÃO] — A-01 Fechar a tomada de conta pelo login por passkey
├── Impacto: Alto
├── Esforço: Baixo
├── Tipo: Código + Migration
├── Arquivos afetados: supabase/functions/webauthn-authenticate/index.ts; nova migration de política em public.webauthn_challenges
├── Descrição técnica: (1) na etapa final, tirar o e-mail do dono da credencial (auth.admin.getUserById(storedCred.user_id)) e nunca do corpo; (2) buscar o desafio por um id emitido pelo servidor na etapa inicial e amarrado ao user_id da credencial; (3) remover a política "Users can create their own challenges" e revogar INSERT/UPDATE/DELETE de authenticated na tabela (só a função grava); (4) derivar rpId e origem de configuração, não do cabeçalho Origin. Como há 0 passkeys em uso, o passo 3 sozinho já fecha a falha e pode entrar primeiro.
└── Critério de aceite: INSERT em webauthn_challenges como authenticated devolve 42501; teste Deno prova que a etapa final com e-mail de terceiro no corpo devolve sessão do dono da credencial ou erro; pg_policies sem política de INSERT para public/authenticated na tabela.

[P0] [AUTORIZAÇÃO] — A-02 Fechar a fila antiga de integração para o cliente
├── Impacto: Alto
├── Esforço: Baixo
├── Tipo: Migration + Código
├── Arquivos afetados: nova migration em public.integration_outbox e cron; supabase/functions/process-outbox/destino.ts; supabase/functions/process-outbox/index.ts
├── Descrição técnica: (1) remover a política outbox_authenticated_enqueue e revogar INSERT de authenticated; (2) em destino.ts:24, recusar endereço que não comece por "env:" e nunca assinar para endereço vindo da linha; (3) como a fila não tem produtor (0 linhas) e o kit novo a substitui, desagendar o job outbox-worker-1min e marcar a função para remoção (A-30).
└── Critério de aceite: INSERT em integration_outbox como authenticated devolve 42501; teste de destino.ts recusa "https://..." na linha; cron.job sem o job ativo ou função respondendo 410.

[P1] [OPERAÇÕES] — A-03 Backup com restauração provada
├── Impacto: Alto
├── Esforço: Médio
├── Tipo: Config + Processo
├── Arquivos afetados: .github/workflows/backup-sentinela.yml; scripts/backup/backup-db.sh; DOCS/BACKUP_STRATEGY.md
├── Descrição técnica: decidir entre ligar o PITR do Supabase (tem custo mensal) e agendar o dump lógico já escrito, cifrado e guardado fora do Supabase. Em qualquer das duas, restaurar uma vez num projeto descartável e comparar contagens das tabelas de negócio. Repetir o teste a cada trimestre.
└── Critério de aceite: DOCS/BACKUP_STRATEGY.md com data, duração e contagens de uma restauração real; sentinela verde com backup de menos de 24 h.

[P1] [SEGURANÇA] — A-04 Tirar o material sensível do alcance público
├── Impacto: Alto
├── Esforço: Baixo (rotação) / Médio (branch e histórico)
├── Tipo: Processo + Config
├── Arquivos afetados: segredos do Supabase e do GitHub; .github/workflows/contexto.yml; tags arquivo/*; docs/agentes/deploy.md
├── Descrição técnica: (1) girar a chave de serviço, a senha do banco, a senha da conta de QA e a chave do antigo migrate-helper, e registrar a data em docs/agentes/deploy.md; (2) decidir entre tornar o repositório privado e tirar da branch contexto os arquivos supabase/lints, policies, grants, vault e auth; (3) apagar as tags arquivo/* que carregam .env.
└── Critério de aceite: data de rotação registrada; busca por ".env" nas tags sem resultado; branch contexto sem os 5 arquivos ou repositório privado.

[P1] [CI/CD] — A-05 Fazer o pipeline real bloquear o merge
├── Impacto: Alto
├── Esforço: Baixo
├── Tipo: Config
├── Arquivos afetados: proteção da branch main; .github/workflows/main.yml; .github/workflows/guards.yml
├── Descrição técnica: tornar obrigatórios os checks Quality Gate, Unit & Integration Tests, End-to-End Tests e os guards; rodar o build de produção em PR; trocar bun install por bun install --frozen-lockfile; ligar enforce_admins.
└── Critério de aceite: PR com teste quebrado não consegue merge; API de proteção lista os checks; main.yml sem install sem lock.

[P1] [AUTENTICAÇÃO] — A-06 MFA para administrador e bloqueio que arma no servidor
├── Impacto: Alto
├── Esforço: Médio
├── Tipo: Migration + Código + Config
├── Arquivos afetados: funções public.hook_password_verification_attempt, log_login_attempt e has_role; src/lib/mfaSessao.ts; configuração de Auth
├── Descrição técnica: (1) o gancho de senha conta falhas por e-mail na janela e grava account_lockouts.locked_until; (2) has_role('admin') só vale com sessão aal2, ou política restritiva por aal nas tabelas sensíveis; (3) mfaSessao.ts falha fechado para quem tem fator; (4) sessions_timebox e sessions_inactivity_timeout com valor.
└── Critério de aceite: 5 senhas erradas pela API, sem a tela, geram locked_until; admin com sessão aal1 recebe 0 linhas em tabela sensível; os 5 administradores com fator cadastrado.

[P1] [DATA INTEGRITY] — A-07 Pedido criado numa transação, com total calculado no banco
├── Impacto: Alto
├── Esforço: Médio
├── Tipo: Migration + Código
├── Arquivos afetados: nova função public.criar_pedido_com_itens; gatilho em public.pedido_itens; src/features/pedidos/hooks/usePedidos.ts; src/pages/gerar-ordem/GerarOrdem.tsx
├── Descrição técnica: uma função SQL cria pedido e itens na mesma transação; gatilho recalcula pedidos.valor_total a partir de itens + frete − desconto (e imposto, se passar a existir coluna); remover o número de reserva PED-${Date.now()}; conferir os 5 pedidos divergentes com o Compras antes de corrigir valor.
└── Critério de aceite: consulta de divergência entre total e itens devolve 0; teste SQL prova que falha no meio não deixa pedido sem item; grep por "PED-${Date.now()}" sem resultado.

[P1] [SEGURANÇA] — A-08 Validar o destino de toda chamada de saída
├── Impacto: Alto
├── Esforço: Baixo
├── Tipo: Código
├── Arquivos afetados: novo supabase/functions/_shared/url_segura.ts; _shared/erp_connector.ts:158; send-push-notification/webpush.ts:296; alert-dispatcher/index.ts:221; process-outbox/destino.ts:24
├── Descrição técnica: um helper único exige https, resolve o host, recusa faixa privada, loopback e metadados, e não segue redirecionamento; para push, lista dos hosts dos serviços de push conhecidos.
└── Critério de aceite: teste Deno com http://, 127.0.0.1, 169.254.169.254 e host privado é recusado nos 4 pontos.

[P1] [AUTORIZAÇÃO] — A-09 Função com chave de serviço confere papel e empresa
├── Impacto: Alto
├── Esforço: Médio
├── Tipo: Código
├── Arquivos afetados: supabase/functions/workflow-engine/index.ts; scim-v2/index.ts; check-sla-alerts/index.ts; fiscal-orchestrator/index.ts; _shared/security.ts
├── Descrição técnica: workflow-engine exige que o chamador seja o aprovador da etapa e passa entity_id real à segregação de função (ou sai de produção, já que não tem chamador); scim-v2 limita toda operação à empresa do token; check-sla-alerts só por cron; fiscal-orchestrator exige papel; requireAdmin passa a ser por empresa.
└── Critério de aceite: teste por função com usuário comum devolve 403; scim-v2 com token da empresa A não lê usuário da empresa B.

[P1] [TESTES] — A-10 Parar de testar em cima da produção
├── Impacto: Alto
├── Esforço: Baixo (sonda) / Alto (ambiente)
├── Tipo: Config + Processo
├── Arquivos afetados: .github/workflows/teste-diario-barramento-kit.yml; .github/workflows/teste-diario-barramento-estoki.yml; .github/workflows/main.yml; tests-rls/; tests-e2e/
├── Descrição técnica: primeiro passo, de 1 dia: a sonda usa um pedido marcado como teste e devolve o valor anterior. Depois: projeto ou branch do Supabase só para CI (tem custo), com a suíte de RLS entre empresas e um E2E logado do fluxo solicitação → aprovação → pedido.
└── Critério de aceite: nenhuma escrita de CI em registro real (consulta por origem de teste); suíte de RLS entre empresas verde no CI; 1 E2E logado verde.
```

### Demais ações

| ID | Prior. | Dimensão | Ação | Impacto / Esforço | Tipo | Arquivos principais | Critério de aceite |
|---|---|---|---|---|---|---|---|
| A-11 | P1 | Autorização | Revogar EXECUTE de `anon` nas funções `SECURITY DEFINER` que não precisam (`has_role` primeiro) e ligar `security_invoker` nas 4 views `evento_*` | Alto / Baixo | Migration | nova migration | `has_function_privilege('anon', ...)` = false; lint de view sem alerta |
| A-12 | P1 | Lógica de Negócio | Escolher um caminho de aprovação (etapas ou um clique), encerrar os 294 workflows pendentes e levar a alçada DD-135 para o banco | Alto / Médio | Migration + Código | `approval_rules`, `src/features/aprovacoes/`, `src/hooks/useApprovalWorkflow.ts` | 0 workflow pendente órfão; solicitação acima da faixa não aprova sem o papel da faixa |
| A-13 | P1 | Data Integrity | Ler coluna DATE como data, sem fuso, e calcular "hoje" no fuso do Brasil | Alto / Médio | Código | `src/pages/pagamentos/Pagamentos.tsx:299`, `PagamentoDetailModal.tsx:315` e os 62 casos | teste com vencimento 31/12 mostra 31/12 às 22h de Brasília |
| A-14 | P1 | Infra | Ligar `ssl_enforcement` e restringir a rede do banco | Alto / Médio | Config | painel do Supabase; workflows que usam `SUPABASE_DB_URL` | conexão sem SSL recusada; retrato sem `0.0.0.0/0` |
| A-15 | P2 | Observabilidade | Rastreio de erro na tela e nas funções, com `report-to` na CSP | Médio / Médio | Código + Config | `vite.config.ts`, `src/main.tsx`, `_shared/logger.ts`, `vercel.json:13` | erro forçado em produção aparece com usuário, rota e versão |
| A-16 | P2 | Logging | `EdgeLogger` nas 17 funções que faltam, erro genérico com id no lugar das 20 respostas cruas, resultado de toda chamada de cron registrado | Médio / Médio | Código | `supabase/functions/*/index.ts` | grep por `console.` em funções = 0; `edge_function_calls` sem status nulo em 24 h |
| A-17 | P2 | Validação | Schema Zod nas 38 funções sem schema, teto de corpo nos 3 receptores públicos, formulário de escrita com schema, CNPJ com dígito e formato novo testados | Médio / Alto | Código | `supabase/functions/`, `src/hooks/useFornecedores.ts:106-120` | toda função rejeita corpo inválido com 400; corpo acima do teto com 413 |
| A-18 | P2 | Performance | Lista de fornecedores abaixo de 200 ms: `EXPLAIN`, `auth.uid()` em subselect nas 14 políticas, paginação no servidor; `fetchAllRows` com `order`; orçamento de bundle | Médio / Médio | Migration + Código | políticas de `fornecedores`; `src/lib/paginatedFetch.ts:41` | média em `pg_stat_statements` abaixo de 200 ms; CI falha se o bundle passar do teto |
| A-19 | P2 | Lógica de Negócio | Esconder ou implementar o que termina em 501 (XBZ), o que não persiste (`erp-sync`) e o que é simulação (`punchout-setup`) | Médio / Médio | Código | `src/hooks/useXbzIntegration.ts:530,564`; `_shared/xbz_client.ts` | nenhum botão da tela chama rota que responde 501 |
| A-20 | P2 | Segurança | CSP sem `'unsafe-inline'` em `script-src` e com host explícito; cache do React Query fora do `localStorage` ou só com dado não sensível; `robots` sem indexação | Médio / Médio | Config + Código | `vercel.json:9`, `index.html:45`, `src/App.tsx:39-46` | CSP sem `unsafe-inline`; `localStorage` sem dado de fornecedor ou pedido |
| A-21 | P2 | Segurança | Credencial de fornecedor fora de URL e de fila do banco | Médio / Médio | Código | `_shared/xbz_client.ts:311-313,504-506`; `spot-api/index.ts:177` | nenhuma credencial em query string nem em `net.*` |
| A-22 | P2 | Operacionalidade | Idempotência por chave do cliente; escalonamento em transação; rate limit que nega na falha | Médio / Médio | Código + Migration | `_shared/idempotency.ts:28-43,87-93`; `check-approval-escalations/index.ts:96-175`; `_shared/rate_limit.ts:34-38` | dois pedidos iguais com chaves diferentes são processados; falha da RPC de rate limit devolve 429 ou 503 |
| A-23 | P2 | Operações | Rito de incidente e runbook real; canal privado para falha de segurança | Médio / Baixo | Documentação + Processo | `DOCS/SECURITY.md:94`; `DOCS/RUNBOOKS/` | runbook com 3 cenários ensaiados; `SECURITY.md` sem issue pública |
| A-24 | P2 | Documentação | README real; um só rito de DDL; as 20 contradições corrigidas; ADR do kit de eventos | Médio / Baixo | Documentação | `README.md`, `AGENTS.md`, `docs/agentes/` | README descreve o sistema; rito de DDL em um lugar só |
| A-25 | P2 | CI/CD | `timeout`, `concurrency` e cache no `main.yml`; teto para remoção de função no deploy; `environment` nos 5 workflows de segredo; `prevent_self_review` | Médio / Baixo | Config | `.github/workflows/` | deploy que apagaria mais de N funções para e pede confirmação |
| A-26 | P3 | Banco / Arquitetura | Decidir módulo a módulo as 74 tabelas vazias e os 157 índices sem uso; CHECK nos 16 status em texto; escala nos 33 valores; tirar `system-simulation` e `migrate-storage-paths` de produção | Baixo / Alto | Migration | `supabase/migrations/` | inventário com decisão por módulo; lints sem índice não usado |
| A-27 | P3 | Manutenibilidade | Um lockfile; remover 11 dependências; fatiar os 3 arquivos acima de 1.000 linhas; status em constante; Prettier | Baixo / Médio | Código + Config | `package.json`, lockfiles | 1 lockfile; 0 arquivo acima de 1.000 linhas |
| A-28 | P3 | Tipagem | `noUncheckedIndexedAccess`; tipos comuns entre tela e função; `deno.json` com lock e 1 versão do cliente | Baixo / Médio | Config + Código | `tsconfig.app.json`; `supabase/functions/deno.json` | typecheck verde com a opção ligada |
| A-29 | P3 | Testes | Teste nas 22 funções sem teste (passkey, SPOT e XBZ primeiro); trocar os 24 arquivos que só conferem texto do fonte | Médio / Alto | Código | `supabase/functions/*/`, `src/**/*.test.ts` | 50 de 50 funções com teste de autenticação e de entrada inválida |
| A-30 | P3 | Arquitetura | Aposentar `integration_outbox` e `process-outbox`; mover `supabase.from` das telas para hooks por feature | Médio / Alto | Código + Migration | `supabase/functions/process-outbox/`; `src/**/*.tsx` | 0 `supabase.from` em `.tsx`; 1 fila de eventos |

### Roadmap em ondas

| Onda | Ações | Prazo sugerido |
|---|---|---|
| 🔴 **Quick Wins** | A-01, A-02, A-04 (rotação), A-05, A-08, A-11, primeiro passo da A-10 (sonda) | 1 a 3 dias |
| 🟠 **Sprint 1** | A-03, A-06, A-07, A-09, A-12, A-13, A-14 | 1 a 2 semanas |
| 🟡 **Sprint 2** | A-10 (ambiente), A-15 a A-25 | 2 a 4 semanas |
| 🟢 **Backlog** | A-26 a A-30 | conforme capacidade |

**Projeção, se as ondas forem cumpridas:** depois dos Quick Wins, Segurança, Autenticação e Autorização sobem para cerca de 5, 5 e 6, e a nota geral vai a cerca de 5,6. Depois da Sprint 1, cerca de 6,6. A projeção é estimativa: só uma nova medição confirma.

### Nota final

**5,0 / 10.** O Promo Supply V2 tem uma base de banco acima da média (RLS completa, regras de aprovação e trilha de auditoria no próprio banco, migrations com ledger) e uma disciplina de repositório rara (guards, catraca de lint, actions fixadas, contexto gerado). O que derruba a nota está em três lugares. Primeiro, nas funções de servidor, que usam a chave de serviço e nem sempre conferem quem pede: é ali que estão as duas falhas P0. Segundo, na operação: um único ambiente, sem restauração provada, com o pipeline de testes sem poder de bloqueio e cerca de 20 publicações por dia. Terceiro, na distância entre o que foi construído e o que é usado: 74 tabelas vazias, um workflow de aprovação que nunca fechou um ciclo e integrações que respondem 501. O caminho mais curto para subir é fechar as duas P0 e a exposição pública (dias), provar o backup e dar poder de bloqueio ao CI (uma a duas semanas), e só então decidir o que fica e o que sai dos módulos sem uso.

---

## Estado do plano de 14/11 (15 etapas)

| # | Etapa de 14/11 | Estado em 25/12 | Evidência |
|---|---|---|---|
| 1 | Fail-closed do `CRON_SECRET` | **Resolvida** | `supabase/functions/_shared/security.ts:275-297` |
| 2 | Permissões mínimas no `main.yml` | **Resolvida** | `.github/workflows/main.yml:12` |
| 3 | XSS no `spot-proxy` | **Resolvida** | 0 `innerHTML` em `supabase/functions/spot-proxy/index.ts` |
| 4 | Lixo na raiz | **Resolvida na árvore**; o material segue no histórico e em tags (A-04) | `git ls-tree HEAD` |
| 5 | `: any` nas funções | Concluída em 14/11 | PRs #96 e #100 |
| 6 | Ledger de migrations | **Resolvida** | 574 arquivos = 574 linhas no ledger |
| 7 | Mojibake em `sourcing_event_lots.nome` | **Resolvida** | 0 de 6 linhas |
| 8 | Credenciais ausentes | **Parcial**: `SPOT_API_ACCESS_KEY` existe; 6 nomes lidos pelo código seguem ausentes (dimensão 13) | lista de segredos do GitHub; retrato `supabase/edge-functions.md` |
| 9 | `has_role` executável por `anon` | **Aberta** (A-11) | `has_function_privilege` = true |
| 10 | `process-solicitacao-neural` sem função | **Resolvida** | `supabase/functions/process-solicitacao-neural/index.ts` |
| 11 | 67 cliques sem ação | Não remedida nesta edição | — |
| 12 | Alertas de code scanning (#28, #29, #30 de `js/stack-trace-exposure` e #34 de `js/xss-through-dom`) | **Resolvida**: 0 alertas abertos | `GET /code-scanning/alerts?state=open` devolve lista vazia |
| 13 | `inventario/estado/banco.json` | **Resolvida** | arquivo presente |
| 14 | Tooling em `devDependencies` | Concluída em 14/11 | — |
| 15 | Deduplicar `pages-directory` | Concluída em 14/11 | — |

Sobre a Etapa 12, citada por `scripts/ci/README.md`: os 4 alertas descritos em 10/12 não constam mais como abertos. Esta auditoria não verificou se cada um foi corrigido no código ou dispensado no GitHub.

---

## Decisões que são só do dono

1. **Corrigir as duas P0 agora.** As duas correções passam por mudança de política no banco de produção (A-01 e A-02), que é DDL e exige aval.
2. **Repositório público ou privado**, e o que a branch `contexto` pode publicar (A-04).
3. **Rotação das credenciais antigas** (A-04): exige trocar segredo em produção.
4. **Backup:** pagar pelo PITR ou manter dump agendado fora do Supabase (A-03).
5. **Ambiente de teste:** custo de um segundo projeto ou de branches do Supabase (A-10).
6. **MFA obrigatório para os 5 administradores** e quantos administradores devem existir (A-06).
7. **Qual aprovação é a oficial** (etapas ou um clique) e se a alçada DD-135 vale como regra (A-12).
8. **O que fazer com os módulos sem uso:** SCIM, punchout, ERP, fiscal, workflow por instância (A-26).
9. **Proteção da `main`:** tornar os testes obrigatórios muda o ritmo de merge de todos os agentes (A-05).

---

## NÃO AUDITÁVEL / NÃO VERIFICADO (com motivo)

- **Advisors oficiais do Supabase:** o conector da conta respondeu sem permissão para este projeto. Usei o retrato de lints gerado pelo próprio repositório (`contexto`, 25/12 05:14 UTC).
- **Cabeçalhos efetivos da produção (HSTS, CSP servida):** o host de produção não é alcançável da rede desta sessão. Avaliado por `vercel.json` e `index.html`.
- **Valores redigidos da configuração de Auth:** política de senha, duração do JWT, rotação de refresh token e se o gancho de senha está ligado vêm como `[REDACTED]` no retrato. O gancho foi inferido como ativo por 2 falhas gravadas sem IP.
- **Lista de backups e restauração:** sem acesso à API de backups; nenhuma restauração foi tentada.
- **Rotação das credenciais expostas no histórico:** não há como conferir de fora; a documentação não registra.
- **Papel real das chaves de CRM e catálogo guardadas neste sistema** (S-14).
- **Execução das suítes de teste, do build e do teste de carga:** não executados (instalar as dependências do projeto exige autorização). O estado vem do CI da `main` em `c56fba1`.
- **Exploração das falhas:** nenhuma tentativa. S-01 e S-02 foram confirmadas por código e por política ativa; as demais, por leitura de código.
- **Projetos do Sentry e monitor externo de disponibilidade:** não listados.
- **Logs de plataforma da Vercel e do Supabase:** não consultados.
- **Destino real dos alertas marcados como `delivered`.**
- **Causa do deploy BLOCKED de 25/12 na Vercel.**
- **67 cliques sem ação e token da Vercel a girar, citados em 14/11:** não remedidos.
- **Bitrix24, n8n, Evolution API, Docker Swarm, Cloudflare Workers:** citados como stack-alvo no README do arsenal; este sistema não tem material deles no repositório.

---

## Anexo A — Achados de segurança classificados

| ID | Sev. | Achado | Condição | Evidência |
|---|---|---|---|---|
| S-01 | P0 | Tomada de conta pelo login por passkey | Usuário autenticado comum | `webauthn-authenticate/index.ts:138-146,181,217-223,248-254`; política em `supabase/migrations/20260108121914_c65220f2-3087-4c98-8977-516da335701e.sql:92-99` |
| S-02 | P0 | Fila antiga: chamada a endereço livre e evento assinado | Usuário autenticado comum | `process-outbox/destino.ts:24,43-47,76-85`; `process-outbox/index.ts:73-92`; política `outbox_authenticated_enqueue` |
| S-03 | P1 (multiempresa) | SCIM sem escopo de empresa | Posse do token SCIM de qualquer empresa | `scim-v2/index.ts:151,158,185,245,267` |
| S-04 | P1 (latente) | `workflow-engine` decide sem papel e com segregação de função inócua | Usuário comum da mesma empresa; sem chamador na tela hoje | `workflow-engine/index.ts:128-169`; `_shared/contracts.ts:32-48` |
| S-05 | P1 | Bloqueio por tentativas não arma no servidor | Tentativas de senha direto na API | funções `hook_password_verification_attempt`, `log_login_attempt`, `record_failed_login`; `account_lockouts` sem `locked_until` |
| S-06 | P1 | SSRF com leitura em `erp-sync` | Admin ou coordinator grava a conexão de ERP | `_shared/erp_connector.ts:149-163`; `erp-sync/index.ts:99-101,111` |
| S-07 | P1 (latente) | Fiscal sem papel | Qualquer autenticado, quando os segredos fiscais existirem | `fiscal-orchestrator/index.ts:86-146` |
| S-08 | P1 (multiempresa) | Dado cruzando empresas em relatório semanal e SPOT | Existir mais de uma empresa | `weekly-report/index.ts:33-38,70-74`; `spot-api/index.ts:551`; `spot-proxy/index.ts:501-516` |
| S-09 | P1 (condicional) | Credenciais no histórico público sem rotação documentada | Quem leu o repositório na época | `docs/agentes/deploy.md:34-39`; `docs/auditoria/TAGS_ARQUIVO_AUDITORIA_261224.md:30,44-47`; commit `5ae1935` |
| S-10 | P1 (multiempresa) | Admin global nas funções administrativas | Admin de uma empresa age sobre todas | `_shared/security.ts:377-380` |
| S-11 | P2 | SSRF cego por endpoint de push | Usuário registra inscrição com endereço livre | `send-push-notification/webpush.ts:296` |
| S-12 | P2 | SSRF cego por webhook de alerta | Admin cadastra o endereço | `alert-dispatcher/index.ts:221,85` |
| S-13 | P2 | Segredo de cron comparado com `===` | Medição de tempo de resposta | `sincronizar-cadastros-singu/index.ts:450-451`; `sincronizar-produtos-gifts/index.ts:329-330` |
| S-14 | P2 | Chaves de serviço de outros dois sistemas guardadas neste | Comprometer os segredos deste sistema | `sincronizar-produtos-gifts/index.ts:12-13,99-103,336-337`; `sincronizar-cadastros-singu/index.ts:149-155,458-459` |
| S-15 | P2 | Usuário e senha da XBZ em query string e em fila do banco | Leitura de `net.*` ou de log | `_shared/xbz_client.ts:311-313,504-506`; `supabase/migrations/20261204160000_xbz_api_async.sql:11-25` |
| S-16 | P2 | Chave da SPOT e token de sessão na URL | Leitura de log de acesso | `spot-api/index.ts:177,346,207-211`; `spot-proxy/index.ts:234-239` |
| S-17 | P2 | Rate limit falha aberto e usa IP declarado pelo cliente | Erro na RPC ou cabeçalho forjado | `_shared/rate_limit.ts:34-38` |
| S-18 | P2 | Mensagem de exceção crua ao cliente (20 pontos) | Erro interno | Anexo B, coluna Risco |
| S-19 | P2 | HTML de e-mail sem escape | Título de solicitação com marcação | `check-cotacao-followup/index.ts:149-158` |
| S-20 | P2 | Enumeração de usuário no início do login por passkey | Chamada anônima | `webauthn-authenticate/index.ts:80,91,115-133` |
| S-21 | P2 | `telemetry` sem rate limit e com lote sem teto | Usuário autenticado | `telemetry/index.ts:60,82-101` |
| S-22 | P2 | `check-sla-alerts` acionável por qualquer JWT | Usuário comum | `check-sla-alerts/index.ts:104-109` |
| S-23 | P2 | XML do punchout montado por interpolação | Identidade de catálogo com marcação | `punchout-setup/index.ts:124,128,136` |
| S-24 | P2 | Dependências das funções sem trava de versão | Versão nova entra no próximo deploy | ausência de `deno.json` e de lock |
| S-25 | P2 | Dado pessoal em log | — | `check-cotacao-followup/index.ts:173,176`; `send-push-notification/webpush.ts:309,317,350,361` |
| S-26 | P2 | Corpo sem teto antes da autenticação | Corpo grande em receptor público | `punchout-receive/index.ts:119`; `_shared/promo-tarefas/http.ts:61`; `receive-os-sync/index.ts:174` |
| S-27 | P2 | Cifragem sem dado associado e chave única para ERP e punchout | Quem já tem escrita troca texto cifrado de lugar | `punchout-encrypt/index.ts:45-56`; `_shared/erp_connector.ts:22-34` |
| S-28 | P2 | Documento fiscal enviado a provedor externo de IA | Dado pessoal de nota sai do país sem base legal registrada | `process-invoice-idp/index.ts:89-116`; `_shared/ai_gateway.ts:12-14` |
| S-29 | P2 | Chave pública de outro projeto fixa em migration | Higiene | `supabase/migrations/20260711153258_f292f3e6-aff3-4382-9b85-99a3edd5224b.sql:19` |

---

## Anexo B — Matriz das 50 funções de servidor

Legenda: **JWT** = `verify_jwt` no `supabase/config.toml` (`não*` = publicada sem JWT no gateway sem estar declarada). **SR** = usa a chave `service_role`. **RL** = tem rate limit. **T** = arquivos de teste na pasta.

| # | Função | JWT | Autentica de fato | Papel / empresa | SR | Validação | RL | T | Risco principal |
|---|---|---|---|---|---|---|---|---|---|
| 1 | admin-usuarios | sim | JWT `:109` | admin `:115`; grupo `:172` | sim | manual | não | 1 | N+1 `:67-71` |
| 2 | ai-demand-prediction | sim | JWT `:31` | nenhum | não | Zod | sim | 0 | entrada sem teto de tamanho |
| 3 | ai-negotiation | sim | JWT `:31` | nenhum | não | Zod | sim | 0 | idem |
| 4 | ai-supplier-risk | sim | JWT `:27` | nenhum | não | nenhuma `:53` | sim | 0 | loga resposta da IA `:153` |
| 5 | ai-supplier-suggestion | sim | JWT `:31` | nenhum | não | Zod | sim | 0 | — |
| 6 | alert-dispatcher | sim | cron `:303` | n/a | sim | n/a | não | 1 | S-12 |
| 7 | check-approval-escalations | sim | cron `:13` | n/a | sim | n/a | não | 1 | 4 escritas sem transação `:96-175` |
| 8 | check-cotacao-followup | sim | cron `:18` | n/a | sim | n/a | não | 1 | S-19, S-25 |
| 9 | check-expiry-alerts | sim | cron `:19` | n/a | sim | n/a | não | 2 | muda status em massa sem transação `:69,98` |
| 10 | check-sla-alerts | sim | cron ou qualquer JWT `:104-109` | nenhum no ramo JWT | sim | n/a | não | 2 | S-22 |
| 11 | cotacao-followup-request | sim | JWT `:57` | RLS do usuário `:83` | sim | manual | sim | 1 | bom padrão |
| 12 | dependency-health | não | JWT `:541-547`; POST exige admin `:656` | admin no POST | sim | manual | não | 2 | documento diz GET público |
| 13 | erp-credential-encrypt | sim | JWT `:85` | admin/coordinator `:108-115` | não | manual | não | 0 | S-27 |
| 14 | erp-sync | sim | JWT `:27` | empresa `:60,68`; sem papel | sim | Zod | sim | 1 | S-06; não persiste |
| 15 | escalate-solicitacao | sim | JWT `:66` | RLS `:94-98` | sim | manual | sim | 1 | — |
| 16 | eventos-despachante | não | segredo de cron ou token do Vault | n/a | sim | n/a | não | 1 | bem feito |
| 17 | eventos-inbox | não | HMAC com janela de 5 min | segredo por emissor | sim | Zod | não | 5 | referência de qualidade |
| 18 | external-db-bridge | sim | JWT `:120` | lista de 2 views | sim | manual forte | sim | 0 | sem timeout; erro externo devolvido `:287` |
| 19 | fiscal-orchestrator | sim | JWT `:86` | empresa `:102`; sem papel | sim | Zod | não | 1 | S-07 |
| 20 | generate-contract-pdf | sim | JWT `:51` | RLS `:75-85` | sim | manual | sim | 0 | devolve HTML; razão social fixa `:175` |
| 21 | guided-buying-ai | sim | JWT `:28` | empresa `:57,69,75` | sim | Zod | sim | 1 | — |
| 22 | health-dashboard | sim | JWT `:44` | admin global `:52` | sim | nenhuma | não | 0 | erro do banco devolvido `:68,120-126` |
| 23 | maintain-partitions | sim | cron ou admin | admin global | sim | mínima | não | 1 | — |
| 24 | migrate-storage-paths | sim | JWT `:95` | admin global `:104` | sim | mínima | não | 0 | ferramenta de uso único publicada; padrão não é simulação `:116` |
| 25 | process-invoice-idp | sim | JWT `:31` | caminho do próprio usuário `:44` | sim | manual forte | não | 2 | S-28; sem RL |
| 26 | process-outbox | não* | cron `:43` | n/a | sim | n/a | não | 1 | S-02 |
| 27 | process-solicitacao-neural | sim | JWT `:54` | nenhum | não | Zod | sim | 0 | — |
| 28 | punchout-encrypt | sim | JWT `:88` | admin/coordinator `:113-120` | não | manual | não | 0 | BOM e mojibake `:1,29` |
| 29 | punchout-receive | não | segredo do cXML em tempo constante `:178-184` | sessão e catálogo `:142-176` | sim | manual | sim | 4 | S-26; replay sobrescreve estado `:150,271` |
| 30 | punchout-setup | sim | JWT `:40` | empresa do catálogo `:88-100` | sim | manual | não | 2 | S-23; simulação |
| 31 | receive-os-sync | não | HMAC sem carimbo `:176-184` | empresa vem do corpo `:214` | sim | manual | não | 2 | assinatura reutilizável (idempotência mitiga) |
| 32 | run-audit | não* | admin `:14` | admin global | sim | mínima | não | 2 | — |
| 33 | scim-v2 | não | token por empresa ou global | nenhum escopo | sim | Zod | sim | 4 | S-03 |
| 34 | security-event | sim | JWT `:43` | só o próprio usuário | sim | manual estrita | não | 1 | — |
| 35 | send-push-notification | sim | cron `:76` ou JWT | admin/coordinator `:118-122` | sim | Zod estrito | sim | 2 | S-11, S-25 |
| 36 | sincronizar-cadastros-singu | não | chave de serviço ou segredo com `===` `:450-451` | n/a | sim | mínima | não | 1 | S-13, S-14; sem timeout `:149` |
| 37 | sincronizar-produtos-gifts | não | idem `:329-330` | n/a | sim | mínima | não | 0 | S-13, S-14; sem timeout `:99` |
| 38 | spot-api | não | segredo de cron, chave de serviço ou JWT `:131-167` | papel `:157-164`; empresa `:166` | sim | lista de ações; pedido sem schema `:608-611` | sim | 0 | S-08, S-16; retry em POST `:417-425` |
| 39 | spot-proxy | sim | JWT `:82` | papéis `:91-99` | sim | manual boa | sim | 2 | S-08; conta única do fornecedor |
| 40 | system-simulation | não* | admin `:13` | admin global | sim | nenhuma | não | 0 | ferramenta de carga em produção; sem teto `:23-28` |
| 41 | tarefas-api | não | HMAC do kit | autor vem do corpo | sim | manual | não | 0 | segredo ausente: responde 500 |
| 42 | tarefas-inbox | não | HMAC do kit | n/a | sim | Zod | não | 0 | idem |
| 43 | telemetry | não* | JWT `:43` | empresa `:75` | sim | normalizador | não | 1 | S-21 |
| 44 | webauthn-authenticate | não | desafio e assinatura da passkey | — | sim | manual mínima | sim | 0 | S-01, S-20 |
| 45 | webauthn-register | não* | JWT `:28-44` | credencial do próprio usuário `:215` | sim | manual mínima | sim | 0 | e-mail do corpo não conferido `:76-82` |
| 46 | weekly-report | sim | cron `:12` | n/a | sim | n/a | não | 0 | S-08; sem paginação `:33-38` |
| 47 | weekly-summary-report | sim | cron `:12` | n/a | sim | n/a | não | 0 | mesmo desenho |
| 48 | workflow-engine | sim | JWT `:27` | empresa `:136-147`; sem papel | sim | Zod | não | 1 | S-04 |
| 49 | xbz-proxy | sim | JWT | empresa; papel por ação | sim | manual | sim | 0 | escritas respondem 501; S-15 |
| 50 | xbz-sync-pedidos | sim | segredo do Vault `:215` ou JWT `:239-240` | por empresa | sim | mínima | não | 0 | histórico gravado sem checar erro `:172` |

Contagens: 12 isentas de JWT no `config.toml` e 5 a mais em produção; 43 de 50 usam `service_role`; 12 validam o corpo com Zod; 19 têm rate limit; 28 têm teste na própria pasta.

---

## Anexo C — Os 21 workflows

| # | Arquivo | Gatilho | Bloqueia merge | Observação principal |
|---|---|---|---|---|
| 1 | `main.yml` | push e PR na `main` | não | lint, typecheck, Vitest, Deno, provas SQL e Playwright; lê segredos de produção em PR; sem timeout, concurrency e cache |
| 2 | `guards.yml` | PR e push na `main` | não | guards do repositório; o único build de produção roda só depois do merge (`:199`) |
| 3 | `automation-local.yml` | PR e push na `main` | **sim (único)** | não roda lint, typecheck nem teste do app (`:40-45`) |
| 4 | `dependency-review.yml` | PR | não | pula PR do Dependabot e de fork (`:30`) |
| 5 | `deploy-edge-functions.yml` | push em `supabase/functions/**` | pós-merge | apaga de produção função fora do repositório, sem teto (`:168-178,238-275`) |
| 6 | `aplicar-migration-prod.yml` | manual com confirmação | n/a | único com `environment` (`:70`); autoaprovação permitida |
| 7 | `backup-sentinela.yml` | semanal | n/a | só lê; não cria backup nem prova restauração |
| 8 | `branch-hygiene-audit.yml` | semanal | n/a | texto diz que code scanning está desligado (`:7,24`) |
| 9 | `contexto.yml` | push e a cada hora | n/a | publica o retrato do banco numa branch pública (`:49,229,411-412`) |
| 10 | `inventario-estado-semanal.yml` | semanal | n/a | `continue-on-error` (`:140,188`); tenta merge automático |
| 11 | `ledger-drift.yml` | PR, push e diário | não | bom desenho; o job de banco só roda fora de PR |
| 12 | `notifica-falha-main.yml` | fim de 11 workflows | n/a | não vigia a sonda do kit nem `dependency-review` |
| 13 | `paridade-banco.yml` | semanal e push | n/a | nega sem segredo |
| 14 | `provisionar-secret-champions-webhook.yml` | manual | n/a | sem `environment` |
| 15 | `provisionar-secret-design-sync.yml` | manual | n/a | sem `environment` |
| 16 | `provisionar-secret-eventos-estoki.yml` | manual | n/a | sem `environment` |
| 17 | `provisionar-secret-spot-api-key.yml` | manual | n/a | sem `environment`; chave em query string (`:83-85`) |
| 18 | `provisionar-vapid.yml` | manual | n/a | sem `environment` |
| 19 | `teste-diario-barramento-estoki.yml` | diário | n/a | escreve em produção (`:61-79`) e limpa a linha |
| 20 | `teste-diario-barramento-kit.yml` | diário | n/a | publica evento contra pedido real; ninguém é avisado se falhar |
| 21 | `types-sync.yml` | push e a cada hora | n/a | abre PR com `types.ts`; `continue-on-error` (`:518`) |

---

## Anexo D — Método

- **Código:** clone somente leitura em `53f124f`, três leituras completas e independentes (front; funções de servidor e integrações; CI, testes, documentação e operação), consolidadas e conferidas por amostragem de linha nos achados P0 e P1.
- **Banco:** só `SELECT`, em `pg_catalog`, `information_schema`, `pg_policies`, `cron.job`, `pg_stat_statements` e contagens agregadas das tabelas de negócio. Nenhuma linha de dado pessoal foi lida para este relatório.
- **GitHub:** proteção de branch, rulesets, ambientes, nomes de segredos, code scanning, Dependabot, secret scanning, PRs abertas e checks da `main`.
- **Vercel:** projeto e últimos deploys de produção.
- **Calibragem:** sistema interno de compras com 14 usuários e 1 empresa. Os achados que só valem com mais de uma empresa estão marcados como latentes. Segurança e integridade não foram rebaixadas pelo tamanho.
