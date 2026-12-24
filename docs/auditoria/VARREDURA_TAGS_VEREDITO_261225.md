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
