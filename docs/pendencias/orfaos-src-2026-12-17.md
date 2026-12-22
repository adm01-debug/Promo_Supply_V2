# Varredura de órfãos em `src/` — módulos criados e nunca ligados (17/12/2026)

- **Estado:** CONCLUIDO (3 features perdidas ligadas; 7 órfãos removidos; 9 classificados e mantidos)
- **Data:** 2026-12-17
- **Camadas:** UI (páginas, componentes, hooks)
- **Base:** `0d76011` (`main`)
- **Motivação:** o padrão `cadastros-nav-items` — o módulo existe no repo e nada o consome.

## Método (reprodutível)

Grafo de imports montado a partir da única entrada real (`index.html` → `src/main.tsx`),
resolvendo os aliases `@/*` de `tsconfig.app.json`, `lazy(() => import(...))`,
`import()` dinâmico, `import.meta.glob` e `new Worker(new URL(...))`. O parser é
`ts.preProcessFile` do próprio TypeScript, não regex: um `import "./i18n/config"`
(side-effect, sem `from`) é invisível para regex e fez a primeira medição acusar
`src/i18n/config.ts` como órfão — falso positivo corrigido antes de qualquer conclusão.

ÓRFÃO = arquivo de `src/` com `export` inalcançável a partir da entrada. Inclui ilhas
(órfão que só outro órfão importa) e arquivo que só teste importa.

## Números

| Medida | Valor |
|---|---|
| Arquivos `.ts`/`.tsx`/`.js`/`.jsx` em `src/` | 1103 |
| Alcançáveis a partir de `src/main.tsx` | 617 |
| Órfãos (total) | 486 |
| — dos quais arquivos de teste (entradas do vitest, não órfãos de verdade) | 469 |
| **Órfãos reais** | **16** (+1 `.d.ts` sem export) |
| Rotas em `AppRoutes.tsx` | 62 |
| Rotas sem nenhum link, menu ou `navigate` | **2**, ambas `/__dev/*` |

Distribuição dos 16 por pasta: `components/ui` 4, `components/ui/indicators` 1,
`components/animations` 2, `components/atoms` 2, `components/molecules` 2,
`components/organisms` 1, `components/compras` 1, `hooks` 2, `src` 1.

### Rotas: nenhuma perdida

As três que um heurístico ingênuo acusa têm caminho real e foram conferidas por grep:

- `/auth/nova-senha` — `redirectTo` em `src/pages/auth/Auth.tsx:95` e `src/hooks/usePasswordResetRequests.ts:101`.
- `/sourcing/:id/auction` — `navigate(\`/sourcing/${id}/auction\`)` em `src/pages/sourcing/RFxDetails.tsx:152`.
- `/admin/health/alerts/:id` — `<a href>` em `src/pages/admin/HealthDashboard.tsx:806` e `<Link to>` em `src/pages/admin/AlertDetail.tsx:400`.

Restam só `/__dev/xbz-network-panel` e `/__dev/visual-comparador` (`AppRoutes.tsx:186,194`),
ferramentas de diagnóstico sem entrada de menu **por desenho**.

### Widgets do dashboard: nenhum perdido

Os 19 widgets de `src/stores/dashboardLayoutStore.ts:32-58` têm `case` correspondente no
switch de `src/pages/dashboard/ComprasDashboard.tsx:176-309`. O defeito da Etapa 291
(`chart-sla` no layout sem `case`) não voltou.

## Categoria A — feature perdida (ligada nesta varredura)

Nenhum dos 16 órfãos de arquivo é categoria A. As três features perdidas de verdade
estavam **dentro de arquivos vivos**, na forma de import morto — prova documental de
intenção que o `eslint` da `main` já apontava e ninguém lia:

| ID | Feature | Evidência | PR |
|---|---|---|---|
| orf-A1 | Estado vazio de `/pedidos` | `IllustratedEmptyState` importado em `Pedidos.tsx:19` e nunca montado (`eslint` da `main`: `19:10`). Com `filteredPedidos` vazio o `<TableBody>` saía sem linha e sem texto: a tela tinha loading (`:228`) e erro (`:238`), não vazio. | #1252 |
| orf-A2 | Limpar filtros em `/acompanhamento` | `useClearFiltersFlow` importado em `Acompanhamento.tsx:4` e nunca montado (`eslint`: `4:10`). O botão zerava status/SLA direto, sem confirmação, sem relatório e sem desfazer; a busca nem era limpa. | #1253 |
| orf-A3 | Limpar filtros em `/solicitacoes` | `useClearFiltersFlow` importado em `Solicitacoes.tsx:3` e nunca montado (`eslint`: `3:10`). A tela acumula 4 grupos de filtro e não tinha como zerar nenhum de uma vez. | #1254 |

