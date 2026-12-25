# `supabase/diagnostico/` — scripts de diagnóstico resgatados

Estes quatro arquivos **começaram como migrations** nas branches `resgate/20261223/*`
do Claude (24/11 a 26/11) e nunca chegaram à `main`. Ficam aqui, e não em
`supabase/migrations/`, porque têm três defeitos que os tornam impróprios como migration:

1. **`20261128209999_*` e `20261128210100_*` e `20261128220000_*` abortam de propósito.**
   São blocos `DO $$ ... RAISE EXCEPTION` que escrevem o estado do banco no log do apply
   e falham de propósito para o run registrar a saída. Aplicados pelo fluxo normal
   (`aplicar-migration-prod.yml`), apareceriam como **falha de deploy** e, pior, deixariam
   entrada em `supabase_migrations.schema_migrations` — o ledger passaria a mentir.
2. **O carimbo é de novembro**, e a `main` já atravessou dezenas de migrations depois
   disso. As funções que `20261128210100_diag_funcoes_orcamento.sql` fotografa
   (`check_budget_availability`, `update_budget_on_solicitacao_change`,
   `handle_pedido_budget_realization`, `sync_budget_on_payment`) já mudaram — o retrato
   não descreve a produção de hoje. O mesmo vale para as colunas de `department_budgets`
   e `cost_centers` em `20261128220000_diag_orcamento_estado.sql`.
3. **São leitura, não DDL.** Nenhum dos quatro cria tabela, índice ou policy de negócio.

## O que cada um faz

| Arquivo | Origem | Função |
|---|---|---|
| `20261121153000_smoke_edges_negocio.sql` | `claude/chore-smoke-edges-negocio-261121-1526-7aa6f4d` | Invoca, pela mesma função que os crons usam, as 5 edges de negócio que nunca exercitaram o `verifyCronSecret` em produção. Não cria DDL nem altera dado de negócio: só enfileira o trabalho que o cron já faria. O `cron_heartbeats` é a prova real, lido depois por REST. |
| `20261128209999_diag_migrations_aplicadas.sql` | `claude/diag-migrations-aplicadas-261126-2115-88ee6c7` | Lista o que `supabase_migrations.schema_migrations` registrou desde `20261128000000`. |
| `20261128210100_diag_funcoes_orcamento.sql` | `claude/diag-migrations-aplicadas-261126-2115-88ee6c7` | Imprime `pg_get_functiondef` das 4 funções de orçamento e `pg_get_triggerdef` dos gatilhos ligados a elas. |
| `20261128220000_diag_orcamento_estado.sql` | `claude/diag-orcamento-261126-2210-f5ae583` | Retrato de colunas, defaults e dados de `department_budgets` e `cost_centers`. |

| `sonda_estado_banco.sql` | `chore-aplicar-migrations-qa-261124-1612` e `chore-sonda-paridade-migrations-261124-1604` | Conferência somente leitura do estado de produção: `find_approval_rule` com escopo de tenant, gatilho duplicado em `public.pedidos`, sobrecargas de `get_cost_center_performance_report` e corpos das 3 funções de transição. Veio de um `aplicar-migration-prod.yml` de 29 e 65 linhas que só existia para rodar estas consultas; o workflow atual (291 linhas) não tem sonda. Aqui as consultas ficam **sem** reintroduzir o canal antigo, que não tinha as travas do atual. |

## Como rodar

Pelo painel SQL do Supabase, em leitura, ou por `POST /rest/v1/rpc/...` se o script for
adaptado para uma função. **Não** use `aplicar-migration-prod.yml`: o propósito dele é
aplicar migration e registrar no ledger, e estes arquivos farão o run falhar de propósito.

## Prova de integridade

Os quatro arquivos foram copiados sem alteração; o sha256 de cada um bate com o da
branch de origem (conferido no merge da PR que os trouxe).