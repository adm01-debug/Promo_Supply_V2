# Varredura de branches: 27 remotas + 16 locais

Data: 25/12/2026. Método: comparação **sha256 arquivo a arquivo** contra `origin/main`.
`git merge-base --is-ancestor` não serve aqui — todos os merges do repositório são
squash, então nenhuma branch aparece como ancestral mesmo quando 100% incorporada.

## O achado que importava: 11 branches só no disco

Onze branches `claude/*` mais `fix/resolve-1357` **nunca tinham sido enviadas ao
GitHub**. Existiam apenas no clone local de trabalho. Um `git gc` numa faxina de
disco apagaria o trabalho sem deixar rastro. Todas foram enviadas ao remoto antes
de qualquer decisão.

Das 11:

| veredito | quantas | detalhe |
|---|---|---|
| já 100% na main | 10 | só o `ledger.json` difere, porque a main tem linhas a mais |
| **trabalho real perdido** | **1** | índice `idx_fornecedores_org_razao` — ver abaixo |
| main mais nova | 1 | `chore-map-bitrix`: a branch ficou para trás antes do fechamento de 25/12 |

### O único resgate: `idx_fornecedores_org_razao`

Branch `claude/perf-indices-queries-lentas-261225-2300`. O índice existente
`(organization_id, status, razao_social)` tem `status` no meio, então o `ORDER BY`
da tela de fornecedores não usa `Index Cond` — o Postgres lê todas as linhas da
organização e ordena em memória.

Medido pela autora em produção: **3,317 ms → 0,071 ms** (46×). Em
`pg_stat_statements`: 1.278 ms de média, 59 chamadas, **75,4 s** no total — a maior
média das consultas da aplicação.

Resgatado na PR #1415, com `sha256` idêntico ao da origem (`79b683a68724af4a`).

## As 27 branches remotas

Todas auditadas. Onde "diverge" aparece, a `main` é **mais nova** ou a branch está
preservada por PR aberta:

| branch | veredito |
|---|---|
| `claude/fix-orcamento-centavos-edicao` | incorporada, nada difere |
| `claude/ci-catracas-de-qualidade` | main mais nova — a main já tem `check-ciclos-import`, que a branch não tem |
| `claude/feat-homologacao-checklist-fornecedor` | main mais nova — a main trocou `as never` por `TablesInsert` e corrigiu o bug de fuso |
| `claude/chore-map-bitrix` | main mais nova — seção 4 do relatório já foi fechada |
| `claude/perf-indices-queries-lentas` | resgatada na #1415 |
| `claude/security-truncate-default-acl` | preservada na #1410 |
| `copilot/fix-buyer-le-tenant`, `fix-temp-alert`, `fix-truncate-homologacao` | preservadas na #1410 |
| `copilot/feat-acesso-pode-e027` | preservada na #1412 |
| `copilot/feat-chaves-mestras-e039` | preservada na #1411 |
| `copilot/chore-preserva-diag-resgate` | preservada na #1413 |
| `copilot/chore-manifesto-tags` | preservada na #1414 |
| `copilot/perf-indice-fornecedores` | é a própria #1415 |
| `claude/chore-publicar-so-servico`, `fix-coleta-retorno-do-publicar`, `fix-destrava-migration`, `fix-pss-leitura-unica`, `fix-scanner-fecha-alerta`, `fix-integridade-pedido-itens`, `fix-drift-apply-migration`, `chore-baseline-secdef-edge-sync`, `security-privilegios-banco`, `chore-kit-0200-teste-de-rota` | incorporadas; só o `ledger.json` difere |
| `fix/resolve-1357` | main mais nova (21 workflows contra 20) |
| `resgate/20261223/*` (5) | conteúdo dos scripts resgatado na #1413 |

**Conclusão: zero trabalho de agente perdido.**

## Como repetir

```bash
# 1) o que existe na branch e nao existe na main
git diff --name-only origin/main..."origin/<branch>"

# 2) para cada arquivo, comparar conteudo
git show "origin/<branch>:<arquivo>" | sha256sum
git show "origin/main:<arquivo>"   | sha256sum
```

Não use `merge-base`: com squash, dá falso negativo em toda branch já mergeada.

## Trabalho de outro sistema

Campos `bitrix_contact_id` e `importacao_bitrix` aparecem nos contratos de evento,
mas pertencem ao **Singu**. O Supply apenas transporta o evento; a decisão sobre
esses campos é do chat do Singu.