**O que A2 e A3 destravam além do botão:** o atalho de teclado configurável de limpar
filtros (editor em `ClearFiltersShortcutEditor.tsx`, registry em
`useKeyboardShortcuts.ts:65-75`) dispara o evento global `request-clear-filters`, e
**só `useClearFiltersFlow` escuta esse evento** (`useClearFiltersFlow.tsx:126-130`).
Nas duas telas o atalho não fazia absolutamente nada. Telas que já montavam o hook:
`HistoricoCompras.tsx:176` e `ExecutiveDashboard.tsx:168`.

Nada em `useKeyboardShortcuts.ts`, `lib/clearFiltersShortcut.ts` ou
`ClearFiltersShortcutEditor.tsx` foi tocado — regra de `docs/qa/03-ACHADOS.md:287`.

## Categorias B, C e D — relatório, sem tocar

| Arquivo | Cat. | Evidência |
|---|---|---|
| `src/components/ui/sidebar.tsx` (638L) | B | Sidebar do shadcn, 0 importadores. A viva é `features/layout/components/AppSidebar.tsx`, montada em `MainLayout.tsx:111,133`. **Removido na #1256.** |
| `src/components/ui/chart.tsx` (466L) | B | Chart do shadcn; só `__tests__/chartColors.test.ts` importa. 33 arquivos vivos usam `recharts` direto. |
| `src/components/animations/MotionComponents.tsx` (328L) | B | 20 wrappers de `framer-motion`, 0 importadores. 107 arquivos vivos usam `framer-motion` direto. |
| `src/components/animations/motionVariants.ts` | B | Ilha: só `MotionComponents.tsx` (órfão) e o próprio teste. |
| `src/components/ui/indicators/ProgressAndTrend.tsx` | B | `ProgressStatus`/`TrendIndicator`, só o teste importa. Vivos: `components/ui/progress` e o `TrendIndicator` local de `PipelineChart.tsx:81`. |
| `src/components/molecules/EliteFormField.tsx` | B | Só o próprio teste. As telas usam `ui/input` + `ui/label` direto. |
| `src/components/compras/MainLayout.tsx` (1L) | B | Re-export puro de `@/features/layout/components/MainLayout`, que é importado direto. |
| `src/components/ui/form.tsx` (130L) | C | `Form` do shadcn sobre `react-hook-form`. **Nenhum arquivo vivo usa `react-hook-form`**: o grep só acha `ui/form.tsx` e `useFormDataProtection.ts`, ambos órfãos. **Removido na #1256.** |
| `src/components/ui/kbd.tsx` (23L) | C | Primitivo do shadcn, 0 importadores em todo o `src/`. **Removido na #1256.** |
| `src/components/atoms/PreloadLink.tsx` | C | Stub: o comentário `:20` diz "Logic to trigger route pre-fetching can be added here" e a prop `prefetchPath` nunca é lida. **Removido na #1256.** |
| `src/components/organisms/Organism.tsx` | C | Raiz de uma ilha de scaffolding atomic design. **Removido na #1256.** |
| `src/components/molecules/Molecule.tsx` | C | Ilha (só `Organism.tsx`). **Removido na #1256.** |
| `src/components/atoms/Atom.tsx` | C | Ilha (só `Molecule.tsx`). **Removido na #1256.** |
| `src/hooks/useBulkOperations.ts` | D | **Decisão do dono** em `hk-dead-mortos.md` (26/11/2026): DESCARTADO, "NÃO remover". `Pedidos.tsx:130` e `Solicitacoes.tsx:260` fazem o mesmo inline. |
| `src/hooks/useFormDataProtection.ts` | D | Mesma decisão. Também duplicata de `useUnsavedChangesWarning` (vivo em `NovaSolicitacaoModal.tsx:190`) e `useFormDirty` (vivo em `RFxCreate.tsx:245`); depende de `FormProvider`, que nenhum arquivo vivo monta — nunca funcionaria. |
| `src/vite-env.d.ts` · `src/lib/types/browser-extensions.d.ts` | D | Declarações de tipo. |

`hk-dead-mortos.md` está **desatualizado em dois pontos**: `useFormDirty` e
`useUnsavedChangesWarning` já têm chamador vivo (`RFxCreate.tsx:245`,
`NovaSolicitacaoModal.tsx:190`), ao contrário do que a evidência de 26/11 registra.

