# Guia de Excelência e Perfeição em Engenharia de Software Full Stack

Este documento descreve o que o Promo Supply **executa de fato** hoje, com o arquivo, o comando ou o
workflow que prova cada afirmativa. Ele não dá nota: nota sem evidência virou dívida. O que **não existe**
está na seção [O que não está implementado](#o-que-não-está-implementado), explicitamente marcado como não
planejado.

---

## 1. Frontend

### 1.1 Performance
* **Lazy loading de rotas:** as páginas são carregadas por `React.lazy` a partir de `src/routes/AppRoutes.tsx`;
  o gate de renderização fica em `src/App.tsx`.
* **Core Web Vitals:** `src/hooks/usePerformanceMonitor.ts` inicializa o `performanceMonitor` de
  `src/lib/performance` (mark de montagem, desmontagem e tempo de sessão) e é chamado pelo
  `src/features/layout/components/MainLayout.tsx`.
* **Profiling de render:** `src/hooks/useRenderProfiler.ts` está ligado em telas como
  `src/pages/dashboard/DashboardExecutivo.tsx` e `src/pages/admin/DeveloperDocs.tsx`.
* **Imagens:** `loading="lazy"` nos componentes de imagem do design system (por exemplo
  `src/components/security/MFASettings.tsx:75`); não há etapa de compressão no build.

### 1.2 Arquitetura de componentes
* **Separação funcional:** a lógica de dados fica em hooks; as telas consomem hooks (ex.: `src/features/aprovacoes`).
* **Design system:** tokens semânticos do Tailwind (`tailwind.config.ts`) e componentes de `src/components/ui`.

## 2. Backend e segurança

* **RLS:** toda tabela em `public` tem RLS. A régua é o job `Quality Gate (Lint, Typecheck, RLS Audit)` do `.github/workflows/main.yml`,
  que roda `scripts/rls-audit.ts --strict` (linhas 98-99) e a suíte `tests-rls/rls-isolation.test.ts`.
* **Autenticação:** Supabase Auth com senha, Google OAuth e **passkeys/WebAuthn**. Cadastro e gestão em
  `src/components/security/PasskeyManager.tsx` (usado em `src/pages/seguranca/Seguranca.tsx:226`); a
  verificação de assinatura COSE fica em `supabase/functions/webauthn-authenticate`.
* **Validação:** `zod` nas edge functions e nas RPCs que recebem payload, via os schemas de `supabase/functions/_shared`.
* **Auditoria:** `audit_logs` e `telemetry_logs` (particionadas por mês) recebem logins, aprovações e
  alterações de dados.
* **Idempotência:** `supabase/functions/_shared/idempotency.ts`, usado por 18 edge functions.
* **Rate limit e CORS:** `_shared/security.ts`; a allowlist de origem é a `ALLOWED_ORIGINS`, lida por
  `_shared/allowed_origins.ts` e coberta por `_shared/cors-allowlist.test.ts`.

## 3. Qualidade

* **TypeScript estrito:** `tsconfig.json:4` com `strict: true`; o gate é o `tsc --noEmit` do `main.yml`.
* **Lint:** ESLint no mesmo pipeline.
* **Testes unitários e de integração:** Vitest para `src/**` e Deno para `supabase/functions/**`, no job
  `Unit & Integration Tests (Frontend + Edge)`.
* **Testes de ponta a ponta:** Playwright, configuração em `playwright.config.ts`, job
  `End-to-End Tests (Playwright)` (linha 267 do `main.yml`).
* **Contratos da automação local:** validação de `scripts/automation.config.json` no CI.
* **ADRs:** `DOCS/ADR/`.

## 4. Banco de dados e operação

* **Rotinas agendadas:** o número de jobs `pg_cron` ativos **não é fixo em documento**. A lista real sai de
  `select jobname, schedule, active from cron.job order by jobname;` (fotografia do `scripts/ci/audit-prod.mjs`),
  porque cada onda cria e desagenda rotinas. Contagem em documento vence em dias.
* **Reversão de migration:** `supabase/rollbacks/` guarda um `*_revert_*.sql` por migration revertível, aplicado
  pelo `.github/workflows/aplicar-migration-prod.yml`. O roteiro está em `DOCS/RUNBOOKS/rollback-template.md`.
* **Scripts operacionais (manuais):** `scripts/realtime-audit.ts`, `scripts/db-explain-analyze.ts`,
  `scripts/stress-test.ts` e `scripts/validate-bridge.ts` **não estão ligados a nenhum workflow**. Rodam à
  mão, sob demanda; a única cobertura automática deles é o contrato de importação em
  `scripts/ci/scripts-operacionais.unit.mjs`.

## O que não está implementado

| Item | Situação |
|---|---|
| Storybook | **Não planejado.** A documentação visual do design system é a própria tela `/admin/developer-docs`. |
| Cabeçalhos de cache de edge (CDN) para dados de baixa volatilidade | **Não planejado.** Não há CDN na frente das edge functions. |
| Telemetria separada por origem (origem × destino) | **Não planejado.** `telemetry_logs` registra por função e por usuário, não por origem. |

---

*Este guia é revisado a cada onda: a regra é nenhuma afirmativa sem arquivo, comando ou workflow que a prove
(`docs/pendencias/_indice.md`).*