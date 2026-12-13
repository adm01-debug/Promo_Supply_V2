# Classificacao dos orfaos — etapa 274

O guard `scripts/ci/check-orfaos-componentes.mjs` reprova orfao **novo** e congela os pre-existentes na
`baseline-orfaos-componentes.json`. Congelar evita regressao, mas nao diz o que cada item e. Este documento
fecha a classificacao dos 12 originais: o que foi ligado, o que e biblioteca, e o que e prototipo descartavel.

Medido em 2026-12-07 na `main`.

## Ligados (trabalho real de outro agente recuperado)

| Componente | O que fazia | Onde foi ligado | PR |
|---|---|---|---|
| `compras/HistoricoComprasModal.tsx` | Historico de compras por fornecedor | `fornecedores/Fornecedores.tsx` (menu de acoes) | #937 |
| `compras/OrderPreviewModal.tsx` | Pre-visualizacao de impressao do pedido | `pedidos/PedidoDetailsDialog.tsx` (cabecalho, botao IMPRIMIR) | #937 |
| `security/PasswordStrengthIndicator.tsx` | Forca da senha + checagem HIBP (k-anonymity) | `auth/Auth.tsx` -> `NovaSenhaPage` | #940 |
| `atoms/EliteImage.tsx` | Imagem com skeleton, fade-in e fallback | `catalogo-produtos/CatalogoProdutos.tsx`, `catalogo-spot/SpotCatalogTab.tsx` | #943 |
| `ui/indicators/MiscIndicators.tsx` (`SLAStatus`) | Dias restantes ate o prazo, com alerta de atraso | `pedidos/PedidoDetailsDialog.tsx` | #941 |

## Biblioteca — manter na baseline, nao ligar

Componentes de base que existem para uso futuro do design system. Nao sao trabalho interrompido; sao pecas de
uma biblioteca. Ligar "porque existe" criaria UI sem proposito.

- `ui/form.tsx`, `ui/kbd.tsx`, `ui/sidebar.tsx` — primitivos shadcn. Usam o mesmo padrao dos que ja estao em uso;
  entram quando a tela precisar.
- `animations/MotionComponents.tsx` — wrappers de animacao (`FadeIn`, `ScaleIn`, `StaggerContainer`,
  `PageTransition`, `ShimmerEffect`…). Utilitarios genericos.

## Prototipo de design system abandonado — nao ligar, nao apagar

Cadeia `Atom` -> `Molecule` -> `Organism`, mais `EliteFormField`:

- `atoms/Atom.tsx` e um `div`.
- `molecules/Molecule.tsx` e um card com titulo.
- `organisms/Organism.tsx` e um grid de header/content/footer.

Os tres so se referenciam entre si; **nenhuma tela os usa**. Sao um esqueleto de design system sem conteudo de
dominio — ligar isso a uma tela seria criar UI vazia para justificar codigo.

**`EliteFormField` ja nao tem o defeito deste documento - outro agente corrigiu.** A borda de foco animada
estava num `motion.div` com `whileFocus`, que nunca dispara em `div`; hoje o componente guarda o foco em estado
(`src/components/molecules/EliteFormField.tsx:34`) alimentado por `onFocus`/`onBlur` do `Input` real (`:66-68`) e
anima a borda por `width` (`:72-76`). Corrigido, ele continua **orfao**: nenhuma tela o importa, so o teste.
A decisao de nao ligar por "ja existe" se mantem - adotar nos 8 formularios e uma melhoria de UI opcional, nao
um resgate de recurso perdido.

## Duplicado inferior — nao ligar

- `atoms/PreloadLink.tsx` promete "pre-fetching capabilities" mas o prefetch **e um comentario**:
  `// Logic to trigger route pre-fetching can be added here`. `components/PrefetchLink.tsx` ja faz isso de
  verdade (chunk JS + dados, com atraso anti-passada-de-mouse) e esta em uso na sidebar. Ligar o `PreloadLink`
  seria adicionar um segundo comportamento incompleto para a mesma finalidade.

## Barrel removido

`ui/status-indicators.tsx` era re-export puro (14 linhas), zero importadores, todos os alvos existentes.
Removido no #941; os arquivos reais preservados.

## Segunda varredura — indicadores de UI

Levantamento feito depois do #941, procurando **por símbolo exportado** e não por
arquivo: um arquivo pode estar importado e ainda assim ter exports sem uso.
O método anterior (grep pelo nome do arquivo) acusou falso positivo em
`SpendAnalytics`, que é carregado via `lazy(() => import(...).then(m => ...))`.

### Ligados nesta rodada

