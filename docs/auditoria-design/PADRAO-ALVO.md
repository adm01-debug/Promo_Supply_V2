# PADRÃO-ALVO — Promo Supply V2

Padrão decidido a partir do que já predomina no código. Cada valor do sistema hoje tem um destino na tabela de
migração. As contagens são da linha de base (commit `b3e41c2`, 784 arquivos, sem testes e sem `types.ts`).

- **Parte A** — regra comum: escala, espaço, proporção, estados. Serve para os outros sistemas da Promo Brindes.
- **Parte B** — próprio deste sistema: cores e identidade. A marca não muda; só a luminosidade mínima para o texto ficar legível.
- **Parte C** — migração: valor atual → token.

---

## Parte A — Regra comum

### A1. Classificação das telas

| Classe | O que é | Corpo | Teto de texto |
|---|---|---|---|
| Trabalho | lista, formulário, detalhe, painel, configuração (todas as telas internas) | 14 px | 24 px, no título e no número de destaque |
| Vitrine | login, nova senha, termos, privacidade, página não encontrada | 16 px | 36 px |

O tamanho é fixo. Texto de tela de trabalho não cresce com a largura da tela (nada de `md:text-4xl`). No código, a escala é escrita em rem (12 px = 0.75rem), para o controle de tamanho da letra da acessibilidade continuar valendo.

### A2. Texto — 8 papéis

| Papel (classe nova) | Tamanho/linha | Peso | Tracking | Uso | Equivale hoje a |
|---|---|---|---|---|---|
| `text-caption` | 12/16 | 400 (500 em rótulo e selo) | normal | apoio, rótulo de número, cabeçalho de tabela, selo | `text-xs` |
| `text-body` | 14/20 | 400 (600 em destaque) | normal | tabela, campo, botão, texto corrido | `text-sm` |
| `text-body-lg` | 16/24 | 400 | normal | corpo de vitrine; campo no celular | `text-base` |
| `text-card-title` | 16/24 | 600 | normal | título de card | `text-base font-semibold` |
| `text-section` | 18/24 | 600 | -0,01em | título de seção dentro da tela e título de modal | `text-lg font-semibold` |
| `text-page-title` | 24/32 | 700 | -0,02em | um por tela | `text-2xl font-bold` |
| `text-metric` | 24/32 | 700 | -0,01em | número de indicador, sempre com `tabular-nums` | `text-2xl font-bold` |
| `text-display` | 36/40 | 700 | -0,02em | só vitrine | `text-4xl` |

- Piso: 12 px. Hoje 1.013 usos de classe ficam abaixo disso.
- Pesos: 400, 500, 600 e 700, que são os quatro carregados em `index.html`. `font-black` e `font-extrabold` saem.
- Capitalização: só a primeira letra maiúscula, em tudo. Caixa alta fica restrita a sigla (NF-e, SLA) e código (PED-2026-01200).
- Linha de leitura: 50 a 75 caracteres (`max-w-prose`).
- Famílias: Plus Jakarta Sans na interface; Outfit em título e número (a marca já usa); mono só em código, hash e chave.

### A3. Espaço

Escala: 4, 8, 12, 16, 24, 32, 48, 64 px (`1, 2, 3, 4, 6, 8, 12, 16` no Tailwind).

| Onde | Valor |
|---|---|
| Margem da página | 16 px no celular, 24 px a partir de 768 px |
| Entre seções da página | 24 px |
| Entre cards da mesma fileira | 16 px |
| Dentro do card | 24 px; card de indicador 16 px |
| Entre campos do formulário | 16 px; rótulo → campo 8 px |
| Célula de tabela | 8 px vertical, 12 px horizontal |
| Dentro do modal | 24 px |

### A4. Forma

- **Raios (4):** `rounded-md` 10 px (item interno: selo quadrado, opção de menu) · `rounded-lg` 12 px (botão, campo) ·
  `rounded-xl` 16 px (card, modal, painel) · `rounded-full` (selo, avatar, botão redondo).
  Exceções: `rounded-xs` só em caixa de até 16 px (caixa de seleção, legenda de gráfico, confete), que viraria círculo; `rounded-none` e `rounded-[inherit]` ficam.
- **Sombras (3):** `shadow-sm` card · `shadow-md` menu e popover · `shadow-lg` modal e gaveta. Brilho colorido sai das telas de trabalho.
- **Borda:** 1 px. `border-border` separa blocos; `border-input` contorna controle.
- **Camadas (z-index nomeado):** `z-base` 0 · `z-sticky` 10 · `z-header` 30 · `z-sidebar` 40 · `z-overlay` 50 · `z-toast` 60 · `z-tooltip` 70 · `z-skip` 80.
- **Movimento:** 150 ms (hover), 200 ms (abrir/fechar), 250 ms (gaveta), curva `cubic-bezier(0.4, 0, 0.2, 1)`. Nada se desloca no hover.
  Tudo para com `prefers-reduced-motion`, inclusive framer-motion.

