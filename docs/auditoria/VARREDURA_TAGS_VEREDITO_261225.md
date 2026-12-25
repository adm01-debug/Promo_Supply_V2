# Varredura mecanica das tags `arquivo/*` — veredito dos 9 itens

Varredura de 25/12/2026 com `scripts/ci/varredura-perda-tags.mjs --main origin/main`
sobre 441 refs (`arquivo/**` e `arquivo-local/**`).

## Resultado

| Medida | Valor |
| --- | --- |
| Refs varridas | 441 |
| Arquivos distintos | 2047 |
| Existem na main | 2004 |
| Removidos de proposito por PR | 34 |
| Nunca estiveram na main | 9 |

Os 34 removidos de proposito saem com o commit e o assunto do PR que os removeu
(`git log --diff-filter=D -1`). Nao sao perda: alguem decidiu apagar, e a decisao
esta registrada no historico.

## Os 9 itens que nunca estiveram na main

Nenhum deles e codigo de aplicacao. Cada um tem veredito abaixo, com a medicao
que o sustenta — para que a proxima varredura nao precise reabrir a duvida.

### 1. `supabase/migrations/20261206280000_remove_cron_expiracao_duplicado.sql`

**Aplicada em producao.** Presente em `supabase_migrations.schema_migrations`.
A migration remove um job duplicado de expuracao; chegou em producao por via
diferente da main (o arquivo nao esta la), mas o efeito existe.

### 2. `supabase/migrations/20261207123000_rls_approval_workflows_exige_papel.sql`

**Superada em producao, com equivalencia medida.** A policy permissiva
`approval_workflows_manage_tenant` que a migration corrigia **nao existe mais**
(consulta a `pg_policies` em 25/12/2026: 0 linhas). O trabalho dela foi feito
por uma migration posterior da main, com as policies de papel explicitas:

- `approval_workflows_update_envolvido` exige admin, coordinator, aprovador do
  passo ou o solicitante;
- `approval_workflows_insert_solicitacao_propria` exige o solicitante.

A brecha descrita no cabecalho da migration (qualquer membro da organizacao
podia escrever no processo de aprovacao) **esta fechada**.

### 3. `supabase/rollbacks/20261207123000_rollback.sql`

**Obsoleto por consequencia.** E o rollback da migration do item 2. Sem a policy
que ele recriaria, o script nao tem alvo. Arquivo de rollback nao substitui
trabalho: mantido apenas na tag.

### 4. `supabase/migrations/20261213040000_cron_repara_comando_estatico.sql`

**Efeito ja presente em producao.** Os dois jobs que a migration recriava estao
com o comando **sem UUID literal**, exatamente o formato que ela prescrevia:

| job | comando atual | execucoes | ultima |
| --- | --- | --- | --- |
| 169 `sincronizar-fornecedores-singu` | `SELECT public._invoke_sincronizar_singu();` | 12 | 24/12 05:10 |
| 170 `sincronizar-produtos-gifts` | `SELECT public._invoke_sincronizar_produtos_gifts();` | 12 | 24/12 06:00 |

A falha descrita (job `active` sem disparar) **nao ocorre**: ambos rodaram nas
ultimas 12 janelas diarias.

### 5. `supabase/migrations/20261213180000_app_role_diretor_assistente.sql`

**Aplicada em producao.** Presente em `schema_migrations`.

### 6. `supabase/migrations/20261213220000_revoga_authenticated_espelho_singu.sql`

**Aplicada em producao.** Presente em `schema_migrations`.

### 7. `supabase/migrations/20261214160000_scanner_fecha_alerta_cujo_defeito_sumiu.sql`

**Pendencia real de engenharia, fora do escopo de recuperacao.** Medido em
25/12/2026: existem alertas abertos cujo defeito exibido ja mudou
(`schema_hygiene_updated_at` em `fornecedor_homologacao` e
`fornecedor_homologacao_checklist`, `fk_missing_cascade` HIGH e LOW). E trabalho
novo a fazer — nao restauracao do que estava na tag. Ver proximos passos.

### 8 e 9. `"C\357\200\272UsersTI-01AppDataLocalTempprofiles_now.txt"` e `..._sols.txt`

