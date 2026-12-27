# pages/ Directory Convention

## Rule

Each sub-directory inside `src/pages/` must contain **exactly one route-level page component** (the component that is passed directly to `<Route element={...}>`). All other files in that directory should follow these guidelines:

| File type | Allowed? | Notes |
|---|---|---|
| `PageName.tsx` (route component) | ✅ Yes | Required — the page entry point |
| `pageNameHelpers.ts` | ✅ Yes | Page-specific utility functions/constants |
| `pageNameData.ts` | ✅ Yes | Static mock or seed data scoped to the page |
| `PageNameSubComponent.tsx` | ⚠️ Temporary | Must be migrated to `src/components/` when reused elsewhere |
| Generic shared components | ❌ No | Must live in `src/components/` from day one |

## Rationale

- `src/pages/` is indexed by route, not by feature — mixing utility components here blurs module boundaries
- Sub-components that grow beyond a single page become harder to discover and share
- Co-located helper/data `.ts` files are acceptable because they're page-specific and non-renderable

## Estado: convenção congelada (decisão D30 = A, 26/12/2026)

Os **10 arquivos** listados aqui antes como "a migrar" continuam em `src/pages/` e a lista saiu deste
documento. Medição no HEAD de 26/12/2026: os 10 existem e nenhum foi movido. A decisão registrada é
**congelar o estado** — mover os 10 arquivos é uma mudança de código (R1) que não paga o risco de quebrar
imports e testes neste momento.

O que vale daqui para frente:

* arquivo **novo** que não é a página da rota vai para `src/components/<domínio>/` desde o primeiro dia;
* arquivo antigo que precise ser alterado pode ser movido oportunisticamente, na PR que já o toca;
* não existe migração em lote planejada.

A decisão de `src/pages/` por rota e a lista original ficam no histórico do git deste arquivo.

## Linting

Não há plugin de lint por pasta (não existe `eslint-plugin-boundaries` no `package.json`, e o
`linting-roadmap.md` que este documento citava nunca foi escrito). A regra é aplicada na revisão de PR:
arquivo novo, não-rota, dentro de `src/pages/` — pedir para mover.