### A5. Controles

| Tamanho | Altura | Uso |
|---|---|---|
| `sm` | 32 px | dentro de tabela e barra de filtro densa |
| `default` | 40 px | botão, campo, seletor e data na mesma linha |
| `lg` | 44 px | vitrine e qualquer controle em tela de toque (`pointer: coarse`) |

- Campo, seletor e botão na mesma linha têm a mesma altura.
- Hierarquia: `default` primário (roxo da marca) · `outline` secundário · `ghost` terciário · `destructive`. Um primário por tela.
- Alvo mínimo 24 × 24 px com mouse e 44 × 44 px no toque. Foco sempre visível (`ring-2 ring-ring ring-offset-2 ring-offset-background`).
- Ícone: 16 px junto de texto, 20 px em navegação e ação solta, 24 px no máximo em cabeçalho; 48 px só em ilustração de estado vazio.

### A6. Layout

- Cabeçalho do sistema: 64 px. Em 1366 px cabem todas as ações; o que não cabe vai para o menu do usuário.
- Conteúdo: `max-w-[1600px]` centralizado em lista, painel e detalhe. Formulário e texto: `max-w-4xl` encostado à esquerda.
- Título da tela: um `h1`, via `PageHeader`.
- Indicadores: um componente, 16 px de padding, número 24 px, altura igual na fileira, até 88 px de altura.
- Dobra em 1366 × 768: o primeiro dado útil aparece sem rolar e a tabela mostra ao menos 8 linhas.
- Modal: `sm` 448 px · `md` 640 px · `lg` 896 px · `xl` 1152 px. Altura do conteúdo, com rolagem interna acima de 85% da tela.
- Breakpoints: os do Tailwind (640, 768, 1024, 1280, 1536). Sem valor avulso.

### A7. Tabela, formulário, estados

- **Tabela:** texto à esquerda; número à direita com `tabular-nums`; cabeçalho fixo de 40 px; célula 14 px; texto longo trunca com
  `title`; código e valor não quebram linha (`whitespace-nowrap`); uma paginação.
- **Formulário:** rótulo sempre visível; obrigatório marcado; erro abaixo do campo dizendo como corrigir; máscara pt-BR.
- **Busca de dados:** carregando (esqueleto com a forma do conteúdo), vazio (o que fazer em seguida) e erro (tentar de novo).
- **Ação:** confirma sucesso ou falha. Ação destrutiva pede confirmação citando o item.
- **Formatos:** `dd/mm/aaaa`, `R$ 1.234,56`, `12,5%`. Um formatador por tipo, em `src/lib/utils.ts`.

---

## Parte B — Próprio deste sistema

### B1. Camada primitiva → semântica

As variáveis de `src/styles/tokens.css` já são semânticas e ficam. O que falta é o token de **texto colorido**: hoje a mesma cor
serve de fundo e de texto, e não passa nos dois. Contraste calculado por script (WCAG 2.1) sobre fundo, card e `muted`.

| Token | Claro hoje → alvo | Escuro hoje → alvo | Por quê |
|---|---|---|---|
| `--primary` (fundo) | `262 83% 58%` fica | `265 90% 66%` → `265 90% 63%` | texto branco no botão: 4,03 → 4,58 no escuro |
| `--primary-text` (novo) | `262 83% 58%` | `265 90% 70%` | link e ícone roxo sobre card: 4,48 → ≥ 4,5 |
| `--muted-foreground` | `220 9% 43%` fica | `218 15% 55%` → `218 15% 58%` | sobre `muted`: 4,29 → ≥ 4,5 |
| `--destructive` (fundo) | `0 84% 60%` → `0 84% 50%` | `0 75% 58%` → `0 75% 53%` | texto branco: 3,78 / 4,03 → ≥ 4,5 |
| `--destructive-text` (novo) | `0 84% 43%` | `0 75% 64%` | valor vencido, erro de campo |
| `--success-text` (novo) | `142 71% 28%` | `152 68% 46%` | hoje 2,14 no claro |
| `--warning-text` (novo) | `38 92% 30%` | `42 96% 56%` | hoje 1,99 no claro |
| `--info-text` (novo) | `199 89% 33%` | `195 95% 52%` | hoje 2,66 no claro |
| `--success-foreground`, `--info-foreground` | branco → `224 71% 4%` | branco → `224 71% 4%` | branco dá 2,14 a 2,85; escuro dá ≥ 7 |
| `--input` (contorno de campo) | `220 13% 91%` → `220 10% 57%` | `228 20% 14%` → `228 14% 43%` | contorno de controle: 1,15 → ≥ 3 |

Os 9 pares `--kpi-*` e `--chart-1..5` ficam para gráfico e ícone. Texto não usa `kpi-*`.

### B2. Identidade que não muda

