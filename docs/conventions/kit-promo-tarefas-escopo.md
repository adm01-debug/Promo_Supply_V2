# Kit `promo-tarefas`: por que duas edges ficam fora do `.promo-tarefas.lock`

O `.promo-tarefas.lock` registra as pastas que o `vendor-sync` copia do repositório
`adm01-debug/promo-tarefas`. Hoje ele lista: `src`, `edge/_shared/promo-tarefas`,
`edge/tarefas-inbox`, `edge/tarefas-api`, `sql`.

`edge/eventos-despachante` e `edge/eventos-inbox` **existem no kit**, mas não entram no
lock deste sistema de propósito. A cópia do kit é genérica; a do Supply é a que roda em
produção e tem coisa que o kit não tem:

| Edge | O que o Supply acrescenta ao genérico do kit |
| --- | --- |
| `eventos-despachante` | `autorizacao.ts` (portão `x-cron-secret` + `Authorization` do Vault), `recordCronHeartbeat` de `_shared/cronHealth.ts` (batimento cruzado pelo `cron_watchdog`), leitura do segredo do cron direto do Vault e rotação de chave por `evento_destinos.nome_chave` |
| `eventos-inbox` | 9 arquivos de roteamento por tipo de evento (`roteador.ts`, `ocorrenciaAberta.ts`, `pagamentoEfetuado.ts`, `prazoIniciado.ts`, `triagemOk.ts` e os `_test.ts`) |

**Regra:** não rode `vendor-sync` com `--pastas` incluindo essas duas edges sem antes
portar essas peças para o kit (ou aceitar explicitamente perdê-las). Sobrescrever derruba
a autenticação do despachante e o roteamento de eventos do Supply.

## Verificação

`diff -rq supabase/functions/eventos-inbox <kit>/edge/eventos-inbox` mostra os 9 arquivos
exclusivos do Supply; `diff` do `index.ts` do despachante mostra o portão e o batimento.