| Símbolo | Onde | PR |
|---|---|---|
| `RatingStars` | tabela de fornecedores | #948 |
| `ConfidenceMeter` | `AISupplierSuggestion` | #949 |
| `SecurityScore` | `SecurityDefinerPanel` | #950 |
| `ConnectionStatus`, `SyncStatus` | `ERPConnections` | #951 |
| `PriorityIndicator` | `PendingApprovalsList` | #952 |
| `HealthCheck` | `ERPConnections` | #953 |

### Biblioteca — primitivas de animação

`components/animations/MotionComponents.tsx` exporta 18 símbolos; 16 não têm
consumidor (`MotionCard`, `MotionButton`, `FadeIn`, `ScaleIn`, `SlideIn`,
`StaggerContainer`, `StaggerItem`, `FloatingElement`, `ShimmerEffect`,
`AnimatedList`, `AnimatedListItem`, `HoverScale`, `AttentionPulse`,
`SuccessCheck`, `LoadingSpinner`, `EntranceAnimation`). São primitivas
genéricas, com `motionVariants.ts` e testes próprios ao lado — não é feature
inacabada. Fica na baseline.

**Correção de 13/12/2026:** este parágrafo afirmava que `AnimatedCounter` e
`PageTransition`, do mesmo arquivo, "já estão em uso (4 e 8 arquivos)". Era
contagem de **ocorrência do nome**, não de import. Nenhum arquivo importa de
`animations/MotionComponents` (`grep -rn "from '...animations/MotionComponents'" src/`
= vazio). O `AnimatedCounter` vivo vem de `src/components/ui/indicators/MiscIndicators.tsx:89`
e de `src/components/compras/enhanced-kpi/EnhancedKpiHelpers.tsx:25` (mais um local em
`src/components/ui/page-header-extras.tsx:14`); o `PageTransition` vivo vem de
`src/features/layout/transitions/PageTransition.tsx:11`. Os **18** símbolos do arquivo
estão sem consumidor, não 16.

`ProgressAndTrend.tsx`: `ProgressStatus` ficou sem consumidor **e tinha um defeito real** — sem guarda
de divisão, `total = 0` produzia `NaN%` e a barra desaparecia. Corrigido
(`total > 0 ? ... : 0`); fica na baseline pronta para uso.

**Correção de 13/12/2026:** este parágrafo afirmava que `TrendIndicator` "já é usado em
`PipelineChart.tsx`". Também era ocorrência de nome: `src/components/compras/PipelineChart.tsx:81`
declara um `TrendIndicator` **local** (`const`, não exportado, não importado) e o usa em `:179`
e `:224`. O `TrendIndicator` exportado em `src/components/ui/indicators/ProgressAndTrend.tsx:65`
tem zero consumidor, igual ao `ProgressStatus` — o arquivo inteiro está órfão.
## Situacao

| Classe | Qtd | Acao |
|---|---|---|
| Ligados | 5 | feito |
| Biblioteca | 5 | fica na baseline (MotionComponents adicionado) |
| Prototipo / defeituoso | 4 | fica na baseline, documento explica |
| Barrel removido | 1 | removido |
| **Total original** | **12** | |
## Terceira varredura ? 09/12/2026: o guard contava arquivo de teste como importador

O guard marcava um componente como "ligado" quando qualquer arquivo de `src/` mencionava o nome,
incluindo `*.test.tsx` e `__tests__/`. Teste prova que o componente compila, nao que o usuario o
alcanca. Isso produzia dois efeitos ruins:

1. O guard anunciava "ligado" para componentes que so tinham teste, como `EliteFormField` e
   `ProgressStatus` ? o orfao real ficava mascarado como resolvido.
2. A baseline ficava congelada em 10 sem poder encolher com honestidade: componentes ligados de verdade
   apareciam junto com os falsos ligados, e a lista nunca refletia a tela.

Corrigido em `scripts/ci/check-orfaos-componentes.mjs` (`ehTeste`): arquivo de teste nao entra na
varredura de importadores. Baseline regravada com os 10 orfaos reais.

### O que a varredura honesta revelou

| Componente | Situacao | Acao |
|---|---|---|
| `ui/indicators/PriorityIndicator.tsx` | ligado de verdade em `compras/PendingApprovalsList.tsx` | removido da baseline |
| `ui/indicators/StepAndHealth.tsx` (`HealthCheck`) | ligado de verdade em `pages/admin/ERPConnections.tsx` | removido da baseline |
| `molecules/EliteFormField.tsx` | continua orfao: so teste importa (defeito de `whileFocus` **ja corrigido** no componente) | fica na baseline: nenhuma tela o usa |
| `ui/indicators/ProgressAndTrend.tsx` | continua orfao: `TrendIndicator` usado, `ProgressStatus` so em teste | fica na baseline |
| `ui/chart.tsx` | **novo orfao**: wrapper shadcn de recharts com zero importador; as telas de compras usam `recharts` direto (10 arquivos) | fica na baseline: primitivo de biblioteca |
| `ui/indicators/StatusIndicator.tsx` | **novo orfao**: badge de status com `statusConfigs` (13 estados) e teste proprio; so o teste importa | fica na baseline: pronto, aguarda tela com semantica de status |

