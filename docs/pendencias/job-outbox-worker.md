# job-outbox-worker - `outbox-worker-1min`: INATIVO POR DECISAO (sem produtor)

- **Estado:** ATIVO, mas SEM PRODUTOR REAL (rodando a cada 15 min sobre uma tabela vazia). Nao desagendar.
- **Data:** 2026-11-26
- **Camadas:** DB (pg_cron) / edge (`process-outbox`)
- **Evidencia (real):** `public.integration_outbox` nunca recebeu uma linha (`heap_bytes = 0` em `docs/contexto/supabase/stats.json`; o unico `idx_scan` e o proprio worker varrendo `idx_outbox_worker`). `grep -rn 'integration_outbox' src/ supabase/functions/ scripts/` encontra apenas o proprio worker (`supabase/functions/process-outbox/index.ts`) e, no banco, so `cleanup_old_integration_outbox`. Nenhum `INSERT`, nenhum gatilho produtor, nenhuma chamada do front.
- **Decisao (etapa 203 do plano de QA, 26/11):** manter o job agendado, mas a cada **15 min** em vez de 1 min (`*/15 * * * *`, aplicado em producao pela migration `20261127150000_outbox_claim_atomico_e_frequencia.sql`). Sao 96 invocacoes de edge por dia em vez de 1.440. O backoff do worker e de no minimo 60 s, entao a frequencia menor nao atrasa nenhuma mensagem real quando o produtor existir.
- **POR QUE NAO DESAGENDAR:** `supabase/migrations/20261121153000_religa_crons_negocio_vault.sql:36-42` cria o job com `WHERE NOT EXISTS (...)`, ou seja, ele volta na proxima aplicacao daquela migration. Desagendar de verdade exigiria remover essa clausula e assumir DDL em `cron.job` sem ganho: o job so faz um `SELECT` indexado sobre tabela vazia.
- **O que ficou pronto para o dia em que houver produtor:**
  - claim atomico por lote: RPC `public.claim_outbox_batch(p_batch_size integer)` `SECURITY DEFINER`, `FOR UPDATE SKIP LOCKED` + lease de 10 min (`next_attempt_at = now() + interval '10 minutes'`). Sem status novo no `CHECK`; se o worker morrer no meio do lote o lease expira e as linhas voltam a ser elegiveis.
  - alerta de DLQ com fonte unica: o gatilho transacional `trg_alert_on_outbox_dead` (`public.alert_on_outbox_dead`, de 2026-07) e o unico emissor de `system_alerts.alert_type = 'outbox_dead_letter'`. O insert best-effort que existia dentro da edge foi removido em 26/11 - ele duplicava o alerta (com `severity='critical'`, enquanto o gatilho grava `'HIGH'`) e engolia o proprio erro por ser fire-and-forget.
  - retencao: job 16 `cleanup-integration-outbox-daily` (`30 3 * * *`) mantem entregue 30 d / morta 180 d. **Nao mexer.**
- **Acionamento correto (quando a primeira integracao outbound existir):** inserir na `integration_outbox` dentro da mesma transacao do fato de negocio (padrao outbox transacional), e so entao considerar voltar a frequencia para `*/5` ou `*/1`. Candidatos descartados por decisao: `erp-sync` (stub 501 intencional, achado `edge-erp` DESCARTADO) e `fiscal-orchestrator` (tem retry proprio em `fiscal_events`).
- **Regra de negocio:** entrega garantida de eventos para sistemas externos (Bitrix, Inter, WhatsApp, ERP). Hoje nenhum desses fluxos passa pela outbox.
- **Raio de impacto:** nenhum no runtime de negocio. Custo atual = 96 invocacoes de edge/dia sem trabalho util.
- **Como verificar que continua saudavel:** `SELECT count(*) FROM public.integration_outbox;` deve continuar 0 enquanto nao houver produtor, e `SELECT count(*) FROM public.system_alerts WHERE alert_type = 'outbox_dead_letter' AND resolved_at IS NULL;` deve continuar 0. Se algum dos dois sair de zero sem que uma integracao tenha sido ligada, **e sinal de produtor acidental ou de reentrega** - investigar antes de mexer no agendamento.

## Atualizacao de 15/12/2026: os dois emissores sairam da tabela (PR #1217)

`publicar_compra_emitida` e `registrar_pedido_pagamento` passaram a publicar na outbox do kit
(`outbox`/`outbox_entregas`, edge `eventos-despachante`, migration `20261215120000`); o gatilho
`auto_create_pagamento_on_delivery` ja consulta `public.outbox`. Ou seja: a `integration_outbox` agora tem
**zero produtores**, e o job `outbox-worker-1min` continua rodando sobre tabela vazia.

Aposentadoria planejada (PR propria, depois de a #1217 entrar na main), sem pressa e sem perder fila:

1. medir `SELECT count(*) FROM public.integration_outbox;` — se houver linha nao entregue, deixar o worker rodando ate zerar;
2. provar zero produtor por 7 dias: o contador precisa ficar estavel em 0 e nenhum `idx_scan` novo em `idx_outbox_worker` alem do proprio job;
3. desagendar `outbox-worker-1min` (lembrar: `20261121153000_religa_crons_negocio_vault.sql:36-42` recria o job com `WHERE NOT EXISTS`, entao a remocao precisa ser na mesma PR que tira essa clausula) e manter tabela + edge por mais 7 dias;
4. so entao remover `process-outbox`, `claim_outbox_batch`, `cleanup_old_integration_outbox` e a tabela, com tag/`pg_dump` antes (regra de zero perda);
5. `docs/pendencias/_indice.md:601` e a secao "Kit de eventos RB-004" ficam desatualizados a partir do passo 3 e precisam ser ajustados na mesma PR.

## Confirmacao das premissas de aposentadoria (25/12/2026)

Os tres primeiros passos foram medidos em producao; o item segue **pronto para aposentar**, sem nada bloqueando:

| passo | medicao em producao | resultado |
|---|---|---|
| 1. fila vazia | `count(*)` em `public.integration_outbox` | **0** linhas, **0** nao entregues |
| 2a. zero produtor | funcoes que citam a tabela | so `SELECT` de idempotencia em `publicar_compra_emitida` e `registrar_pedido_pagamento` — **nenhum `INSERT`** |
| 2b. sem gatilho produtor | `pg_trigger` em `integration_outbox` | so `trg_alert_on_outbox_dead`, `trg_outbox_updated_at`, `a_fill_tenant_id` — **nenhum** insere |
| 2c. sem alerta aberto | `system_alerts` com `%outbox%` e `resolved_at is null` | **0** |
| worker vivo | `idx_scan` em `idx_outbox_worker` | 16.404 varreduras, ultima `2026-12-25 08:45` — so o proprio worker |

**O que trava:** nada tecnico. O passo 3 (desagendar o job) exige editar `cron.job` e a migration
`20261121153000_religa_crons_negocio_vault.sql:36-42` na mesma PR. Isso e **infra**, entao fica
para autorizacao explicita — nao e execucao autonoma.