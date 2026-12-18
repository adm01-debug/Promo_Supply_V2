# Singu: a rodada automatica das 05:10 falhava todo dia - causa raiz confirmada

Medido em 2026-12-12. **Corrige a leitura inicial** de `edge-singu-cron-nao-gravou.md`: a rodada
automatica nao "passava em silencio" - ela **falhava e levantava alerta**. O que faltava era o rastro em
`audit_logs` (que a edge so passou a gravar com a PR #1102, mergeada hoje).

## Prova de que falhava

`system_alerts` filtrado por `singu`:

| quando (UTC) | severidade | mensagem |
| --- | --- | --- |
| 12-12 13:34 | HIGH | `[sincronizar-cadastros-singu] falha na passada de inativacao` |
| **12-12 05:10** | HIGH | `[sincronizar-cadastros-singu] sincronizacao falhou` |
| **12-12 05:10** | HIGH | `[sincronizar-cadastros-singu] falha ao aplicar lote` |

O horario 05:10 casa com `cron.job` 169 (`10 5 * * *`), e `cron.job_run_details` mostra a execucao de
12/12 05:10 com `succeeded` (o `SELECT` que chama `net.http_post` sempre "sucede"; o desfecho real esta no
corpo da resposta e nos alertas).

## Causa raiz

`vw_companies_completo` e `company_addresses` estouram o `statement_timeout` do Singu (~19 s) em qualquer
select: voltam **500** e derrubavam a sincronizacao inteira todo dia as 05:10. A PR **#1101** trocou a
leitura para so `companies` com `is_supplier = true` (colunas `id, razao_social, nome_fantasia, cnpj,
is_supplier`), que responde em ~15 s por pagina de 500. Comentario no proprio codigo:
`supabase/functions/sincronizar-cadastros-singu/index.ts:66-73`.

Complementos da mesma sessao:

- **#1102** - a edge passou a gravar a trilha no contrato atual de `audit_logs` (antes nao deixava rastro,
  por isso a rodada das 05:10 nao aparecia em lugar nenhum).
- **#1103** - leitura das paginas em paralelo (`CONCORRENCIA_SINGU = 2`): `leitura_ms` 60 485 -> 11 999 e
  `duracao_ms` 68 151 -> 20 783, longe do `timeout_milliseconds := 120000` do cron.
- **#1100** - a passada de inativacao parou de reexecutar o upsert do lote inteiro (estourava o
  `statement_timeout`); foi a causa do alerta HIGH das 13:34.

## Estado em 12/12 depois das correcoes

- Rodadas manuais pelo mesmo caminho do cron (`public._invoke_sincronizar_singu()`): HTTP **200**,
  `atualizados 1944`, `inativados 0`, com trilha `sucesso: true` em `audit_logs`.
- `fornecedores`: 1944 linhas, 1944 com `status = 'ativo'`, todas `origem = 'singu'`.
- Secrets do Vault que a funcao usa existem: `sync_cron_key` (11/12) e `edge_invoke_service_key` (13/11).

## O que ainda precisa ser observado

A **primeira rodada automatica saudavel** e a de 13/12 05:10 UTC (02:10 BRT). Criterio de validacao na
secao final de `edge-singu-cron-nao-gravou.md`: linha em `audit_logs` (`entity_id='espelho_singu'`) com
`sucesso = true`, `atualizados = 1944`, `inativados = 0` e `duracao_ms` ~20 000.