`StatusIndicator` nao foi ligado agora porque nenhuma tela o consome e substituir os `Badge`
existentes exigiria inventar mapeamento de status de dominio para `StatusType` em cada uma ?
espalharia UI sem proposito, exatamente o que a etapa 274 evita.

## Quarta varredura — 13/12/2026: grafo de imports, não ocorrência de nome

As duas correções acima vêm do mesmo erro de método, que é o erro que este documento existe
para evitar: **contar a ocorrência do nome** em vez da **aresta de import**. Um nome pode
aparecer num comentário, num JSDoc ou numa declaração local homônima e parecer uso.

Método desta varredura: BFS no grafo de imports a partir da única entrada de runtime
(`index.html` → `src/main.tsx`), resolvendo o alias `@/` (`tsconfig.json:7-9`,
`vite.config.ts:324-326`), `import()`/`lazy`, `import.meta.glob` e barrel. Órfão = arquivo de
`src/` com export e inalcançável a partir da entrada. Re-export em `index.*` não conta como uso:
quem só é citado por barrel passa por checagem de símbolo.

Contas: **1082** arquivos em `src/` = 1070 de código + 2 `.d.ts` + 10 não-código.
Dos 1070: **451** de teste/story e **619** não-teste. Dos 619: **600** alcançáveis e
**19 órfãos** — 1 classe A (feature perdida), 6 B (duplicata), 4 C (morto), 8 D (intencional).

### Órfãos que este documento ainda não cobria

| Arquivo | Classe | Evidência |
|---|---|---|
| `components/compras/MainLayout.tsx` | morto | O arquivo inteiro é uma linha: `export { MainLayout } from "@/features/layout/components/MainLayout"`. Nenhum import aponta para o caminho `compras/MainLayout`. Mesmo caso do `ui/status-indicators.tsx` removido no #941. |
| `atoms/Atom.tsx`, `molecules/Molecule.tsx` | protótipo | Fazem parte da ilha `Atom` → `Molecule` → `Organism` já descrita acima; só não apareciam na baseline porque cada um é citado no import do outro. |

`features/aprovacoes/alcadaSolicitacao.ts` é o único órfão de classe A e está **parado por
decisão do dono**, registrado em `docs/pendencias/_indice.md:132-157` e `:246-266`: ligar exige
decidir quem ocupa Coordenador/Diretor/Sócio na empresa. Medido em produção em 13/12/2026:
`user_roles` tem 7 `buyer` + 5 `admin` e nenhum dos três papéis; `approval_rules` tem 1 linha
ativa (catch-all 0..999999999, 24 h), a provisória do backfill `20261205140000`. Trocar a
catch-all por faixas sem aprovador travaria toda compra.

Órfãos de `src/hooks` e `src/lib` continuam em `docs/qa/orfaos-hooks-lib.md` e em
`docs/pendencias/hk-dead-mortos.md` (`hk-dead`, DESCARTADO).

### Falso órfão corrigido

`features/aprovacoes/components/ApprovalCharts.tsx` e `ApprovalStats.tsx` **não** são órfãos:
`src/pages/aprovacoes/Aprovacoes.tsx:19-22` importa `ApprovalTrendChart`,
`StatusDistributionChart`, `BottleneckAnalysis` e `ApprovalKPIs` de `@/features/aprovacoes` e os
desenha em `:247`, `:265`, `:274` e `:284`. Quem varrer por nome de arquivo (`ApprovalCharts`)
em vez de por símbolo exportado acusa falso positivo nos dois.

### Limite conhecido do guard

`scripts/ci/check-orfaos-componentes.mjs` compara o **nome base** do arquivo com o texto dos
imports. Isso lhe custa `components/compras/MainLayout.tsx`: o nome `MainLayout` aparece nos
imports do `features/layout/components/MainLayout.tsx`, que é vivo, então o guard o conta como
ligado. Colisão de nome base entre um arquivo vivo e um morto é um falso negativo estrutural do
critério textual — registrado aqui, não corrigido nesta PR (mexer no guard mexe na baseline e no
CI).
