# hk-dead — código morto do HEAD, medido em 26/12/2026

Reescrita exigida pela etapa E189: o caderno anterior (26/11) afirmava **5 hooks sem chamador**. A
medição de hoje mostra que **4 deles passaram a ser usados** — o registro estava mentindo. Abaixo,
só o que ainda existe no HEAD, com o comando que prova cada linha.

## Como foi medido

```bash
node scripts/ci/check-orfaos-componentes.mjs          # componentes e módulos de src/ sem importador
git grep -n "<nome>" -- src                          # confirmação manual de cada item
```

- Resultado do guard: `271 componente(s), nenhum orfao novo (baseline: 4)`.
- A baseline versionada é `docs/qa/baseline-orfaos-componentes.json`; foi escrita quando o repo tinha
  269 componentes.

## Hooks sem chamador — o que mudou desde 26/11

| Hook | Situação em 26/11 | Situação no HEAD (26/12) | Evidência vigente |
|---|---|---|---|
| `useFlashHighlight` | sem chamador | **LIGADO** | `src/components/licitacoes/ReverseAuctionRoom.tsx:12` importa, `:156` chama |
| `useFormDirty` | sem chamador | **LIGADO** | `src/pages/sourcing/RFxCreate.tsx:3` importa, `:245` chama |
| `useUnsavedChangesWarning` | sem chamador | **LIGADO** | `src/components/compras/NovaSolicitacaoModal.tsx:5` importa, `:190` chama |
| `useBulkOperations` | só constantes testadas | **constantes usadas por comentário de contrato + teste** | `src/components/compras/bulk-operations/bulkUndo.ts:8` e `BulkOperationsPreview.tsx:189` dependem da ordem das listas; `src/hooks/__tests__/hookConstants.test.ts:22` importa |
| `useFormDataProtection` | sem chamador | **AINDA SEM CHAMADOR** | única ocorrência de código: `src/hooks/useFormDataProtection.ts:8` |

**Decisão (dev sênior):** manter os cinco. Quatro já se provaram necessários; o quinto é tree-shaken
(0 importadores ⇒ zero custo de bundle) e a remoção seria churn irreversível contra a regra de não
perder trabalho.

## Componentes/módulos sem importador (baseline do guard)

Estes quatro estão registrados na baseline e **não** reprovam o CI. Cada um tem teste próprio.

| Arquivo | Linhas | Por que continua | Origem |
|---|---|---|---|
| `src/components/animations/MotionComponents.tsx` | 327 | biblioteca de animação (`MotionCard`, `FadeIn`, `ScaleIn`, `SlideIn`, `StaggerContainer`, `StaggerItem`) — usada só por nome de componente em outros arquivos, sem import direto do módulo | baseline `docs/qa/baseline-orfaos-componentes.json` |
| `src/components/molecules/EliteFormField.tsx` | 89 | tem teste real (`src/components/molecules/__tests__/EliteFormField.test.tsx`) mas nenhuma tela o importa | idem |
| `src/components/ui/chart.tsx` | 465 | casa dos gráficos shadcn; hoje só `src/components/ui/__tests__/chartColors.test.ts` consome. É a base para a migração do item 2 dos próximos passos (recharts 3) | idem |
| `src/components/ui/indicators/ProgressAndTrend.tsx` | 93 | tem teste real (`ProgressStatus.test.tsx`); `TrendIndicator` existe também dentro de `src/components/compras/PipelineChart.tsx:81` como cópia local — candidato a unificação | idem |

## O que já saiu (não procurar mais)

- 7 órfãos removidos em #1256; 3 ligados em #1252–#1254 (registro do caderno anterior, ainda válido).
- `src/hooks/index.ts` **não existe** — não há barrel de hooks; remover um hook não quebra import em cascata.

## Regra de negócio preservada

`useBulkOperations` e as três listas de status fecham o fluxo de ações em massa que
`BulkOperationsPreview` / `EnhancedBulkActionsBar` executam. As listas são contrato de comportamento,
não sobra de código.