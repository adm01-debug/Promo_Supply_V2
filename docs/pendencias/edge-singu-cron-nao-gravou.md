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

## Hipótese refutada: "comando dos jobs 169/170 com uuid literal" (13/12 04:00 UTC)

O PR #1135 nasceu da hipótese de que `cron.job` 169 e 170 guardavam
`SELECT public._invoke_sincronizar_*(<uuid>)` para funções 0-arg, e que isso impedia o disparo. A medição
refutou as duas pontas:

```sql
-- command gravado (coluna inteira, sem truncar)
select jobid, command from cron.job where jobid in (169,170);
-- 169 | SELECT public._invoke_sincronizar_singu();
-- 170 | SELECT public._invoke_sincronizar_produtos_gifts();

-- assinatura real (identidade ignora default, então as duas colunas foram conferidas)
select proname, pg_get_function_arguments(oid), pg_get_function_identity_arguments(oid)
  from pg_proc where proname like '_invoke_sincronizar%';
-- as duas: "" e ""  -> 0-arg, sem default

-- execuções
select jobid, status, start_time from cron.job_run_details where jobid in (169,170);
-- 169 | succeeded | 2026-12-12 05:10:00
-- 170 | succeeded | 2026-12-12 06:00:00
```

Por que parecia mudo, e não era:

- os dois jobs são **diários** (`10 5 * * *` e `0 6 * * *`); o diagnóstico foi escrito às **03:19 UTC de
  13/12**, antes da rodada do dia. "Nenhuma execução em 13/12" era o horário, não o sintoma.
- a comparação com 112/118/121 ("rodaram 7× no mesmo dia") não mede saúde: são `*/30` e `*/15`, contra
  diárias. Frequência diferente, número diferente.
- a ausência de linha em `audit_logs` nas rodadas de 05:10 e 06:00 de 12/12 tem explicação própria: a edge
  só passou a gravar a trilha no contrato atual com a **#1102**, mergeada 12/12 **15:08 UTC**. O primeiro
  registro (`audit_logs.entity_id = 'espelho_singu'`, `sucesso = true`, `atualizados 1944`,
  `inativados 0`) é de **15:09 UTC** — logo depois do deploy da correção.

Conclusão: **nenhum job deixou de disparar**. A causa real das falhas de 12/12 foi o `statement_timeout` do
Singu (`vw_companies_completo`/`company_addresses`), já corrigida por #1101, #1102 e #1103 — ver
`edge-singu-cron-causa-raiz.md`. O PR #1135 foi fechado sem mergear; a branch foi preservada e a migration
continua existindo só nela.

Lição para o próximo diagnóstico: antes de atribuir "job mudo", cruzar a **frequência do schedule** com o
horário da medição e confirmar `command` x assinatura da função com `pg_get_function_arguments` **e**
`pg_get_function_identity_arguments` (a segunda esconde argumentos com default).
---

## Terceiro achado (13/12/2026): o vigia nao via job ativo que para de disparar

Depois de fechar as rodadas de 13/12, sobrou a pergunta "por que ninguem foi avisado?" — e a resposta estava no
`cron_watchdog()` de producao.

- **fase 171** so alerta quando a janela tem execucao e **todas** falharam (`v_execucoes_janela > 0 AND
  v_falhas_janela = v_execucoes_janela`). Job com **zero** execucao cai fora dos dois ramos: nao alerta e ainda
  **resolve** o alerta aberto dele.
- **fase 172** (`cron_heartbeats`) percorre apenas os **9** nomes que alguma edge escreve. Nenhuma rotina do
  espelho (Singu, Gifts) registra heartbeat.

Resultado: "job ativo que parou de disparar" e o unico estado invisivel para o vigia. Os jobs 169
(`sincronizar-fornecedores-singu`) e 170 (`sincronizar-produtos-gifts`) ficaram mudos de 12/12 05:10/06:00 ate
13/12 03:19 **sem gerar um unico alerta**.

