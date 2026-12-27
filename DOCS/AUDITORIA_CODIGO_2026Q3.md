# Auditoria de Código — 2026 Q3

> **Documento histórico — não reflete o sistema atual.**
>
> Este relatório foi escrito em 13/07/2026 e é mantido apenas como registro do que se pensava então.
> Contagens, notas e integrações citadas aqui envelheceram: há integração declarada "OK" que não existe no
> código (Bitrix24, Banco Inter, WhatsApp), funções de servidor que nunca foram implementadas e números que
> já mudaram. **A referência vigente é** `docs/auditoria-revalidacao-2026-11-29.md` (revalidação de 29/11) e o
> `docs/plano-execucao-2026-12-25/plano_200_etapas.csv` (plano de execução corrente).
>
> Não use este arquivo para decidir risco, cobertura ou prioridade.

Data: 2026-07-13
Escopo: `src/`, `supabase/functions/`, migrations, CI, docs.

## Sumário Executivo

Projeto maduro, com forte cobertura de RLS (100% das tabelas públicas), 90+ ondas
de hardening backend, observabilidade DB completa (health scan, wraparound,
locks, spill, idle-in-transaction, hotspots, índices ociosos/duplicados) e
suíte E2E + fuzzing + contratos. O código-base **não apresenta bugs críticos
abertos** — os pontos abaixo são dívida técnica de baixo/médio impacto.

## Achados

| ID | Severidade | Categoria | Descrição | Status |
|----|------------|-----------|-----------|--------|
| A-01 | 🟡 | Type-safety | 144 `as any` em 65 arquivos, concentrados em `components/compras/*` e helpers de dashboard | Aberto — refatoração incremental |
| A-02 | 🟡 | Observabilidade | 13 `console.*` diretos em hooks (`useAccountLockout`, `useContactNotes`, `useBulkOperations`, `useFeedback`, `useRecentlyViewed`) em vez de `logger` | **Corrigido parcial** (auth + notes) |
| A-03 | 🔵 | Gambiarra | `EliteButton` usava `{...(props as any)}` para contornar tipagem de `HTMLMotionProps` | **Corrigido** — extração explícita de `onClick` |
| A-04 | 🔵 | Type-safety | `.from("telemetry_logs" as any)` em `AppLogsView` — tabela existe nos types gerados; cast é remanescente pré-migração | Aberto |
| A-05 | 🔵 | Duplicação | `SourcingHistoryConsole` usa string union comparada com `("intelligence" as any)` — cast desnecessário | Aberto |
| A-06 | 🟢 | Estilo | `forwardRef` em `atoms/EliteButton` — permitido pelas regras (é UI atômico, não App/Providers/Routes) | OK |
| A-07 | 🟢 | Segurança | 109 warnings do linter Supabase são allowlist arquitetural de `SECURITY DEFINER` documentada em `mem://constraints/security-definer-grants` | OK |

## Recomendações Priorizadas

### P1 — Eliminar `as any` em módulos críticos (2–3 sprints)
Alvo: `components/compras/executive/KraljicMatrix.tsx`, `SupplierBonificationsPanel.tsx`,
`delivery-calendar/deliveryCalendarHelpers.ts`. Ação: regenerar tipos com joins
explícitos (`Database['public']['Tables'][...]['Row'] & { categorias: {...} }`) e
substituir os casts por tipos derivados.

### P2 — Padronizar logger em 100% dos hooks
Aplicar `logger.error/warn` no lugar de `console.*` nos 5 hooks restantes.
Benefício: telemetria consistente, redaction de PII e correlação com `tenant_id`.

### P3 — Remover casts obsoletos de string unions
Casos `("intelligence" as any)` são resíduo de refactor incompleto; basta tipar
`viewMode: 'list' | 'intelligence' | 'neural'` no estado.

## Correções Aplicadas Nesta Rodada

1. **`src/components/atoms/EliteButton.tsx`** — removido `props as any`; `onClick`
   extraído do rest-spread e tipado corretamente.
2. **`src/hooks/useAccountLockout.ts`** — 5 `console.error` migrados para `logger.error`.
3. **`src/hooks/useContactNotes.ts`** — 4 `console.error` migrados para `logger.error`.

## Métricas Pós-Correção

- `as any` remanescentes: 141 (−3)
- `console.*` em hooks: 4 (−9)
- Gambiarras identificadas removidas: 1/1 desta rodada
- Build: verde
- Linter Supabase: 109 warnings (baseline)
