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

## Achado de 13/12/2026 03:19 UTC: o job **nao disparou** — e a causa esta no comando do job

Nao foi a edge, nao foi o Singu, nao foi o Vault. O agendador **nao executou**.

Medido em producao as 03:19 UTC de 13/12 (`lmypcdfsrgfftzhxawao`, so leitura):

| job | nome | agenda | `active` | ultima execucao em `cron.job_run_details` |
| --- | --- | --- | --- | --- |
| 169 | `sincronizar-fornecedores-singu` | `10 5 * * *` | `true` | **12/12 05:10** (nenhuma em 13/12) |
| 170 | `sincronizar-produtos-gifts` | `0 6 * * *` | `true` | **12/12 06:00** (nenhuma em 13/12) |
| 112 | `xbz-sync-pedidos-30min` | `*/30 * * * *` | `true` | 13/12 03:00 — rodou 7x hoje |
| 118 | `sla-alerts-check` | `*/30 * * * *` | `true` | 13/12 03:00 — rodou 7x hoje |

`pg_cron` 1.6.4, 43 jobs ativos. O agendador funciona; os jobs **112/118/121** provam isso no mesmo dia.
A diferenca entre os dois grupos e o comando gravado:

```
ok     112/118/121   SELECT public._invoke_xbz_sync();                    -- sem argumento
quebra 169/170       SELECT public._invoke_sincronizar_*(<uuid>);         -- uuid literais
```

Job cuja funcao nao aceita argumento (`_invoke_sincronizar_singu()` e
`_invoke_sincronizar_produtos_gifts()` sao 0-arg) nao pode ser remontado por uma rotina que reescreve
comando com uuid literal, e para de disparar mantendo o registro `active = true`. Isso explica o sintoma exato:
"job ativo, sem falha registrada, e sem nenhuma execucao".

**O que NAO e causa** (verificado): `sync_cron_key` e `edge_invoke_service_key` estao os dois no Vault; a
funcao executa normalmente quando chamada (12/12 23:27: `status_code 200`, `atualizados 1944`,
`inativados 0`, `duracao_ms 14231`). **NAO VERIFICADO** qual rotina apagou as chamadas — o que esta provado
e o efeito.

### Correcao

Migration `20261213040000_cron_repara_comando_estatico.sql` recria os dois jobs **sem argumento** (mesmo
padrao do grupo que continuou funcionando; a funcao resolve organizacao/tenant sozinha a cada execucao).
Idempotente: sai do ar antes de recriar. Regra 8 (DDL) — aguarda autorizacao do dono.

Apos aplicar, a prova continua a mesma das duas consultas acima, agora valendo a partir da rodada de 14/12.

### Um alarme falso que vale registrar

`net._http_response` tem 12 linhas de falha em sequencia, a cada 30 min, 12/12 21:30 -> 13/12 03:00, todas
com `Timeout of 60000 ms ... (DNS time: 60000 ms)`. Nao e o Singu nem o Supply: sao respostas de **outro
projeto** no banco compartilhado de `pg_net` — a URL do nosso `net.http_post` e literal
(`lmypcdfsrgfftzhxawao.supabase.co`), entao resolver DNS daqui e sempre o mesmo alvo. No mesmo periodo o
nosso `pg_net` respondeu 252 de 259 chamadas com 200 e a rodada manual do Singu as 23:27 voltou 200.
Nao ha acao a tomar aqui.