Roxo da marca, gradiente do logotipo e do botão de login, tema escuro e claro, logotipo, menu lateral, Outfit + Plus Jakarta Sans.

---

## Parte C — Tabela de migração

### C1. Texto

| Hoje | Usos | Vira |
|---|---|---|
| `text-[6px]`, `text-[7px]`, `text-[8px]`, `text-[9px]`, `text-[10px]`, `text-[11px]` | 1.013 | `text-caption` |
| `text-xs`, `text-[0.8rem]` | 1.450 | `text-caption` |
| `text-sm`, `text-[13px]`, `text-[15px]` | 1.097 | `text-body` |
| `text-base` | 63 | `text-body-lg` (vitrine), `text-card-title` (título) ou `text-body` |
| `text-lg`, `text-xl` | 285 | `text-section` (título), `text-metric` (número) |
| `text-2xl`, `text-3xl`, `text-4xl` | 259 | `text-page-title` (h1) ou `text-metric` (número) |
| `text-5xl`, `text-8xl` | 2 | `text-display` |
| `font-black`, `font-extrabold` | 764 | `font-bold` (título, número) ou `font-semibold` |
| `uppercase` | 898 | remover |
| `tracking-widest`, `-wider`, `-wide`, `-[0.1em…0.3em]` | 616 | remover |
| `tracking-tight` | 129 | remover: já embutido no papel do texto |
| `leading-*` | 130 | remover junto com a troca do tamanho: a linha já vem no papel |
| `tracking-tighter`, `-[-0.02em]` | 60 | já embutido no papel do texto |
| `font-mono` fora de código | parte de 286 | remover; número usa `tabular-nums` |

### C2. Cor

| Hoje | Vira |
|---|---|
| `text-white`, `text-zinc-100/200` | `text-foreground` (ou `text-primary-foreground` sobre roxo) |
| `text-zinc-300` a `text-zinc-700`, `text-white/40…70`, `text-muted-foreground/40…70` | `text-muted-foreground` |
| `bg-white/[0.02…0.05]`, `bg-white/5` | `bg-card` (bloco na página), `bg-muted` (bloco dentro de card ou janela, e hover) ou `bg-background` (campo) |
| `border-white/5`, `border-white/10`, `border-white/20` | `border-border` (bloco) ou `border-input` (controle) |
| `bg-black/20…60`, `bg-zinc-900/950` dentro de tela | `bg-card` (bloco na página), `bg-muted` (dentro de card ou janela) ou `bg-background` (campo); véu de janela fica; `src/pages/legal/Legal.tsx:97` → `bg-background` |
| `bg-[#…]` escuro | fundo da página (`MainLayout.tsx:128`, `NotFound.tsx:16`) → `bg-background`; em menu, janela e dica → apagar (a base já tem cor); caixa solta → `bg-popover` |
| `bg-white text-black` (botão) | `bg-primary text-primary-foreground` |
| `violet-*`, `purple-*`, `fuchsia-*`, `indigo-*` | `primary` / `primary-text` |
| `emerald-*`, `green-*` | `success` / `success-text` |
| `amber-*`, `yellow-*`, `orange-*` | `warning` / `warning-text` |
| `red-*`, `rose-*` | `destructive` / `destructive-text` |
| `blue-*`, `sky-*`, `cyan-*` | `info` / `info-text` |
| `border` sem cor (343 lugares) | passa a herdar `--border` ao corrigir a ordem do CSS |

### C3. Forma, espaço e controle

| Hoje | Usos | Vira |
|---|---|---|
| `rounded-[2.5rem]`, `-[2rem]`, `-[1.5rem]`, `-[28px]`, `-3xl`, `-2xl` | 326 | `rounded-xl` (bloco) ou `rounded-lg` (controle) |
| `rounded`, `rounded-sm`, `-[14px]`, `-[10px]`, `-[4px]` | 155 | `rounded-md` |
| 63 sombras | 391 | `shadow-sm`, `shadow-md` ou `shadow-lg` |
| 14 valores de `z-*` (até 10001) | 124 | escala nomeada de A4 |
| `duration-300/500/700/1000` | — | `duration-150/200/250` |
| `transition-all` | 215 | `transition-colors` (ou a propriedade exata) |
| `p-8`, `p-10`, `p-12` em card | — | `p-6`; card de indicador `p-4` |
| espaço `5`, `7`, `9`, `10`, `11`, `14`, `20` | 211 | `5`→`4`, `7`→`6`, `9` e `10`→`8`, `11` e `14`→`12`, `20`→`16`; exceções em E050 |
| espaço `0.5`, `1.5`, `2.5` (2, 6 e 10 px) | 590 | ficam: ajuste fino de selo, botão e rótulo; nenhuma etapa os troca |
| `h-9`, `h-10`, `h-11`, `h-12`, `h-14` em botão e campo | — | `h-8`, `h-10` ou `h-11`, por A5 |
