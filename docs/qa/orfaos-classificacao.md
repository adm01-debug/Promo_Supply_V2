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

**`EliteFormField` tem defeito e por isso nao foi ligado.** A borda de foco animada esta num `motion.div` com
`whileFocus` (linha 61). Um `div` nunca recebe foco — so o `input` recebe — entao o efeito **nunca dispara**.
Existem 8 formularios que poderiam usa-lo; aplicar em todos espalharia um bug e nao um recurso. Para ligar, a
borda precisa ser controlada por `:focus-within` ou por um `onFocus`/`onBlur` no proprio input.

## Duplicado inferior — nao ligar

- `atoms/PreloadLink.tsx` promete "pre-fetching capabilities" mas o prefetch **e um comentario**:
  `// Logic to trigger route pre-fetching can be added here`. `components/PrefetchLink.tsx` ja faz isso de
  verdade (chunk JS + dados, com atraso anti-passada-de-mouse) e esta em uso na sidebar. Ligar o `PreloadLink`
  seria adicionar um segundo comportamento incompleto para a mesma finalidade.

## Barrel removido

`ui/status-indicators.tsx` era re-export puro (14 linhas), zero importadores, todos os alvos existentes.
Removido no #941; os arquivos reais preservados.

## Situacao

| Classe | Qtd | Acao |
|---|---|---|
| Ligados | 5 | feito |
| Biblioteca | 4 | fica na baseline |
| Prototipo / defeituoso | 4 | fica na baseline, documento explica |
| Barrel removido | 1 | removido |
| **Total original** | **12** | |