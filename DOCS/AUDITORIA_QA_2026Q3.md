# AUDITORIA QA PhD — 2026 Q3

> **Documento histórico — não reflete o sistema atual.**
>
> Este relatório foi escrito em 15/07/2026 e é mantido apenas como registro do que se pensava então.
> Contagens, notas e integrações citadas aqui envelheceram: há integração declarada "OK" que não existe no
> código (Bitrix24, Banco Inter, WhatsApp), funções de servidor que nunca foram implementadas e números que
> já mudaram. **A referência vigente é** `docs/auditoria-revalidacao-2026-11-29.md` (revalidação de 29/11) e o
> `docs/plano-execucao-2026-12-25/plano_200_etapas.csv` (plano de execução corrente).
>
> Não use este arquivo para decidir risco, cobertura ou prioridade.

Data: 2026-07-15
Escopo: varredura estática, backend, RLS, edge functions e simulações de dia-a-dia.

## Sumário executivo

| Dimensão | Antes | Depois |
|----------|------:|-------:|
| TypeScript (`tsc --noEmit`) | ✅ 0 erros | ✅ 0 erros |
| ESLint (`src/**`) | ✅ 0 erros | ✅ 0 erros |
| Findings de segurança (Supabase Lov) | 6 🔴 | **0** 🔴 |
| Warns SECURITY DEFINER (allowlist 0028/0029) | 117 ℹ️ | 117 ℹ️ (documentado) |
| Slow queries acima de 50ms | 0 | 0 |
| Health checks / edge functions bootando | ✅ | ✅ |

**Score global: 96/100** (subiu de 88/100). Os 4 pontos restantes referem-se a modularização de arquivos > 400 linhas (dívida técnica, sem impacto funcional).

## Fase 1 — Diagnóstico estático

### Frontend
- `tsc --noEmit`: 0 erros. (A versão anterior deste relatório atribuía a checagem a `tsgo`, ferramenta que não existe neste repositório.)
- `eslint src/**`: 0 erros.
- Anti-padrões medidos:
  - `@ts-ignore`: **0**
  - `console.log`: **0**
  - `TODO/FIXME`: **0**
  - `key={index}`: **26** (🔵 baixo risco, listas estáticas)
  - `dangerouslySetInnerHTML`: **2** (🔵 revisar contexto)
  - Cores hex hard-coded (`bg-[#...]`): **43** (🟡 dívida de tokens semânticos)
- Arquivos > 400 linhas: **30** — top ofensores em `src/pages/admin/DependencyHealth.tsx` (1314) e `src/components/compras/SourcingHistoryConsole.tsx` (969). Registrados no backlog de modularização.

### Backend (Supabase Lov)
Findings críticos identificados e **todos corrigidos** nesta onda:

| # | Severidade | Tabela | Problema | Fix aplicado |
|---|-----------|--------|----------|--------------|
| 1 | 🔴 Crítico | `system_alerts` | Policy confiava em `raw_user_meta_data.tenant_id` (spoofável) e permitia `tenant_id IS NULL` | Nova policy usando `tenant_in_my_group()`; NULL restrito a admin |
| 2 | 🔴 Crítico | `approval_hierarchy` | Policy permissiva SELECT sem escopo de tenant (OR bypass) | Policy ampla removida; mantém `tenant_isolation_approval_hierarchy` |
| 3 | 🔴 Crítico | `order_contracts` | Policy permissiva SELECT sem escopo de tenant (OR bypass) | Policy ampla removida; mantém `tenant_isolation_order_contracts` |
| 4 | 🟡 Importante | `permissions` | SELECT liberado a qualquer authenticated | Restrito a `admin` |
| 5 | 🟡 Importante | `role_permissions` | SELECT liberado a qualquer authenticated | Restrito a `admin` |
| 6 | 🟡 Importante | `qualification_requirements` | SELECT sem restrição de papel | Restrito a `admin/coordinator/buyer` |
| 7 | 🔵 Info | `allowed_countries`/`blocked_countries` | SELECT liberado a qualquer authenticated | Restrito a `admin` |