**Correcao** — `supabase/migrations/20261213140000_cron_watchdog_fase_171b_job_ativo_sem_execucao.sql`:
fase **171b** no mesmo laco dos jobs. Para job ativo cuja janela (3x o periodo) ja passou de dois periodos —
com piso de 24 h, para job diario nao virar alarme diario entre a metade do dia e a proxima execucao — a
ausencia de execucao vira alerta `cron_watchdog.sem_execucao.<job>` (HIGH), com auto-resolucao quando o job
volta a rodar. Mesmo padrao das fases existentes (dedupe por alerta aberto).

**Por que migration nova**: a `20261205103000` ja esta em `supabase_migrations.schema_migrations`; editar
arquivo aplicado nao reaplica o DDL e cria divergencia silenciosa entre git e banco. O corpo da funcao na
migration nova e o `pg_get_functiondef` de producao (fases 171, 171(c), 172 e 173 intactas) + o bloco 171b, e
nenhum outro comando da migration antiga (`cron.schedule`) e repetido.

## Correcao da correcao (13/12/2026, `20261213150000`): o bloco 171b ficou fora do laco

A `20261213140000` foi aplicada em producao (`aplicar-migration-prod.yml`, run `49123448792`) e a funcao passou a
conter a fase 171b — mas **com um defeito de posicionamento**, provado no banco logo depois:

- o bloco foi inserido **depois** do `END LOOP;` da fase 171. Fora do laco ele executa **uma vez**, com as
  variaveis da **ultima** iteracao (`v_job`, `v_janela_seg`, `v_execucoes_janela` do ultimo job processado),
  entao nunca avalia o job que parou de disparar;
- prova: `select public.cron_watchdog()` rodado logo apos a DDL, com o job **11** (`reset-pg-stat-statements`,
  semanal, ativo) **sem rodar ha 9.251 min**, gerou **zero** alertas `cron_watchdog.sem_execucao.%`;
- segundo defeito na mesma condicao: `v_janela_seg >= greatest(v_periodo_seg * 2, 86400)` comparava o **tamanho
  da janela** (cap de 7 dias) com o periodo. Para job de hora em hora (`v_janela_seg = 10800`) a condicao e'
  sempre falsa — o alerta era **inalcancavel** justamente para a classe de job mais sensivel.

**Correcao** — `supabase/migrations/20261213150000_cron_watchdog_171b_dentro_do_laco.sql`:

- bloco movido para o **fim da iteracao**, antes do `END LOOP;` da fase 171, onde `v_job` / `v_periodo_seg` /
  `v_execucoes_janela` sao do job corrente;
- condicao passa a ser a **folga desde a ultima execucao** (`v_job.last_run`, ja carregado pelo `SELECT` do
  laco) `>= 2 periodos`, com piso de **6 h** para nao alarmar job de alta frequencia entre duas rodadas. Job
  sem nenhuma execucao registrada (`last_run IS NULL`) alerta com mensagem propria ("nunca registrou execucao");
- metadados do alerta ganham `sem_execucao_seconds`, para a triagem saber ha quanto tempo esta mudo.

Compilada em transacao com rollback (`DO $outer$ ... EXECUTE ... RAISE`) antes do PR: sem erro de sintaxe, nada
persistido.

**Aplicada e provada em producao (13/12/2026)**:

- `aplicar-migration-prod.yml`, run `49129160806` = `completed/success`; `supabase_migrations.schema_migrations`
  passou a ter `20261213150000`;
- posicionamento conferido no `prosrc`: `strpos(prosrc, '-- 171b:')` = **7141**, primeiro `END LOOP;` da fase 171 =
  **9483** → o bloco esta **dentro** do laco (na versao anterior estava depois);
