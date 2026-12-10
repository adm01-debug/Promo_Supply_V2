# `scripts/inventario/` — geradores do inventário em `inventario/estado/*.json`

Scripts de **node puro** (sem dependência de npm) que leem o estado real do repositório e do banco
oficial (`lmypcdfsrgfftzhxawao`) e gravam `inventario/estado/*.json` — a fonte que agentes consultam
antes de buscar por texto (ver `AGENTS.md`, seção Tokens). Leia este arquivo antes de alterar qualquer
um deles: todos vieram do `Zapp_Web_V2` e foram adaptados a este repo (ver comentário no topo de cada
arquivo para o que mudou).

Rodados pelo `inventario-estado-semanal.yml` (cron semanal) e, manualmente, por qualquer agente numa
sessão.

## Geradores

| Script | Gera | Lê | Segredo/env |
|---|---|---|---|
| `gerar-repo.mjs` | `inventario/estado/edges.json` (linhas, `Deno.env.get` e quem invoca cada edge function: `src/`, migrations, outras edges, e2e, CI); com `tabelas.txt` em stdin, também `inventario/estado/tabelas-uso.json` (`.from('tabela')` por tabela em `src/` e `supabase/functions/`) | código do repo via `rg` (ripgrep) | nenhum — falha explícita se `rg` não estiver no PATH |
| `gerar-banco.mjs` | `inventario/estado/banco.json` | `scripts/inventario/banco.sql` contra o banco oficial, mais a lista de edge functions publicadas e o uso de cada tabela no código (`.from('tabela')` em `src/` e `supabase/functions/`) | `SUPABASE_ACCESS_TOKEN` + `SUPABASE_PROJECT_REF` (ou `VITE_SUPABASE_PROJECT_ID`/`VITE_SUPABASE_URL`) para rodar via Management API; **sem token**, aceita `--entrada <arquivo.json>` com a resposta já tirada por SQL via MCP (ver cabeçalho do arquivo) — nesse modo as edges publicadas ficam de fora |
| `gerar-rotas.mjs` | `inventario/estado/rotas.json` (cada rota de `src/routes/AppRoutes.tsx`: página, proteção/papel herdados, hooks, edge functions, RPCs, tabelas e buckets de storage que o import-graph da página alcança) | código do repo (segue imports a partir da página) | nenhum |
| `mudou-conteudo.mjs` | nada — imprime `true`/`false` (usado pelo workflow para decidir se abre PR) | compara `inventario/estado/{banco,rotas,edges}.json` contra `HEAD`, ignorando carimbos de data e telemetria que rola por janela de 7 dias (lista fixa no próprio arquivo) | nenhum |
| `banco.sql` | — (não é script, é a consulta usada por `gerar-banco.mjs`) | banco oficial, somente leitura | — |

## Convenções

- `SUPABASE_ACCESS_TOKEN` existe como secret do GitHub desde 17/11/2026 (confirmado por
  `github_list_actions_secrets`) — o comentário no topo de `inventario-estado-semanal.yml` que diz o
  contrário está desatualizado. A rodada de 09/12/2026 (PR #970) já grava `banco.json` com
  `edge_functions.publicadas` populado, não `null`. Numa sessão de agente sem acesso a secrets do CI,
  use o modo `--entrada` (MCP) do `gerar-banco.mjs` mesmo assim.
- Nenhum gerador aceita ref de projeto chutado: `gerar-banco.mjs` só lê `SUPABASE_PROJECT_REF`/
  `VITE_SUPABASE_PROJECT_ID`/`VITE_SUPABASE_URL` do ambiente — nunca um valor fixo no código —
  porque o repo já divergiu entre `supabase/config.toml` e `.env` quanto a qual projeto é o oficial.
- Todos recusam gravar saída com cara de credencial (`Bearer`, JWT, `sb_secret_…`) antes de escrever o
  arquivo.
- Saída determinística: o mesmo código + mesmo estado do repo/banco gera o mesmo JSON (tirando os
  carimbos de data, que `mudou-conteudo.mjs` já ignora).
- Cobertos por `scripts/ci/inventario-types/{banco,repo,rotas}.unit.mjs` (agregados em
  `scripts/ci/inventario-types.unit.mjs` — ver `scripts/ci/README.md`). `mudou-conteudo.mjs` é testado
  dentro de `repo.unit.mjs`.