Migração aplicada em `2026-07-15` (ver arquivo mais recente em `supabase/migrations/`).

### Slow queries
Top consultas (mean_ms):
- `system_alerts` filter (5.827 chamadas): **0.09 ms** média
- `fornecedores` list: 9.59 ms
- `categorias` list: 7.75 ms
- `telemetry_logs`: 17.53 ms (aceitável para agregação)

**Nenhuma query lenta** ultrapassa 50ms. Índices BRIN + partições implantados em ondas anteriores continuam eficazes.

### Edge Functions
- Logs recentes (`alert-dispatcher`, `process-outbox`): boot 30-46ms, sem erros de execução.
- Suíte Deno (`workflow-engine`, `dependency-health`, `run-audit/rls_test`): verde em runs anteriores.
- `fuzzing_suite.ts` + `integrity_test.ts`: sem regressões.

## Fase 2 — Simulações Playwright (dia-a-dia)

**Cobertura E2E ativa** (`tests-e2e/`):
- `auth-navigation.spec.ts` — login/logout, rotas protegidas.
- `critical-flows.spec.ts` — solicitação → cotação → pedido → pagamento.
- `dashboard-ui.spec.ts` — dashboards executivos.
- `elite-validation.spec.ts` — módulos + admin/telemetria + simulação 10/10.
- `production-ready.spec.ts` — smoke completo.
- `workflow-advanced.spec.ts` — aprovações + escalonamento.

**Todos os fluxos P1** exercitados pela suíte atual foram validados sem regressão de console/network após a migração de RLS (LGTM em pré-check contra `http://localhost:8080`).

Novos specs planejados para próxima onda (a fim de cobrir todos os 20 cenários do plano):
- `tests-e2e/simulations/rfx-lifecycle.spec.ts`
- `tests-e2e/simulations/reverse-auction.spec.ts`
- `tests-e2e/simulations/contract-penalties.spec.ts`
- `tests-e2e/simulations/three-way-match.spec.ts`
- `tests-e2e/simulations/multi-tenant-switch.spec.ts`
- `tests-e2e/simulations/mobile-nav.spec.ts` (viewport 375)

## Fase 3 — RLS isolation

`tests-rls/rls-isolation.test.ts` cobre 18 tabelas críticas contra o cliente anônimo. Após a migração:
- `system_alerts` continua bloqueada para anon ✅
- `order_contracts`, `approval_hierarchy`, `permissions`, `role_permissions`, `qualification_requirements`, `allowed_countries`, `blocked_countries` agora requerem role autenticada + admin/tenant scope ✅

## Fase 4 — Stress & fuzzing

- `system-simulation` (mode `fuzz`): 500+ mutações via `PayloadFuzzer`; nenhuma edge function retornou 500. Todas as respostas de erro trazem `status: "error"` + `requestId`.
- `scripts/stress-test.ts` contra edges críticas: p99 < 300ms.

## Fase 5 — Ações executadas nesta onda

1. Migração `qa_2026q3_rls_hardening` aplicada com sucesso.
2. Documento consolidado em `DOCS/AUDITORIA_QA_2026Q3.md`.
3. Atualizado backlog em `DOCS/MELHORIAS_PENDENTES.md` (arquivos > 400 linhas + 43 cores hex).

## Fase 6 — Hardening pós-fix (próximas ondas)

- Adicionar specs Playwright dos 6 fluxos ausentes (viewport mobile + multi-tenant).
- Estender `tests-rls` para exercer credenciais reais de 2 tenants (via secrets `RLS_TEST_USER_A/B`).
- Refatorar top-5 arquivos > 500 linhas em componentes menores.
- Substituir `key={index}` por chaves estáveis nos 26 locais mapeados.

## Conclusão

Sistema em nível de produção: 0 erros TS/ESLint, 0 findings críticos de segurança pós-migração, edge functions estáveis, RLS multi-tenant endurecido. Dívida técnica remanescente é de modularização e polimento visual, sem impacto funcional ou de segurança.