- prova funcional sem tocar em job real: `DO $outer$ ... cron.schedule('teste-171b-rollback') ...
  PERFORM public.cron_watchdog() ... RAISE` → **1 alerta** `cron_watchdog.sem_execucao.teste-171b-rollback` criado
  para um job mensal que nunca rodou, e a transacao foi revertida. Residuo conferido: `job_teste = 0`,
  `alerta_teste = 0`;
- estado de producao apos a DDL: **0** alertas `cron_watchdog.%` abertos — nao ha job silencioso acima do limite
  hoje, e o `cron-watchdog-15min` (job 123) passa a usar a funcao corrigida a partir da proxima rodada.

Limite conhecido da regra: `>= 2 periodos` com piso de 6 h. Job de hora em hora alerta em 6 h de silencio, job
diario em 48 h, **semanal em 13 dias**. Multiplicador ajustado de `2` para `1,5` na `20261213170000` (ver "Quarto achado" abaixo): semanal passa a
alertar em ~10,5 dias em vez de 13.

## Quarto achado (13/12/2026): job semanal ficava 13 dias mudo

Com a 171b finalmente no lugar certo (`20261213150000`), sobrou um numero que nao servia ao negocio: a folga
minima era `2 periodos`. Para job **semanal** isso da **13 dias** antes do primeiro alerta (2 x 604800 s) e
para job **mensal**, **60 dias** — o vigia avisaria depois do estrago que ele existe para evitar.

`supabase/migrations/20261213170000_cron_watchdog_171b_folga_periodo_1_5.sql` muda a folga para **1,5 periodo**,
mantendo o piso de 6 h:

| cadencia | antes (2x) | agora (1,5x) |
| --- | --- | --- |
| hora em hora | 6 h (piso) | 6 h (piso) |
| diario | 48 h | 36 h |
| semanal | 13 dias | **10,5 dias** |
| mensal | 60 dias | **39 dias** |

**Prova em transacao revertida** (nada persistido): job semanal de teste (`0 5 * * 1`) com uma unica execucao
gravada **11 dias** atras, rodando a funcao **nova** no mesmo bloco → **1 alerta**
`cron_watchdog.sem_execucao.teste-171e-semanal`. Rodando a funcao **antiga** (a de producao, 2 periodos) sobre o
mesmo cenario → **0 alertas** (`ROLLBACK_PROVA171E ... alertas=0`): o teste separa as duas regras, nao apenas
confirma que "algo alerta".

### Regra nova em producao (13/12/2026)

A `20261213170000` esta aplicada no banco de producao (`lmypcdfsrgfftzhxawao`, projeto do Supply). Conferido no
banco, nao no relatorio do workflow:

- `supabase_migrations.schema_migrations` tem a linha `20261213170000 / cron_watchdog_171b_folga_periodo_1_5`.
- `pg_proc.prosrc` de `cron_watchdog()` mostra `v_sem_rodar_seg >= greatest((v_periodo_seg * 3) / 2, 21600)`
  e **nao** mais `(v_periodo_seg * 2)`.
- O SQL registrado na tabela e identico ao arquivo da `main` (`a80b38d6b`): 19.840 bytes contra 19.841 (a unica
  diferenca e o newline final), comparado apos normalizar quebras de linha.
- `cron-watchdog-15min` seguiu `succeeded` nas rodadas de 16:45 e 17:00 UTC, sem erro de funcao.
- **0** alertas `cron_watchdog.%` abertos — a regra mais apertada nao disparou ruido nos jobs atuais.

O workflow de aplicacao (`aplicar-migration-prod.yml`) registrou `failure` na rodada que eu disparei (run
`49137901138`, 17:02 UTC) **sem executar SQL**: o runner nao iniciou (`The job was not started because your
account is locked due to a billing issue`). **Nao verificado** quem aplicou a migration nessa janela — o certo e
que o conteudo registrado em `schema_migrations` e identico ao arquivo da `main`, ou seja, producao e repositorio
nao divergem.
