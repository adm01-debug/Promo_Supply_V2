# 10. Testes e CI/CD

## Pirâmide de testes

```text
   E2E (Playwright)  ─ tests-e2e/*.spec.ts
   RLS (Vitest)      ─ tests-rls/*.test.ts
   Integração        ─ src/tests/integration/*
   Unit (Vitest+RTL) ─ src/**/__tests__/*
   Edge (Deno test)  ─ supabase/functions/**/*.test.ts
```

## Unit + Component (Vitest + React Testing Library)
- Setup: `src/test/setup.ts`, config `vitest.config.ts`.
- Exemplos:
  - `src/features/auth/__tests__/useAuth.test.tsx`
  - `src/features/solicitacoes/hooks/__tests__/useSolicitacoes.test.tsx`
  - `src/hooks/__tests__/usePermissions.test.tsx`, `useImageCompression.test.ts`
- Padrão: `userEvent.setup()`, `vi.fn()` para mocks, `vi.mock('@/integrations/supabase/client')`.

## Integração / contratos
- `src/tests/contracts.test.ts`, `contracts-elite.test.ts` — validam `FunctionContracts` Zod × payloads reais.
- `src/tests/integration/contract-testing.test.ts`, `contract-validation.test.ts`, `supabase-db.test.ts`.
- Fuzzing real: `supabase/functions/workflow-engine/fuzz.test.ts` e `supabase/functions/tests/fuzzing_suite.ts` — payloads mutados via `PayloadFuzzer` (`supabase/functions/_shared/fuzzer.ts`).
- `src/tests/load/backend-stress.yml` — perfil de stress (artillery-style).

## RLS
- `tests-rls/rls-isolation.test.ts` — cria dois usuários em tenants diferentes e valida isolamento em todas as tabelas críticas.
- Config: `vitest.rls.config.ts`.

## E2E (Playwright)
Diretório `tests-e2e/`:
- `auth-navigation.spec.ts` — login/logout, rotas protegidas.
- `critical-flows.spec.ts` — solicitação → cotação → pedido → pagamento.
- `dashboard-ui.spec.ts` — dashboards executivo/compras.
- `elite-validation.spec.ts`, `production-ready.spec.ts`, `workflow-advanced.spec.ts`.

Config: `playwright.config.ts` — sobe Vite localmente antes de rodar.

## Edge (Deno)
- `supabase/functions/dependency-health/index.test.ts`
- `supabase/functions/run-audit/rls_test.ts`
- `supabase/functions/workflow-engine/fuzz.test.ts`
- `supabase/functions/tests/fuzzing_suite.ts`, `integration_suite.ts`

Ferramenta: `supabase--test_edge_functions` no dev flow.

## Scripts auxiliares (`scripts/`)
- `db-explain-analyze.ts` — plano de execução de queries suspeitas.
- `realtime-audit.ts` — audita canais Realtime.
- `rls-audit.ts` — snapshot local de policies vs. esperadas.
- `stress-test.ts` — carrega edges/API.
- `validate-bridge.ts` — valida `external-db-bridge` contra allowlist.

## Pipeline CI (`.github/workflows/main.yml`)

O repositório **não tem `ci.yml`**. O pipeline principal é `.github/workflows/main.yml` (nome do workflow:
`Freight Quest CI/CD`, herdado de outro projeto e mantido porque `notifica-falha-main.yml` casa por nome).
Conferido linha a linha em 26/12/2026.

**Job `quality-gate` — Quality Gate (Lint, Typecheck, RLS Audit)**
1. `actions/checkout` + `oven-sh/setup-bun` + `bun install`.
2. `scripts/ci/check-agents-md-integrity.mjs` — integridade e fatos do `AGENTS.md`.
3. `bun run lint` (ESLint).
4. Catraca de avisos do ESLint — `scripts/ci/lint-ratchet.mjs`; o número só pode cair.
5. `bun run typecheck` — que é `tsc --noEmit` (`package.json`). **Não existe `tsgo`** neste repositório.
6. Auditoria de RLS.

**Job `unit-integration-tests` — Unit & Integration Tests (Frontend + Edge)**
1. `bun run test:coverage` (Vitest no frontend, com gate de cobertura).
2. Suíte de isolamento de RLS (`vitest.rls.config.ts`).
3. `node scripts/check-promo-tarefas.mjs` — versão e arquivos do kit promo-tarefas.
4. `deno check` nas Edge Functions.
5. `deno test` nas Edge Functions.
6. Provas SQL de banco (comprovante, triagem, porta do prazo, outbox do kit).

**Job `e2e` — End-to-End Tests (Playwright)** — depende de `quality-gate`
`bunx playwright install --with-deps chromium` e `bunx playwright test --project=chromium`; sobe o
`playwright-report/` como artefato.

**Outros workflows** — `guards.yml` (advisories, segredo no bundle, inventário de testes, órfãos, ciclos de
import, links markdown), `notifica-falha-main.yml`, `backup-sentinela.yml`, além dos de migration.

## Contratos com o banco
Toda alteração de schema deve:
- Vir em migration versionada.
- Incluir `GRANT` correspondente (ver doc 08).
- Ter RLS + policies.
- Ser refletida em `src/integrations/supabase/types.ts` (auto-gerado — nunca editar à mão).

## Cobertura desejada (metas)
- Fluxos P1 (auth, RLS, CRUD principal) — 100%.
- Formulários (Zod, error handling) — 100%.
- Animações/acessibilidade — cobertura por Playwright + testes visuais.
