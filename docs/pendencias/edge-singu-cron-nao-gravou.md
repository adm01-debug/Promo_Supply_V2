# Singu: a rodada automatica das 05:10 nunca regravou `fornecedores`

Medido em 2026-12-12.

## O que foi observado

- Job `cron.job` **169** (`10 5 * * *`) chama `public._invoke_sincronizar_singu()`.
  `cron.job_run_details` mostra **uma** execucao: 12/12 05:10:00, `status = succeeded`.
- Mesmo assim, `max(updated_at)` de `fornecedores` em 12/12 ficou em **15:09** (execucao manual),
  e a ultima gravacao antes das minhas rodadas era de **11/12**. Ou seja: a rodada das 05:10 de 12/12
  **nao gravou** nos fornecedores, apesar do cron ter disparado.
- `audit_logs` (`entity_id='espelho_singu'`) so tem trilha a partir de 15:09; a primeira linha e a da
  minha execucao manual. Isso e esperado: a edge so passou a gravar a trilha no contrato atual de
  `audit_logs` com a PR **#1102** (mergeada nesta sessao) - antes disso, qualquer rodada automatica nao
  deixava rastro.
- Todas as rodadas manuais da tarde devolveram **HTTP 200** com `atualizados 1944` e `inativados 0`:
  `duracao_ms` 13582 -> 68151 -> **20783** (apos a leitura em paralelo da PR #1103), `leitura_ms` 5096 ->
  60485 -> **11999**.

## O que isso significa

**Correcao (mesmo dia):** nao era "passar em silencio". `system_alerts` tem dois alertas HIGH exatamente as
**05:10** de 12/12 - `sincronizacao falhou` e `falha ao aplicar lote` - e o cron 169 dispara as 05:10. A causa
raiz (`vw_companies_completo`/`company_addresses` em 500 por `statement_timeout`) e as correcoes estao em
`edge-singu-cron-causa-raiz.md`.

O disparo do agendador **funciona** (job 169 executa) e a funcao invocada esta **correta**
(`_invoke_sincronizar_singu` faz `net.http_post` para a edge com `x-sync-cron-key` +
`Authorization: Bearer` do Vault e `timeout_milliseconds := 120000`). O que nao esta provado e que a
resposta HTTP da rodada das 05:10 diga `sucesso:true` - antes da #1102 a edge nao registrava nada, e o
`pg_net` guarda poucas respostas, entao a das 05:10 ja nao existe para consulta.

Conclusao honesta: **a prova da rodada automatica tem que ser feita na rodada seguinte** (13/12,
05:10 UTC / 02:10 BRT), lendo a linha de `audit_logs`.
## Criterio de validacao (o que fazer de manha)

Duas consultas; a segunda e a que decide.

```sql
-- 1) o agendador disparou?
select jobid, status, start_time from cron.job_run_details
 where jobid = 169 order by start_time desc limit 3;

-- 2) a rodada gravou e nao inativou ninguem?
select to_char(created_at,'MM-DD HH24:MI') as quando,
       metadata->>'sucesso' as sucesso,
       metadata->>'atualizados' as atualizados,
       metadata->>'inativados' as inativados,
       metadata->>'duracao_ms' as duracao_ms,
       metadata->>'leitura_ms' as leitura_ms
  from audit_logs where entity_id = 'espelho_singu'
 order by created_at desc limit 3;
```

- **Pronto**: existe linha das **05:1x** com `sucesso = true`, `atualizados = 1944`, `inativados = 0`
  e `duracao_ms` na casa dos **20 000** (leitura em paralelo). Nada a fazer.
- **Se `inativados > 0`**: a inativacao voltou por algum caminho - abrir item e rastrear
  `aplicar_espelho_singu_fornecedores` (o modo `p_inativar_ausentes=true` so roda em lote inteiro,
  migration `20261212140000`).
- **Se nao houver linha nenhuma**: a edge nao foi chamada ou falhou antes de gravar; conferir
  `net._http_response` das 05:10 e os secrets `sync_cron_key` / `edge_invoke_service_key` no Vault.
- **Se `duracao_ms` voltar para ~68 000**: a leitura em paralelo nao esta no ar -
  `CONCORRENCIA_SINGU` em `supabase/functions/sincronizar-cadastros-singu/index.ts:27` e o deploy da edge.

---

## Segundo achado (13/12/2026): o vigia nao via job que para de disparar

Junto com a causa raiz acima veio um defeito no `cron_watchdog()` que explica por que ninguem foi avisado.

- **fase 171** (cruzamento `cron.job` x `cron.job_run_details`) so alerta quando a janela tem execucao e **todas** falharam (`v_execucoes_janela > 0 AND v_falhas_janela = v_execucoes_janela`). Job com **zero** execucao cai fora dos dois ramos: nao alerta e ainda **resolve** alerta aberto.
- **fase 172** (`cron_heartbeats`) percorre apenas os **9** nomes que alguma edge escreve. Nenhuma das rotinas do espelho (Singu, Gifts) registra heartbeat.

Resultado: "job ativo que parou de disparar" e o unico estado invisivel para o vigia. Os jobs 169/170 ficaram mudos de 12/12 05:10/06:00 ate 13/12 03:19 **sem gerar um unico alerta**.

**Correcao** (mesmo PR, migration): fase **171b** — para job ativo cuja janela (3x o periodo) tem extensao maior que dois periodos (piso de 24 h, para nao transformar job diario em alarme diario), a ausencia de execucao vira alerta `cron_watchdog.sem_execucao.<job>`, com auto-resolucao quando o job volta a rodar. Mesmo padrao das fases existentes.

**Verificado**: o corpo novo da funcao foi compilado em producao dentro de `BEGIN ... ROLLBACK` (consultado pela Management API em modo transacao revertida) — sem erro de sintaxe e **sem persistir nada**. As fases 171 e 172 estao intactas.