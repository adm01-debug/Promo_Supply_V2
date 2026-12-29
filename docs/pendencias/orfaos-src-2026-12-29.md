# Varredura de orfaos em `src/` — 2026-12-29

Prova mecanica, repetivel, pelo caminho real do import (grafo via
`typescript.preProcessFile`), nao por regex. Script: `scripts/varrer-orfaos.cjs`.

    node scripts/varrer-orfaos.cjs     # rodar de dentro do repo

## Resultado de hoje

    srcFiles 1452 | reachable 782 | orfaos reais 21 | testes 653

## Por que isto existe

Em 17/12 a mesma varredura derrubou a impressao de que 339 tags guardavam
trabalho perdido: quase tudo era duplicata mecanica. Este script e a versao
versionada daquele metodo — antes ele vivia so no terminal e se perdeu.

## Classificacao dos 21

### A — nao e orfao de verdade (ponto de entrada proprio)

| Arquivo | Por que |
| --- | --- |
| `src/test/setup.ts` | `setupFiles` do Vitest |
| `src/vite-env.d.ts` | referencia de tipos do Vite |
| `src/lib/types/browser-extensions.d.ts` | declaracao global de tipos |
| `src/vendor/promo-tarefas/test/mocks/supabase.ts` | mock de teste |
| `src/vendor/promo-tarefas/test/mocks/tarefas.ts` | mock de teste |
| `src/vendor/promo-tarefas/test/cssDoHospedeiro.ts` | utilitario de teste |

### B — ja classificados em 17/12, mantidos com motivo

| Arquivo | Motivo |
| --- | --- |
| `src/components/animations/MotionComponents.tsx` | API pronta para animacao; mantido |
| `src/components/animations/motionVariants.ts` | idem |
| `src/components/ui/chart.tsx` | shadcn, usado por graficos futuros |
| `src/components/ui/indicators/ProgressAndTrend.tsx` | biblioteca de UI |
| `src/components/molecules/EliteFormField.tsx` | biblioteca de UI |
| `src/components/compras/MainLayout.tsx` | layout alternativo |
| `src/hooks/useBulkOperations.ts` | hook generico, sem tela ainda |
| `src/hooks/useFormDataProtection.ts` | idem |

### C — vendor `promo-tarefas`: orfao TAMBEM na origem

Conferido no repositorio de origem (`~/projetos/promo-tarefas`, commit
`e42b30e`): nenhum destes tem importador la tampouco. O Supply apenas
espelhou o vendor fielmente — **nao e trabalho perdido no Supply**.

| Arquivo | Observacao |
| --- | --- |
| `list/taskRowCells.tsx` (248 linhas) | celulas de tabela (prioridade, prazo, lembrete, status); a Lista do modulo usa CARDS (`WorkItemCard`), nao tabela. Nunca teve importador desde o commit `1bcebd1d4` (#1316) |
| `hooks/tasks/useWorkItemDraft.ts` (430 linhas) | rascunho do painel "Detalhes da tarefa" (etapas 148/149/162) — trabalho em progresso **na origem**, ainda sem consumidor la |
| `hooks/tasks/workItemBoardGroups.ts` (111 linhas) | agrupamento por prazo (etapa 101 / D1); so os testes usam |
| `list/prazoCompleto.ts`, `shared/DateLabel.tsx` | dependem de `taskRowCells` |
| `shared/TaskCheckbox.tsx` | idem |
| `hooks/tasks/useMyTasks.ts` (2 linhas) | alias `@deprecated` de `useMyWorkItems` |

**Decisao:** nada foi apagado. Apagar vendor quebraria a proxima sincronizacao
com a origem. A pendencia real (`useWorkItemDraft` sem tela) pertence ao
`promo-tarefas`, nao ao Supply.

## Como repetir

A cada mergulho de branch ou fim de rodada:

    node scripts/varrer-orfaos.cjs

Se aparecer arquivo fora das categorias A/B/C acima, e achado novo — investigar
antes de apagar (regra do dono: codigo sem uso pode ser trabalho de outro agente
que parou pela metade).