**Lixo de sistema operacional.** Nome com caminho `C:` codificado em UTF-8 e
`\357\200\272` (U+FE3A) no lugar dos dois-pontos — artefato de copia a partir de
Windows. Nenhum conteudo de projeto. Nenhuma acao.

## Conclusao

**Nenhum trabalho de aplicacao guardado nas 441 tags ficou fora da main.** Dos 9
itens: 3 ja aplicados em producao, 2 com efeito equivalente medido no banco, 1
rollback sem alvo, 2 lixo de SO, e 1 que e trabalho novo (melhoria do scanner de
alertas), nao recuperacao.

## Como repetir

```
node scripts/ci/varredura-perda-tags.mjs --main origin/main
node scripts/ci/varredura-perda-tags.mjs --main origin/main --json
```

O script nunca apaga nada e sai com exit 0 mesmo quando encontra item a resgatar
— ele relata. A decisao sobre apagar ref continua humana e registrada.
﻿
---

## Adendo — auditoria de 25/12/2026 (2ª rodada)

Três frentes conferidas depois da varredura das tags. Resultado: **nenhum
trabalho de outro agente perdido**, e um defeito real encontrado no caminho.

### A. As 19 branches remotas

Só **2** nunca tiveram PR: `resgate/20261223/claude/chore-aplicar-migrations-qa-*`
e `.../chore-sonda-paridade-migrations-*`. A primeira carrega 4 migrations
(`find_approval_rule_escopo_tenant`, `remove_trigger_duplicado_pedidos`,
`matriz_transicoes_alinhada`, `alinha_transicoes_pagamento_pedido`).

**Conferidas em produção, uma a uma — todas já aplicadas:**

| Objeto | Estado verificado no banco |
|---|---|
| `find_approval_rule` | tem `tenant_in_my_group` e `valor_min ASC` |
| trigger duplicado de pedidos | removido; só `validate_pedido_status` sobra |
| `validate_pagamento_status_transition` | aceita `parcial` vindo de `aprovado` |
| matriz de `validate_pedido_status_transition` | idêntica à migration |

Nenhuma tinha PR porque foram aplicadas em nov/2026 e os arquivos não voltaram
para o repo. É resgate **documental**, não funcional.

### B. As 4 PRs fechadas sem merge (#1367, #1356, #1354, #1353)

Fechadas em `2026-12-24T04:57` pelo mesmo usuário. Verifiquei o efeito de cada
uma **no banco de produção**:

- `pedido_itens` tem os **4 CHECKs** previstos
- TRUNCATE para `authenticated` caiu para **2 tabelas**
- `system_alerts` tem **16 colunas**
- `fornecedor_homologacao` e `fornecedor_homologacao_checklist` existem

**Nada perdido:** cada uma foi incorporada por outra PR.

### C. Achado: TRUNCATE aberto nas tabelas de homologação → PR #1407

As **2 tabelas** que ainda tinham TRUNCATE aberto para `authenticated` eram
justamente as criadas pela #1367 (fechada) — nasceram com os GRANTs padrão do
Supabase. RLS estava ativo, mas **TRUNCATE não passa por RLS**: qualquer usuário
logado esvaziava as duas.

Corrigido em `20270104100000_homologacao_fornecedor_sem_truncate.sql`, com
efeito validado em produção via transação revertida. Padrão copiado de
`20261207280000_assinatura_e_logs_sem_escrita_livre.sql`.

### D. Spill em disco: causa raiz fechada → PR #1408

O `temp_file_spill` que dispara várias vezes por dia não vem do nosso código.
Vem do **`postgres_exporter`** (infraestrutura do Supabase): duas consultas dele
somam **2,64 MB** de temp por ciclo, contra os **2,77 MB** medidos por salto.

Os **21 scanners** do `run_all_health_scans` somam **0 MB** de temp. Detalhes
completos em `docs/auditoria/TEMP_SPILL_CAUSA_RAIZ_261225.md`.

O alerta foi corrigido para apontar a origem e parar de mandar "aumentar
work_mem", que nunca resolveria.

### Padrão que ficou registrado

**Toda tabela nova no Supabase nasce com TRUNCATE, TRIGGER, REFERENCES e
MAINTAIN liberados para `authenticated`.** RLS não cobre TRUNCATE. Qualquer
migration que crie tabela precisa revogar explicitamente — as 2 de homologação
escaparam porque nasceram em PR que depois foi fechada.