## Remoção dos 7 órfãos sem teste (#1256)

Dos 16 órfãos, 7 saíram do repo — 906 linhas. Critério, os três juntos: **zero
importadores** pelo caminho real do import, **nenhum teste próprio** e **ausência
provada do bundle**.

Prova de que a remoção não muda um byte do que é publicado — `npx vite build`
(dist 6.3M) e grep por uma string única de cada arquivo em `dist/assets/`:

```
[font-mono text-[10px] font-medium text-muted-foreground opacity-100] -> NAO ESTA NO BUNDLE   (kbd.tsx)
[grid gap-6 p-6 border rounded-xl bg-background/50]                   -> NAO ESTA NO BUNDLE   (Organism.tsx)
[atom-container]                                                      -> NAO ESTA NO BUNDLE   (Atom.tsx)
[Logic to trigger route]                                              -> NAO ESTA NO BUNDLE   (PreloadLink.tsx)
[group/sidebar-wrapper]                                               -> NAO ESTA NO BUNDLE   (sidebar.tsx)
```

Re-scan do grafo depois da remoção: `srcFiles` 1103 -> 1096, `orphansReal` 16 -> 9,
`reachable` **inalterado em 617** — nenhum arquivo vivo perdeu alcance. Suíte
completa: 467 arquivos, 4575 passed, 0 failed, igual ao baseline do `origin/main`.

**Ficaram de propósito**, e seguem órfãos: `ui/chart.tsx`, `MotionComponents.tsx`,
`motionVariants.ts`, `ProgressAndTrend.tsx` e `EliteFormField.tsx` têm **teste escrito
à mão**, sinal de investimento deliberado; `compras/MainLayout.tsx` é re-export de 1
linha; `useBulkOperations.ts` e `useFormDataProtection.ts` são decisão do dono em
`hk-dead-mortos.md` ("NÃO remover"); os dois `.d.ts` são declaração de tipo.

## Imports mortos: 115 arquivos, quase tudo ícone

O mesmo passe achou 115 arquivos vivos com import nunca usado no corpo. Depois de
descartar ícones do `lucide-react` e primitivos de UI sobram 35, e desses só os três de
categoria A eram feature. O resto é resíduo de refactor — por exemplo
`RecebimentoOffline.tsx` importa `getCachedOrders` mas usa `getCachedOrdersInfo`.
**Não foram tocados**: remover import de ícone é churn sem ganho de runtime (tree-shaking
já os elimina) e espalharia o diff por 115 arquivos.

## Exports nunca consumidos: 120 arquivos

Exports de arquivo vivo que nenhum outro arquivo vivo cita. São API extra de módulos em
uso (as 13 variantes de `illustrated-empty-state.tsx`, `MobileSidebarTrigger` —
duplicata do botão inline de `MainLayout.tsx:144-153` —, constantes de teste). Nenhum é
tela, fluxo ou serviço perdido. Relatório, não ação.

## Validação (real, executada)

| Prova | Resultado |
|---|---|
| `npx vitest run src/pages/pedidos/__tests__` | 9 arquivos, 50 passed |
| `npx vitest run src/pages/acompanhamento/__tests__` | 6 arquivos, 79 passed |
| `npx vitest run src/pages/solicitacoes/__tests__` | 4 arquivos, 78 passed |
| Prova por mutação (fonte do `origin/main`, testes novos) | #1252 3/4 falham · #1253 4/4 falham · #1254 4/5 falham |
| `npm run typecheck` | exit 0 nas três |
| `npx eslint` nos arquivos tocados | 0 errors; um warning **a menos** que a `main` em cada página (o import morto) |

## Raio de impacto

Três páginas (`/pedidos`, `/acompanhamento`, `/solicitacoes`), uma PR cada. Sem DDL, sem
migration, sem segredo, sem dependência nova, sem mudança de arquitetura. Nenhum
componente compartilhado foi alterado: em `/solicitacoes`, como `EnhancedSearch`
(`enhanced-search.tsx:88`) guarda o texto em estado próprio e não aceita `value`, a
limpeza remonta o campo por `key` em vez de mexer no componente.

## NÃO VERIFICADO

- Clique e atalho com sessão autenticada nas três telas: a sessão de nuvem não tem login.
  A prova é de render com hooks e client mockados mais a leitura do código de ligação.
- Origem (commit/PR) de cada órfão: o clone desta sessão é raso (50 commits,
  `.git/shallow`), então `git log --diff-filter=A` devolve o commit mais antigo
  alcançável (`a8db52a`), não o que criou o arquivo.
