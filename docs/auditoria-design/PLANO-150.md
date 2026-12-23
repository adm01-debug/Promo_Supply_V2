# PLANO DE REFINAMENTO — 150 ETAPAS

Commit de referência: `b3e41c2` · 23/12/2026 · Diagnóstico em [`AUDITORIA.md`](AUDITORIA.md) · Valores em [`PADRAO-ALVO.md`](PADRAO-ALVO.md).

## Índice por onda

| Onda | Tema | O que resolve | Etapas | Intervalo |
|---|---|---|---|---|
| 1 | [Quebras de design](#onda-1--quebras-de-design) | o que está visivelmente quebrado | 37 | E001 a E037 |
| 2 | [Fundação](#onda-2--fundação) | escala e cores no código | 13 | E038 a E050 |
| 3 | [Fontes e proporções globais](#onda-3--fontes-e-proporções-globais) | letra, peso, caixa alta, ícone | 7 | E051 a E057 |
| 4 | [Componentes base](#onda-4--componentes-base) | botão, cartão, campo, tabela, selo | 21 | E058 a E078 |
| 5 | [Telas das tarefas frequentes](#onda-5--telas-das-tarefas-frequentes) | proporção, vazio e alinhamento por tela | 21 | E079 a E099 |
| 6 | [Demais telas](#onda-6--demais-telas) | idem, telas de apoio | 7 | E100 a E106 |
| 7 | [Estados e retorno](#onda-7--estados-e-retorno) | carregando, vazio, erro, confirmação | 10 | E107 a E116 |
| 8 | [Navegação e acessibilidade](#onda-8--navegação-e-acessibilidade) | nomes, trilha, endereço, teclado | 8 | E117 a E124 |
| 9 | [Responsivo, textos e formatos](#onda-9--responsivo-textos-e-formatos) | celular, português, datas e valores | 19 | E125 a E143 |
| 10 | [Blindagem](#onda-10--blindagem) | regras que impedem a volta do problema | 7 | E144 a E150 |
| | **Total** | | **150** | |

Impacto: 108 alto, 42 médio, 0 baixo · Esforço: 47 pequeno, 72 médio, 31 grande.

## Como executar

- Uma etapa por vez, em ordem. "Depende de" lista o que precisa estar pronto antes; o resto pode ser feito em paralelo.
- As linhas citadas são do commit de referência. Se o arquivo mudou, procure pelo trecho entre crases, não pelo número.
- Só muda aparência, texto e retorno visual. Não muda regra de negócio, banco, permissão nem fluxo.
- Não editar `src/vendor/promo-tarefas` (cópia travada) nem `src/integrations/supabase/types.ts` (gerado).
- Fechou? Trocar `Status: [ ]` por `Status: [x]` com o número da PR, na mesma PR da etapa.

### Como verificar

Os aceites usam a função `g`, que busca só no código da aplicação (sem testes, sem código copiado, sem tipos gerados). Colar uma vez no terminal, na raiz do repositório:

```bash
g(){ LC_ALL=C.UTF-8 grep -rnE "$1" ${2:-src} --include=*.tsx --include=*.ts --include=*.css --exclude-dir=vendor --exclude-dir=__tests__ --exclude='*.test.*' --exclude=types.ts; }
```

"`comando` → 0 (hoje N)" quer dizer: hoje o comando devolve N; a etapa está pronta quando devolver 0. Medida em pixel é tirada no navegador, com menu lateral aberto e zoom de 100%, na largura indicada.

## As 15 primeiras, se só der para fazer 15

Escolhidas por peso da tela, impacto e pouco esforço. Podem ser feitas nesta ordem.

| Ordem | Etapa | O que muda para quem usa |
|---|---|---|
| 1 | E003 — Fazer o cabeçalho caber em 1366 px, com uma busca só e o resto no menu do usuário | No notebook a pessoa volta a ver o aviso de notificações e o próprio menu (perfil, sair). E passa a existir um campo de busca, não dois parecidos. |
| 2 | E001 — Deixar as linhas no cinza do sistema, em vez de brancas no escuro e pretas no claro | As linhas das tabelas e dos blocos ficam discretas, no cinza do sistema, em vez de riscos brancos no escuro e pretos no claro. |
| 3 | E005 — Tirar o botão de acessibilidade de cima de "Sair da conta" | "Sair da conta" volta a ser lido e clicado inteiro, e no celular o botão "Voltar" da barra de baixo fica livre. |
| 4 | E004 — Reduzir os botões flutuantes a um só e tirar o conteúdo de baixo dele | O canto da tela fica livre: a pessoa enxerga o último filtro e o menu de cada linha, e toca no botão certo. |
| 5 | E015 — Mostrar o nome das quatro abas de aprovações | Fica claro onde estão pendentes, regras, histórico e métricas, sem clicar em cada ícone para descobrir. |
| 6 | E010 — Fazer a janela Nova Solicitação rolar e manter o botão Próximo à vista | Quem preenche a solicitação no notebook ou no celular sempre acha o botão para continuar. |
| 7 | E013 — Separar os botões dos números no ranking de cotações | Na tela em que se decide a compra, o preço e o prazo de cada fornecedor ficam livres para ler. |
| 8 | E014 — Mostrar o prazo de verdade nos cartões de sugestão de fornecedor | Os cartões mostram o prazo certo e indicam o fornecedor que entrega antes, em vez de "UNDEFINED DIAS" e "RATING UNDEFINED/5.0". |
| 9 | E002 — Tirar a altura igual forçada dos blocos do Painel de Compras | O painel inicial deixa de ter telas inteiras de espaço em branco entre um bloco e outro. |
| 10 | E018 — Tornar a lista de pedidos legível no tema claro e sem quebra de linha | No tema claro dá para ler o título, os filtros e os pedidos. Cada pedido ocupa uma linha limpa, com o número inteiro. |
| 11 | E027 — Mostrar o dia certo de vencimento em Pagamentos | O vencimento na lista bate com o do boleto e com o calendário da mesma tela. |
| 12 | E021 — Fazer o cartão do kanban de pedidos caber na coluna | Cada cartão aparece inteiro e dá para abrir o pedido pelo ícone de olho, no computador e no celular. |
| 13 | E023 — Dar rolagem ao detalhe da devolução e manter os botões à vista | Dá para ver a devolução inteira e aprovar, mesmo com vários itens. |
| 14 | E029 — Mostrar inteiros os botões de ação e o número da nota fiscal | A próxima ação de cada nota fica visível por inteiro, sem rolar para o lado. |
| 15 | E030 — Colocar os botões da linha de contrato lado a lado e sempre visíveis | Cabem mais contratos na tela, e os botões aparecem sem precisar passar o mouse. |

---

## Onda 1 · Quebras de design

### E001 — Deixar as linhas no cinza do sistema, em vez de brancas no escuro e pretas no claro

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: As regras de aparência são carregadas na ordem errada e a cor padrão das linhas se perde: toda linha sem cor própria sai na cor do texto.
- Usuário percebe: As linhas das tabelas e dos blocos ficam discretas, no cinza do sistema, em vez de riscos brancos no escuro e pretos no claro.
- Evidência: `src/index.css:9`, `src/styles/base.css:8`, `src/components/ui/table.tsx:37`, `src/styles/base.css:44`, `src/styles/base.css:47`. 343 bordas sem cor em 154 arquivos. /admin/cambio (escuro): 60 elementos com borda rgb(241,245,249); /admin/fiscal (claro): 42 com rgb(3,7,17).
- Mudança: 1) src/index.css: trocar os cinco `@import` de `./styles/`, o `@import "tailwindcss"` e o `@config` por estas 10 linhas, nesta ordem: `@layer theme, base, components, utilities;` `@import "tailwindcss/theme.css" layer(theme);` `@import "tailwindcss/preflight.css" layer(base);` `@import './styles/tokens.css' layer(base);` `@import './styles/base.css' layer(base);` `@import './styles/components.css' layer(components);` `@import './styles/utilities.css' layer(utilities);` `@import './styles/animations.css' layer(utilities);` `@import "tailwindcss/utilities.css" layer(utilities);` `@config "../tailwind.config.ts";`. Assim só a base muda de lugar; mover o `@import "tailwindcss"` inteiro para o topo faria `utilities.css` e `animations.css` vencerem as classes do Tailwind. 2) src/styles/base.css: apagar as linhas 47-50 (tamanhos de h1 a h4) e, na 44, trocar `@apply font-semibold tracking-tight;` por `@apply tracking-tight;`. Hoje o reset anula essas regras; com a ordem nova elas voltariam a valer e aumentariam os títulos.
- Arquivos: `src/index.css`, `src/styles/base.css`
- Aceite: `grep -c '^@import "tailwindcss";' src/index.css` → 0 (hoje 1); `grep -c "text-3xl md:text-4xl" src/styles/base.css` → 0 (hoje 1). Em 1366 px: em /admin/cambio (escuro) a `borderBottomColor` das linhas da tabela é rgb(33,36,48); em /admin/fiscal (claro), rgb(229,231,235). O tamanho dos h1 a h4 não muda.
- Impacto: A · Esforço: P · Risco: M
- Depende de: —
- Status: [ ]

### E002 — Tirar a altura igual forçada dos blocos do Painel de Compras

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: A grade obriga todos os blocos do painel a ter a altura do maior deles, e o resto vira área vazia.
- Usuário percebe: O painel inicial deixa de ter telas inteiras de espaço em branco entre um bloco e outro.
- Evidência: `src/components/compras/DraggableDashboard.tsx:419`, `src/components/compras/DraggableDashboard.tsx:428`, `src/components/compras/DraggableDashboard.tsx:190`. 15 blocos de 4.279 px = 64.185 px reservados para 17.475 px de conteúdo: 73% vazio, em 1366 px com 30 registros por lista.
- Mudança: 1) src/components/compras/DraggableDashboard.tsx:419: `grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 auto-rows-fr` → `grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4`. Não mexer no `h-full` da linha 190: ele mantém os blocos da mesma fileira com a mesma altura. Arrastar, redimensionar e ocultar blocos continuam iguais.
- Arquivos: `src/components/compras/DraggableDashboard.tsx`
- Aceite: `grep -c 'auto-rows-fr' src/components/compras/DraggableDashboard.tsx` → 0 (hoje 1). Em /compras a 1366 px, a altura de cada fileira é a do maior bloco daquela fileira, e a grade inteira mede menos de 25.000 px (hoje 64.185 px, com 30 registros por lista).
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E003 — Fazer o cabeçalho caber em 1366 px, com uma busca só e o resto no menu do usuário

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O cabeçalho soma larguras fixas maiores que a tela e a página esconde o excesso: o sino, os prazos e o menu do usuário ficam fora, sem rolagem que os alcance.
- Usuário percebe: No notebook a pessoa volta a ver o aviso de notificações e o próprio menu (perfil, sair). E passa a existir um campo de busca, não dois parecidos.
- Evidência: `src/features/layout/components/MainLayout.tsx:103`, `src/features/layout/components/MainLayout.tsx:140`, `src/features/layout/components/MainLayout.tsx:182`, `src/features/layout/components/AdvancedSearch.tsx:209`, `src/features/layout/components/HeaderActions.tsx:36`, `src/features/layout/components/HeaderActions.tsx:68`, `src/features/layout/components/HeaderActions.tsx:139`, `src/features/layout/components/RealNotificationCenter.tsx:194`. Em /pedidos (admin, menu aberto): em 1366 o conteúdo termina em 2.028 px, 662 px fora da tela, com 7 controles inteiros fora; em 1920, 108 px fora; em 375, 18 px fora.
- Mudança: 1) src/features/layout/components/AdvancedSearch.tsx, 202-220: `w-full md:w-72 lg:w-96` → `hidden sm:flex w-full min-w-0 max-w-[420px]`; texto "Buscar pedido, fornecedor, solicitação…"; os dois kbd → um "Ctrl Shift K" (`hidden xl:inline-flex text-xs`); `data-tour="global-search"`. Ao lado, lupa `sm:hidden h-11 w-11`, aria-label "Buscar". 2) MainLayout.tsx: 140 `h-16 md:h-20` → `h-16`; 142 + `min-w-0`; 182 → `flex min-w-0 flex-1 justify-end sm:justify-start`; 193 `5rem` → `4rem`. 3) HeaderActions.tsx: ficam tema (em `<div className="hidden sm:block">`), empresa, sino e usuário, + `shrink-0`. 4) UserMenu.tsx recebe `onOpenCommandPalette` e `onRestartTour` e ganha: "Ir para página ou ação", "Tema" (`sm:hidden`; submenu `DropdownMenuSub` com Claro, Escuro e Sistema, via `setTheme` de next-themes), "Idioma" (LanguageSwitcher.tsx passa a devolver um `DropdownMenuSub` com as mesmas 3 opções), "Acessibilidade", "Som e vibração", "Prazos e alertas", "Atalhos", "Ver tour" (só em `/compras` e `/dashboard-executivo`) e "Status do CI" (admin; DependencyHealthBadge.tsx troca o botão e a dica por um `DropdownMenuItem` "Status do CI: {status.label}" com a bolinha de cor, que abre /admin/dependency-health; continua `lazy` dentro de `Suspense`). Os três painéis abrem em Dialog fora do menu, cada um com `DialogTitle` e `max-h-[85vh] overflow-y-auto`; `<SLASettingsPanel>` já é um Dialog e fica sempre montado, só com `open` mudando. 5) SLASettingsPanel.tsx: `open`/`onOpenChange` por props, sem DialogTrigger; o preparo de 61-74 roda quando `open` vira true. 6) src/features/empresas/components/EmpresaSelector.tsx:36: + `px-3 normal-case tracking-normal`. 7) Sino: aria-label "Notificações, N não lidas". 8) src/components/onboarding/tourStepDefinitions.ts:20: "Ctrl+K (…)" → "Ctrl+Shift+K"; painelAcessibilidade.test.tsx lê UserMenu.tsx.
- Arquivos: `src/features/layout/components/MainLayout.tsx`, `src/features/layout/components/HeaderActions.tsx`, `src/features/layout/components/UserMenu.tsx`, `src/features/layout/components/AdvancedSearch.tsx`, `src/features/layout/components/SLASettingsPanel.tsx`, `src/features/layout/components/RealNotificationCenter.tsx`, `src/features/layout/components/LanguageSwitcher.tsx`, `src/components/admin/DependencyHealthBadge.tsx`, `src/features/empresas/components/EmpresaSelector.tsx`, `src/components/onboarding/tourStepDefinitions.ts`, `src/components/accessibility/__tests__/painelAcessibilidade.test.tsx`
- Aceite: `grep -c "Abrir Command Palette" src/features/layout/components/HeaderActions.tsx` → 0 (hoje 1). Em /pedidos, admin, menu lateral aberto: nenhum botão do cabeçalho termina depois da borda da janela em 1366, 1920 e 375 (hoje 2.028, 2.028 e 393 px); cabeçalho com 64 px. Ctrl+K abre a paleta e Ctrl+Shift+K a busca de dados. Todos os itens abrem pelo menu do usuário.
- Impacto: A · Esforço: G · Risco: M
- Depende de: —
- Status: [ ]

### E004 — Reduzir os botões flutuantes a um só e tirar o conteúdo de baixo dele

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Ações rápidas, chat, assistente e "voltar ao topo" disputam o mesmo canto, se sobrepõem e cobrem filtro e última coluna das tabelas.
- Usuário percebe: O canto da tela fica livre: a pessoa enxerga o último filtro e o menu de cada linha, e toca no botão certo.
- Evidência: `src/features/layout/components/QuickActionsFAB.tsx:118`, `src/features/layout/components/QuickActionsFAB.tsx:196`, `src/features/layout/components/QuickActionsFAB.tsx:222`, `src/features/layout/components/SupplierChat.tsx:259`, `src/features/layout/components/GuidedBuyingAssistant.tsx:41`, `src/components/navigation/BackToTop.tsx:41`, `src/features/layout/components/MainLayout.tsx:194`. 3 botões fixos sem rolar e 4 depois de rolar. Em 1366: chat e Ações rápidas se sobrepõem em 8 px e "voltar ao topo" nasce inteiro sobre Ações rápidas. Em 375: 16 px de sobreposição.
- Mudança: 1) src/features/layout/components/QuickActionsFAB.tsx: 118 `right-20 md:right-6 z-50` → `right-4 md:right-6 z-40`; 194-196 tirar `size="lg"` e `w-16 h-16 rounded-[2rem] shadow-2xl duration-500` → `h-14 w-14 p-0 rounded-full shadow-md duration-200`, com aria-expanded e aria-label "Ações rápidas" (aberto: "Fechar ações rápidas"); apagar a bolinha da 222, a legenda da 164 e o rodapé 172-177 (e o import de `Sparkles`, que só ele usa); 133 `bottom-20` → `bottom-16`; 139 `rounded-[2.5rem]` → `rounded-xl` e `overflow-hidden` → `max-h-[calc(100dvh-10rem)] overflow-y-auto`. 2) No topo de `quickActions`: "Conversar com fornecedor" (MessageCircle), que faz `emitHubEvent("chat:abrir", null)`, e "Assistente de compras" (Bot), `emitHubEvent("assistente:abrir", null)`, de src/lib/hubEvents.ts; os dois com `color: "bg-primary hover:bg-primary/90"` e `success()` no fim da ação, como os outros. 3) SupplierChat.tsx: apagar o botão 258-268 e abrir com `onHubEvent("chat:abrir")` em um `useEffect`; manter `chat:open-fornecedor`; apagar `totalUnread` (254) e o import de `Button`, que ficam sem uso. 4) GuidedBuyingAssistant.tsx: o botão 39-45 vira `return null`; abrir com `onHubEvent("assistente:abrir")`; 35 → `useSuppressFloatingFabs(isOpen)`. 5) src/components/navigation/BackToTop.tsx: 41 `bottom-20 md:bottom-8 right-6 z-50` → `bottom-36 md:bottom-24 right-5 md:right-7 z-30`; 47 `h-12 w-12 rounded-2xl` → `h-11 w-11 rounded-full`; 54 sem `animate-bounce-gentle`. 6) src/features/layout/components/MainLayout.tsx:194: `p-4 md:p-8` → `p-4 pb-24 md:p-8 md:pb-24`.
- Arquivos: `src/features/layout/components/QuickActionsFAB.tsx`, `src/features/layout/components/SupplierChat.tsx`, `src/features/layout/components/GuidedBuyingAssistant.tsx`, `src/components/navigation/BackToTop.tsx`, `src/features/layout/components/MainLayout.tsx`
- Aceite: `cat src/features/layout/components/GuidedBuyingAssistant.tsx src/features/layout/components/SupplierChat.tsx | grep -c "floating-fab fixed"` → 0 (hoje 2). Em /pedidos, 1366×768 e 375×812: 1 elemento `.floating-fab` sem rolar (hoje 3) e 2 depois de rolar 900 px, sem se tocarem. No fim da página, a última linha da tabela termina acima do botão. Chat e assistente abrem pelo painel.
- Impacto: A · Esforço: M · Risco: M
- Depende de: —
- Status: [ ]

### E005 — Tirar o botão de acessibilidade de cima de "Sair da conta"

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O botão redondo de acessibilidade é fixo no canto inferior esquerdo e cobre o rodapé do menu lateral, embora o mesmo painel já abra pelo cabeçalho.
- Usuário percebe: "Sair da conta" volta a ser lido e clicado inteiro, e no celular o botão "Voltar" da barra de baixo fica livre.
- Evidência: `src/components/accessibility/AdvancedAccessibility.tsx:287`, `src/App.tsx:70`, `src/features/layout/components/HeaderActions.tsx:80`, `src/features/layout/components/AppSidebar.tsx:481`. Botão de 44×44. Em 1366×768 ocupa x 16-60, y 708-752, sobre "Sair da conta" (y 725-760): lê-se "air da conta". Em 375 cobre "Voltar" da barra inferior.
- Mudança: 1) src/features/layout/components/MainLayout.tsx: um `useEffect` sem dependências faz `document.body.dataset.shell = "interno"` ao montar e `delete document.body.dataset.shell` ao desmontar. 2) src/components/accessibility/AdvancedAccessibility.tsx:287: `fixed bottom-4 left-4 z-50 rounded-full shadow-lg` → `acess-flutuante fixed bottom-4 left-4 z-40 h-11 w-11 rounded-full border-border bg-card text-foreground shadow-md`. 3) src/styles/utilities.css, logo depois da regra de `.floating-fab` (linhas 167-169): `body[data-shell="interno"] .acess-flutuante { display: none; }`. Nas telas internas o painel abre pelo item "Acessibilidade" do menu do usuário, criado em E003. Nas telas sem menu (/auth, /auth/nova-senha, /termos, /privacidade e página não encontrada) o botão continua. `<AccessibilityPanel />` segue montado uma única vez em App.tsx, como exige painelAcessibilidade.test.tsx.
- Arquivos: `src/components/accessibility/AdvancedAccessibility.tsx`, `src/features/layout/components/MainLayout.tsx`, `src/styles/utilities.css`
- Aceite: `grep -c "fixed bottom-4 left-4 z-50" src/components/accessibility/AdvancedAccessibility.tsx` → 0 (hoje 1). Em /pedidos (1366, 1920 e 375) o botão "Abrir configurações de acessibilidade" tem largura 0 e um clique no ícone de "Sair da conta" atinge o próprio item. Em /auth e /termos o botão continua com 44×44.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E003
- Status: [ ]

### E006 — Mostrar inteiros os botões que encolhem ao lado de textos longos

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O botão não quebra linha, mas encolhe quando divide a fileira com um texto longo ou com outros botões, e perde letras dos dois lados.
- Usuário percebe: O botão mostra o nome inteiro ("Recarregar", "Análise de Risco", "Verificar agora") em vez de "RECARREGA" ou "CADASTRAR SEGRED".
- Evidência: `src/pages/admin/ERPConnections.tsx:322`, `src/pages/admin/PunchOutSessionsPanel.tsx:119`, `src/components/security/SecretRotationPanel.tsx:225`, `src/pages/fornecedores/Fornecedores.tsx:327`, `src/pages/catalogo-xbz/XbzPedidosTab.tsx:55`, `src/components/compras/DashboardInsights.tsx:220`, `src/components/auditoria/AuditIntegrityPanel.tsx:51`, `src/components/auditoria/SecurityDefinerPanel.tsx:103`. 15 botões em 7 telas. Em 1366: "Análise de Risco" tem 100 px e precisa de 162; "Comparar Preços" 105 de 171; "Categorias" 108 de 132; "Novo Parceiro" 137 de 165.
- Mudança: 1) Trocar a classe do CardHeader por `flex flex-col gap-4 space-y-0 sm:flex-row sm:items-start sm:justify-between` em src/pages/admin/PunchOutSessionsPanel.tsx:108, src/components/security/SecretRotationPanel.tsx:214, src/pages/catalogo-xbz/XbzEspelhoTab.tsx:53, src/components/auditoria/AuditIntegrityPanel.tsx:36, RlsCompliancePanel.tsx:76 e SecurityDefinerPanel.tsx:92 (mesma pasta). Nos seis: `min-w-0` na primeira `<div>` filha e `shrink-0 self-start` no Button. 2) src/pages/catalogo-xbz/XbzPedidosTab.tsx: 48 → a mesma classe com `lg:` no lugar de `sm:`; 55 `flex items-center gap-2` → `flex flex-wrap items-center gap-2`. 3) src/pages/admin/ERPConnections.tsx: 311 `flex justify-between items-center` → `flex flex-wrap items-center justify-between gap-4`; 312 `<div className="min-w-0">`; 322 acrescentar `shrink-0` (a cor fica como está; é de E058). 4) src/pages/fornecedores/Fornecedores.tsx: 237 `flex items-center gap-3` → `flex flex-wrap items-center gap-3`; 239 e 242 acrescentar `shrink-0`; 327 `flex items-end gap-3` → `flex flex-wrap items-end gap-3 md:col-span-4`. 5) src/components/compras/SupplierRiskAnalysis.tsx:168 e PriceComparator.tsx:338: `className="gap-2"` → `className="shrink-0"`. 6) src/components/compras/DashboardInsights.tsx: 149 `flex items-center justify-between` → `flex flex-wrap items-center justify-between gap-2`; 170 `lg:grid-cols-4` → `xl:grid-cols-3` (o bloco gera no máximo 3 cartões); 211 `text-[10px]` → `text-xs`; 212 e 223 acrescentar `shrink-0`; 220 `h-8 text-xs` → `h-auto min-h-8 whitespace-normal py-2 text-left text-xs`.
- Arquivos: `src/pages/admin/ERPConnections.tsx`, `src/pages/admin/PunchOutSessionsPanel.tsx`, `src/components/security/SecretRotationPanel.tsx`, `src/pages/fornecedores/Fornecedores.tsx`, `src/components/compras/SupplierRiskAnalysis.tsx`, `src/components/compras/PriceComparator.tsx`, `src/pages/catalogo-xbz/XbzEspelhoTab.tsx`, `src/pages/catalogo-xbz/XbzPedidosTab.tsx`, `src/components/compras/DashboardInsights.tsx`, `src/components/auditoria/AuditIntegrityPanel.tsx`, `src/components/auditoria/RlsCompliancePanel.tsx`, `src/components/auditoria/SecurityDefinerPanel.tsx`
- Aceite: `cat src/pages/admin/PunchOutSessionsPanel.tsx src/components/security/SecretRotationPanel.tsx src/pages/catalogo-xbz/Xbz[EP]*Tab.tsx src/components/auditoria/*.tsx | grep -c 'CardHeader className="flex flex-row items-start justify-between'` → 0 (hoje 7); `grep -c "lg:grid-cols-4" src/components/compras/DashboardInsights.tsx` → 0 (hoje 1). Em 375, 1366 e 1920, scrollWidth ≤ clientWidth em todos os botões citados.
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E007 — Mostrar inteiros os valores em reais dos cartões de resumo e dos lances do leilão

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O valor não quebra nem cabe na coluna: passa da borda do cartão, e no leilão ainda passa por cima do nome do fornecedor.
- Usuário percebe: O total pago, o orçamento disponível e o lance de cada fornecedor aparecem completos, em qualquer tela.
- Evidência: `src/components/compras/executive/ExecutiveMetricCard.tsx:104`, `src/components/compras/executive/ExecutiveMetricCard.tsx:129`, `src/components/compras/executive/ExecutiveMetricCard.tsx:70`, `src/components/pagamentos/PagamentoAdvancedKPIs.tsx:92`, `src/pages/orcamentos/Orcamentos.tsx:211`, `src/pages/sourcing/AuctionRoom.tsx:344`, `src/pages/sourcing/AuctionRoom.tsx:348`, `src/pages/sourcing/AuctionRoom.tsx:352`. /pagamentos em 1366: "R$ 140.34" no lugar de R$ 140.346,00, em cartão de 154 px. /orcamentos em 375: 4 de 4 valores sem os centavos. Leilão: valor sobre o nome numa coluna de 243 px.
- Mudança: 1) src/components/compras/executive/ExecutiveMetricCard.tsx: 129 `{target && (` → `{target !== undefined && target > 0 && (` (some o "0" solto); 60 trocar `cursor-pointer` por `h-full`; 61 usar `hover:-translate-y-2 active:scale-[0.98] cursor-pointer` só quando há `onClick` (mover para a 63); 70 `p-8` → `p-4`; 71 `mb-6` → `mb-3`; 100 `space-y-6` → `space-y-3`; 104 `text-3xl font-black text-white tracking-tighter leading-none` → `text-2xl font-bold text-foreground tabular-nums whitespace-nowrap`, com `title={formatValue(value)}`. No texto: se `format === "currency"` e `Math.abs(value) >= 10_000_000`, `formatCurrencyCompact(value)`; senão `formatValue(value)`. 2) src/components/pagamentos/PagamentoAdvancedKPIs.tsx:92: `md:grid-cols-2 lg:grid-cols-6 gap-6` → `sm:grid-cols-2 lg:grid-cols-3 gap-4`. 3) src/pages/orcamentos/Orcamentos.tsx: guardar em cada item o número (`bruto`) e montar `value` com `formatCurrencyCompact` a partir de 10 milhões; 205 Card + `h-full`; 207 `p-2` → `hidden sm:block p-2`; 210 `<div className="min-w-0">`; 211 `text-lg font-bold text-foreground leading-tight` → `text-base sm:text-lg font-bold text-foreground tabular-nums whitespace-nowrap`, com `title={formatCurrency(kpi.bruto)}`. 4) src/pages/sourcing/AuctionRoom.tsx: 344 + `gap-3`; destaque quando `b.amount === bestBid`, `bg-success/10 border-success/30`, senão `bg-muted/30 border-border`; animação só em `i === 0`; 345 `min-w-0 flex-1`; 348 `truncate max-w-[100px]` → `line-clamp-2 break-words` com `title`; 352 `shrink-0 text-right tabular-nums`; 353 sem `text-emerald-600`; 379 `bg-amber-50 border-amber-200` → `bg-warning/10 border-warning/30`; 383 `text-foreground`; 384 `text-xs text-muted-foreground`.
- Arquivos: `src/components/compras/executive/ExecutiveMetricCard.tsx`, `src/components/pagamentos/PagamentoAdvancedKPIs.tsx`, `src/pages/orcamentos/Orcamentos.tsx`, `src/pages/sourcing/AuctionRoom.tsx`
- Aceite: `grep -cE 'bg-emerald-50|max-w-\[100px\]|bg-amber-50' src/pages/sourcing/AuctionRoom.tsx` → 0 (hoje 3); `grep -c '{target && (' src/components/compras/executive/ExecutiveMetricCard.tsx` → 0 (hoje 1). Em 375 e 1366, em /pagamentos, /dashboard-executivo, /orcamentos e no leilão, nenhum valor tem scrollWidth maior que clientWidth, inclusive R$ 208.487.682,62.
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E008 — Mostrar inteiros os rótulos e legendas dos gráficos de compras e relatórios

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Margens negativas, eixos estreitos e legendas soltas cortam ou sobrepõem os textos: "00k" no eixo, "mbalagens" na categoria.
- Usuário percebe: Dá para ler quanto e de quê sem passar o mouse em cada barra.
- Evidência: `src/components/compras/executive/ExecutiveChartsRow.tsx:110`, `src/components/compras/executive/ExecutiveChartsRow.tsx:215`, `src/components/compras/executive/PriceVarianceAnalysis.tsx:62`, `src/components/compras/SLADistributionChart.tsx:112`, `src/components/compras/SpendAnalytics.tsx:71`, `src/components/compras/executive/KraljicMatrix.tsx:151`, `src/pages/buyer/BuyerPerformanceDashboard.tsx:375`, `src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx:376`. 9 gráficos em 5 telas. 2 com margem -20; eixo de categoria com 80 px em 2; matriz de 450 px num cartão de 1.046; 2 de 5 nomes cortados em Perfil de Competências.
- Mudança: 1) src/components/compras/executive/ExecutiveChartsRow.tsx: 110 e 155 `left: -20` → `left: 0`; nos eixos 122, 123, 167, 168, 214 e 215, className → `tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}`; 123, 168 e 214 com `formatCurrencyCompact(Number(v))`; 123 e 168 `width={72}`; 215 `width={112}`. 2) PriceVarianceAnalysis.tsx (mesma pasta): 51 e 54 altura 300 → `Math.max(200, priceVarianceData.length * 40)`; 58-65 mesmo tick, `width={180}` e nome cortado em 24 letras com "…". 3) src/components/compras/SLADistributionChart.tsx: 52 `hsl(0, 72%, 38%)`; 53 `hsl(0, 72%, 45%)`; 55 `bg-destructive/10`; 56 `text-destructive`; 112 estado inicial `null` (tipo: number ou null), com `onMouseLeave` → null na rosca (238) e na lista (302), para o total aparecer no centro. 4) src/components/compras/TrendAnalysisCharts.tsx: 70 e 122 `wrapperStyle={{ fontSize: 12 }}`; `#888` → `hsl(var(--muted-foreground))` e tick 12. 5) src/components/compras/SpendAnalytics.tsx:71: tirar `label`; `<Legend wrapperStyle={{ fontSize: 12 }}>` com nome e percentual. 6) src/components/compras/AdvancedProcurementKPIs.tsx:445: `width={80}` → `width={120}`, tick 12. 7) src/pages/relatorios/RelatoriosCharts.tsx: 140 e 169 `formatCurrencyCompact` e `width={72}`; 154 + `gap-4`; 159 + `shrink-0 whitespace-nowrap`. 8) KraljicMatrix.tsx: 151 → `relative mt-6 mb-12 ml-6 grid grid-cols-1 gap-4 sm:grid-cols-2 auto-rows-[minmax(200px,auto)]`; 152 `-left-10 top-1/2 -rotate-90` → `-left-6 top-1/2 -translate-y-1/2 rotate-180 [writing-mode:vertical-rl]`. 9) src/pages/buyer/BuyerPerformanceDashboard.tsx: 375 `outerRadius="60%"`; 377 fontSize 12; 378 `tick={false} axisLine={false}`. 10) src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx: 272 + `items-start`; 376 Legend → lista abaixo (`mt-4 max-h-48 space-y-2 overflow-y-auto`): cor, nome com `truncate` e valor.
- Arquivos: `src/components/compras/executive/ExecutiveChartsRow.tsx`, `src/components/compras/executive/PriceVarianceAnalysis.tsx`, `src/components/compras/SLADistributionChart.tsx`, `src/components/compras/TrendAnalysisCharts.tsx`, `src/components/compras/SpendAnalytics.tsx`, `src/components/compras/AdvancedProcurementKPIs.tsx`, `src/pages/relatorios/RelatoriosCharts.tsx`, `src/components/compras/executive/KraljicMatrix.tsx`, `src/pages/buyer/BuyerPerformanceDashboard.tsx`, `src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx`
- Aceite: `grep -c "left: -20" src/components/compras/executive/ExecutiveChartsRow.tsx` → 0 (hoje 2); `grep -c "#888" src/components/compras/TrendAnalysisCharts.tsx` → 0 (hoje 5); `grep -c 'width={80}' src/components/compras/AdvancedProcurementKPIs.tsx` → 0 (hoje 1); `grep -c 'Legend verticalAlign' src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx` → 0 (hoje 1). Em 1366, nenhum rótulo começa antes da borda do cartão nem cobre outro, e o total aparece no centro da rosca de prazos ao abrir.
- Impacto: M · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E009 — Trazer as colunas Status e Ações para dentro da tela nas regras e conexões

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: As tabelas são mais largas que a caixa, que corta o que sobra: os botões de editar, excluir e sincronizar ficam fora da vista.
- Usuário percebe: A pessoa vê se a regra está ativa e encontra os botões de editar e excluir sem adivinhar que há mais para o lado.
- Evidência: `src/pages/solicitacoes/Solicitacoes.tsx:418`, `src/components/compras/DynamicApprovalMatrix.tsx:130`, `src/components/compras/DynamicApprovalMatrix.tsx:145`, `src/components/compras/DynamicApprovalMatrix.tsx:159`, `src/pages/admin/ERPConnections.tsx:338`, `src/pages/admin/ERPConnections.tsx:411`, `src/pages/admin/ERPConnections.tsx:420`. Em 1366: na gaveta Regras a tabela tem 1.018 px numa área de 795, com Ações em x 1.439-1.539. Em /admin/erp, 30 de 30 linhas com ações cortadas e 97 px de altura.
- Mudança: 1) src/pages/solicitacoes/Solicitacoes.tsx:418: `sm:max-w-4xl` → `w-full sm:max-w-6xl` (cores da gaveta ficam com E041 e E042). 2) src/components/compras/DynamicApprovalMatrix.tsx: 102, 170 e 199 `p-6` → `p-4`; 130 e 204 `rounded-lg border overflow-hidden` → `rounded-lg border overflow-x-auto`; 145 `font-mono` → `tabular-nums whitespace-nowrap`; 148 `max-w-[200px]` → `max-w-[140px]`; 158 e 159 aria-label e title "Editar regra" e "Excluir regra"; 228 e 229 "Editar delegação" e "Excluir delegação". 3) src/pages/admin/ERPConnections.tsx: 338 `grid grid-cols-1 lg:grid-cols-3 gap-6` → `grid grid-cols-1 2xl:grid-cols-3 gap-4`; 339 `lg:col-span-2` → `min-w-0 2xl:col-span-2`; 411 `text-right pr-6 space-x-2` → `pr-6 text-right`, com os três botões dentro de `<div className="flex items-center justify-end gap-2">`; 415 `h-8` → `h-8 px-3 normal-case tracking-normal`; 419 tirar `mr-2`; 420 "Sync Forn." → "Sincronizar", com aria-label e title "Sincronizar fornecedores". 4) src/pages/admin/__tests__/erpSyncStubNaoDizSucesso.test.tsx:72 e :85: `/Sync Forn/i` → `/Sincronizar fornecedores/i`.
- Arquivos: `src/pages/solicitacoes/Solicitacoes.tsx`, `src/components/compras/DynamicApprovalMatrix.tsx`, `src/pages/admin/ERPConnections.tsx`, `src/pages/admin/__tests__/erpSyncStubNaoDizSucesso.test.tsx`
- Aceite: `grep -c 'rounded-lg border overflow-hidden' src/components/compras/DynamicApprovalMatrix.tsx` → 0 (hoje 2); `grep -cE 'lg:grid-cols-3 gap-6|text-right pr-6 space-x-2' src/pages/admin/ERPConnections.tsx` → 0 (hoje 2). Em 1366, na gaveta Regras, em /aprovacoes e em /admin/erp, a coluna Ações aparece inteira sem rolagem lateral; em /admin/erp a linha mede no máximo 72 px (hoje 97).
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E010 — Fazer a janela Nova Solicitação rolar e manter o botão Próximo à vista

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: A janela recebe duas ordens contrárias, rolar e não rolar; vale a segunda, a janela não rola e o rodapé com PRÓXIMO e FINALIZAR fica cortado.
- Usuário percebe: Quem preenche a solicitação no notebook ou no celular sempre acha o botão para continuar.
- Evidência: `src/components/compras/NovaSolicitacaoModal.tsx:633`, `src/components/compras/NovaSolicitacaoModal.tsx:655`, `src/components/compras/NovaSolicitacaoModal.tsx:700`, `src/components/compras/NovaSolicitacaoModal.tsx:708`, `src/components/compras/NovaSolicitacaoModal.tsx:739`, `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:81`, `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:225`. Em 1366×768 a janela termina em y=710; o botão fica em 696-744 no passo 1, 911-959 no passo 2 e 1.026-1.074 no passo 4. Em 375×812: janela até 751, botão em 881-929.
- Mudança: 1) src/components/compras/NovaSolicitacaoModal.tsx: 633 tirar só `overflow-hidden` (fica `max-h-[85vh] overflow-y-auto`; os cantos arredondados continuam); 636 `p-8 pb-4` → `p-6 pb-4 pr-12`; 655 `px-8 pb-8` → `min-w-0 px-6`; 700 tirar `hidden lg:block` (o `ml-2` já está na linha) e, na 701, `step === s.num ? "block text-white" : "hidden"` (só o passo atual mostra o nome); 708 `mx-4` → `mx-2`. 2) Rodapé, 739: `p-8 pt-0 flex gap-4 sm:justify-between items-center bg-white/[0.01]` → `sticky bottom-0 z-20 -mx-6 mt-6 flex-row flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0a0a0f] px-6 py-4 sm:justify-between` (mesma cor da janela; a troca por token fica com E041, que põe `bg-background`, e E042). 765 e 772: `px-10` → `px-4 sm:px-10`. 3) src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:81 e :225 e src/components/compras/solicitacao/SolicitacaoReviewStep.tsx:35: tirar o `px-8` (margem repetida, que espreme os campos no celular). Não mexer em validação, passos, rascunho nem envio.
- Arquivos: `src/components/compras/NovaSolicitacaoModal.tsx`, `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx`, `src/components/compras/solicitacao/SolicitacaoReviewStep.tsx`
- Aceite: `grep -cE 'max-h-\[85vh\] overflow-y-auto.*overflow-hidden' src/components/compras/NovaSolicitacaoModal.tsx` → 0 (hoje 1). Nos 4 passos, em 1366×768 e 375×812, o botão PRÓXIMO ou FINALIZAR aparece inteiro dentro da janela sem rolar, e a janela tem scrollWidth = clientWidth.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E011 — Tirar o selo Rascunho de cima do botão e dar espaço aos filtros de Solicitações

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O selo é posicionado sobre o texto do botão e cobre as últimas letras; nos filtros, até quatro botões dividem 1/4 da largura e saem cortados.
- Usuário percebe: O nome do botão principal e os botões "Meus itens", "Filtros salvos" e "Limpar filtros" são lidos inteiros.
- Evidência: `src/components/compras/NovaSolicitacaoModal.tsx:628`, `src/pages/solicitacoes/Solicitacoes.tsx:491`, `src/pages/solicitacoes/Solicitacoes.tsx:519`, `src/pages/solicitacoes/Solicitacoes.tsx:524`, `src/pages/solicitacoes/Solicitacoes.tsx:533`, `src/pages/solicitacoes/Solicitacoes.tsx:549`, `src/components/compras/FiltrosAvancados.tsx:135`. O selo cobre "ÇÃO" em 1366 e 1920. Em 1366: "Meus itens" tem 64 px para 90 de texto; "Filtros salvos" 92 para 162; o botão do funil encolhe para 35 px.
- Mudança: 1) src/components/compras/NovaSolicitacaoModal.tsx:628: `absolute -top-2 -right-2 h-4 px-1 text-[8px] animate-bounce` → `shrink-0 text-xs normal-case tracking-normal` e o texto `RASCUNHO` → `Rascunho`; o selo passa a ficar na linha, depois do nome. Manter a condição `{temRascunho && (`, que um teste lê. 624: tirar `className="relative"`. 2) src/pages/solicitacoes/Solicitacoes.tsx: 491 `grid grid-cols-1 md:grid-cols-4 gap-8` → `flex flex-col gap-4 xl:flex-row xl:items-end`; 492 `md:col-span-2` → `min-w-0 flex-1`; 501 `<div>` → `<div className="w-full xl:w-56">`; 519 `flex items-end gap-3` → `flex shrink-0 flex-wrap items-center gap-2`; 524, 533 e 549 `h-12 px-6` → `h-11 shrink-0 px-4`; 498 e 504 `h-12` → `h-11` (44 px, a altura que o campo de busca já tem por dentro). 3) src/components/compras/FiltrosAvancados.tsx:135: `h-12 w-12` → `h-11 w-11 shrink-0 p-0`.
- Arquivos: `src/components/compras/NovaSolicitacaoModal.tsx`, `src/pages/solicitacoes/Solicitacoes.tsx`, `src/components/compras/FiltrosAvancados.tsx`
- Aceite: `grep -c 'animate-bounce' src/components/compras/NovaSolicitacaoModal.tsx` → 0 (hoje 1); `grep -c 'md:grid-cols-4 gap-8' src/pages/solicitacoes/Solicitacoes.tsx` → 0 (hoje 1). Em 375, 1366 e 1920, scrollWidth ≤ clientWidth nos botões do bloco, com e sem "Limpar filtros"; em 1366 todos ficam na mesma linha do campo, com 44 px. O selo não cobre o texto "Nova Solicitação".
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E012 — Dar rolagem à lista do Planning Console e mostrar o que ficou escondido

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: A grade tem 450 px, mas a coluna da lista cresce até 2.328 px; o cartão corta o excesso, a lista não rola e os botões de baixo ficam fora.
- Usuário percebe: Dá para ver todas as solicitações da fila, clicar em "Cotar" em cada uma e alcançar o botão "Abrir cotações".
- Evidência: `src/components/compras/BulkPlanningConsole.tsx:187`, `src/components/compras/BulkPlanningConsole.tsx:256`, `src/components/compras/BulkPlanningConsole.tsx:258`, `src/components/compras/BulkPlanningConsole.tsx:262`, `src/components/compras/BulkPlanningConsole.tsx:354`, `src/components/compras/BulkPlanningConsole.tsx:368`, `src/components/compras/BulkPlanningConsole.tsx:414`, `src/components/compras/BulkPlanningConsole.tsx:53`. Em 1366 aparecem 4 das 20 solicitações; ABRIR COTAÇÕES fica em y=3.028 e VALIDAR em 3.020, dentro de um cartão que termina em 1.259. A lista tem 170 px e corta o botão Cotar.
- Mudança: 1) src/components/compras/BulkPlanningConsole.tsx: 256 `divide-x divide-white/5 h-[450px]` → `md:grid-rows-[minmax(0,1fr)] md:divide-x divide-border md:h-[450px]`; 258 `md:col-span-3 flex flex-col` → `md:col-span-5 flex min-h-0 min-w-0 flex-col`; 262 e 364 `<ScrollArea className="flex-1">` → `<div className="h-80 overflow-y-auto md:h-auto md:min-h-0 md:flex-1">`, removendo o import de ScrollArea; 368 `md:col-span-9 flex flex-col p-8` → `md:col-span-7 flex min-h-0 min-w-0 flex-col gap-4 overflow-y-auto p-6`; 369 `gap-8 mb-8` → `gap-4`. 2) 189 `flex items-center justify-between` → `flex flex-col gap-4 md:flex-row md:items-center md:justify-between`. 3) Linha do lote: 333 `flex items-center justify-between` → `flex flex-wrap items-center justify-between gap-2`; 334 acrescentar `whitespace-nowrap`; 339 `text-[8px]` → `text-xs`; 354 `h-7 px-2 text-[8px]` → `h-8 px-3 text-xs`. 4) Nomes internos do banco: 414 → "Média das metas dos projetos de sourcing em aberto; não é meta por lote desta fila."; 53 `valor_estimado e valor_aprovado` → `valor estimado e valor aprovado` (manter "não existe preço-alvo por item em compras", que um teste lê).
- Arquivos: `src/components/compras/BulkPlanningConsole.tsx`
- Aceite: `grep -cE 'divide-white/5 h-\[450px\]|text-\[8px\]|target_saving_pct</span>' src/components/compras/BulkPlanningConsole.tsx` → 0 (hoje 4). Em 1366 a lista rola até a 20ª solicitação e ABRIR COTAÇÕES é alcançável dentro do cartão. Em 375, 1366 e 1920 o botão Cotar de cada lote aparece inteiro e nenhum botão passa da borda do cartão.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E013 — Separar os botões dos números no ranking de cotações

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: A caixa dos quatro botões é limitada a 224 px, mas eles somam cerca de 460; os botões passam por cima de preço, prazo e estoque.
- Usuário percebe: Na tela em que se decide a compra, o preço e o prazo de cada fornecedor ficam livres para ler.
- Evidência: `src/components/compras/RankingCotacoes.tsx:287`, `src/components/compras/RankingCotacoes.tsx:320`, `src/components/compras/RankingCotacoes.tsx:323`, `src/components/compras/RankingCotacoes.tsx:329`, `src/components/compras/RankingCotacoes.tsx:388`, `src/components/compras/RankingCotacoes.tsx:412`, `src/components/compras/RankingCotacoes.tsx:413`. 18 de 18 cartões em 1366 e 1920. Em 1366 "R$ 6.155,00" precisa de 82 px e tem 43. Em 375, Editar e Em análise somem à esquerda do cartão.
- Mudança: 1) src/components/compras/RankingCotacoes.tsx:409-478: mover o bloco `{acoes && (() => { … })()}` inteiro, sem mudar a lógica, para último filho do cartão, entre o `</div>` da linha 486 e o `</motion.div>` da 487. 2) 412 `flex flex-col items-end gap-1.5 max-w-[14rem]` → `mt-4 flex flex-col gap-2 border-t border-border pt-4 md:flex-row md:items-center md:justify-between`. 3) 413 `flex gap-2` → `order-2 flex flex-wrap gap-2 md:ml-auto md:justify-end`. 4) 474 `text-[9px] leading-snug text-right font-bold text-zinc-500` → `order-1 text-xs text-muted-foreground`. 5) 320 `grid grid-cols-2 lg:grid-cols-4 gap-6 text-sm` → `grid grid-cols-2 gap-4 text-sm` (quatro colunas não comportam valores de nove dígitos). 6) 323 e 329: acrescentar `whitespace-nowrap tabular-nums`. 7) 388 `pt-4 md:pt-0` → `pt-4 md:pt-8`, para o botão SELECT ficar abaixo do selo de pontuação. Manter os aria-label dos quatro botões, que os testes do ranking usam. Não mudar seleção, bloqueios nem justificativa.
- Arquivos: `src/components/compras/RankingCotacoes.tsx`
- Aceite: `grep -c 'max-w-\[14rem\]' src/components/compras/RankingCotacoes.tsx` → 0 (hoje 1). Em 375, 1366 e 1920 nenhum botão do cartão cruza o retângulo de preço, total, prazo ou estoque; "R$ 987.654.321,98" cabe em uma linha em 1366; os 4 botões ficam dentro do cartão em 375.
- Impacto: A · Esforço: P · Risco: M
- Depende de: —
- Status: [ ]

### E014 — Mostrar o prazo de verdade nos cartões de sugestão de fornecedor

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Os cartões procuram o prazo e a nota com um nome diferente do que a tela envia e nunca os encontram: sai "undefined", e o "mais rápido" cai sempre na primeira cotação.
- Usuário percebe: Os cartões mostram o prazo certo e indicam o fornecedor que entrega antes, em vez de "UNDEFINED DIAS" e "RATING UNDEFINED/5.0".
- Evidência: `src/pages/cotacao/Cotacao.tsx:566`, `src/components/compras/StrategicQuoteTable.tsx:37`, `src/components/compras/StrategicQuoteTable.tsx:61`, `src/components/compras/StrategicQuoteTable.tsx:78`, `src/components/compras/StrategicQuoteTable.tsx:91`, `src/components/compras/StrategicQuoteTable.tsx:157`, `src/pages/cotacao/cotacaoHelpers.ts:109`, `src/pages/negociacao-ia/NegociacaoIA.tsx:344`. 3 de 3 cartões de /cotacao/:id em 375, 1366 e 1920. Nome do fornecedor com 210 px de texto em 150. Em /negociacao-ia a nota 4,2 é inventada quando não há avaliação.
- Mudança: 1) src/pages/cotacao/Cotacao.tsx: depois da linha 141, criar com `useMemo` a lista `cotacoesParaSugestao = cotacoesAtivas.map(c => ({ id: c.id, fornecedor: c.fornecedor, total: c.total, lead_time: c.prazoEntrega > 0 ? c.prazoEntrega : null, unit_price: c.valorUnitario, stock: c.quantidadeDisponivel, shipping: c.frete, payment_terms: c.condicaoPagamento }))` e passá-la em `cotacoes` na 566. 2) src/components/compras/StrategicQuoteTable.tsx: 37 `99` → `Infinity`, nos dois lados, com retorno 0 quando iguais; 61 → `cheapest.lead_time ? `${cheapest.lead_time} dias` : "Prazo não informado"`; 78 → `${fastest.lead_time} dias`; 91 → `Avaliação ${bestRated.rating} de 5`; 40: escolher `bestRated` só entre as cotações que têm `rating` (`const avaliadas = cotacoes.filter((c) => c.rating);` e ordenar `[...(avaliadas.length > 0 ? avaliadas : cotacoes)]`), sem mudar a conta da ordenação. 3) Filtrar `strategies`: "Entrega Mais Rápida" só se alguma cotação tem `lead_time`; "Premium de Qualidade" só se alguma tem `rating`. 4) 123: `md:grid-cols-3` com 3 cartões, `md:grid-cols-2` com 2, nenhuma das duas com 1. 5) 153 `flex-1` → `min-w-0 flex-1`; 157 tirar `max-w-[150px]` e pôr `title={strat.supplier}`. 6) src/pages/negociacao-ia/NegociacaoIA.tsx:344: `4.2` → `null`. O clique no cartão continua como está; a confirmação fica com E114.
- Arquivos: `src/pages/cotacao/Cotacao.tsx`, `src/components/compras/StrategicQuoteTable.tsx`, `src/pages/negociacao-ia/NegociacaoIA.tsx`
- Aceite: `grep -c 'max-w-\[150px\]' src/components/compras/StrategicQuoteTable.tsx` → 0 (hoje 1); `grep -c "4[.]2" src/pages/negociacao-ia/NegociacaoIA.tsx` → 0 (hoje 1). Em /cotacao/:id nenhum texto contém "undefined" ou "null", e o cartão de entrega mostra o fornecedor de menor prazo. `npx vitest run src/components/compras/__tests__/sugestaoEstrategicaGrava.test.tsx src/pages/negociacao-ia` passa.
- Impacto: A · Esforço: P · Risco: M
- Depende de: —
- Status: [ ]

### E015 — Mostrar o nome das quatro abas de aprovações

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O nome das abas depende de um tamanho de tela que o sistema não conhece; por isso fica escondido em qualquer tela e só sobra o ícone.
- Usuário percebe: Fica claro onde estão pendentes, regras, histórico e métricas, sem clicar em cada ícone para descobrir.
- Evidência: `src/pages/aprovacoes/Aprovacoes.tsx:169`, `src/pages/aprovacoes/Aprovacoes.tsx:174`, `src/pages/aprovacoes/Aprovacoes.tsx:178`, `src/pages/aprovacoes/Aprovacoes.tsx:182`. 4 de 4 abas sem texto em 375, 1366 e 1920; o leitor de tela também não lê o nome.
- Mudança: 1) src/pages/aprovacoes/Aprovacoes.tsx: 169, 178 e 182, trocar `<span className="hidden xs:inline">` por `<span>`, mantendo os textos "Pendentes", "Histórico" e "Métricas". 2) 174: trocar `<span className="hidden xs:inline">Config</span>` por `<span className="sm:hidden">Regras</span><span className="hidden sm:inline">Regras e delegações</span>`, que é o que a aba contém. Não mudar os `value` das abas nem a grade da linha 166, que já usa 2 colunas no celular e 4 a partir de 640 px.
- Arquivos: `src/pages/aprovacoes/Aprovacoes.tsx`
- Aceite: `grep -c "xs:inline" src/pages/aprovacoes/Aprovacoes.tsx` → 0 (hoje 4). Em 375, 1366 e 1920 as 4 abas têm texto visível e inteiro. `npx vitest run src/pages/aprovacoes` passa.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E016 — Juntar os avisos de atraso em um só ao abrir aprovações

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Ao abrir a tela sai um aviso por aprovação atrasada; eles ficam 10 segundos empilhados por cima dos botões Aprovar e Rejeitar.
- Usuário percebe: A tela abre com um único resumo do que está atrasado, e nada cobre os botões de decidir.
- Evidência: `src/hooks/useApprovalNotifications.ts:180`, `src/hooks/useApprovalNotifications.ts:181`, `src/hooks/useApprovalNotifications.ts:194`, `src/hooks/useApprovalNotifications.ts:198`, `src/hooks/useApprovalNotifications.ts:202`, `src/hooks/useApprovalNotifications.ts:223`. 12 aprovações atrasadas = 12 avisos na abertura. Em 1366 a pilha tem 354 px de largura, sobre a coluna de botões; em 375 cobre toda a largura.
- Mudança: 1) src/hooks/useApprovalNotifications.ts: separar `sendNotification` (150-186) em duas partes. `registrarNotificacao`, com os mesmos parâmetros, faz o que há da 159 à 177 (chave repetida, lista e aviso do navegador) e devolve a notificação ou `null`. `sendNotification` chama `registrarNotificacao` e, se vier algo, mostra o aviso de 179-183; continua exportada. 2) `checkApprovalDeadlines` (188-211): chamar `registrarNotificacao` no lugar de `sendNotification`, juntar as notificações devolvidas por tipo e, depois do `forEach`, mostrar um aviso por tipo. Com 1 item, a mensagem e a descrição de hoje. Com 2 ou mais: `escalated` → `toast.error("N aprovações passaram do prazo")`; `critical` → `toast.error("N aprovações vencem em até X minutos")`, com X = `criticalThresholdMinutes`; `warning` → `toast.warning("N aprovações vencem em até X minutos")`, com X = `warningThresholdMinutes`. 3) 138 e 181: `10000` → `5000`; como os dois ramos ficam iguais, escrever `duration: 5000`. Prazos, repetição a cada 30 segundos e avisos do navegador não mudam.
- Arquivos: `src/hooks/useApprovalNotifications.ts`
- Aceite: `grep -c ": 10000" src/hooks/useApprovalNotifications.ts` → 0 (hoje 2). Abrir /aprovacoes com 12 atrasadas mostra 1 aviso ("12 aprovações passaram do prazo"; hoje 12) e no máximo 1 por tipo.
- Impacto: A · Esforço: P · Risco: M
- Depende de: —
- Status: [ ]

### E017 — Mostrar prazo e etapa na janela de aprovar e tirar o selo falso de IA

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: A janela em que se confirma a aprovação não mostra prazo nem etapa e exibe "IA Decision Support Active" sem nenhuma análise por trás.
- Usuário percebe: Quem aprova decide com o prazo e a etapa à vista, e a tela deixa de prometer uma ajuda que não existe.
- Evidência: `src/components/compras/pending-approvals/ApprovalModals.tsx:110`, `src/components/compras/pending-approvals/ApprovalModals.tsx:123`, `src/components/compras/pending-approvals/ApprovalModals.tsx:156`, `src/components/compras/pending-approvals/ApprovalModals.tsx:158`, `src/components/compras/pending-approvals/ApprovalModals.tsx:164`, `src/components/compras/pending-approvals/ApprovalModals.tsx:183`, `src/components/compras/PendingApprovalsList.tsx:316`, `src/components/compras/PendingApprovalsList.tsx:606`. 5 campos com o mesmo peso (valor em 16 px, igual ao nome do solicitante); 1 selo de IA fixo
- Mudança: 1) src/components/compras/pending-approvals/ApprovalModals.tsx:156-159: apagar o bloco inteiro e tirar `Sparkles` do import da linha 1; 2) :123 `font-medium` → `text-2xl font-bold tabular-nums`; 3) Na grade, depois de Categoria (:129-132), dois campos no mesmo formato: "Prazo", com `getTimeStatus(approval.prazo_limite)` (importar de ./pendingApprovalsData), texto `.label` e classe `.color`; e "Etapa", com `{approval.etapa_atual} de {approval.total_etapas}`; 4) DetailsModal ganha a prop `modo`, com os valores "aprovar" e "detalhes" (padrão); :110 mostra "Aprovar solicitação" em "aprovar" e "Detalhes da solicitação" em "detalhes"; 5) src/components/compras/PendingApprovalsList.tsx: criar o estado `modoDetalhes`; handleApprove (:314-317) grava "aprovar", o item "Ver Detalhes" (:606) grava "detalhes", e DetailsModal (:632) recebe `modo={modoDetalhes}`; 6) :164 "Comentários da Aprovação" → "Comentário (opcional)"; 7) :183 `bg-success hover:bg-success/80` → `bg-primary text-primary-foreground hover:bg-primary/90`; 8) src/components/compras/__tests__/formulariosRotulos2.test.tsx: na linha 73, /Comentários da Aprovação/ → /Comentário \(opcional\)/, e no objeto APROVACAO incluir prazo_limite "2026-12-31T12:00:00Z", etapa_atual 1 e total_etapas 2.
- Arquivos: `src/components/compras/pending-approvals/ApprovalModals.tsx`, `src/components/compras/PendingApprovalsList.tsx`, `src/components/compras/__tests__/formulariosRotulos2.test.tsx`
- Aceite: `grep -cE 'IA Decision Support|Comentários da Aprovação' src/components/compras/pending-approvals/ApprovalModals.tsx` → 0 (hoje 2). Em /aprovacoes a 1366 px: o botão Aprovar abre "Aprovar solicitação" com prazo e etapa; o menu Ver Detalhes abre "Detalhes da solicitação". O teste formulariosRotulos2 passa.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E018 — Tornar a lista de pedidos legível no tema claro e sem quebra de linha

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: A lista escreve em branco e cinza fixos, que somem no tema claro, e o número, o filtro e o nome do fornecedor quebram em duas linhas e esmagam o avatar.
- Usuário percebe: No tema claro dá para ler o título, os filtros e os pedidos. Cada pedido ocupa uma linha limpa, com o número inteiro.
- Evidência: `src/pages/pedidos/Pedidos.tsx:294`, `src/pages/pedidos/Pedidos.tsx:332`, `src/pages/pedidos/Pedidos.tsx:340`, `src/pages/pedidos/Pedidos.tsx:358`, `src/pages/pedidos/Pedidos.tsx:450`, `src/pages/pedidos/Pedidos.tsx:456`, `src/pages/pedidos/Pedidos.tsx:459`, `src/pages/pedidos/Pedidos.tsx:486`. 36 linhas com cor fixa; linha da tabela de 91 px (133 px com nome longo)
- Mudança: 1) src/pages/pedidos/Pedidos.tsx, cores: `text-white` e `text-zinc-200` → `text-foreground` (no hover, `hover:text-foreground`), menos o ícone da 290 → `text-primary-foreground`; 2) `text-zinc-400`, `-500` e `-600` → `text-muted-foreground`; 3) `bg-white/[0.02]` e `[0.03]` → `bg-card` nos blocos 319 e 375, `bg-muted` no cabeçalho 402 e `bg-background` nos campos 332, 340 e 358; na 332 apagar `focus:bg-white/[0.05]`; 4) `border-white/5` → `border-border`; `border-white/10` e `/20` → `border-input`; 5) 346 e 364 `bg-[#0a0a0f]` → `bg-popover`; 288 `bg-fuchsia-500` → `bg-primary`, `border-[#0a0a0f]` → `border-background`; 6) `hover:bg-white/5` (305, 496) e `hover:bg-white/[0.02]` (433) → `hover:bg-muted`; `bg-white/5` (456, 470) → `bg-muted`; 7) Texto violeta e fúcsia → `text-primary`; bordas da 296 e 297 → `border-primary/30`; 283 → `bg-primary/10 border-primary/20`; 8) Quebras: 341 e 359 → `flex min-w-0 items-center gap-2 [&>span]:truncate`, com `shrink-0` nos ícones 342 e 360; 9) 450: tirar `tracking-widest` e pôr `whitespace-nowrap`; 455 + `min-w-0`; 456 + `shrink-0`; 10) 459: + `block max-w-[240px] truncate xl:max-w-[360px]` e `title={pedido.fornecedor?.razao_social}`; 463 e 486 + `whitespace-nowrap`; 11) statusConfig fica com E044 e o botão da 308 fica com E043.
- Arquivos: `src/pages/pedidos/Pedidos.tsx`
- Aceite: `grep -cE 'text-white|text-zinc-|bg-white/|border-white/|#0a0a0f' src/pages/pedidos/Pedidos.tsx` → 0 (hoje 36). `grep -cE 'tracking-widest text-sm">#' src/pages/pedidos/Pedidos.tsx` → 0 (hoje 1). Em /pedidos a 1366 px, tema claro: título, filtros, fornecedor e valor com contraste de pelo menos 4,5:1; com nome longo, avatar de 40x40 px e linha de até 76 px (hoje 133).
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E019 — Arrumar o topo do detalhe do pedido: número, valor, prazo e botão Mudar status

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: No topo do detalhe o número quebra em duas linhas, o valor não aparece, a data de entrega fica solta no meio e o acesso a mudar o status é um raio sem nome.
- Usuário percebe: O topo mostra número, valor e prazo juntos, e há um botão escrito Mudar status.
- Evidência: `src/pages/pedidos/PedidoDetailsDialog.tsx:386`, `src/pages/pedidos/PedidoDetailsDialog.tsx:390`, `src/pages/pedidos/PedidoDetailsDialog.tsx:393`, `src/pages/pedidos/PedidoDetailsDialog.tsx:403`, `src/pages/pedidos/PedidoDetailsDialog.tsx:411`, `src/pages/pedidos/PedidoDetailsDialog.tsx:412`, `src/pages/pedidos/PedidoDetailsDialog.tsx:433`, `src/pages/pedidos/PedidoDetailsDialog.tsx:438`. número em 2 linhas de 30 px; valor total ausente do topo; gatilho de 40x40 px sem nome
- Mudança: 1) src/pages/pedidos/PedidoDetailsDialog.tsx:390 `text-3xl font-black text-white tracking-tighter uppercase font-mono` → `text-lg font-semibold text-white whitespace-nowrap`; 2) Mover o bloco 398-417 para dentro do `<div>` aberto na 389, logo depois do `</p>` da 396; 3) No mesmo div, entre os dois: `<p className="mt-1 text-2xl font-bold tabular-nums text-white">{formatCurrency(pedido.valor_total)}</p>`; 4) 393 e 411: tirar tamanho, `font-black uppercase tracking-[0.2em]` e `text-zinc-500` → `text-xs text-zinc-400`; 403: mesma limpeza → `text-xs text-emerald-400`; 5) Datas das linhas 395, 405 e 412 → `formatDate(valor)`, já importado na 24 (sai dd/MM/yyyy); remover o import de `format` da linha 11, que fica sem uso, e manter `parseISO`; na 412, "Previsao" → "Previsão"; 6) 386 `w-14 h-14 rounded-2xl` → `w-10 h-10 shrink-0 rounded-lg`; 387 `w-7 h-7` → `w-5 h-5`; 7) 433-435: trocar o `<div>` por `<Button variant="outline">Mudar status<ChevronDown className="h-4 w-4" /></Button>`; importar ChevronDown na linha 1 e manter Zap, usado na 512; 8) 438: texto "Mudar status para", classe `px-3 py-2 text-xs text-zinc-400`; 9) Manter branco e zinco claro aqui: o fundo da janela é preto fixo (379); a troca pelos tons do tema fica com E041 e E042.
- Arquivos: `src/pages/pedidos/PedidoDetailsDialog.tsx`
- Aceite: `grep -cE 'Alterar Estado do Vetor|text-3xl font-black' src/pages/pedidos/PedidoDetailsDialog.tsx` → 0 (hoje 2). Em /pedidos a 1366 px, com o detalhe aberto: número em 1 linha, valor total visível sem rolar, e a tecla Tab chega a um botão chamado "Mudar status".
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E020 — Mostrar o nome das etapas de produção de cada item do pedido

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: As etapas de produção do item são bolinhas de 20 px; o nome tem 7 px e só aparece com o mouse em cima.
- Usuário percebe: Dá para ler em que etapa está cada item e tocar na etapa certa, também no celular.
- Evidência: `src/pages/pedidos/PedidoDetailsDialog.tsx:635`, `src/pages/pedidos/PedidoDetailsDialog.tsx:637`, `src/pages/pedidos/PedidoDetailsDialog.tsx:643`, `src/pages/pedidos/PedidoDetailsDialog.tsx:683`, `src/pages/pedidos/PedidoDetailsDialog.tsx:693`, `src/pages/pedidos/PedidoDetailsDialog.tsx:695`, `src/pages/pedidos/PedidoDetailsDialog.tsx:701`, `src/pages/pedidos/PedidoDetailsDialog.tsx:702`. 4 de 5 nomes invisíveis sem o mouse; texto de 7 px; alvo de 20 px
- Mudança: 1) src/pages/pedidos/PedidoDetailsDialog.tsx:634-638, rótulos → "Em fila", "1ª peça", "Produção", "Personalização", "Conferido" (não mudar os id); 2) 643 `flex flex-col md:flex-row gap-6` → `flex flex-col gap-4`, para a trilha usar a largura toda; 3) 683 → `relative flex flex-col gap-1 md:flex-row md:items-start md:justify-between` (no celular vira lista vertical: 5 nomes não cabem lado a lado em 375 px); 4) 684: acrescentar `hidden md:block` e trocar `top-1/2` por `top-4`; 5) 710 → `relative z-10 flex min-h-11 items-center gap-3 md:flex-1 md:flex-col md:gap-2`; 721 → a mesma classe mais `cursor-pointer`; 6) 693 `w-5 h-5` → `h-8 w-8 shrink-0` e `transition-all` → `transition-colors`; apagar a linha 694; 7) 695 `bg-violet-500 border-white scale-125 shadow-[…]` → `bg-primary border-primary`; 696 `bg-emerald-500 border-emerald-500/50` → `bg-success border-success`, mantendo o cinza das pendentes; 8) 698 `w-2.5 h-2.5` → `h-4 w-4`; 9) 701 → `text-xs font-medium md:text-center`; 702: ativo `text-white`, demais `text-zinc-400`, sem opacity nem translate; 10) 736 `mt-12` → `mt-4`.
- Arquivos: `src/pages/pedidos/PedidoDetailsDialog.tsx`
- Aceite: `grep -cE 'text-\[7px\]|group-hover/step:opacity-100' src/pages/pedidos/PedidoDetailsDialog.tsx` → 0 (hoje 2). Em /pedidos, aba de itens do detalhe, a 1366 e 375 px: os 5 nomes visíveis sem mouse, com 12 px, sem sobreposição; área de toque de pelo menos 44 px de altura. O teste previsaoProducaoTela passa.
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E021 — Fazer o cartão do kanban de pedidos caber na coluna

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: No kanban o cartão mede 435 px e a coluna 194 px; a sobra é cortada e leva junto o botão que abre o pedido.
- Usuário percebe: Cada cartão aparece inteiro e dá para abrir o pedido pelo ícone de olho, no computador e no celular.
- Evidência: `src/components/compras/KanbanBoard.tsx:223`, `src/components/compras/KanbanBoard.tsx:236`, `src/components/compras/KanbanBoard.tsx:238`, `src/components/compras/KanbanBoard.tsx:247`, `src/components/compras/KanbanBoard.tsx:268`, `src/components/compras/KanbanBoard.tsx:270`, `src/components/compras/KanbanBoard.tsx:277`. cartão de 435 px em coluna de 194 px (1366), 292 px (1920) e 341 px (375)
- Mudança: 1) src/components/compras/KanbanBoard.tsx:223: acrescentar `min-w-0` antes de `flex flex-col`; 2) 247 e 319: `<ScrollArea className="flex-1 max-h-[500px]">` → `<div className="min-h-0 max-h-[500px] flex-1 overflow-y-auto">` com fechamento `</div>`; remover o import da linha 12 (o componente alarga o conteúdo até o maior texto); 3) 233: acrescentar `min-h-[68px]` (o cabeçalho com o aviso mede 67 px; assim todos ficam iguais); 4) 235: acrescentar `shrink-0`; 236: acrescentar `min-w-0 truncate` e `title={coluna.title}`; 240: acrescentar `shrink-0`; 5) 237-239: tirar o aviso de dentro da linha do título e pôr logo abaixo dela, ainda no cabeçalho: `{somenteLeitura && <p className="mt-1 text-xs text-muted-foreground">via Recebimento</p>}`; 6) 267-282: o número vai para uma linha só dele, `<span className="block whitespace-nowrap text-sm font-semibold tracking-tight text-foreground">#{pedido.id}</span>`; embaixo, `<div className="flex items-center justify-between gap-2">` com o selo (sem `ml-2`, com `block min-w-0 truncate` e `title={safeStatusLabel(pedido.status)}`) e o botão; 7) 277 `h-6 w-6` → `h-8 w-8 shrink-0`, mais aria-label={`Ver pedido ${pedido.id}`}.
- Arquivos: `src/components/compras/KanbanBoard.tsx`
- Aceite: `grep -cE 'ScrollArea|className="h-6 w-6"' src/components/compras/KanbanBoard.tsx` → 0 (hoje 4). Em /acompanhamento, modo kanban, a 1366, 1920 e 375 px: em cada coluna a área de cartões tem scrollWidth igual a clientWidth e a borda direita do botão de olho fica dentro da coluna. Os testes kanbanEntregaBloqueada e kanbanRecebimentoParcial passam.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E022 — Separar e-mail e WhatsApp e manter o resumo da ordem à vista ao rolar

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Na ordem de compra o e-mail longo escreve por cima do WhatsApp, e o resumo com o total e o botão de finalizar some ao rolar, porque a moldura do sistema impede elementos fixos.
- Usuário percebe: E-mail e telefone do fornecedor ficam legíveis. O total e o botão de finalizar acompanham a rolagem.
- Evidência: `src/pages/gerar-ordem/GerarOrdem.tsx:504`, `src/pages/gerar-ordem/GerarOrdem.tsx:544`, `src/pages/gerar-ordem/GerarOrdem.tsx:559`, `src/pages/gerar-ordem/GerarOrdem.tsx:563`, `src/pages/gerar-ordem/GerarOrdem.tsx:686`, `src/features/layout/components/MainLayout.tsx:103`, `src/features/layout/components/MainLayout.tsx:140`. ao rolar 500 px o resumo vai para -304 px; e-mail longo cobre o WhatsApp em 1366 e 375 px
- Mudança: 1) src/pages/gerar-ordem/GerarOrdem.tsx:504 e 544: acrescentar `[&>div]:min-w-0` à grade; 2) 559: acrescentar `truncate` e `title={fornecedor.email}`; 563: acrescentar `whitespace-nowrap`; 3) 547 e 551: acrescentar `line-clamp-2` e title com o próprio texto (`fornecedor.razao_social` e `fornecedor.nome_fantasia`); 4) src/features/layout/components/MainLayout.tsx:103 `overflow-x-hidden` → `overflow-x-clip` (corta igual, sem prender os elementos fixos); 5) src/features/layout/components/MainLayout.tsx:140 `bg-white/[0.01]` → `bg-background/90`: com o item anterior o cabeçalho do sistema passa a acompanhar a rolagem em todas as telas e, quase transparente, deixaria o conteúdo aparecer por trás; 6) GerarOrdem.tsx:686 `p-6 sticky top-6` → `p-6 lg:sticky lg:top-20` (cabeçalho de 64 px definido em E003 mais 16 px de respiro); 7) Conferir o cabeçalho fixo em /pedidos, /compras e /acompanhamento.
- Arquivos: `src/pages/gerar-ordem/GerarOrdem.tsx`, `src/features/layout/components/MainLayout.tsx`
- Aceite: `grep -cE 'p-6 sticky top-6|font-medium text-foreground">\{fornecedor\.(email|telefone)\}' src/pages/gerar-ordem/GerarOrdem.tsx` → 0 (hoje 3). `grep -c 'pb-16 md:pb-0 overflow-x-hidden' src/features/layout/components/MainLayout.tsx` → 0 (hoje 1). Em /gerar-ordem a 1366x768 px, depois de rolar 500 px, o topo do resumo fica em 80 px. Com e-mail longo a 1366 e 375 px, ele termina pelo menos 16 px antes da coluna seguinte. A 375 px a página não rola de lado (scrollWidth = 375).
- Impacto: A · Esforço: P · Risco: M
- Depende de: E003
- Status: [ ]

### E023 — Dar rolagem ao detalhe da devolução e manter os botões à vista

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O detalhe da devolução não tem altura máxima nem rolagem: quando passa da tela, o título, o X e os botões de aprovar ou rejeitar ficam fora dela.
- Usuário percebe: Dá para ver a devolução inteira e aprovar, mesmo com vários itens.
- Evidência: `src/pages/devolucoes/DevolucoesModals.tsx:376`, `src/pages/devolucoes/DevolucoesModals.tsx:383`, `src/pages/devolucoes/DevolucoesModals.tsx:420`, `src/pages/devolucoes/DevolucoesModals.tsx:478`, `src/pages/devolucoes/DevolucoesModals.tsx:301`, `src/pages/devolucoes/DevolucoesModals.tsx:532`. janela de 2.486 px em tela de 768 px (1366) e de 3.066 px em tela de 812 px (375)
- Mudança: 1) src/pages/devolucoes/DevolucoesModals.tsx:376 `max-w-lg` → `flex max-h-[85vh] max-w-2xl flex-col`; 2) 383 `space-y-4` → `-mx-6 min-h-0 space-y-4 overflow-y-auto px-6` (só o miolo rola; título e X ficam parados); 3) Mover o bloco de ações (477-494) para depois do `</div>` da 495, ainda dentro de DialogContent, e trocar `flex gap-2 pt-2` (478) por `flex flex-wrap gap-2 border-t border-border pt-4`; 4) 420 `text-xs font-semibold text-muted-foreground uppercase tracking-wider` → `text-xs text-muted-foreground`; 5) 301 e 532: apagar `opacity-0 group-hover:opacity-100 transition-opacity`, `w-4 h-4` → `w-6 h-6`, e acrescentar aria-label="Remover foto" aos dois botões.
- Arquivos: `src/pages/devolucoes/DevolucoesModals.tsx`
- Aceite: `grep -cE 'className="max-w-lg"|opacity-0 group-hover:opacity-100' src/pages/devolucoes/DevolucoesModals.tsx` → 0 (hoje 3). Em /devolucoes a 1366x768 e 375x812 px, abrindo uma devolução com 3 ou mais itens: topo da janela em 0 px ou mais, altura de até 85% da tela, X e botões de ação visíveis sem rolar.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E024 — Fazer a tabela, o extrato e a movimentação do estoque caberem na tela

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: No estoque o extrato corta depois da 6ª linha sem rolar, o formulário de movimentação vaza da janela, e no celular a tabela esconde o saldo e os botões.
- Usuário percebe: Dá para ver todas as entradas e saídas do item. No celular dá para ver o saldo e lançar movimento sem nada cortado.
- Evidência: `src/pages/estoque/GestaoEstoque.tsx:214`, `src/pages/estoque/GestaoEstoque.tsx:219`, `src/pages/estoque/GestaoEstoque.tsx:222`, `src/pages/estoque/GestaoEstoque.tsx:365`, `src/pages/estoque/GestaoEstoque.tsx:384`, `src/pages/estoque/GestaoEstoque.tsx:426`, `src/pages/estoque/GestaoEstoque.tsx:431`, `src/pages/estoque/GestaoEstoque.tsx:434`. extrato: 6 de 30 linhas visíveis; formulário: 444 px em janela de 373 px (375); tabela: 632 px em caixa de 341 px (375)
- Mudança: 1) Extrato, src/pages/estoque/GestaoEstoque.tsx:384 `<ScrollArea className="max-h-[420px]">` → `<div className="max-h-[60vh] overflow-y-auto">`, e o fechamento da 415 → `</div>`; 2) 365 `sm:max-w-[760px]` → `grid-cols-1 sm:max-w-4xl`; 367: acrescentar `pr-8 leading-6`; 3) Movimentação, 426 `sm:max-w-[425px]` → `grid-cols-1 sm:max-w-md`; 428: DialogTitle recebe className="pr-8 leading-6"; 4) 431 `flex gap-2` → `grid grid-cols-3 gap-2`; 434, 441 e 448 `flex-1 gap-2` → `min-w-0 gap-2 px-2 normal-case tracking-normal`; 5) Tabela: apagar `<ScrollArea className="h-[600px]">` (214) e o fechamento da 315; o componente Table já rola de lado sozinho. Remover o import da linha 21, que fica sem uso; 6) Esconder no celular, com `hidden md:table-cell`, a coluna Localização (219, 231 e 261) e a coluna Mínimo (222, 234 e 280); 7) Dentro da célula do produto, depois do código (258): `<span className="text-xs text-muted-foreground md:hidden">{item.localizacao}</span>`; 8) 218 `w-[300px]` → `min-w-32 md:w-[300px]`.
- Arquivos: `src/pages/estoque/GestaoEstoque.tsx`
- Aceite: `grep -cE 'ScrollArea|className="flex-1 gap-2"' src/pages/estoque/GestaoEstoque.tsx` → 0 (hoje 8). Em /estoque: a 1366x768 px, o extrato com 30 linhas rola até a última; a 375 e 1366 px, a janela de movimentação tem scrollWidth igual a clientWidth e o botão de registrar fica dentro dela; a 375 px, os botões da 1ª linha são alcançados arrastando a tabela de lado. Os testes gestaoEstoqueAjuste e gestaoEstoqueFiltros passam.
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E025 — Mostrar o título dos itens urgentes e encaixar o calendário de entregas

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Em Itens urgentes um botão invisível espreme a linha e o título da solicitação some; no calendário, os dias quadrados esticam o bloco e os cartões passam da borda.
- Usuário percebe: Dá para saber qual compra está urgente sem abrir uma por uma, e o calendário inteiro cabe na tela.
- Evidência: `src/components/compras/UrgentItemsList.tsx:146`, `src/components/compras/UrgentItemsList.tsx:160`, `src/components/compras/UrgentItemsList.tsx:164`, `src/components/compras/UrgentItemsList.tsx:171`, `src/components/compras/UrgentItemsList.tsx:193`, `src/components/compras/DeliveryCalendar.tsx:130`, `src/components/compras/DeliveryCalendar.tsx:152`, `src/components/compras/DeliveryCalendar.tsx:189`. título com 0 px de largura e código em 3 linhas na coluna de 515 px (1366); calendário com 697 px de altura
- Mudança: 1) src/components/compras/UrgentItemsList.tsx:146 `flex flex-col sm:flex-row items-start sm:items-center gap-4` → `flex flex-wrap items-start gap-4`; 154: acrescentar `shrink-0`; 2) 159: acrescentar `flex-wrap gap-y-1`; 160: acrescentar `whitespace-nowrap`; apagar o ponto da linha 163; 3) 164: acrescentar `order-first basis-full` e `title={item.produto}` (o título ocupa a 1ª linha; código e selo ficam embaixo); 4) 168 e 171 `text-[9px] px-1 py-0 h-4` → `px-2 py-0.5 text-xs whitespace-nowrap`; 5) 189 `flex items-center gap-2 w-full sm:w-auto mt-2 sm:mt-0` → `flex w-full items-center justify-end gap-2`; 6) 193: apagar `opacity-0 group-hover:opacity-100`; 211 "Citar Agora" → "Cotar agora"; 7) src/components/compras/DeliveryCalendar.tsx:114 e 130 `aspect-square` → `h-12`; 152 `text-[8px]` → `text-xs leading-none`; 8) 189 `<ScrollArea className="h-[280px]">` → `<div className="max-h-[400px] overflow-y-auto">`, 224 → `</div>`, e remover o import da linha 17; 9) 209: acrescentar `title={event.product}`; o nome acessível das setas do mês fica com E121.
- Arquivos: `src/components/compras/UrgentItemsList.tsx`, `src/components/compras/DeliveryCalendar.tsx`
- Aceite: `grep -cE 'Citar Agora|opacity-0 group-hover' src/components/compras/UrgentItemsList.tsx` → 0 (hoje 2). `grep -cE 'aspect-square|ScrollArea' src/components/compras/DeliveryCalendar.tsx` → 0 (hoje 5). Em /compras a 1366 px: título do item urgente com pelo menos 300 px e código em 1 linha; bloco do calendário com até 560 px de altura e nenhum cartão além da borda da lista.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E026 — Limitar o ranking e a matriz de risco a 10 fornecedores, com botão Ver todos

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O ranking e a matriz de risco desenham todos os fornecedores de uma vez e esticam a página por milhares de pixels.
- Usuário percebe: O painel volta a caber em poucas rolagens, e a lista completa fica a um clique.
- Evidência: `src/components/compras/SupplierRankingPanel.tsx:260`, `src/components/compras/RiskHeatMap.tsx:196`, `src/components/compras/RiskHeatMap.tsx:200`, `src/components/compras/RiskHeatMap.tsx:202`, `src/components/compras/RiskHeatMap.tsx:234`, `src/components/compras/RiskHeatMap.tsx:282`. 30 fornecedores: ranking com 3.271 px e matriz com 4.279 px (linhas de 91 px)
- Mudança: 1) src/components/compras/SupplierRankingPanel.tsx: junto dos outros estados (:134), `const [mostrarTodos, setMostrarTodos] = useState(false)`; 260 `supplierData.map` → `(mostrarTodos ? supplierData : supplierData.slice(0, 10)).map`; 2) src/components/compras/RiskHeatMap.tsx: depois da linha 71, dois estados, `mostrarTodos` e `mostrarTodosAlertas`, ambos false; 196 `sortedSuppliers.map` → `(mostrarTodos ? sortedSuppliers : sortedSuppliers.slice(0, 10)).map`; 3) Depois da 146, `const alertas = sortedSuppliers.filter(s => s.overallRisk > 50)`; 282 → `(mostrarTodosAlertas ? alertas : alertas.slice(0, 10)).map`; 4) Abaixo de cada uma das três listas, só quando a lista tem mais de 10: `<Button variant="outline" size="sm">` com className "mt-4 border-border bg-card text-foreground hover:bg-muted", texto "Ver todos (N)" quando recolhida e "Mostrar menos" quando aberta; N é o total da lista. Importar Button de @/components/ui/button nos dois arquivos; 5) RiskHeatMap.tsx:200 `py-6` → `py-2`; 234 `w-12 h-12` → `w-9 h-9`; 6) 202 `max-w-[150px]` → `max-w-[280px]`, mais `title={supplier.supplierName}`; 7) Médias, totais e ordenação continuam calculados sobre a lista completa.
- Arquivos: `src/components/compras/SupplierRankingPanel.tsx`, `src/components/compras/RiskHeatMap.tsx`
- Aceite: `grep -cF '{supplierData.map(' src/components/compras/SupplierRankingPanel.tsx` → 0 (hoje 1). `grep -cE '\{sortedSuppliers\.(map|filter)' src/components/compras/RiskHeatMap.tsx` → 0 (hoje 2). Em /compras a 1366 px com 30 fornecedores: 10 linhas no ranking, 10 na matriz e até 10 alertas antes do clique; "Ver todos (30)" mostra as 30. O teste riskHeatMapSemGeopolitico passa.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E002
- Status: [ ]

### E027 — Mostrar o dia certo de vencimento em Pagamentos

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O vencimento vem sem hora e é lido no horário de Londres; no Brasil ele aparece um dia antes, e o atraso e o aviso de hoje saem errados.
- Usuário percebe: O vencimento na lista bate com o do boleto e com o calendário da mesma tela.
- Evidência: `src/pages/pagamentos/Pagamentos.tsx:121`, `src/pages/pagamentos/Pagamentos.tsx:299`, `src/components/pagamentos/PagamentoMobileCard.tsx:46`, `src/components/pagamentos/PagamentoMobileCard.tsx:222`, `src/components/pagamentos/PagamentoDetailModal.tsx:315`, `src/components/pagamentos/PagamentoNotificationsWidget.tsx:66`, `src/components/pagamentos/PagamentoAdvancedKPIs.tsx:35`, `src/components/pagamentos/PagamentoFinancialDashboard.tsx:56`. 22 linhas leem a data errada em 6 arquivos; a lista mostra dia 22 e "HOJE" para vencimento no dia 23
- Mudança: 1) Exibição: `format(new Date(valor), …)` → `formatDate(valor)` de @/lib/utils em src/pages/pagamentos/Pagamentos.tsx:299, src/components/pagamentos/PagamentoMobileCard.tsx:219 e 222, src/components/pagamentos/PagamentoDetailModal.tsx:315, 334, 404 e 430; 2) Contagem de dias: `differenceInDays(new Date(valor), hoje)` → `differenceInCalendarDays(parseDateValue(valor), hoje)` em Pagamentos.tsx:121, PagamentoMobileCard.tsx:46, src/components/pagamentos/PagamentoNotificationsWidget.tsx:66 e src/components/pagamentos/PagamentoAdvancedKPIs.tsx:35, 55, 60, 65, 70, 72, 74 e 76; `parseDateValue` vem de @/lib/utils; 3) PagamentoAdvancedKPIs.tsx:42, 43 e 80 e src/components/pagamentos/PagamentoFinancialDashboard.tsx:56: `new Date(valor)` → `parseDateValue(valor)`; na 44, `differenceInDays` → `differenceInCalendarDays`; 4) Dia de hoje: `x.toISOString().split('T')[0]` → `format(x, 'yyyy-MM-dd')` em PagamentoAdvancedKPIs.tsx:25, PagamentoNotificationsWidget.tsx:25 e 53, PagamentoFinancialDashboard.tsx:72 e 75 e src/components/pagamentos/PagamentoAdvancedFilters.tsx:234, 245 e 251 (hoje, depois das 21h, vira o dia seguinte); 5) Importar `format` de date-fns/format em PagamentoAdvancedKPIs.tsx (os outros arquivos do item 4 já importam) e remover os imports que ficarem sem uso; 6) Não mexer em created_at nem em PagamentoDetailModal.tsx:165.
- Arquivos: `src/pages/pagamentos/Pagamentos.tsx`, `src/components/pagamentos/PagamentoMobileCard.tsx`, `src/components/pagamentos/PagamentoDetailModal.tsx`, `src/components/pagamentos/PagamentoNotificationsWidget.tsx`, `src/components/pagamentos/PagamentoAdvancedKPIs.tsx`, `src/components/pagamentos/PagamentoFinancialDashboard.tsx`, `src/components/pagamentos/PagamentoAdvancedFilters.tsx`
- Aceite: `g 'new Date\((((p|pagamento|c)\.)?data_(vencimento|pagamento|emissao|validade)|vencimento|venc)' src/components/pagamentos | wc -l` → 0 (hoje 20). `g 'new Date\((((p|pagamento|c)\.)?data_(vencimento|pagamento|emissao|validade)|vencimento|venc)' src/pages/pagamentos | wc -l` → 0 (hoje 2). Em /pagamentos com fuso America/Sao_Paulo, um vencimento 2026-12-23 mostra 23/12/2026 e "HOJE" em 23/12, às 10h e às 22h. O teste applyAdvancedFilters passa.
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E028 — Trocar Registrar Pagamento por Ver detalhes no celular e abrir espaço à aba Créditos

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: No celular o botão mais forte promete registrar o pagamento, mas só abre uma janela de leitura; nessa janela, a 4ª aba, Créditos, cai por cima do aviso de status.
- Usuário percebe: Ninguém acha que pagou uma conta quando só abriu os detalhes. A aba Créditos aparece no lugar certo e dá para clicar nela.
- Evidência: `src/components/pagamentos/PagamentoMobileCard.tsx:245`, `src/components/pagamentos/PagamentoMobileCard.tsx:269`, `src/components/pagamentos/PagamentoMobileCard.tsx:271`, `src/components/pagamentos/PagamentoMobileCard.tsx:278`, `src/components/pagamentos/PagamentoDetailModal.tsx:241`, `src/components/pagamentos/PagamentoDetailModal.tsx:245`, `src/pages/pagamentos/Pagamentos.tsx:245`. 1 botão enganoso por cartão em aberto (22 na lista normal); 4 abas em barra de 3 colunas
- Mudança: 1) src/components/pagamentos/PagamentoMobileCard.tsx:278 "Registrar Pagamento" → "Ver detalhes" (só texto visível, sem aria-label: os testes já usam "Ver detalhes do pagamento" para o cartão); 2) 277: ícone `CreditCard` → `Eye`, já importado; manter o import de CreditCard, usado na 119; 3) 269 `variant="default"` → `variant="outline"`; 271 → `h-10 w-full border-border bg-card text-foreground hover:bg-muted`; 4) 245 e 283: tirar a condição `!isPago &&` em volta do bloco, para o cartão pago também ter o botão: a página não passa `onView` e o toque no cartão não abre nada; o botão Aprovar continua só em "pendente"; 5) src/components/pagamentos/PagamentoDetailModal.tsx:241 `grid w-full grid-cols-3` → `flex w-full`; 242 a 245: cada TabsTrigger recebe className="flex-1 px-2", o que serve para 2, 3 ou 4 abas.
- Arquivos: `src/components/pagamentos/PagamentoMobileCard.tsx`, `src/components/pagamentos/PagamentoDetailModal.tsx`
- Aceite: `grep -c 'Registrar Pagamento' src/components/pagamentos/PagamentoMobileCard.tsx` → 0 (hoje 1). `grep -c 'grid w-full grid-cols-3' src/components/pagamentos/PagamentoDetailModal.tsx` → 0 (hoje 1). Em /pagamentos a 375 px, todo cartão, pago ou não, abre a janela pelo botão; com fornecedor que tem crédito, as 4 abas ficam na mesma linha a 1366 e 375 px. O teste PagamentoMobileCard.teclado passa.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E029 — Mostrar inteiros os botões de ação e o número da nota fiscal

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: A coluna de ações das notas pede mais largura do que existe: Manifestar fica fora da tabela, Revisar é cortado e o número da nota quebra em 3 linhas.
- Usuário percebe: A próxima ação de cada nota fica visível por inteiro, sem rolar para o lado.
- Evidência: `src/pages/documentos/DocumentosFiscais.tsx:451`, `src/pages/documentos/DocumentosFiscais.tsx:457`, `src/pages/documentos/DocumentosFiscais.tsx:458`, `src/pages/documentos/DocumentosFiscais.tsx:481`, `src/pages/documentos/DocumentosFiscais.tsx:483`, `src/pages/documentos/DocumentosFiscais.tsx:493`, `src/pages/documentos/DocumentosFiscais.tsx:504`. 1366 px: Manifestar fora da tela em todas as linhas; linha de 93 px por causa do número em 3 linhas
- Mudança: 1) src/pages/documentos/DocumentosFiscais.tsx:457: acrescentar `whitespace-nowrap`; 458 `max-w-[150px]` → `max-w-[110px]`, mais title com a chave completa; 462: acrescentar `whitespace-nowrap`; 2) 451 `<TableHead></TableHead>` → `<TableHead className="text-right">Ações</TableHead>`; 481 `gap-2` → `gap-1`; 3) 483-490: Arquivo vira só ícone: `size="icon"`, className="h-8 w-8", aria-label e title "Abrir arquivo da nota", sem o texto e sem `mr-1`; 4) Só a próxima ação fica visível: Revisar (493), senão Conciliar (499), senão Manifestar (504), com as condições de hoje; 5) Revisar: className="h-8 bg-primary px-3 text-xs normal-case tracking-normal text-primary-foreground hover:bg-primary/90"; Conciliar e Manifestar: "h-8 border-border bg-card px-3 text-xs normal-case tracking-normal text-foreground hover:bg-muted"; 6) Quando Revisar ou Conciliar está visível e a nota também pode ser manifestada, Manifestar vai para um DropdownMenu (de @/components/ui/dropdown-menu) aberto por botão `variant="ghost" size="icon"` de `h-8 w-8`, ícone MoreHorizontal e aria-label="Mais ações da nota", com o mesmo onClick e o mesmo disabled da 507; 7) O selo "Manifestada" (518-520) sai da coluna de ações e vai para a célula de status, abaixo do selo da 469, com className="mt-1 block w-fit".
- Arquivos: `src/pages/documentos/DocumentosFiscais.tsx`
- Aceite: `grep -c '<TableHead></TableHead>' src/pages/documentos/DocumentosFiscais.tsx` → 0 (hoje 1). Em /documentos-fiscais a 1366x768 px, com dados normais e com valores de 9 dígitos, a área da tabela tem scrollWidth igual a clientWidth, o número fica em 1 linha e cada linha mostra a próxima ação inteira. O teste manifestacaoFiscal passa sem alteração.
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E030 — Colocar os botões da linha de contrato lado a lado e sempre visíveis

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Editar e Ver detalhes ficam um embaixo do outro numa coluna de 80 px, invisíveis até passar o mouse, e esticam cada linha.
- Usuário percebe: Cabem mais contratos na tela, e os botões aparecem sem precisar passar o mouse.
- Evidência: `src/pages/contratos/Contratos.tsx:226`, `src/pages/contratos/Contratos.tsx:272`, `src/pages/contratos/Contratos.tsx:281`, `src/pages/contratos/Contratos.tsx:294`. linha de 113 px, com os 2 botões empilhados (y 543 e 583) a 1366 px
- Mudança: 1) src/pages/contratos/Contratos.tsx:226 `w-20 pr-8` → `w-24 pr-4`; 2) 272 `pr-8` → `pr-4`; os dois EliteButton (277-302) ficam dentro de `<div className="flex justify-end gap-1">`; 3) 281 e 294 `h-10 w-10 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity` → `h-8 w-8 text-muted-foreground hover:bg-muted hover:text-foreground`; 4) Manter os aria-label e o stopPropagation dos dois botões; o restante da linha fica com E096.
- Arquivos: `src/pages/contratos/Contratos.tsx`
- Aceite: `grep -c 'h-10 w-10 opacity-0 group-hover:opacity-100' src/pages/contratos/Contratos.tsx` → 0 (hoje 2). Em /contratos a 1366 px: os dois botões na mesma altura e visíveis sem mouse; linha com título de uma linha mede até 80 px (hoje 113).
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E031 — Encaixar selos, listas e filtros cortados no Histórico de compras

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: No histórico o número do pedido quebra sobre o nome do produto, os cartões de Produtos e Fornecedores passam da coluna e o botão Filtros sai pela direita.
- Usuário percebe: Número do pedido, preço máximo, total e o botão Filtros aparecem inteiros, sem clicar nem rolar para o lado.
- Evidência: `src/pages/historico/HistoricoSourcingTab.tsx:252`, `src/pages/historico/HistoricoProdutosTab.tsx:47`, `src/pages/historico/HistoricoFornecedoresTab.tsx:47`, `src/components/compras/SourcingHistoryConsole.tsx:336`, `src/components/compras/SourcingHistoryConsole.tsx:385`, `src/components/compras/SupplierIntelligenceConsole.tsx:109`, `src/components/compras/SupplierIntelligenceConsole.tsx:110`, `src/components/compras/SupplierIntelligenceConsole.tsx:111`. selo de 14 px com texto em 2 linhas (5 de 7 linhas); 4 de 4 cartões cortados; 3 de 3 selos de SLA em 3 linhas (1366)
- Mudança: 1) src/pages/historico/HistoricoSourcingTab.tsx:251: acrescentar `min-w-0`; 252 `text-[8px] h-3.5 px-1` → `h-5 shrink-0 whitespace-nowrap px-2 text-xs tabular-nums`; 253: acrescentar `min-w-0`; 2) src/pages/historico/HistoricoProdutosTab.tsx:47 e src/pages/historico/HistoricoFornecedoresTab.tsx:47 `h-[500px]` → `h-[500px] [&>[data-radix-scroll-area-viewport]>div]:!block` (o miolo do componente alarga com o texto e ignora o corte com reticências; não mudar o componente global); 3) Nome do item: `title={product.name}` em HistoricoProdutosTab.tsx:68 e `title={supplier.name}` em HistoricoFornecedoresTab.tsx:67; 4) src/components/compras/SourcingHistoryConsole.tsx:336 `flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6` → `flex flex-col 2xl:flex-row justify-between 2xl:items-center gap-4 mb-6` (até 1535 px a busca e o botão ficam na linha de baixo); 5) 337: acrescentar `flex-wrap`; 384 `w-full md:w-auto` → `w-full 2xl:w-auto`; 385 `relative flex-1 md:w-80` → `relative min-w-0 flex-1 2xl:w-80 2xl:flex-none`; 397: acrescentar `shrink-0`; 6) src/components/compras/SupplierIntelligenceConsole.tsx:95 `flex items-center justify-between mb-6` → `flex flex-col xl:flex-row xl:items-start justify-between gap-4 mb-6`; 108 `flex gap-2` → `flex shrink-0 flex-wrap gap-2`; 7) 109 a 111: `text-[10px]` → `whitespace-nowrap text-xs` e apagar `uppercase`; as cores ficam com E044.
- Arquivos: `src/pages/historico/HistoricoSourcingTab.tsx`, `src/pages/historico/HistoricoProdutosTab.tsx`, `src/pages/historico/HistoricoFornecedoresTab.tsx`, `src/components/compras/SourcingHistoryConsole.tsx`, `src/components/compras/SupplierIntelligenceConsole.tsx`
- Aceite: `g 'h-3\.5 px-1|ScrollArea className="h-\[500px\]"' src/pages/historico | wc -l` → 0 (hoje 3). `grep -cE 'flex-1 md:w-80|items-start md:items-center gap-4 mb-6' src/components/compras/SourcingHistoryConsole.tsx` → 0 (hoje 2). Em /historico-compras a 1366 px: na aba Sourcing o selo tem 20 px de altura e 1 linha; em Produtos, preço médio e máximo ficam dentro da coluna; no Console, o botão Filtros termina dentro do cartão; cada selo de SLA ocupa 1 linha.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E032 — Empilhar as duas tabelas do funil de compras

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Projetos e economias dividem a tela a partir de 1024 px: o título do projeto quebra em 4 linhas e a coluna Ações sai do cartão.
- Usuário percebe: A lista de projetos fica legível e com as ações à vista.
- Evidência: `src/pages/admin/SourcingPipeline.tsx:162`, `src/pages/admin/SourcingPipeline.tsx:197`, `src/pages/admin/SourcingPipeline.tsx:242`, `src/pages/admin/SourcingPipeline.tsx:265`. linha de 113 px (193 px com texto longo); 1 linha visível a 1366 px
- Mudança: 1) src/pages/admin/SourcingPipeline.tsx:162 `grid gap-6 md:grid-cols-1 lg:grid-cols-2` → `grid grid-cols-1 gap-6 2xl:grid-cols-2`; 2) 197 `text-right font-mono text-xs` → `whitespace-nowrap text-right tabular-nums`; 3) 242 `<TableHead>Saving Realizado</TableHead>` → acrescentar className="text-right"; 4) 265 `text-green-600 font-bold` → `whitespace-nowrap text-right font-semibold tabular-nums text-success`; 5) As cores do selo Validado (270) ficam com E044.
- Arquivos: `src/pages/admin/SourcingPipeline.tsx`
- Aceite: `grep -cE 'md:grid-cols-1 lg:grid-cols-2|text-green-600 font-bold' src/pages/admin/SourcingPipeline.tsx` → 0 (hoje 2). Em /admin/sourcing-pipeline a 1366 px: as tabelas ficam uma embaixo da outra, a linha de projeto mede até 80 px (hoje 113) e a coluna Ações fica inteira dentro do cartão.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E033 — Trocar as tabelas cruas da documentação por listas e parar de cortar o texto

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Os guias trazem três tabelas que aparecem como texto corrido cheio de barras, e o texto e os três atalhos laterais passam da borda e perdem o final.
- Usuário percebe: As tabelas viram listas fáceis de ler, as frases quebram dentro do cartão e os atalhos mostram o nome inteiro.
- Evidência: `src/pages/admin/DeveloperDocs.tsx:17`, `src/pages/admin/DeveloperDocs.tsx:18`, `src/pages/admin/DeveloperDocs.tsx:62`, `src/pages/admin/DeveloperDocs.tsx:113`, `src/pages/admin/DeveloperDocs.tsx:343`, `src/pages/admin/DeveloperDocs.tsx:344`, `src/pages/admin/DeveloperDocs.tsx:387`, `src/pages/admin/DeveloperDocs.tsx:395`. 3 tabelas ilegíveis (16 linhas cruas); texto cortado a 375, 1366 e 1920 px; 3 atalhos cortados
- Mudança: 1) src/pages/admin/DeveloperDocs.tsx:17-24: trocar a tabela por 6 itens de lista com os mesmos textos, no formato: - **Páginas** (\`src/pages/\`): Componentes de rota, gerenciam o estado macro da tela e compõem as seções. Idem para as outras 5 linhas; 2) 62-65: 2 itens: - \`v_compras_catalogo\` (view): catálogo de produtos para compras (PR 1.1); e - \`v_compras_precos_faixa\` (view): faixas de preço de personalização (PR 1.2); 3) 113-116: 2 itens: - \`EXTERNAL_DB_URL\`: URL do projeto PIM; e - \`EXTERNAL_DB_KEY\`: chave **secreta** \`service_role\` do PIM; 4) Manter a barra invertida antes de cada crase, porque o texto está dentro de um template string; deixar uma linha em branco antes e depois de cada lista; não instalar extensão de tabela; 5) 343: acrescentar `prose-code:before:content-none prose-code:after:content-none`, que tira as crases visíveis em volta dos trechos de código; 6) 344 `<ScrollArea className="h-[70vh] pr-4">` → `<div className="min-w-0 break-words">`, 373 → `</div>`, e remover o import da linha 6 (passa a rolar a página, sem rolagem dentro da rolagem); 7) 387, 391 e 395 `justify-start gap-3 h-11 text-sm font-medium` → `h-auto min-h-11 w-full justify-start gap-2 whitespace-normal px-3 py-2 text-left text-sm font-medium normal-case tracking-normal`.
- Arquivos: `src/pages/admin/DeveloperDocs.tsx`
- Aceite: `grep -cE '^\|' src/pages/admin/DeveloperDocs.tsx` → 0 (hoje 16). `grep -cE 'ScrollArea|gap-3 h-11 text-sm font-medium' src/pages/admin/DeveloperDocs.tsx` → 0 (hoje 6). Em /admin/docs a 1366 e 375 px: nenhuma barra vertical solta no guia, cartão do guia com scrollWidth igual a clientWidth e os 3 atalhos com o nome inteiro.
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E034 — Prender o chat de fornecedores na janela e mostrar o campo de mensagem

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: A conversa cresce além da janela de 600 px e empurra o campo de escrever para fora da tela; no celular a lista de contatos ocupa 320 dos 375 px.
- Usuário percebe: Dá para escrever e enviar a mensagem. No celular a pessoa escolhe o fornecedor, lê a conversa em tela cheia e volta à lista por um botão.
- Evidência: `src/features/layout/components/SupplierChat.tsx:271`, `src/features/layout/components/SupplierChat.tsx:273`, `src/features/layout/components/SupplierChat.tsx:275`, `src/features/layout/components/SupplierChat.tsx:325`, `src/components/ui/dialog.tsx:47`. Em 1366×768 a janela vai de y 84 a 684 e o campo de mensagem está em y 4.494. Em 375×812: campo em y 4.593, lista com 320 px e conversa com 86.
- Mudança: 1) src/features/layout/components/SupplierChat.tsx:271: `max-w-4xl h-[min(600px,85vh)] p-0 gap-0` → `max-w-4xl h-[min(600px,85vh)] grid-rows-[minmax(0,1fr)] overflow-hidden p-0 gap-0 max-md:h-dvh max-md:max-w-none max-md:rounded-none`. A janela é um grid com linha automática (src/components/ui/dialog.tsx:47), por isso o `h-full` de dentro seguia o conteúdo; não mexer no dialog.tsx, que fica com E072. 2) 273 `flex h-full` → `flex h-full min-h-0 min-w-0`. 3) 275 `w-80 border-r flex flex-col` → `cn("min-h-0 w-full flex-col md:flex md:w-80 md:shrink-0 md:border-r", selectedContact ? "hidden" : "flex")`. 4) 325 `flex-1 flex flex-col` → `cn("min-h-0 min-w-0 flex-1 flex-col md:flex", selectedContact ? "flex" : "hidden")`. 5) Dentro da 325, antes de `<ChatArea>`, quando há contato: `<Button variant="ghost" className="h-11 justify-start self-start md:hidden" onClick={() => setSelectedContact(null)}><ChevronLeft className="h-4 w-4" />Contatos</Button>`; importar ChevronLeft de lucide-react. Envio, presença e o evento `chat:open-fornecedor` não mudam.
- Arquivos: `src/features/layout/components/SupplierChat.tsx`
- Aceite: `grep -c "w-80 border-r flex flex-col" src/features/layout/components/SupplierChat.tsx` → 0 (hoje 1). Em 1366×768, com o primeiro contato aberto, o campo de mensagem termina dentro da janela (y ≤ 684) e lista e conversa rolam cada uma por dentro. Em 375×812, lista ou conversa ocupa 375 px, uma por vez, e "Contatos" volta à lista.
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E035 — Corrigir as duas janelas de busca, que cortam as categorias e o próprio campo

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: Na busca de dados o conteúdo é mais largo que a janela e o excesso é cortado; na paleta de páginas o campo usa um terço da largura e corta a própria dica.
- Usuário percebe: A pessoa vê todas as categorias e ações da busca e lê a dica do campo inteira.
- Evidência: `src/features/layout/components/AdvancedSearch.tsx:223`, `src/features/layout/components/AdvancedSearch.tsx:226`, `src/features/layout/components/AdvancedSearch.tsx:233`, `src/features/layout/components/CommandPalette.tsx:256`, `src/features/layout/components/CommandPalette.tsx:257`, `src/components/ui/command.tsx:43`. Em 1366 a busca tem janela de 672 px e conteúdo de 869: 197 px cortados, com "Contratos" inteiro fora. Na paleta, campo de 177 px numa janela de 512 e duas figuras no início.
- Mudança: 1) src/features/layout/components/AdvancedSearch.tsx (só a janela; o botão do cabeçalho fica com E003): 223 `max-w-2xl p-0 gap-0 overflow-hidden` → `max-w-2xl grid-cols-[minmax(0,1fr)] p-0 gap-0 overflow-hidden`; 226 `p-4 border-b border-border` → `p-4 pr-12 border-b border-border` (o X deixa de cobrir o campo); 233 `mt-3 flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1` → `mt-3 flex flex-wrap items-center gap-2`. 2) src/features/layout/components/CommandPalette.tsx: 256 `flex items-center border-b px-3 gap-2` → `flex items-center border-b pr-12 gap-2 [&_[cmdk-input-wrapper]]:min-w-0 [&_[cmdk-input-wrapper]]:flex-1 [&_[cmdk-input-wrapper]]:border-b-0`; apagar o ícone Zap da 257 e o import da 42, porque o campo já traz a lupa; 264 `text-[10px]` → `text-xs`. Atalhos, ordem dos resultados e histórico não mudam. Não editar src/components/ui/command.tsx, usado por outras listas.
- Arquivos: `src/features/layout/components/AdvancedSearch.tsx`, `src/features/layout/components/CommandPalette.tsx`
- Aceite: `grep -c "Zap" src/features/layout/components/CommandPalette.tsx` → 0 (hoje 2); `grep -c "overflow-x-auto scrollbar-hide" src/features/layout/components/AdvancedSearch.tsx` → 0 (hoje 1). Em /pedidos 1366×768: com Ctrl+Shift+K nenhum botão passa da borda direita da janela (1.019 px; hoje até 1.209); com Ctrl+K o campo mede ao menos 380 px (hoje 177) e a dica aparece inteira.
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E036 — Tornar a tela de login legível no tema claro

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O login usa branco fixo nos textos, mas o fundo clareia com o tema; como o tema inicial segue o do computador, títulos e botões saem brancos sobre quase branco.
- Usuário percebe: Quem usa o computador no modo claro lê o título e enxerga os botões Google e Passkey.
- Evidência: `src/pages/auth/Auth.tsx:257`, `src/pages/auth/Auth.tsx:280`, `src/pages/auth/Auth.tsx:289`, `src/pages/auth/Auth.tsx:352`, `src/pages/auth/Auth.tsx:395`, `src/pages/auth/AuthBranding.tsx:17`, `src/pages/auth/AuthBranding.tsx:40`, `src/pages/auth/MfaDesafio.tsx:91`. 7 textos praticamente invisíveis em /auth no tema claro: PROMO, "Gerencie suas compras com", "Gestão Completa", "Análises em Tempo Real", "Bem-vindo de volta", Google e Passkey.
- Mudança: 1) src/pages/auth/Auth.tsx: 257 `bg-[#05020a] text-white` → `bg-background text-foreground`; 547 `bg-gradient-to-br from-zinc-950 via-zinc-900 to-violet-950` → `bg-background`. 2) Nos títulos (Auth 275, 280 e 557; src/pages/auth/AuthBranding.tsx 17, 30 e 40; src/pages/auth/MfaDesafio.tsx 91): `text-white` e `text-zinc-100` → `text-foreground`. 3) Nos três: `text-zinc-300` a `-700` → `text-muted-foreground`; `hover:text-zinc-400` e `hover:text-white` → `hover:text-foreground`. 4) Auth 289 e 549 `bg-white/[0.03] border border-white/10` → `bg-card border border-border`; 383 `border-white/5` → `border-border`. 5) Auth 352 `text-violet-300 hover:text-violet-200` → `text-primary hover:underline`; 360, 318 e 320 → `text-foreground`; 434, 564, Branding 13 e 31 `text-violet-*` → `text-primary`. 6) Auth 395 e 418: cores → `bg-card border-input text-foreground hover:bg-muted`; Mfa 116 `bg-card border-input text-foreground`; 140 `hover:bg-muted`. 7) Branding 12 `border-white/5 bg-white/[0.02] hover:bg-white/[0.05]` → `border-border bg-card hover:bg-muted`; 42 `from-violet-400 to-fuchsia-400` → `from-violet-600 to-fuchsia-600 dark:from-violet-400 dark:to-fuchsia-400`. Manter `text-white` sobre o gradiente da marca (logo e botão principal).
- Arquivos: `src/pages/auth/Auth.tsx`, `src/pages/auth/AuthBranding.tsx`, `src/pages/auth/MfaDesafio.tsx`
- Aceite: `cat src/pages/auth/AuthBranding.tsx src/pages/auth/MfaDesafio.tsx | grep -cE 'text-zinc-|white/'` → 0 (hoje 10); `grep -cE '#05020a|-zinc-|text-violet-|white/' src/pages/auth/Auth.tsx` → 0 (hoje 22). Em /auth e /auth/nova-senha, 375 e 1366, nos dois temas, todo texto tem contraste de 4,5:1 (3:1 nos títulos de 24 px ou mais).
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E037 — Dar ao módulo de Tarefas os tamanhos e as cores que faltam no sistema

- Onda: 1 Quebras de design
- Tipo: Correção
- Problema: O módulo de Tarefas pede tamanhos e cores que não existem aqui; o navegador ignora, o título encolhe, o apoio dos cartões cresce e a aba escolhida perde o destaque.
- Usuário percebe: Fica claro em qual visão se está (Lista, Quadro, Agenda), o título aparece como título e os textos dos cartões deixam de ser cortados.
- Evidência: `src/vendor/promo-tarefas/components/tasks/shared/ModeSwitcher.tsx:56`, `src/vendor/promo-tarefas/components/tasks/shared/ModeSwitcher.tsx:59`, `src/vendor/promo-tarefas/components/tasks/shared/TasksKpiStrip.tsx:63`, `src/vendor/promo-tarefas/components/tasks/shared/TasksKpiStrip.tsx:66`, `src/vendor/promo-tarefas/components/tasks/shared/TasksKpiStrip.tsx:263`, `src/vendor/promo-tarefas/components/tasks/shared/QuickAdd.tsx:306`, `src/vendor/promo-tarefas/components/tasks/shared/QuickAdd.tsx:362`, `src/vendor/promo-tarefas/hospedeiro/PageHeader.tsx:25`. Sem definição: text-2xs e text-3xs (57 usos), text-page-title (1), chip-btn e chip-active, kpi-yellow e kpi-*-fg. Em 1366 o título sai com 16 px e o apoio dos cartões com 16, contra rótulo de 13.
- Mudança: Não editar src/vendor/promo-tarefas: `.promo-tarefas.lock` trava a cópia. 1) tailwind.config.ts, em `theme.extend`: `fontSize: { "2xs": ["0.75rem","1rem"], "3xs": ["0.75rem","1rem"], "page-title": ["1.5rem","2rem"] }` (12/16 e 24/32 px; em rem, para o controle de tamanho da letra da acessibilidade continuar valendo); E038 acrescenta os demais nomes ao mesmo objeto. 2) src/lib/utils.ts: `twMerge` → `const twMerge = extendTailwindMerge({ extend: { classGroups: { "font-size": [{ text: ["page-title"] }] } } })`; sem isso `cn` apaga `text-page-title` ao lado de `text-foreground`. 3) tailwind.config.ts, cores: `fg: "hsl(0 0% 0%)"` em kpi-blue, kpi-green e kpi-purple; criar `"kpi-yellow": { DEFAULT: "hsl(var(--warning))", fg: "hsl(0 0% 0%)" }`. Preto dá de 3,9:1 a 12:1 sobre esses fundos nos dois temas; branco reprova no verde e no amarelo. 4) src/styles/components.css: `[data-testid="tasks-mode"] { isolation: isolate; }` (o destaque da aba usa `-z-10` e some atrás do fundo); `.chip-btn { @apply inline-flex h-8 items-center gap-1 rounded-full border border-border bg-card px-3 text-xs text-muted-foreground hover:text-foreground; }`; `.chip-active { @apply inline-flex h-8 items-center gap-1 rounded-full border border-primary bg-primary/10 px-3 text-xs text-foreground; }`.
- Arquivos: tailwind.config.ts, `src/lib/utils.ts`, `src/styles/components.css`
- Aceite: `cat tailwind.config.ts src/styles/components.css | grep -cE '"(2xs|3xs|page-title)":|"kpi-yellow":|^ *\.chip-(btn|active) '` → 6 (hoje 0); `node scripts/check-promo-tarefas.mjs` sai com 0. Em /tarefas 1366, nos dois temas: a aba ativa tem fundo roxo visível, o h1 mede 24 px e os subtítulos dos cartões 12 px (hoje 16 e 16).
- Impacto: A · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

---

## Onda 2 · Fundação

### E038 — Criar os 8 tamanhos de texto oficiais e ensinar o sistema a reconhecê-los

- Onda: 2 Fundação
- Tipo: Padronização
- Problema: Não existe escala de texto: a configuração só declara a fonte, e cada tela escolhe tamanho, peso e altura de linha.
- Usuário percebe: Títulos e textos do mesmo tipo têm tamanhos diferentes de uma tela para outra. Esta etapa prepara a régua; a tela ainda não muda.
- Evidência: `tailwind.config.ts:24`, `src/lib/utils.ts:2`, `src/lib/utils.ts:7`, `src/styles/base.css:44`, `src/styles/tokens.css:13`. 19 tamanhos de texto em uso; 0 papéis declarados NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) `tailwind.config.ts`, bloco `fontSize` de `theme.extend` (criado em E037): acrescentar, no formato [tamanho, { lineHeight, fontWeight, letterSpacing }] e sempre em rem (o controle de tamanho da letra em `AdvancedAccessibility.tsx:66` muda o `font-size` da raiz e não alcança px), `caption` 0.75rem/1rem 400; `body` 0.875rem/1.25rem 400; `body-lg` 1rem/1.5rem 400; `card-title` 1rem/1.5rem 600 0em; `section` 1.125rem/1.5rem 600 -0.01em; `metric` 1.5rem/2rem 700 -0.01em; `display` 2.25rem/2.5rem 700 -0.02em. A chave `page-title`, criada em E037, é substituída (não repetida) por 1.5rem/2rem 700 -0.02em; `2xs` e `3xs` ficam. 2) `src/lib/utils.ts`: o import de `extendTailwindMerge` e o `const twMerge` já existem (E037); trocar o `const` inteiro por `const twMerge = extendTailwindMerge({ extend: { classGroups: { 'font-size': [{ text: ['2xs','3xs','caption','body','body-lg','card-title','section','page-title','metric','display'] }] } } })`; sem isso `cn` confunde `text-caption` com cor e apaga a classe. 3) `src/styles/base.css:44`: `@apply tracking-tight;` (como E001 deixou) → `letter-spacing: -0.025em;`, sem `font-weight` (mesmo visual: o título sem peso próprio continua herdando o peso; com `@apply`, um `h1` com `text-page-title` ficaria preso no espaçamento -0.025em). 4) Acrescentar em `src/lib/__tests__/utils.test.ts` os dois casos do aceite. Nenhuma tela muda aqui.
- Arquivos: tailwind.config.ts, `src/lib/utils.ts`, `src/styles/base.css`, `src/lib/__tests__/utils.test.ts`
- Aceite: `npx vitest run src/lib/__tests__/utils.test.ts` passa com os casos novos: `cn('text-caption','text-muted-foreground')` devolve as duas classes (hoje só a segunda) e `cn('text-sm','text-caption')` devolve só `text-caption`. Num `h1` com `text-page-title`, o navegador calcula 24px, 32px de linha e peso 700.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E001, E037
- Status: [ ]

### E039 — Criar uma cor de texto legível para marca, sucesso, alerta, erro e informação

- Onda: 2 Fundação
- Tipo: Correção
- Problema: A mesma cor serve de fundo e de texto; como texto, verde, amarelo e azul não têm contraste no tema claro.
- Usuário percebe: No tema claro, avisos em amarelo, verde ou azul são difíceis de ler sobre o branco. Passam a ter um tom mais escuro, da mesma cor.
- Evidência: `src/styles/tokens.css:50`, `src/styles/tokens.css:53`, `src/styles/tokens.css:56`, `tailwind.config.ts:56`, `src/pages/devolucoes/Devolucoes.tsx:214`, `src/components/compras/scorecard/supplierScorecardData.ts:152`, `src/pages/acompanhamento/AcompanhamentoHelpers.ts:103`. contraste no claro sobre o fundo: sucesso 2,14; alerta 1,99; informação 2,66; erro 3,52 (mínimo 4,5); 1.243 linhas NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) `src/styles/tokens.css`, claro / escuro: `--primary-text` `262 83% 58%` / `265 90% 70%`; `--success-text` `142 71% 28%` / `152 68% 46%`; `--warning-text` `38 92% 30%` / `42 96% 56%`; `--destructive-text` `0 84% 43%` / `0 75% 64%`; `--info-text` `199 89% 33%` / `195 95% 52%`. 2) `tailwind.config.ts`: em `primary`, `success`, `warning`, `destructive` e `info`, acrescentar a chave `text: "hsl(var(--primary-text))"` (e as equivalentes), que gera `text-primary-text`. 3) Trocar `text-primary`, `text-success`, `text-warning`, `text-destructive`, `text-info` pela versão `-text`, também com `hover:` e `dark:`; sufixo de opacidade (`/70`, `/80`) sai. `text-kpi-success`, `-warning`, `-danger` → `text-success-text`, `text-warning-text`, `text-destructive-text`. Não mexer em `bg-*`, `border-*` nem `*-foreground`. 4) Atualizar os textos esperados nos testes `pendingApprovalsData.test.ts`, `bulkOperationsTypes.test.ts`, `supplierScorecardData.test.ts` (na linha 82, `color.replace('text-', 'bg-')` → `color.replace('text-', 'bg-').replace(/-text$/, '')`), `slaAnalysisData.test.ts` e o seletor `button.text-destructive` de `src/pages/configuracoes/__tests__/centroCustoExtratoExclusao.test.tsx:117,128`.
- Arquivos: `src/styles/tokens.css`, tailwind.config.ts, `src/components`, `src/features`, `src/pages`, `src/hooks`, `src/components/compras/pending-approvals/__tests__/pendingApprovalsData.test.ts`, `src/components/compras/bulk-operations/__tests__/bulkOperationsTypes.test.ts`, `src/components/compras/scorecard/__tests__/supplierScorecardData.test.ts`, `src/components/compras/sla-analysis/__tests__/slaAnalysisData.test.ts`, `src/pages/configuracoes/__tests__/centroCustoExtratoExclusao.test.tsx`, arquivos do comando do aceite
- Aceite: `g 'text-(kpi-(success|danger|warning)|primary|success|warning|info|destructive)([^-]|$)' | wc -l` → 0 (hoje 1243). Contraste WCAG calculado dos 5 tokens `-text` sobre `--background`, `--card` e `--muted`: ≥ 4,5 nos dois temas.
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E040 — Corrigir o contraste do botão primário, do excluir, do texto de apoio e do contorno

- Onda: 2 Fundação
- Tipo: Correção
- Problema: Botão primário no escuro, botão de excluir, texto de apoio e contorno de campo ficam abaixo do contraste mínimo.
- Usuário percebe: O contorno dos campos quase não aparece e o texto de alguns botões cansa a vista. Tudo fica mais nítido, sem mudar a cor da marca.
- Evidência: `src/styles/tokens.css:47`, `src/styles/tokens.css:51`, `src/styles/tokens.css:61`, `src/styles/tokens.css:142`, `src/styles/tokens.css:150`, `src/styles/tokens.css:155`, `src/styles/tokens.css:168`, `src/components/ui/switch.tsx:12`. 8 pares de texto abaixo de 4,5; contorno de campo entre 1,11 e 1,24 (mínimo 3) NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: Só `src/styles/tokens.css`; o matiz não muda. Claro: 1) `--destructive` `0 84% 60%` → `0 84% 50%`; 2) `--success-foreground` e `--info-foreground` brancos → `224 71% 4%`; 3) `--input` `220 13% 91%` → `220 10% 57%`. Escuro: 4) `--primary` `265 90% 66%` → `265 90% 63%`; 5) `--muted-foreground` `218 15% 55%` → `218 15% 58%`; 6) `--destructive` `0 75% 58%` → `0 75% 53%`; 7) `--success-foreground` e `--info-foreground` → `224 71% 4%`; 8) `--input` `228 20% 14%` → `228 14% 43%`. `--border` não muda: é linha de bloco, não contorno de controle. Texto dentro de botão ou selo verde e azul passa a escuro: é o esperado.
- Arquivos: `src/styles/tokens.css`
- Aceite: Contraste WCAG calculado a partir de `tokens.css`, nos dois temas: `--primary`, `--destructive`, `--success` e `--info` com o respectivo `-foreground` ≥ 4,5; `--muted-foreground` sobre `--background`, `--card` e `--muted` ≥ 4,5; `--input` sobre `--background` e `--card` ≥ 3 (hoje 12 pares reprovados).
- Impacto: A · Esforço: P · Risco: B
- Depende de: E039
- Status: [ ]

### E041 — Trocar texto branco, preto e cinza fixos pelas cores de texto do tema

- Onda: 2 Fundação
- Tipo: Correção
- Problema: Branco e cinza escritos direto na tela não acompanham o tema: no claro o texto some.
- Usuário percebe: No tema claro, títulos e números brancos desaparecem no fundo branco. Passam a ser escuros no claro e claros no escuro.
- Evidência: `src/components/ui/card.tsx:22`, `src/components/ui/card.tsx:29`, `src/pages/pedidos/Pedidos.tsx:451`, `src/pages/cotacao/Cotacao.tsx:453`, `src/pages/pedidos/PedidoDetailsDialog.tsx:795`, `src/components/compras/executive/ExecutiveChartsRow.tsx:38`, `src/pages/NotFound.tsx:33`. 696 linhas; texto branco no claro tem contraste 1,07 NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) `text-white`, `text-zinc-100`, `-200` → `text-foreground`; `text-zinc-300` a `-800`, `text-white/40` a `/70`, `placeholder:text-zinc-*` e `text-muted-foreground/NN` → `text-muted-foreground`. 2) Texto sobre cor cheia usa o par do fundo: roxo ou gradiente roxo → `text-primary-foreground`; vermelho → `text-destructive-foreground`; verde → `text-success-foreground`; amarelo ou laranja → `text-warning-foreground`; azul → `text-info-foreground`. 3) `bg-white text-black` (`src/components/ui/button.tsx:12`, `PriceComparator.tsx:516`, `StrategicQuoteTable.tsx:187`, `Legal.tsx:92`, `NotFound.tsx:47`) → `bg-primary text-primary-foreground`. 4) Fundo escuro opaco sai junto, para o texto não ficar escuro no escuro: `bg-[#…]` em Select, Popover, Dropdown, Tooltip, Dialog e Sheet → apagar (a base já tem cor); em caixa solta → `bg-popover`; no rodapé fixo de `NovaSolicitacaoModal.tsx`, criado em E010 → `bg-background`, a cor da janela; em `src/features/layout/components/MainLayout.tsx:128` e `NotFound.tsx:16` → `bg-background`; `border-[#0a0a0f]` → `border-background`; `Legal.tsx:97` `bg-zinc-950` → `bg-background`. 5) `NotFound.tsx:33`: tirar `bg-clip-text text-transparent` e o gradiente branco → `text-foreground`. `src/pages/auth` fica com E036.
- Arquivos: `src/components/ui/button.tsx`, `src/components/ui/card.tsx`, `src/styles/components.css`, `src/components`, `src/features`, `src/pages`, `src/hooks`, `src/services`, arquivos do comando do aceite
- Aceite: `g '(text|placeholder)-(white|black|zinc-[0-9]|gray-[0-9]|slate-[0-9])' | grep -v 'src/pages/auth/' | wc -l` → 0 (hoje 696); `g '(bg|border)-\[#' | grep -v 'src/pages/auth/' | wc -l` → 0 (hoje 44); `g 'text-muted-foreground/[0-9]' | wc -l` → 0 (hoje 40).
- Impacto: A · Esforço: G · Risco: M
- Depende de: E039, E040
- Status: [ ]

### E042 — Trocar fundos e bordas brancos ou pretos transparentes pelas cores do tema

- Onda: 2 Fundação
- Tipo: Correção
- Problema: Blocos usam branco ou preto com transparência, que no tema claro viram cinza sujo ou desaparecem.
- Usuário percebe: No tema claro, cartões e campos se misturam com o fundo da página. Passam a ter fundo e borda visíveis nos dois temas.
- Evidência: `src/components/ui/card.tsx:6`, `src/components/ui/button.tsx:14`, `src/components/ui/input.tsx:11`, `src/features/layout/components/MainLayout.tsx:140`, `src/pages/pedidos/Pedidos.tsx:319`, `src/pages/pedidos/PedidoDetailsDialog.tsx:476`, `src/components/compras/BulkPlanningConsole.tsx:256`. 463 linhas; 36 fundos diferentes só em cartões NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Bloco direto na página: `bg-white/[…]`, `bg-white/5`, `bg-black/20` a `/60`, `bg-zinc-900`, `bg-zinc-950` → `bg-card`. 2) Bloco dentro de Card, janela ou cabeçalho de tabela → `bg-muted`; `hover:bg-white/*` → `hover:bg-muted`. 3) Campo, seletor e área de texto → `bg-background`. 4) `border-white/*` e `border-zinc-*` → `border-border` em bloco e `border-input` em botão e campo; com `hover:`, apagar. 5) `divide-white/5` → `divide-border` (`BulkPlanningConsole.tsx:256`, `Cotacao.tsx:968`); `ring-white/20` → `ring-border` (`RiskHeatMap.tsx:236`). 6) Trilho de barra e estado desligado (`bg-zinc-600` a `-800`, `bg-gray-300` a `-500`) → `bg-muted`; pontinho de situação cinza → `bg-muted-foreground`; pontinho branco sobre cor → `bg-current`. 7) Cabeçalho fixo (`src/features/layout/components/MainLayout.tsx:140`) já está em `bg-background/90` desde E022: não mudar. 8) Véu de janela (linhas com `fixed inset-0`) fica. 9) `src/types/__tests__/legacyTypes.test.ts:112`: esperar `muted` no lugar de `gray`. `src/pages/auth` fica com E036.
- Arquivos: `src/components/ui/card.tsx`, `src/components/ui/button.tsx`, `src/components/ui/input.tsx`, `src/features/layout/components/MainLayout.tsx`, `src/components`, `src/pages`, `src/types/legacyTypes.ts`, `src/types/__tests__/legacyTypes.test.ts`, arquivos do comando do aceite
- Aceite: `g '(bg|border)-(white|black|zinc-[0-9]|gray-[0-9]|slate-[0-9])' | grep -v 'src/pages/auth/' | grep -v 'fixed inset-0' | wc -l` → 0 (hoje 463); `g '(divide|ring)-(white|zinc)' | grep -v 'src/pages/auth/' | wc -l` → 0 (hoje 4).
- Impacto: A · Esforço: G · Risco: M
- Depende de: E041
- Status: [ ]

### E043 — Usar um roxo só: trocar violeta, púrpura, fúcsia e índigo pela cor da marca

- Onda: 2 Fundação
- Tipo: Padronização
- Problema: A cor da marca aparece em quatro famílias de roxo escritas à mão, diferentes da cor primária do tema.
- Usuário percebe: Botões e detalhes roxos têm tons e degradês diferentes em cada tela. Passam a usar o mesmo roxo da marca.
- Evidência: `src/components/ui/button.tsx:15`, `src/components/ui/button.tsx:17`, `src/components/ui/input.tsx:11`, `src/components/navigation/ModernBreadcrumbs.tsx:65`, `src/pages/pedidos/Pedidos.tsx:308`, `src/components/compras/RankingCotacoes.tsx:524`, `src/components/compras/SolicitacaoKanban.tsx:131`, `src/styles/components.css:8`. 381 linhas em 4 famílias de roxo NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Fundo cheio `bg-violet-500` a `-700` → `bg-primary` com `text-primary-foreground` e `hover:bg-primary/90`. 2) Fundo suave (`/5` a `/20`) → `bg-primary/10`; borda → `border-primary/20`; anel → `ring-ring`; texto e ícone → `text-primary-text`. Vale para `violet`, `purple`, `fuchsia` e `indigo`. 3) Botão com `bg-gradient-to-r from-violet-600 to-fuchsia-600` → `bg-primary text-primary-foreground hover:bg-primary/90`, sem `from-*`, `to-*`. 4) Degradê decorativo de bloco → apagar e deixar `bg-card`. 5) Sombra colorida (`shadow-violet-*` e as outras) → apagar. 6) `src/components/compras/SolicitacaoKanban.tsx:131`: apagar o `style` com `var(--violet-500)`, que não existe, e usar `bg-primary`. 7) `src/styles/components.css:8-14`: barra de carregamento → `background: hsl(var(--primary)) !important`, sem sombra. 8) Testes que esperam `purple` → `primary`: `src/components/ui/__tests__/enhanced-search-helpers.test.ts:81`, `src/components/compras/bulk-operations/__tests__/bulkOperationsTypes.test.ts:69`, `src/features/auth/types/__tests__/authRoles.test.ts:86`, `src/pages/fornecedores/__tests__/fornecedorHelpers.test.ts:183`. Ficam o degradê do logotipo (`AppSidebar.tsx:405`), o login e `EliteBackground.tsx`.
- Arquivos: `src/components`, `src/features`, `src/pages`, `src/hooks`, `src/services`, `src/styles/components.css`, `src/components/ui/__tests__/enhanced-search-helpers.test.ts`, `src/components/compras/bulk-operations/__tests__/bulkOperationsTypes.test.ts`, `src/features/auth/types/__tests__/authRoles.test.ts`, `src/pages/fornecedores/__tests__/fornecedorHelpers.test.ts`, arquivos do comando do aceite
- Aceite: `g '(violet|purple|fuchsia|indigo)-[0-9]' | grep -vE 'src/pages/auth/|EliteBackground|from-violet-500 to-fuchsia-600' | wc -l` → 0 (hoje 381).
- Impacto: M · Esforço: G · Risco: B
- Depende de: E039, E040
- Status: [ ]

### E044 — Reduzir as 13 cores de situação às 4 oficiais: sucesso, alerta, erro e informação

- Onda: 2 Fundação
- Tipo: Padronização
- Problema: O mesmo estado usa cores diferentes conforme a tela, porque cada uma escolhe um tom da paleta crua.
- Usuário percebe: Um "atrasado" é rosa numa tela, vermelho em outra e laranja em outra. Cada significado passa a ter sempre a mesma cor.
- Evidência: `src/pages/pedidos/pedidosHelpers.ts:27`, `src/components/compras/SolicitacaoKanban.tsx:53`, `src/pages/fornecedores/statusFornecedor.ts:30`, `src/pages/admin/HealthDashboard.tsx:114`, `src/components/compras/UrgentItemsList.tsx:168`, `src/hooks/useBulkOperations.ts:74`, `src/services/auditService.ts:187`, `src/components/compras/EnhancedKpiCard.tsx:104`. 808 linhas com 13 famílias de cor para 4 significados NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) `emerald`, `green`, `lime`, `teal` → `success`; `amber`, `yellow`, `orange` → `warning`; `red`, `rose`, `pink` → `destructive`; `blue`, `sky`, `cyan` → `info`. 2) Texto e ícone → versão `-text` (`text-success-text`); fundo suave → `/10` (com `/20` o texto perde contraste); borda → `/20`; fundo cheio → sem opacidade, com texto `-foreground`; pontinho e barra → `bg-success` etc. 3) Classe `dark:` da mesma cor → apagar: o token já muda com o tema. Degradê → cor única. 4) `src/components/compras/EnhancedKpiCard.tsx:104` decide a cor lendo o nome da classe: `includes('emerald')` → `includes('success')` e `includes('rose')` → `includes('destructive')`. 5) Atualizar os nomes de cor esperados em `src/types/__tests__/legacyTypes.test.ts:100-116`, `src/components/compras/enhanced-kpi/__tests__/colorClasses.test.ts:80-102`, `src/features/auth/types/__tests__/authRoles.test.ts:94-110`, `src/pages/pedidos/__tests__/pedidosHelpers.test.ts:34`, `src/pages/pedidos/__tests__/previsaoProducaoTela.test.tsx:163`, `src/pages/catalogo-produtos/__tests__/catalogoEspelhoGifts.test.tsx:90,99`, `src/pages/fornecedores/__tests__/fornecedorHelpers.test.ts:189` e `src/pages/acompanhamento/__tests__/AcompanhamentoHelpers.test.ts:78`. Roxo de situação fica com E043; o componente único de situação fica com E068.
- Arquivos: `src/components`, `src/features`, `src/pages`, `src/hooks`, `src/services`, `src/types/legacyTypes.ts`, `src/types/__tests__/legacyTypes.test.ts`, `src/components/compras/enhanced-kpi/__tests__/colorClasses.test.ts`, `src/features/auth/types/__tests__/authRoles.test.ts`, `src/pages/pedidos/__tests__/pedidosHelpers.test.ts`, `src/pages/pedidos/__tests__/previsaoProducaoTela.test.tsx`, `src/pages/catalogo-produtos/__tests__/catalogoEspelhoGifts.test.tsx`, `src/pages/fornecedores/__tests__/fornecedorHelpers.test.ts`, `src/pages/acompanhamento/__tests__/AcompanhamentoHelpers.test.ts`, arquivos do comando do aceite
- Aceite: `g '(emerald|green|lime|teal|amber|yellow|orange|red|rose|pink|blue|sky|cyan)-[0-9]{2,3}' | wc -l` → 0 (hoje 808); `npx vitest run` sem falha nova.
- Impacto: A · Esforço: G · Risco: M
- Depende de: E039, E040
- Status: [ ]

### E045 — Fazer linhas, barras, eixos e dicas dos gráficos seguirem as cores do tema

- Onda: 2 Fundação
- Tipo: Correção
- Problema: Linhas, barras e eixos dos gráficos usam cor fixa em código, pensada só para o tema escuro.
- Usuário percebe: No tema claro, a grade do gráfico some e a caixinha de valor aparece preta. As cores passam a acompanhar o tema.
- Evidência: `src/components/compras/executive/ExecutiveChartsRow.tsx:113`, `src/components/compras/executive/ExecutiveChartsRow.tsx:121`, `src/components/compras/TrendAnalysisCharts.tsx:46`, `src/components/compras/TrendAnalysisCharts.tsx:67`, `src/components/compras/SpendAnalytics.tsx:22`, `src/pages/relatorios/RelatoriosCharts.tsx:37`, `src/features/aprovacoes/components/ApprovalCharts.tsx:58`, `src/pages/aprovacoes/aprovacoesData.ts:24`. 67 linhas com cor em código nos gráficos, mais 32 de grade, eixo e cursor NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Série em `stroke`, `fill` e `stopColor`: 1ª série → `hsl(var(--chart-1))`, 2ª → `--chart-2`, e assim até `--chart-5`. 2) Série com significado: verde → `hsl(var(--success))`, âmbar → `hsl(var(--warning))`, vermelho ou rosa → `hsl(var(--destructive))`; série de comparação cinza → `hsl(var(--muted-foreground))`. 3) Listas `COLORS` e `PIE_COLORS`: `--chart-1` a `--chart-5`, 6ª `--destructive`, 7ª `--muted-foreground`. 4) Grade: `rgba(255,255,255,…)`, `#e2e8f0` e `stroke-white/5` → `hsl(var(--border))`; texto de eixo: `#888`, `#64748b`, `#71717a` e `fill-zinc-500` → `hsl(var(--muted-foreground))`; cursor → `hsl(var(--muted))`. 5) `contentStyle` da dica → `backgroundColor: 'hsl(var(--popover))'`, `border: '1px solid hsl(var(--border))'`, `borderRadius: '12px'`, `color: 'hsl(var(--popover-foreground))'`. 6) Mesma troca fora dos gráficos: `aprovacoesData.ts:24-27`, `EnhancedKpiCard.tsx:104`, `ExecutiveMetricCard.tsx:82`. 7) `HealthDashboard.tsx:104-107`: CRITICAL `--destructive`, HIGH `--warning`, MEDIUM `--chart-4`, LOW `--info`. Tamanho da letra fica com E056.
- Arquivos: `src/components/compras/executive/ExecutiveChartsRow.tsx`, `src/components/compras/TrendAnalysisCharts.tsx`, `src/components/compras/SourcingHistoryConsole.tsx`, `src/components/compras/SupplierAlertsPanel.tsx`, `src/features/aprovacoes/components/ApprovalCharts.tsx`, `src/pages/relatorios/RelatoriosCharts.tsx`, `src/pages/aprovacoes/aprovacoesData.ts`, arquivos do comando do aceite
- Aceite: `grep -rlE 'ResponsiveContainer' src --include=*.tsx --exclude-dir=vendor --exclude-dir=__tests__ | xargs grep -nE '#[0-9a-fA-F]{6}' | wc -l` → 0 (hoje 67); `g '(stroke|fill)(=|: ?)["'"'"'](rgba|#[0-9a-fA-F]{3}["'"'"'])|stroke-white|fill-zinc' | wc -l` → 0 (hoje 32).
- Impacto: M · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E046 — Reduzir os 20 tipos de canto arredondado a 4

- Onda: 2 Fundação
- Tipo: Padronização
- Problema: Cantos vão de 2 a 40 px; botão, campo e cartão da mesma linha têm curvas diferentes.
- Usuário percebe: Um cartão parece uma cápsula e o do lado é quase reto. Cartões, botões e itens passam a ter cada um a sua curva fixa.
- Evidência: `src/components/ui/card.tsx:6`, `src/components/compras/IAAdvisor.tsx:21`, `src/pages/auth/Auth.tsx:289`, `src/pages/cotacao/Cotacao.tsx:534`, `src/components/ui/input.tsx:11`, `src/components/ui/drawer.tsx:34`, `src/components/ui/checkbox.tsx:14`. 20 valores em uso; 345 linhas fora da escala e 82 com `rounded` puro NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Cartão, painel, janela, menu ou lista suspensa aberta (DropdownMenuContent, SelectContent, PopoverContent) e caixa de estado vazio com `rounded-[2.5rem]`, `[2rem]`, `[1.5rem]`, `[1.25rem]`, `[28px]`, `rounded-3xl`, `rounded-2xl` → `rounded-xl` (16 px). 2) Os mesmos valores em botão, campo, seletor, aba e caixa de ícone → `rounded-lg` (12 px). 3) `rounded` puro, `rounded-sm`, `[4px]`, `[10px]`, `[14px]` em item de menu, selo, tecla e trecho destacado → `rounded-md` (10 px). 4) Exceção: caixa de até 16 px viraria círculo; `src/components/ui/checkbox.tsx:14`, o quadradinho de legenda `src/components/ui/chart.tsx:299` e os confetes (`celebration-particles.tsx:19`, `TourVisualComponents.tsx:32`) e os quadradinhos `h-4 w-4 rounded` de carregamento (`src/components/ui/skeletons/LayoutSkeletons.tsx:96,102`, `DomainSkeletons.tsx:182,187`) → `rounded-xs`. 5) Canto de um lado só acompanha: `rounded-t-[10px]` da gaveta (`src/components/ui/drawer.tsx:34`) → `rounded-t-xl`; `rounded-bl-[1.5rem]` → `rounded-bl-xl`; `rounded-l-[2rem]` (`SolicitacaoCard.tsx:198`) → `rounded-l-xl`; `rounded-br-[0.25rem]` e `rounded-bl-[0.25rem]` do balão de conversa (`MessageBubble.tsx:61,62`) → `rounded-br-md` e `rounded-bl-md`. 6) `rounded-full`, `rounded-none` e `rounded-[inherit]` ficam. Não mudar altura nem respiro aqui.
- Arquivos: `src/components`, `src/features`, `src/pages`, arquivos do comando do aceite
- Aceite: `g 'rounded(-[a-z]{1,2})?-(\[|2xl|3xl|sm)' | grep -v 'inherit' | wc -l` → 0 (hoje 345); `g "[\"' ]rounded(-[trbl]{1,2})?[\"' ]" | grep -v 'const rounded' | wc -l` → 0 (hoje 82).
- Impacto: M · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E047 — Deixar 3 sombras e tirar brilhos, manchas coloridas e vidro fosco

- Onda: 2 Fundação
- Tipo: Padronização
- Problema: Há 63 sombras diferentes, e manchas desfocadas e vidro fosco decoram blocos de dados sem função.
- Usuário percebe: A tela parece embaçada e tudo flutua com o mesmo peso. O que está por cima passa a ter sombra; o resto fica limpo e carrega mais leve.
- Evidência: `src/components/ui/card.tsx:6`, `src/components/ui/card.tsx:7`, `src/components/ui/button.tsx:12`, `src/components/ui/enhanced-search.tsx:285`, `src/components/compras/executive/ExecutiveMetricCard.tsx:68`, `src/pages/pedidos/Pedidos.tsx:319`, `src/features/layout/components/MainLayout.tsx:104`, `src/styles/utilities.css:71`. 213 linhas com sombra fora do padrão, 70 com sombra colorida, 171 com desfoque decorativo NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) `shadow-xl`, `shadow-2xl`, `shadow-[…]`: cartão → `shadow-sm`; menu, lista suspensa e botão flutuante → `shadow-md`; janela e gaveta → `shadow-lg`; com `hover:`, `focus:`, `group-hover:` ou `dark:` → apagar. 2) Apagar `shadow-inner`, `shadow-glow*`, `drop-shadow-[…]` e toda sombra colorida (`shadow-primary/20`, `shadow-black/5` etc.). Em `src/components/compras/timeline/timelineConfig.ts:36,44,60` os três `glow` coloridos viram `""`, e em `src/components/compras/timeline/__tests__/timelineConfig.test.ts:111-121` os casos de `concluido` e `erro` passam a esperar `''`. 3) Apagar `.shadow-glow*` e `.hover-glow` (`src/styles/utilities.css:71-76` e `:90-92`), `--shadow-xl` e `--shadow-glow-*` (`src/styles/tokens.css:114-117` e `:213-216`) e as chaves `xl` e `glow-*` de `boxShadow` em `tailwind.config.ts`. 4) Apagar os elementos decorativos `absolute … blur-3xl` ou `blur-[…]` e a camada `src/components/ui/card.tsx:7`. 5) `src/features/layout/components/MainLayout.tsx`: tirar `<EliteBackground />` (linha 104) e o import; o componente fica só no login. 6) `backdrop-blur-*` → apagar em tudo, menos no véu (`fixed inset-0`) e no cabeçalho fixo; onde o fundo era transparente (`/40` a `/95`) → cor cheia. 7) Apagar as classes sem uso `.glass*` (`utilities.css:8-31`) e `.dark-glass-frost` (`components.css:129`).
- Arquivos: `src/styles/tokens.css`, `src/styles/utilities.css`, `src/styles/components.css`, tailwind.config.ts, `src/components/ui/card.tsx`, `src/components/ui/chart.tsx`, `src/features/layout/components/MainLayout.tsx`, `src/components/compras/timeline/timelineConfig.ts`, `src/components/compras/timeline/__tests__/timelineConfig.test.ts`, `src/components`, `src/features`, `src/pages`, arquivos do comando do aceite
- Aceite: `g 'shadow-(2xl|xl|inner|\[|glow)' | wc -l` → 0 (hoje 213); `g 'shadow-(violet|purple|fuchsia|indigo|primary|black|white|emerald|success|destructive|amber|red|blue)(-[0-9]+)?/[0-9]' | wc -l` → 0 (hoje 70); `g '[" :](backdrop-)?blur(-[a-z0-9]+|-\[[^]]*\])?[" ]' | grep -vE 'src/pages/auth/|EliteBackground|fixed inset-0|<header|transitions/|SSOConfig' | wc -l` → 0 (hoje 171).
- Impacto: M · Esforço: M · Risco: B
- Depende de: E042
- Status: [ ]

### E048 — Definir quem fica por cima de quem com 8 camadas nomeadas

- Onda: 2 Fundação
- Tipo: Correção
- Problema: A ordem das camadas é decidida com 14 números soltos; o convite de instalar o aplicativo cobre qualquer janela.
- Usuário percebe: O convite de instalar o aplicativo aparece por cima de uma janela aberta e tampa os botões. Janela, aviso e dica passam a ter ordem fixa.
- Evidência: `src/components/pwa/PWAInstallPrompt.tsx:99`, `src/components/accessibility/SkipLinks.tsx:54`, `src/components/navigation/NavigationProgressBar.tsx:59`, `src/components/ui/toast.tsx:17`, `src/components/onboarding/OnboardingTour.tsx:225`, `src/components/ui/dialog.tsx:22`, `src/components/ui/tooltip.tsx:21`, `src/features/layout/components/MainLayout.tsx:140`. 14 valores em 124 usos NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) `tailwind.config.ts`, em `theme.extend.zIndex`: base 0, sticky 10, header 30, sidebar 40, overlay 50, toast 60, tooltip 70, skip 80. 2) `src/lib/utils.ts`: em `classGroups`, acrescentar `z: [{ z: ['base','sticky','header','sidebar','overlay','toast','tooltip','skip'] }]`. 3) `PWAInstallPrompt.tsx:99` → `z-overlay` (a janela, criada depois, fica por cima) e `:82` → `z-toast`. 4) `toast.tsx:17`, `celebration.tsx:84`, `undo-toast.tsx:269`, `OfflineIndicator.tsx:21`, `NavigationProgressBar.tsx:43` → `z-toast`; `NavigationProgressBar.tsx:59` → `z-overlay`. 5) `SkipLinks.tsx`, `OnboardingTour.tsx`, `TourVisualComponents.tsx` e `utilities.css:143` → `z-skip` (a ordem no código já põe a dica sobre o fundo). 6) Em `src/components/ui`: dialog, alert-dialog, sheet e drawer → `z-overlay`; tooltip, dropdown-menu, select, popover e `enhanced-search.tsx:285` → `z-tooltip`; nas telas, apagar o `z-50` repetido em SelectContent, PopoverContent, DropdownMenuContent e TooltipContent. 7) `src/features/layout/components/MainLayout.tsx:140` → `z-header`; `:117` e `:128`, `AppSidebar.tsx:399,433`, `BottomNavigation.tsx:113` e todo `z-40` ou `z-50` restante → `z-sidebar`. 8) `src/features/layout/__tests__/menuMobile.test.tsx:29`: procurar `fixed left-0 top-0 z-sidebar h-screen w-72` no lugar de `z-40`.
- Arquivos: tailwind.config.ts, `src/lib/utils.ts`, `src/components/ui`, `src/components/pwa/PWAInstallPrompt.tsx`, `src/components/accessibility/SkipLinks.tsx`, `src/components/onboarding/OnboardingTour.tsx`, `src/components/onboarding/TourVisualComponents.tsx`, `src/components/navigation/NavigationProgressBar.tsx`, `src/features/layout/components/MainLayout.tsx`, `src/features/layout/components/AppSidebar.tsx`, `src/styles/utilities.css`, `src/features/layout/__tests__/menuMobile.test.tsx`, arquivos do comando do aceite
- Aceite: `g 'z-\[[0-9]' | wc -l` → 0 (hoje 12); `g '(^|[" :])z-(40|50)([" ]|$)' | wc -l` → 0 (hoje 42). Com uma janela aberta, o convite de instalar fica atrás do véu; lista suspensa aberta dentro da janela aparece por cima dela.
- Impacto: M · Esforço: P · Risco: M
- Depende de: E038
- Status: [ ]

### E049 — Encurtar as animações e parar de mover botões e cartões ao passar o mouse

- Onda: 2 Fundação
- Tipo: Padronização
- Problema: Botões, cartões e menu animam por 300 a 1.000 ms e se deslocam quando o mouse passa.
- Usuário percebe: A tela pula ao passar o mouse e demora a responder; o menu recolhe num tempo e o conteúdo em outro. Fica rápida e parada no lugar.
- Evidência: `src/components/ui/button.tsx:8`, `src/components/ui/card.tsx:6`, `src/features/layout/components/MainLayout.tsx:137`, `src/features/layout/components/AppSidebar.tsx:399`, `src/components/organisms/ElitePageWrapper.tsx:19`, `src/components/ui/interactive-card.tsx:18`, `src/components/atoms/EliteButton.tsx:29`, `src/features/layout/transitions/presets.ts:26`. 310 linhas de estilo e 75 de animação em código fora do padrão; `transition-all` em 215 linhas NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) `transition-all` → `transition-colors duration-150`; em barra de progresso → `transition-[width] duration-200` (`src/components/ui/progress.tsx:16` → `transition-transform`). 2) `duration-300`, `-500`, `-700`, `-1000` → `duration-150` com `hover:`; `duration-200` em abrir, fechar e `animate-in`. 3) Apagar `hover:translate-y-*`, `hover:-translate-y-*`, `hover:scale-*`, `group-hover:scale-*` e todo `whileHover`, com as propriedades `hoverScale` e `enableHover`. 4) Menu e conteúdo juntos: `AppSidebar.tsx:399` → `transition-[width] duration-200 ease-smooth`; `src/features/layout/components/MainLayout.tsx:137` → `transition-[margin-left] duration-200 ease-smooth`; gaveta `src/features/layout/components/MainLayout.tsx:128` → `transition-transform duration-250 ease-smooth`. 5) framer-motion: `duration` acima de 0.25 → `0.2`, inclusive as barras com 1 e 1.5; ficam as repetições infinitas, a comemoração, o tour e as ilustrações. 6) `src/features/layout/transitions/presets.ts` e `src/features/layout/transitions/config.ts:20` → `0.2`; em `src/features/layout/transitions/__tests__/presets.test.ts:115-131`, esperar `0.2`. 7) Trocar também em `src/styles/components.css:19-57`, `animations.css:324` e `utilities.css:89-143`. Botão com `active:scale-*` fica com E058.
- Arquivos: `src/components/ui`, `src/components/animations/MotionComponents.tsx`, `src/components/animations/motionVariants.ts`, `src/features/layout/components/MainLayout.tsx`, `src/features/layout/components/AppSidebar.tsx`, `src/features/layout/transitions/presets.ts`, `src/features/layout/transitions/config.ts`, `src/features/layout/transitions/__tests__/presets.test.ts`, `src/styles/components.css`, `src/styles/utilities.css`, `src/styles/animations.css`, arquivos do comando do aceite
- Aceite: `g 'duration-(300|500|700|1000)|transition-all|hover:-?translate-y|hover:scale-|whileHover' | wc -l` → 0 (hoje 310); `g 'duration: ?0?\.([3-9]|2[6-9])' | grep -vE 'Infinity|celebration|empty-state-illustrations|onboarding/|hooks/' | wc -l` → 0 (hoje 75).
- Impacto: M · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E050 — Alinhar os espaços à escala de 4, 8, 12, 16, 24, 32, 48 e 64 px

- Onda: 2 Fundação
- Tipo: Padronização
- Problema: Espaços fora da escala (20, 28, 36, 40, 56 e 80 px) deixam blocos vizinhos com respiro diferente.
- Usuário percebe: Dois cartões lado a lado têm margens internas diferentes e sobra vazio entre as partes. O respiro passa a ser sempre o mesmo.
- Evidência: `src/pages/cotacao/Cotacao.tsx:486`, `src/pages/fornecedores/Fornecedores.tsx:222`, `src/pages/fornecedores/Fornecedores.tsx:224`, `src/pages/pedidos/Pedidos.tsx:255`, `src/pages/pedidos/Pedidos.tsx:280`, `src/pages/solicitacoes/Solicitacoes.tsx:389`, `src/components/compras/SolicitacaoCard.tsx:194`. 160 linhas fora da escala NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: Vale para `p`, `m`, `gap` e `space`, com qualquer prefixo de largura. 1) `5` → `4`; `7` → `6`; `9` e `10` → `8`; `11` → `12`; `14` → `12`; `20` → `16`. 2) Exceções: lista com marcador `list-disc pl-5` → `pl-6`; `[&>svg~*]:pl-7` de `src/components/ui/alert.tsx:7` → `pl-6`; campo do chat (`src/features/layout/components/chat/ChatArea.tsx:302`) `pr-14 pl-5` → `pr-16 pl-4`, para o texto não passar por baixo do botão de enviar. 3) Valor entre colchetes: `p-[1px]` → `p-px`; `mt-[2px]` → `mt-0.5`; `md:ml-[68px]` de `src/features/layout/components/MainLayout.tsx:138` → `md:ml-17`, que é o mesmo 68 px do menu recolhido. 4) Coluna de ponta de tabela com `pl-10` ou `pr-10` (`Fornecedores.tsx:352,357,371,408` e `Pedidos.tsx:413,485`) → `pl-6` ou `pr-6`. 5) `pl-9`, `pl-10` e `pr-10` em campo com ícone ficam: são a conta do ícone. Margem de página fica com E070 e respiro de cartão com E061.
- Arquivos: `src/components`, `src/features`, `src/pages`, arquivos do comando do aceite
- Aceite: `g '[" :](p|px|py|pt|pb|m|mx|my|mt|mb|ml|mr|gap|space-x|space-y)-(5|7|9|10|11|14|20|\[)|[" :](pl|pr)-(5|7|11|14|20|\[)' | wc -l` → 0 (hoje 160). Com o menu recolhido a 1366 px, o conteúdo começa em 68 px.
- Impacto: M · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

---

## Onda 3 · Fontes e proporções globais

### E051 — Trocar as letras superpesadas por pesos que a fonte realmente tem

- Onda: 3 Fontes e proporções globais
- Tipo: Correção
- Problema: Quase tudo é escrito em peso 800 e 900, que não é carregado: a fonte vem só de 400 a 700 e o navegador engrossa a letra.
- Usuário percebe: Tudo aparece em negrito forte e borrado, então nada se destaca. O negrito fica só no título e no número que importa.
- Evidência: `index.html:30`, `src/components/ui/card.tsx:22`, `src/pages/pedidos/PedidoDetailsDialog.tsx:393`, `src/pages/pedidos/Pedidos.tsx:294`, `src/pages/pedidos/Pedidos.tsx:451`, `src/components/compras/SupplierAlertsPanel.tsx:234`. 763 linhas com peso 800 ou 900 NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) `font-black` e `font-extrabold` em `h1`, `h2`, `h3`, CardTitle, DialogTitle e em número de indicador ou total → `font-bold`. 2) Em botão, aba, selo e cabeçalho de tabela → `font-semibold`. 3) Em rótulo, data, código e célula comum → `font-medium`. 4) Só o valor ou o prazo que decide a linha, uma vez por linha ou cartão, → `font-semibold`. 5) `fontWeight: 900` dentro de gráfico (`src/components/compras/SupplierAlertsPanel.tsx:234,235,243`) → `500`. 6) Onde já houver outro `font-*` no mesmo elemento, manter só o novo. Não mudar tamanho nem cor aqui. Peso do botão padrão fica com E058 e o do título do cartão com E061.
- Arquivos: `src/components`, `src/features`, `src/pages`, arquivos do comando do aceite
- Aceite: `g 'font-(black|extrabold)' | wc -l` → 0 (hoje 763); `g 'fontWeight: ?["'"'"']?[89]00' | wc -l` → 0 (hoje 3).
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E052 — Escrever rótulos, títulos, botões e selos em letra normal, sem caixa alta forçada

- Onda: 3 Fontes e proporções globais
- Tipo: Padronização
- Problema: Rótulos, títulos, botões e selos são forçados para maiúsculas com letras afastadas.
- Usuário percebe: A tela inteira parece gritar e as palavras ocupam mais espaço. Os textos passam a ter só a primeira letra maiúscula e cabem melhor.
- Evidência: `src/components/ui/button.tsx:8`, `src/components/ui/card.tsx:22`, `src/components/ui/card.tsx:29`, `src/pages/acompanhamento/Acompanhamento.tsx:335`, `src/components/navigation/ModernBreadcrumbs.tsx:59`, `src/pages/pedidos/PedidoDetailsDialog.tsx:390`, `src/pages/relatorios/RelatoriosCharts.tsx:203`. 955 linhas; mais os botões e títulos de cartão que herdam da base
- Mudança: 1) Apagar `uppercase` de todo elemento, inclusive `placeholder:uppercase` (`src/features/layout/components/chat/ChatArea.tsx:303`). 2) Apagar `tracking-widest`, `-wider`, `-wide`, `-tight`, `-tighter` e `tracking-[…]`; o espaçamento de título já vem do papel de texto criado em E038. 3) Apagar os `normal-case` e `tracking-normal` que só desfaziam a caixa alta. 4) `textTransform: 'uppercase'` em legenda e dica de gráfico (`RelatoriosCharts.tsx:203,232` e `SupplierAlertsPanel.tsx:245`) → apagar a propriedade. 5) Sigla e código (CNPJ, SKU, UF, número SOL) já vêm em maiúscula no dado: não acrescentar nada. 6) Começar por `src/components/ui/button.tsx:8` e `src/components/ui/card.tsx:22,29`, que mudam todas as telas de uma vez. Texto digitado em maiúsculas no código fica com E133.
- Arquivos: `src/components/ui/button.tsx`, `src/components/ui/card.tsx`, `src/components`, `src/features`, `src/pages`, arquivos do comando do aceite
- Aceite: `g '\buppercase\b|tracking-(\[|wide|tight)' | wc -l` → 0 (hoje 955); `g 'normal-case' | wc -l` → 0 (hoje 2).
- Impacto: A · Esforço: G · Risco: B
- Depende de: E038
- Status: [ ]

### E053 — Acabar com letra menor que 12 px em prazo, valor e situação

- Onda: 3 Fontes e proporções globais
- Tipo: Correção
- Problema: Mais de mil trechos têm letra de 6 a 11 px, muitos em prazo, valor e situação.
- Usuário percebe: Para ler um prazo ou uma situação é preciso chegar perto da tela. O menor texto do sistema passa a ter 12 px.
- Evidência: `src/pages/pedidos/Pedidos.tsx:451`, `src/pages/pagamentos/Pagamentos.tsx:299`, `src/components/navigation/ModernBreadcrumbs.tsx:59`, `src/components/mobile/BottomNavigation.tsx:260`, `src/pages/pedidos/PedidoDetailsDialog.tsx:701`, `src/components/compras/ProductionRoutingEngine.tsx:166`, `src/styles/components.css:66`. 1.009 linhas; a cotação aberta mostra 441 textos abaixo de 12 px
- Mudança: 1) `text-[6px]` a `text-[11px]` → `text-caption` (12 px, linha de 16), também com `placeholder:` e com prefixo de largura; onde houver dois (`text-[9px] sm:text-[10px]`), fica um só. 2) Apagar o `leading-*` do mesmo elemento. 3) Selo e etiqueta com altura fixa `h-4` ou `h-5` → `h-6 px-2`, para o texto não ser cortado. 4) Barra do celular (`src/components/mobile/BottomNavigation.tsx:260`): `text-caption truncate max-w-full`. 5) Texto que passar da coluna: `truncate` com `title` igual ao texto; nunca voltar a diminuir a letra. 6) `src/styles/components.css:66`: `text-[10px]` → `text-caption`. 7) Conferir a 1366 px as telas `/pedidos`, `/cotacao/:id`, `/pagamentos` e `/solicitacoes`: nenhum texto sobre outro. Letra de gráfico fica com E056.
- Arquivos: `src/components`, `src/features`, `src/pages`, arquivos do comando do aceite, `src/styles/components.css`
- Aceite: `g 'text-\[(6|7|8|9|10|11)px\]' | wc -l` → 0 (hoje 1009).
- Impacto: A · Esforço: G · Risco: M
- Depende de: E038, E052
- Status: [ ]

### E054 — Trocar os tamanhos de texto restantes pelos 8 oficiais

- Onda: 3 Fontes e proporções globais
- Tipo: Padronização
- Problema: Depois do piso e dos pesos, ainda restam tamanhos escolhidos à mão, sem altura de linha nem peso definidos.
- Usuário percebe: O título de uma tela tem 24 px, o de outra 30 e o de outra 36. Cada tipo de texto passa a ter um tamanho só em todas elas.
- Evidência: `src/pages/admin/DependencyHealth.tsx:394`, `src/pages/buyer/BuyerPerformanceDashboard.tsx:119`, `src/pages/pedidos/Pedidos.tsx:294`, `src/pages/acompanhamento/Acompanhamento.tsx:335`, `src/components/compras/SupplierScorecard.tsx:106`, `src/features/layout/components/AppSidebar.tsx:231`, `src/styles/tokens.css:13`. 3.682 linhas em 9 classes de tamanho NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Por busca e troca: `text-xs` → `text-caption`; `text-sm`, `text-[13px]`, `text-[15px]` → `text-body`; `text-base` → `text-body-lg`. 2) Depois, pelos títulos: `h1` → `text-page-title`; `h2`, DialogTitle e SheetTitle → `text-section`; `h3`, `h4` e CardTitle → `text-card-title`. 3) `text-lg` a `text-4xl` que sobrar: número → `text-metric`; frase → `text-body-lg`. `text-5xl` e `text-8xl` do login e da página não encontrada → `text-display`. 4) Apagar o tamanho que muda com a largura (`sm:text-*`, `md:text-*`), o `leading-*` do mesmo elemento e o peso igual ao do papel (`font-normal` com caption e body, `font-semibold` com section e card-title, `font-bold` com page-title e metric). 5) `style={{ fontFamily: 'Outfit, sans-serif' }}` → apagar em `h1` a `h6`, que já usam essa fonte; em outro elemento → classe `font-display`. 6) Apagar `--text-xs` a `--text-4xl` de `src/styles/tokens.css:13-20`, sem uso. 7) `src/components/ui/__tests__/calendarDayPickerV10.test.tsx:12`: esperar `text-body font-medium`. Letra de campo fica com E063.
- Arquivos: `src/components`, `src/features`, `src/pages`, `src/styles/tokens.css`, `src/styles/components.css`, `src/components/ui/__tests__/calendarDayPickerV10.test.tsx`, arquivos do comando do aceite
- Aceite: `g 'text-(xs|sm|base|lg|xl|[2-9]xl|\[1[0-9]px\])([^a-z-]|$)' | wc -l` → 0 (hoje 3682); `g "fontFamily: ?'Outfit" | wc -l` → 0 (hoje 11).
- Impacto: M · Esforço: G · Risco: M
- Depende de: E001, E038, E051, E052, E053
- Status: [ ]

### E055 — Alinhar valores à direita, com algarismos da mesma largura

- Onda: 3 Fontes e proporções globais
- Tipo: Correção
- Problema: Quase nenhum valor usa algarismos de largura igual, e colunas de dinheiro ficam à esquerda.
- Usuário percebe: Numa lista de preços, as casas não se alinham e fica difícil ver qual é o maior. Os valores passam a formar uma coluna reta à direita.
- Evidência: `src/components/compras/CostCenterPerformanceAnalysis.tsx:235`, `src/components/compras/ContractDetailsModal.tsx:441`, `src/components/ui/table.tsx:60`, `src/components/ui/table.tsx:46`, `src/pages/devolucoes/Devolucoes.tsx:214`. `tabular-nums` em 6 linhas de todo o sistema; 27 células de dinheiro sem padrão NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) `src/components/ui/table.tsx`: em `TableHead` (:46) e `TableCell` (:60), aceitar a propriedade opcional `numeric?: boolean`, tirá-la do que vai para o HTML e, quando ligada, acrescentar `text-right tabular-nums whitespace-nowrap` antes de `className`. 2) Nas 18 telas do comando do aceite, pôr `numeric` na célula e no cabeçalho de toda coluna de valor em reais, quantidade e percentual, e apagar o `text-right` que ficar repetido. 3) Fazer o mesmo na célula em que o valor está na linha de baixo do `<TableCell>`: são 37 no total. 4) Linha de total da mesma tabela também recebe `numeric`. 5) Código, CNPJ, número de pedido e data continuam à esquerda, sem `numeric`. Número grande de indicador fica com E071; casas decimais e vírgula ficam com E126.
- Arquivos: `src/components/ui/table.tsx`, `src/components/compras/CostCenterPerformanceAnalysis.tsx`, `src/components/compras/ContractDetailsModal.tsx`, `src/pages/devolucoes/Devolucoes.tsx`, `src/pages/portal-fornecedor/PortalFornecedor.tsx`, `src/pages/historico/HistoricoRegistrosTab.tsx`, arquivos do comando do aceite
- Aceite: `grep -rnE '<TableCell[^>]*>\{?format(Currency|BRL)' src --include=*.tsx --exclude-dir=vendor --exclude-dir=__tests__ | grep -v numeric | wc -l` → 0 (hoje 27). Em `/devolucoes`, a borda direita de todos os valores da coluna cai no mesmo pixel do cabeçalho.
- Impacto: A · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

### E056 — Aumentar para 12 px a letra dos eixos e legendas dos gráficos

- Onda: 3 Fontes e proporções globais
- Tipo: Correção
- Problema: Eixos e legendas são escritos em 8 a 11 px, por estilo embutido.
- Usuário percebe: Os nomes e valores embaixo dos gráficos são miúdos e difíceis de ler. Passam a ter o mesmo tamanho do menor texto do sistema.
- Evidência: `src/components/compras/TrendAnalysisCharts.tsx:59`, `src/pages/relatorios/RelatoriosCharts.tsx:140`, `src/components/compras/SupplierAlertsPanel.tsx:234`, `src/pages/historico/HistoricoSourcingTab.tsx:163`, `src/components/compras/executive/ExecutiveChartsRow.tsx:125`, `src/components/compras/PriceHistoryModal.tsx:272`. 66 linhas entre 8 e 11 px NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) `fontSize: 8` a `11`, `fontSize: '10px'` e `fontSize={8}` a `{11}` → `12`, em eixo, legenda, dica e título de eixo. 2) Eixo de meses ou datas que encavalar: acrescentar `interval="preserveStartEnd"` e `minTickGap={16}`. 3) Eixo de valor em reais: `tickFormatter={(v) => formatCurrencyCompact(Number(v))}`, de `src/lib/utils.ts:32`, e `width={72}`, a mesma medida de E008. 4) Eixo com largura curta: `SupplierAlertsPanel.tsx:235` `width={30}` → `{40}`; `KpiSeriesPanel.tsx:193` `width={34}` → `{40}`. 5) Eixo inclinado (`SupplierAlertsPanel.tsx:234`): `height={50}` → `{64}`. 6) Não mudar a altura do gráfico nem as cores. Margem negativa que corta o eixo fica com E008 e cor fica com E045.
- Arquivos: `src/components/compras/TrendAnalysisCharts.tsx`, `src/components/compras/SupplierAlertsPanel.tsx`, `src/components/compras/KpiSeriesPanel.tsx`, `src/components/compras/PriceHistoryModal.tsx`, `src/components/compras/visual-comparador/ComparadorCharts.tsx`, `src/components/admin/telemetry/TelemetryCharts.tsx`, `src/pages/relatorios/RelatoriosCharts.tsx`, arquivos do comando do aceite
- Aceite: `g 'fontSize(: ?|=\{?)["'"'"']?(8|9|10|11)(px)?\b' | wc -l` → 0 (hoje 66).
- Impacto: M · Esforço: P · Risco: B
- Depende de: E008
- Status: [ ]

### E057 — Reduzir ícones decorativos gigantes e apagar as figuras de fundo dos cartões

- Onda: 3 Fontes e proporções globais
- Tipo: Padronização
- Problema: Ícones decorativos de 28 a 64 px disputam atenção com o dado.
- Usuário percebe: O desenho ao lado do título chama mais atenção que o número. Os ícones passam a acompanhar o texto, sem competir com ele.
- Evidência: `src/pages/pedidos/Pedidos.tsx:284`, `src/pages/cotacao/Cotacao.tsx:450`, `src/components/compras/BulkPlanningConsole.tsx:423`, `src/components/compras/SourcingHistoryConsole.tsx:1237`, `src/pages/recompra/RecompraInteligente.tsx:232`, `src/components/compras/PriceComparator.tsx:495`, `src/pages/admin/ERPConnections.tsx:314`. 55 ícones acima de 24 px fora de estado vazio, erro e comemoração NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Figura de fundo (dentro de `absolute top-0 right-0` com opacidade baixa): apagar o bloco inteiro em `BulkPlanningConsole.tsx:422-424,443-445`, `SourcingHistoryConsole.tsx:1236,1259,1282`, `AISupplierSuggestion.tsx:94`, `PendingApprovalsList.tsx:520` e `Relatorios.tsx:270`. 2) Ícone do cabeçalho da tela (ao lado do `h1` ou na caixa dele) → `h-6 w-6`. 3) Ícone de indicador, alerta e cartão → `h-5 w-5`; caixa de ícone dentro de cartão `h-12`, `h-14` ou `h-16` → `h-9 w-9`. 4) Ícone de tela sem dados que está fora do padrão dos outros → `h-12 w-12 mx-auto mb-3`: `SystemAlertsView.tsx:89`, `BuscaAutomatica.tsx:36`, `SLADistributionChart.tsx:268`, `UrgencyDetailsSheet.tsx:393`, `SearchResultsList.tsx:55`, `CommandPalette.tsx:271`, `ERPConnections.tsx:369`, `Cotacao.tsx:603`, `RFxDetails.tsx:79`, `AuctionRoom.tsx:332` e `HistoricoSourcingTab.tsx:468`; a caixa colorida em volta, se houver, sai. A caixa do cabeçalho fica com E069, a de indicador com E071 e o estado vazio com E074.
- Arquivos: `src/components/compras/BulkPlanningConsole.tsx`, `src/components/compras/SourcingHistoryConsole.tsx`, `src/components/compras/AISupplierSuggestion.tsx`, `src/components/compras/PendingApprovalsList.tsx`, `src/pages/relatorios/Relatorios.tsx`, `src/pages/pedidos/Pedidos.tsx`, `src/pages/cotacao/Cotacao.tsx`, `src/pages/recompra/RecompraInteligente.tsx`, arquivos do comando do aceite
- Aceite: `g '<[A-Z][A-Za-z0-9]* className="[^"]*\b[hw]-(7|8|9|10|11|12|14|16|20)\b[^"]*"[^>]*/>' | grep -vE 'Skeleton|Avatar|Input|Separator|Progress|Checkbox|SelectTrigger|TableHead|Loader2|mx-auto|[" ]mb-|ImageIcon|pages/auth/|celebration|onboarding/|[Ee]rror-?[Bb]oundary|NotFound' | wc -l` → 0 (hoje 55).
- Impacto: M · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

---

## Onda 4 · Componentes base

### E058 — Refazer a base do botão no padrão: 40 px, sem caixa alta, cor da marca

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: O botão nasce com 44 px, caixa alta, fundo branco fixo, salto ao passar o mouse e brilho; por isso 236 dos 781 usos corrigem altura, canto ou fundo à mão.
- Usuário percebe: Os botões ficam do mesmo tamanho em toda tela e a ação principal aparece sempre no roxo da marca.
- Evidência: `src/components/ui/button.tsx:8`, `src/components/ui/button.tsx:12`, `src/components/ui/button.tsx:16`, `src/components/ui/button.tsx:20`, `src/components/ui/button.tsx:22`, `src/components/ui/button.tsx:45`. 781 usos; 236 (30%) com altura, canto ou fundo próprios; alturas finais de 16 a 64 px
- Mudança: Em src/components/ui/button.tsx: 1) base (:8): `relative group inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-body font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background`, mantendo as classes `disabled:` e `[&_svg]:` atuais; saem caixa alta, `overflow-hidden`, escala, brilho e deslocamentos; 2) apagar as duas camadas de brilho (:45-46) e tirar só o `z-10` do `<span>` interno (:52); apagar também as duas camadas de brilho iguais em `src/components/atoms/EliteButton.tsx` (`absolute inset-0 bg-white/10 …` e `absolute inset-0 bg-gradient-to-r … -translate-x-full`), que usa esta mesma base e só as escondia por causa do `overflow-hidden`; 3) variantes: `default` `bg-primary text-primary-foreground hover:bg-primary/90`; `destructive` `bg-destructive text-destructive-foreground hover:bg-destructive/90`; `outline` `border border-input bg-background text-foreground hover:bg-muted`; `secondary` `bg-secondary text-secondary-foreground hover:bg-secondary/80`; `ghost` `text-muted-foreground hover:bg-muted hover:text-foreground`; `link` `text-primary-text underline-offset-4 hover:underline`; nova `ghost-destructive` `text-destructive-text hover:bg-destructive/10`; 4) tamanhos: `sm` `h-8 px-3`, `default` `h-10 px-4`, `lg` `h-11 px-6`, `icon` `h-10 w-10`, novo `icon-sm` `h-8 w-8`; 5) criar button.test.tsx, que confere altura e cor. O giro de carregando (:47-51) fica com E112; os 44 px no toque, com E134.
- Arquivos: `src/components/ui/button.tsx`, `src/components/atoms/EliteButton.tsx`, `src/components/ui/__tests__/button.test.tsx`
- Aceite: `grep -cE 'uppercase|bg-white|translate|shimmer|scale-|shadow-\[' src/components/ui/button.tsx` → 0 (hoje 8). `npx vitest run src/components/ui/__tests__/button.test.tsx` passa: `default` tem h-10, `sm` e `icon-sm` h-8, `lg` h-11. Em /licitacoes a 1366 px, "Nova Licitação" mede 40 px, em roxo e sem caixa alta.
- Impacto: A · Esforço: P · Risco: M
- Depende de: E038, E039, E040, E043, E046, E049
- Status: [ ]

### E059 — Remover altura, canto e cor escritos à mão nos botões

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: Cada tela corrige o botão com altura, canto e cor próprios, e na mesma linha aparecem botões de 28, 36, 44 e 48 px.
- Usuário percebe: Botões lado a lado ficam alinhados e com a mesma altura.
- Evidência: `src/components/compras/ActiveSourcingWidget.tsx:63`, `src/components/compras/DraggableDashboard.tsx:113`, `src/components/compras/FilterFavoritesManager.tsx:133`, `src/pages/fornecedores/Fornecedores.tsx:472`, `src/pages/solicitacoes/Solicitacoes.tsx:524`. 198 alturas, 101 cantos, 130 fundos e 34 textos vermelhos próprios em `<Button>` NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: Nos `<Button>` do comando do aceite: 1) `h-4` a `h-8` → apagar e usar `size="sm"` (com texto) ou `size="icon-sm"` (só ícone), apagando junto `w-*` e `p-*`; 2) `h-9` a `h-16` → apagar e usar o tamanho padrão (`size="icon"` se só ícone); 3) apagar `rounded-*`, `shadow-*`, `uppercase`, `tracking-*`, `font-*` e `text-[…]`; 4) apagar `bg-*`, `hover:bg-*` e `hover:text-*` e escolher a variante: roxo, branco, verde, primário ou gradiente → `default`; vermelho ou rosa → `destructive`; `bg-transparent`, `bg-white/5`, `bg-muted` ou `bg-background` → a variante já declarada (`outline` ou `ghost`); 5) botão que muda de cor quando está ligado, como "Meus Itens" em src/pages/solicitacoes/Solicitacoes.tsx:520 → `variant={ligado ? "default" : "outline"}` com `aria-pressed={ligado}`; 6) `text-destructive`, `text-red-*` e `text-rose-*` → `variant="ghost-destructive"`. Ficam: `w-full`, `flex-1`, `shrink-0`, margens, `sr-only`, `cursor-grab` e `opacity-0 group-hover:opacity-100`. Ficam também, como E004 e E005 deixaram, os 3 botões redondos de canto: src/features/layout/components/QuickActionsFAB.tsx (ações rápidas), src/components/navigation/BackToTop.tsx (voltar ao topo) e o botão `acess-flutuante` de src/components/accessibility/AdvancedAccessibility.tsx. Os usos de `EliteButton` ficam com E060.
- Arquivos: `src/pages/solicitacoes/Solicitacoes.tsx`, `src/pages/fornecedores/Fornecedores.tsx`, `src/pages/pedidos/Pedidos.tsx`, `src/components/compras/FilterFavoritesManager.tsx`, `src/components/compras/DraggableDashboard.tsx`, arquivos do comando do aceite
- Aceite: `grep -rPzo '<(?:Button)\b(?:=>|[^>])*?\bclassName=(?:"[^"]*|\{(?:=>|[^>])*?)(?<![-\w])(?:h-\[?\d|rounded-|(?:hover:)?bg-|text-(?:destructive|red|rose))' src --include=*.tsx --exclude-dir=vendor --exclude-dir=__tests__ | tr '\0' '\n' | grep -c '^src/.*<'` → 3 (hoje 252): só os 3 botões redondos de canto. Em 1366 px, os botões da mesma linha em /solicitacoes e /pedidos têm a mesma altura (40 ou 32 px).
- Impacto: A · Esforço: G · Risco: B
- Depende de: E004, E005, E058
- Status: [ ]

### E060 — Trocar o segundo modelo de botão e os botões feitos à mão pelo botão único

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: Existem um segundo botão, com animação e altura próprias, e 40 botões feitos à mão, 39 deles sem destaque ao navegar pelo teclado.
- Usuário percebe: Todo botão reage igual ao mouse, ao teclado e ao toque.
- Evidência: `src/components/atoms/EliteButton.tsx:19`, `src/pages/cotacao/Cotacao.tsx:678`, `src/pages/admin/HealthDashboard.tsx:731`, `src/pages/NotFound.tsx:53`, `src/pages/acompanhamento/Acompanhamento.tsx:474`, `src/components/compras/FornecedorModal.tsx:272`. EliteButton: 43 usos em 14 arquivos, 35 com ajuste visual; 40 `<button>` nativos, 12 deles de ação simples NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) `EliteButton` → `Button` nos 14 arquivos (mesmas props), apagando altura, canto, cor e caixa alta próprios pelas regras de E059; botão com duas linhas de texto (src/pages/cotacao/Cotacao.tsx:678) fica com `h-auto py-3 justify-start`; 2) levar a vibração leve para src/components/ui/button.tsx: `onClick={(e) => { haptics.light(); onClick?.(e); }}`, com `haptics` de src/lib/haptics.ts, exceto com `asChild`; 3) apagar src/components/atoms/EliteButton.tsx e os 3 `vi.mock` dele nos testes de src/pages/cotacao/__tests__; 4) `<button>` de ação → `Button`: src/pages/NotFound.tsx:53 `outline`; src/components/compras/executive/ExecutiveAIInsights.tsx:202 e src/components/compras/ProductionRoutingEngine.tsx:176 `ghost` `sm`; src/pages/cotacao/CotacoesComerciais.tsx:375 `ghost-destructive` `icon-sm`; src/pages/acompanhamento/Acompanhamento.tsx:474, src/components/compras/FornecedorModal.tsx:272, e src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:574 `ghost` `icon-sm`; src/pages/devolucoes/DevolucoesModals.tsx:298 e :529 `destructive` `icon-sm`, mantendo o `aria-label` de E023; src/pages/admin/HealthDashboard.tsx:731 e :747 `variant={ativo ? "default" : "outline"}` `sm`, mantendo `aria-pressed`. Cartão, linha clicável, menu lateral e cabeçalho que ordena continuam `<button>`; o foco deles fica com E116.
- Arquivos: `src/components/atoms/EliteButton.tsx`, `src/components/ui/button.tsx`, `src/pages/cotacao/Cotacao.tsx`, `src/pages/NotFound.tsx`, `src/pages/admin/HealthDashboard.tsx`, `src/pages/devolucoes/DevolucoesModals.tsx`, `src/pages/cotacao/__tests__/cotacaoEmAnaliseTela.test.tsx`, `src/pages/cotacao/__tests__/cotacaoAvisoMoeda.test.tsx`, `src/pages/cotacao/__tests__/cotacaoQuantidadeCotada.test.tsx`, arquivos do comando do aceite
- Aceite: `grep -rn 'EliteButton' src --include=*.tsx --include=*.ts | wc -l` → 0 (hoje 107); `grep -cE '<button\b' src/pages/NotFound.tsx` → 0 (hoje 1); `grep -cE '<button\b' src/pages/admin/HealthDashboard.tsx` → 0 (hoje 2). `npx vitest run src/pages/cotacao` passa.
- Impacto: M · Esforço: M · Risco: B
- Depende de: E058, E059
- Status: [ ]

### E061 — Refazer a base do cartão: 24 px de respiro, canto de 16 px e título de 16 px

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: O cartão nasce com canto de 40 px, respiro de 32 px, sombra de janela e título de 24 px em caixa alta, e as telas corrigem isso à mão.
- Usuário percebe: Cabe mais informação na tela e o título do bloco deixa de competir com o título da página.
- Evidência: `src/components/ui/card.tsx:6`, `src/components/ui/card.tsx:7`, `src/components/ui/card.tsx:15`, `src/components/ui/card.tsx:22`, `src/components/ui/card.tsx:29`, `src/components/ui/card.tsx:35`. 590 cartões; 269 trocam o respiro, 163 o fundo e 78 o canto; 70 dos 198 títulos seguem em 24 px e caixa alta
- Mudança: Em src/components/ui/card.tsx: 1) `Card` (:6) → `relative overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-sm`; saem `backdrop-blur-2xl`, `shadow-2xl`, `group/card`, a transição e todo `hover:`; `relative overflow-hidden` fica porque há telas com enfeite em posição absoluta; 2) apagar a camada decorativa (:7); 3) `CardHeader` (:15) → `flex flex-col space-y-1.5 p-6 pb-4 relative`; 4) `CardTitle` (:22) → `text-card-title text-foreground`; 5) `CardDescription` (:29) → `text-caption text-muted-foreground`; 6) `CardContent` (:35) → `p-6 pt-0 relative`; 7) `CardFooter` (:41) → `flex items-center p-6 pt-0 relative`; em todos sai o `z-10`. Cartão que só tem `CardContent` continua usando `pt-6` próprio, como hoje. As correções das telas ficam com E062.
- Arquivos: `src/components/ui/card.tsx`
- Aceite: `grep -cE '2\.5rem|shadow-2xl|text-2xl|uppercase|p-8|duration-500|backdrop-blur|group/card' src/components/ui/card.tsx` → 0 (hoje 7). Em 1366 px, o título de cartão sem ajuste próprio mede 16 px em /admin/telemetria e /seguranca, e o cartão tem canto de 16 px.
- Impacto: A · Esforço: P · Risco: M
- Depende de: E038, E041, E042, E046, E047
- Status: [ ]

### E062 — Remover respiro, canto, fundo e título escritos à mão nos cartões

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: Cada tela ajusta o cartão do seu jeito, e cartões vizinhos ficam com respiro e título diferentes.
- Usuário percebe: Os blocos da mesma tela ficam alinhados e com o mesmo acabamento.
- Evidência: `src/components/compras/SourcingHistoryConsole.tsx:718`, `src/pages/contratos/Contratos.tsx:148`, `src/pages/contratos/Contratos.tsx:218`, `src/pages/estoque/GestaoEstoque.tsx:141`, `src/pages/relatorios/RelatoriosCharts.tsx:117`. respiro próprio em 269 cartões, fundo em 163, canto em 78, sombra em 73 e texto em 128 de 198 títulos NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: Em `Card`, `CardHeader`, `CardContent`, `CardFooter`, `CardTitle` e `CardDescription`: 1) apagar `rounded-*`, `shadow-*`, `bg-*`, `backdrop-*`, `hover:shadow-*` e `border-border/40`, `border-white/*`; 2) apagar `p-3`, `p-5`, `p-6`, `p-8`, `p-10`, `p-12` e os `px-*` e `py-*`; em `<Card>` usado sozinho, sem `CardContent`, mover o conteúdo para `<CardContent className="pt-6">`; 3) ficam permitidos só `p-0` (tabela encostada na borda), `p-4` (indicador), `pt-0`, `pt-4` e `pt-6` (conteúdo sem cabeçalho); 4) apagar `text-xs` a `text-2xl`, `text-[…]`, `font-*`, `uppercase` e `tracking-*`; 5) cartão de alerta perde o fundo e fica com `border-destructive`, `border-warning` ou `border-success` conforme a cor atual; cartão escolhido fica com `border-primary`; 6) apagar enfeites em posição absoluta com `blur-3xl` dentro do cartão. Ficam grade, largura, margem, `h-full`, `cursor-pointer` e `col-span-*`. Cartões de indicador ficam com E071.
- Arquivos: `src/pages/contratos/Contratos.tsx`, `src/pages/relatorios/RelatoriosCharts.tsx`, `src/pages/estoque/GestaoEstoque.tsx`, `src/pages/pedidos/Pedidos.tsx`, `src/pages/fornecedores/Fornecedores.tsx`, `src/components/compras/SourcingHistoryConsole.tsx`, arquivos do comando do aceite
- Aceite: `grep -rPzo '<(?:Card(?:Header|Content|Footer|Title|Description)?)\b(?:=>|[^>])*?\bclassName=(?:"[^"]*|\{(?:=>|[^>])*?)(?<![-\w:])(?:rounded-|shadow-|bg-|backdrop-|p[xylrb]?-(?!0\b|4\b)\d|pt-(?!0\b|4\b|6\b)\d|text-(?:xs|sm|base|lg|xl|2xl|\[)|font-|uppercase|tracking-)' src --include=*.tsx --exclude-dir=vendor --exclude-dir=__tests__ | tr '\0' '\n' | grep -c '^src/.*<'` → 0 (hoje 557). Em /contratos e /relatorios a 1366 px, todos os cartões da mesma linha têm canto de 16 px e a mesma distância entre borda e título.
- Impacto: A · Esforço: G · Risco: B
- Depende de: E061
- Status: [ ]

### E063 — Igualar campo de texto, seletor e área de texto em 40 px

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: Na mesma linha, o campo tem 48 px, o seletor 40 px e o botão 44 px, cada um com um canto diferente, e o campo tem texto branco fixo.
- Usuário percebe: Filtros e formulários ficam alinhados numa linha só, e o texto digitado aparece também no tema claro.
- Evidência: `src/components/ui/input.tsx:11`, `src/components/ui/input.tsx:12`, `src/components/ui/select.tsx:20`, `src/components/ui/textarea.tsx:11`. 2 alturas e 2 cantos nos 3 componentes; 236 campos e 153 seletores
- Mudança: 1) src/components/ui/input.tsx:11: `flex h-10 w-full rounded-lg border border-input bg-background px-3 text-body-lg md:text-body text-foreground placeholder:text-muted-foreground` e o foco `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background`; saem `h-12`, `rounded-2xl`, `border-white/10`, `bg-white/[0.02]`, `text-white` e a transição; mantêm-se as classes `file:` e `disabled:`; 2) :12: erro = `aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-destructive/20`, sem `animate-shake`; 3) src/components/ui/textarea.tsx:11: as mesmas classes, com `min-h-20 py-2` no lugar de `h-10`, e as classes de erro do item 2; 4) src/components/ui/select.tsx:20 (`SelectTrigger`): `h-10 rounded-lg px-3 text-body text-foreground`, `focus:` → `focus-visible:` no anel, e as classes de erro do item 2. `text-body-lg` (16 px) no celular evita o zoom automático do iPhone. Alturas próprias nas telas ficam com E064.
- Arquivos: `src/components/ui/input.tsx`, `src/components/ui/select.tsx`, `src/components/ui/textarea.tsx`
- Aceite: `grep -cE 'h-12|rounded-2xl|bg-white|text-white|animate-shake' src/components/ui/input.tsx` → 0 (hoje 2); `grep -cE 'rounded-md border border-input' src/components/ui/textarea.tsx` → 0 (hoje 1). Em /auditoria a 1366 px, campo, seletores e botão "Buscar" da barra de filtro medem 40 px e têm canto de 12 px.
- Impacto: A · Esforço: P · Risco: M
- Depende de: E038, E040, E042, E046
- Status: [ ]

### E064 — Trocar as listas, datas e caixas de marcar do navegador pelas do sistema

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: Há 7 listas de escolha e 3 caixas de marcar do próprio navegador, que ignoram o tema, e campos com altura própria.
- Usuário percebe: Listas de escolha têm a mesma aparência e funcionam igual no teclado em toda tela.
- Evidência: `src/pages/catalogo-spot/CatalogoSpot.tsx:309`, `src/pages/estoque/GestaoEstoque.tsx:327`, `src/pages/estoque/GestaoEstoque.tsx:504`, `src/pages/devolucoes/DevolucaoAceiteSection.tsx:109`, `src/pages/recebimento/ReceivingFormView.tsx:234`, `src/components/compras/contract/ContractPenaltiesTab.tsx:276`, `src/pages/licitacoes/Licitacoes.tsx:237`. 7 `<select>`, 3 caixas de marcar nativas, 1 data nativa; 26 campos e 22 seletores com altura própria NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Os 7 `<select>` → `Select`, `SelectTrigger`, `SelectValue`, `SelectContent` e `SelectItem`, com o `id` atual no `SelectTrigger`; `<option value="">Selecione…</option>` vira `placeholder` do `SelectValue`, porque `SelectItem` não aceita valor vazio; em src/pages/recebimento/ReceivingFormView.tsx:255 a opção "Sem vínculo" continua escolhível com `value="nenhum"`, convertido em `""` ao salvar; ano em src/pages/catalogo-spot/CatalogoSpot.tsx:309 vira texto com `String(y)`; 2) `<input type="checkbox">` → `Checkbox` com `checked` e `onCheckedChange` em src/components/compras/TransmissaoCotacaoDialog.tsx:204, src/features/layout/components/sla-settings/SupplierThresholdConfig.tsx:159 e src/pages/licitacoes/Licitacoes.tsx:237; 3) data nativa de src/pages/pedidos/PedidoDetailsDialog.tsx:743 → `Input type="date" className="h-8"`; 4) em `Input`, `Textarea` e `SelectTrigger`, apagar `h-*`, `rounded-*`, `bg-*`, `border-white/*` e `text-white`; só fica `h-8` dentro de linha de tabela; 5) nos testes de multas do contrato e de entrada no estoque, trocar `fireEvent.change` no seletor por abrir a lista e clicar na opção. Campo de arquivo não muda.
- Arquivos: `src/pages/catalogo-spot/CatalogoSpot.tsx`, `src/pages/estoque/GestaoEstoque.tsx`, `src/pages/devolucoes/DevolucaoAceiteSection.tsx`, `src/pages/recebimento/ReceivingFormView.tsx`, `src/components/compras/contract/ContractPenaltiesTab.tsx`, `src/components/compras/TransmissaoCotacaoDialog.tsx`, `src/features/layout/components/sla-settings/SupplierThresholdConfig.tsx`, `src/pages/licitacoes/Licitacoes.tsx`, `src/pages/pedidos/PedidoDetailsDialog.tsx`, `src/components/compras/__tests__/contratoMultasAnexos.test.tsx`, `src/pages/recebimento/__tests__/receivingFormViewEntradaEstoque.test.tsx`, arquivos do comando do aceite
- Aceite: `g '<select\b' | wc -l` → 0 (hoje 7); `grep -rPzo '<input\b[^>]*type="checkbox"' src --include=*.tsx --exclude-dir=vendor --exclude-dir=__tests__ | tr '\0' '\n' | grep -c '^src/'` → 0 (hoje 3); `grep -rPzo '<(?:Input|Textarea|SelectTrigger)\b(?:=>|[^>])*?\bclassName=(?:"[^"]*|\{(?:=>|[^>])*?)(?<![-\w:])(?:rounded-|bg-|h-(?!8\b)\[?\d)' src --include=*.tsx --exclude-dir=vendor --exclude-dir=__tests__ | tr '\0' '\n' | grep -c '^src/.*<'` → 0 (hoje 57)
- Impacto: M · Esforço: M · Risco: B
- Depende de: E063
- Status: [ ]

### E065 — Refazer a base da tabela: cabeçalho fixo de 40 px e linha compacta

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: A célula tem 16 px de respiro em cima e embaixo e o cabeçalho some ao rolar; nenhuma lista mostra 8 linhas num notebook.
- Usuário percebe: Mais linhas visíveis sem rolar, com o nome das colunas sempre à vista.
- Evidência: `src/components/ui/table.tsx:7`, `src/components/ui/table.tsx:49`, `src/components/ui/table.tsx:60`, `src/pages/pedidos/Pedidos.tsx:402`, `src/pages/admin/CronHeartbeatsPanel.tsx:203`. 27 telas com tabela medidas em 1366×768: 9 mostram 0 linha e nenhuma chega a 8
- Mudança: 1) src/components/ui/table.tsx:7: `Table` ganha a prop `containerClassName`; contêiner → `relative w-full overflow-auto md:max-h-[calc(100vh-16rem)] print:max-h-none`; 2) `TableHead` (:49) → `h-10 px-3 text-left align-middle text-caption text-muted-foreground sticky top-0 z-sticky bg-card after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-border`; 3) `TableCell` (:60) → `px-3 py-2 align-middle text-body`; nas duas fica a regra da caixa de marcar; `numeric`, criado em E055, não muda; 4) nas 11 tabelas dentro de uma caixa com `max-h-*` e `overflow-auto` (como src/pages/admin/CronHeartbeatsPanel.tsx:203 e src/pages/pagamentos/TrilhaFinanceiraPanel.tsx:170), tirar essas duas classes da caixa e passar a altura em `containerClassName`: sem isso o cabeçalho não fica fixo; 5) apagar o `bg-*` dos 8 `TableHeader` e os `pl-*`, `pr-*` e `py-6` próprios de `TableHead` e `TableCell`; em src/components/security/PermissionMatrix.tsx:171 o recuo passa para o texto, `<span className="pl-6">`; 6) célula de texto longo que hoje quebra em 3 linhas ou mais: `max-w-[280px] truncate` com `title`. O respiro das linhas de lista vazia fica com E074.
- Arquivos: `src/components/ui/table.tsx`, `src/pages/pedidos/Pedidos.tsx`, `src/pages/fornecedores/Fornecedores.tsx`, `src/pages/pagamentos/Pagamentos.tsx`, `src/pages/pagamentos/TrilhaFinanceiraPanel.tsx`, `src/pages/contratos/Contratos.tsx`, `src/pages/admin/CronHeartbeatsPanel.tsx`, `src/pages/admin/ScimProvisioningLog.tsx`, `src/components/auditoria/SecurityDefinerPanel.tsx`, `src/components/security/PermissionMatrix.tsx`, arquivos do comando do aceite
- Aceite: `grep -rPzo '<(?:Table(?:Head|Cell))\b(?:=>|[^>])*?\bclassName=(?:"[^"]*|\{(?:=>|[^>])*?)(?<![-\w:])p[lr]-\d' src --include=*.tsx --exclude-dir=vendor --exclude-dir=__tests__ | tr '\0' '\n' | grep -c '^src/.*<'` → 0 (hoje 27); `g '<TableHeader[^>]*bg-' | wc -l` → 0 (hoje 8). Em 1366 px, linha de texto simples mede no máximo 44 px e o cabeçalho 40 px em /admin/cambio, /auditoria e /documentos-fiscais; ao rolar a lista, o cabeçalho continua visível.
- Impacto: A · Esforço: M · Risco: M
- Depende de: E001, E038, E042, E048, E055
- Status: [ ]

### E066 — Passar as 18 tabelas feitas à mão para o componente de tabela

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: Dezoito tabelas foram montadas à mão, cada uma com altura de linha e cabeçalho próprios.
- Usuário percebe: Todas as listas têm a mesma cara, inclusive a comparação de cotações e a saúde do sistema.
- Evidência: `src/components/compras/ComparadorCotacoes.tsx:505`, `src/components/compras/RiskHeatMap.tsx:172`, `src/components/compras/SourcingHistoryConsole.tsx:895`, `src/pages/admin/HealthDashboard.tsx:521`, `src/pages/admin/ScanRunsSlaCard.tsx:104`, `src/pages/admin-telemetria/AdminTelemetria.tsx:305`, `src/pages/sourcing/RFxDetails.tsx:345`. 18 tabelas em 13 arquivos (5 em HealthDashboard.tsx) NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: Nos 13 arquivos do comando do aceite: 1) `<table>` → `Table`, `<thead>` → `TableHeader`, `<tbody>` → `TableBody`, `<tr>` → `TableRow`, `<th>` → `TableHead`, `<td>` → `TableCell`, importados de src/components/ui/table.tsx; 2) apagar respiro (`p-*`, `py-*`, `px-*`), tamanho de texto, `border-b`, `border-collapse`, fundo do cabeçalho e listras `bg-muted/20`; 3) coluna de valor, quantidade, percentual e tempo → `numeric`; 4) manter `colSpan`, `key`, `onClick`, `aria-*`, `data-testid`, alinhamento e as cores que dizem algo (melhor preço, faixa de risco); 5) a caixa `overflow-auto` ou `overflow-x-auto` em volta sai, porque o componente já rola; em src/components/compras/ComparadorCotacoes.tsx:503-504 ficam a `ScrollArea` e a largura mínima de 600 px, com `containerClassName="overflow-visible md:max-h-none"`; 6) em src/pages/admin/DeveloperDocs.tsx:361, trocar também as peças `th` e `td` do mesmo bloco de texto formatado.
- Arquivos: `src/components/compras/ComparadorCotacoes.tsx`, `src/components/compras/RiskHeatMap.tsx`, `src/components/compras/SourcingHistoryConsole.tsx`, `src/components/compras/visual-comparador/ComparadorCharts.tsx`, `src/pages/admin/AlertSubscriptionsPanel.tsx`, `src/pages/admin/HealthDashboard.tsx`, `src/pages/admin/DeveloperDocs.tsx`, `src/pages/admin/AlertDetail.tsx`, `src/pages/admin/ScanRunsSlaCard.tsx`, `src/pages/admin-telemetria/AdminTelemetria.tsx`, `src/pages/relatorios/RelatoriosCharts.tsx`, `src/pages/buyer/BuyerPerformanceDashboard.tsx`, `src/pages/sourcing/RFxDetails.tsx`
- Aceite: `g '<table\b' | grep -v 'src/components/ui/table.tsx' | wc -l` → 0 (hoje 18); `g '<(th|td|thead|tbody)\b' | grep -v 'src/components/ui/table.tsx' | wc -l` → 0 (hoje 209).
- Impacto: M · Esforço: M · Risco: B
- Depende de: E055, E065
- Status: [ ]

### E067 — Travar o selo em 12 px, com variantes para sucesso, alerta e informação

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: O selo só tem quatro variantes; as telas inventam o resto com letra de 8 a 10 px e cor própria.
- Usuário percebe: A situação de cada item fica legível e com a mesma cor em toda tela.
- Evidência: `src/components/ui/badge.tsx:7`, `src/components/ui/badge.tsx:11`, `src/components/compras/RiskHeatMap.tsx:209`, `src/components/compras/ComparadorCotacoes.tsx:522`, `src/pages/admin/DbHealthPanel.tsx:39`. 572 selos, 346 com ajuste próprio; 186 com letra em tamanho avulso NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) src/components/ui/badge.tsx:7: base → `inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-transparent px-2 py-0.5 text-caption`, sem `hover:` e sem anel de foco; 2) variantes (:11-14): `default` `bg-primary/10 text-primary-text`; `secondary` `bg-secondary text-secondary-foreground`; `outline` `border-border text-foreground`; `destructive` continua cheia, `bg-destructive text-destructive-foreground`, só para contador e nível crítico; novas `success` `bg-success/10 text-success-text`, `warning` `bg-warning/10 text-warning-text`, `info` `bg-info/10 text-info-text`, `danger` `bg-destructive/10 text-destructive-text` e `neutral` `bg-muted text-muted-foreground`; 3) nos `<Badge>` do comando do aceite, apagar tamanho de letra, `font-*`, `uppercase`, `tracking-*`, `rounded-*`, `bg-*`, `text-*` e `border-*` de cor e escolher a variante pela cor atual: verde → `success`; âmbar, amarelo ou laranja → `warning`; azul ou ciano → `info`; vermelho ou rosa → `danger`; roxo ou primária → `default`; cinza ou branco → `neutral`; 4) texto escrito em maiúsculas dentro do selo ("CRÍTICO") → "Crítico". Selo cuja cor vem de um mapa de situação fica com E068: ali só saem tamanho e caixa alta.
- Arquivos: `src/components/ui/badge.tsx`, `src/pages/pedidos/Pedidos.tsx`, `src/pages/admin/DbHealthPanel.tsx`, `src/pages/admin/HistoricoSaudeBancoPanel.tsx`, `src/components/compras/ComparadorCotacoes.tsx`, arquivos do comando do aceite
- Aceite: `grep -rPzo '<(?:Badge)\b(?:=>|[^>])*?\bclassName=(?:"[^"]*|\{(?:=>|[^>])*?)(?<![-\w:])(?:text-(?:xs|sm|base|\[)|bg-|uppercase|font-|tracking-|rounded-)' src --include=*.tsx --exclude-dir=vendor --exclude-dir=__tests__ | tr '\0' '\n' | grep -c '^src/.*<'` → 0 (hoje 320). Em /pedidos, /pagamentos e /qualificacao-fornecedores, todo selo mede 12 px de letra.
- Impacto: A · Esforço: G · Risco: B
- Depende de: E039, E044, E053
- Status: [ ]

### E068 — Reunir os 41 mapas de situação e cor em um só

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: Cada tela tem a própria tabela de situação e cor, e a mesma situação muda de cor e de nome de uma tela para outra.
- Usuário percebe: "Em trânsito" tem a mesma cor e o mesmo nome no pedido, no celular, no Kanban e no portal do fornecedor.
- Evidência: `src/components/compras/HistoricoComprasModal.tsx:28`, `src/pages/pedidos/Pedidos.tsx:46`, `src/components/pedidos/PedidoMobileCard.tsx:73`, `src/components/compras/KanbanBoard.tsx:204`, `src/components/compras/SolicitacaoKanban.tsx:59`, `src/pages/acompanhamento/AcompanhamentoHelpers.ts:107`, `src/pages/portal-fornecedor/portalFornecedorData.ts:114`. 41 mapas em 35 arquivos; pedido em trânsito sai em âmbar, violeta, roxo, índigo e na cor primária, e uma vez como "In Transit" NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Criar src/lib/situacoes.ts com `SITUACOES[assunto][valor] = { rotulo, variante, icone }` para os assuntos solicitacao, pedido, pagamento, cotacao, contrato, devolucao, sourcing, licitacao, fornecedor, documento, risco, prioridade e severidade, com os mesmos valores dos mapas de hoje e rótulo em português, sem caixa alta; 2) variante por sentido: `warning` = pendente, aguardando, parcial, alta, médio; `info` = aprovado, enviado, agendado, publicado, em andamento, em análise, em trânsito; `success` = entregue, pago, concluído, ativo, homologado, qualificado, baixo; `danger` = atrasado, rejeitado, bloqueado, expirado, urgente, alto risco, crítico; `neutral` = rascunho, inativo, cancelado, encerrado, deserto, normal, baixa; 3) criar src/components/ui/selo-situacao.tsx: `<SeloSituacao assunto valor />` desenha `Badge` com ícone de 12 px e texto; valor desconhecido → `neutral` com o próprio valor; 4) apagar os mapas do comando do aceite e usar `SeloSituacao`; filtros e ações em lote que listam situações leem `Object.entries(SITUACOES.<assunto>)`; 5) ajustar no mesmo PR os testes que importam esses mapas e criar situacoes.test.ts. Continuam: timelineConfig.ts, `StatusIndicator` e usePurchaseHistory.ts.
- Arquivos: `src/lib/situacoes.ts`, `src/components/ui/selo-situacao.tsx`, `src/lib/__tests__/situacoes.test.ts`, `src/pages/pedidos/Pedidos.tsx`, `src/pages/pedidos/PedidoDetailsDialog.tsx`, `src/components/pedidos/PedidoMobileCard.tsx`, `src/pages/pagamentos/Pagamentos.tsx`, `src/pages/portal-fornecedor/portalFornecedorData.ts`, `src/components/compras/SolicitacaoKanban.tsx`, `src/pages/devolucoes/devolucoesData.ts`, arquivos do comando do aceite
- Aceite: `g '(const|function) (statusConfig|statusColors|statusLabels|getStatusColor|getStatusBadgeColor|getStatusConfig|getSeverityBadge|severityBadge|STATUS_MAP|CREDITO_STATUS_MAP|prioridadeConfig|priorityConfig|riskLevelConfig|severityConfig|severityStyles|SEV_STYLES|docStatusConfig|statusPedido|statusCotacao|CLASSE_STATUS_FORNECEDOR)\b' | grep -vE '/(SavingsGoalPanel|BulkOperationsPreview|timelineConfig|usePurchaseHistory|StepAndHealth)\.' | wc -l` → 0 (hoje 41). O teste novo confere que cada valor aceito pelo banco em solicitação, pedido, pagamento, cotação, contrato e devolução tem rótulo e variante.
- Impacto: A · Esforço: G · Risco: M
- Depende de: E067
- Status: [ ]

### E069 — Travar o cabeçalho de página em 24 px e um só formato

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: O cabeçalho pronto muda de 24 para 30 px conforme a largura, tem 6 animações de entrada e carrega partes que nenhuma tela usa.
- Usuário percebe: As telas que já usam o cabeçalho abrem iguais: nome, uma frase de apoio e as ações à direita.
- Evidência: `src/components/ui/page-header.tsx:119`, `src/components/ui/page-header.tsx:107`, `src/components/ui/page-header.tsx:67`, `src/components/ui/page-header.tsx:77`, `src/components/ui/page-header-extras.tsx:48`, `src/pages/solicitacoes/Solicitacoes.tsx:31`. 6 usos em 5 telas; 7 opções e 3 componentes extras sem nenhum uso; as outras telas montam o título em 24, 30 ou 36 px
- Mudança: Em src/components/ui/page-header.tsx: 1) trocar todo `motion.*` por elemento comum; 2) `h1` (:119) → `text-page-title text-foreground`; descrição (:134) → `text-body text-muted-foreground max-w-2xl`; 3) caixa do ícone (:107) → `hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-text`, ícone `h-5 w-5`; sem sombra nem gradiente; 4) contêiner → `flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between`; bloco de ações → `flex flex-wrap gap-2 sm:shrink-0`; 5) ações: a primeira da lista é `default` e as demais `outline`, salvo `variant` informada; `loading` da ação passa para a prop `loading` do `Button`; 6) aceitar `children` ao lado das ações, para seletor ou menu; 7) apagar as opções sem uso: `badge`, `breadcrumbs`, `tabs`, `compact`, `showBack`, `backHref` e `gradient`; 8) apagar src/components/ui/page-header-extras.tsx, a linha :11 que o repassa e a importação sem uso em src/pages/solicitacoes/Solicitacoes.tsx:31; 9) em src/pages/portal-fornecedor/PortalFornecedor.tsx:174-181, "Trocar Fornecedor" entra em `actions` com `variant: 'outline'`. Trocar o título montado à mão das outras telas fica com a etapa de cada tela.
- Arquivos: `src/components/ui/page-header.tsx`, `src/components/ui/page-header-extras.tsx`, `src/pages/solicitacoes/Solicitacoes.tsx`, `src/pages/portal-fornecedor/PortalFornecedor.tsx`
- Aceite: `grep -cE 'md:text-3xl|motion\.|breadcrumbs|gradient' src/components/ui/page-header.tsx` → 0 (hoje 32); `grep -rnE 'PageHeaderStats|PageHeaderQuickActions|PageHero' src | wc -l` → 0 (hoje 7). `h1` mede 24 px em /estoque, /licitacoes, /recebimento, /catalogo-produtos e /portal-fornecedor a 375, 1366 e 1920 px, e o cabeçalho inteiro no máximo 64 px a 1366 px.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E038, E039, E058
- Status: [ ]

### E070 — Tirar a margem e a largura repetidas dentro das telas

- Onda: 4 Componentes base
- Tipo: Ajuste
- Problema: Vinte e uma telas somam a própria margem à do sistema, e algumas ainda definem uma largura própria e se centralizam.
- Usuário percebe: O conteúdo começa sempre na mesma linha vertical e aproveita a largura do monitor.
- Evidência: `src/features/layout/components/MainLayout.tsx:194`, `src/components/navigation/RouteSkeleton.tsx:43`, `src/pages/admin/HealthDashboard.tsx:407`, `src/pages/admin/ERPConnections.tsx:310`, `src/pages/compliance/ComplianceDashboard.tsx:66`, `src/pages/perfil/MeuPerfil.tsx:77`, `src/pages/recebimento/RecebimentoOffline.tsx:604`. 21 telas com margem dobrada (56 a 64 px de cada lado); 5 larguras próprias diferentes
- Mudança: 1) src/features/layout/components/MainLayout.tsx:194: `md:p-8` → `md:p-6`, mantendo `p-4`, o respiro de baixo de E004 (`pb-24 md:pb-24`), `max-w-[1600px]` e `mx-auto`; 2) src/components/navigation/RouteSkeleton.tsx:43: tirar o `p-4 md:p-6` em volta do carregando; 3) nas linhas do comando do aceite, o elemento raiz da tela perde `container`, `mx-auto`, `p-4`, `p-6`, `md:p-6`, `py-8`, `pb-20` e `max-w-*` e fica só `space-y-6`; `space-y-4` da raiz também vira `space-y-6`; 4) formulário e leitura ficam `max-w-4xl space-y-6`, encostados à esquerda, sem `mx-auto`, para o título não mudar de lugar: src/pages/perfil/MeuPerfil.tsx:70 e :77, src/pages/admin/SSOConfig.tsx:141, src/pages/admin/AlertDetail.tsx:233, src/pages/recebimento/RecebimentoOffline.tsx:604 e src/pages/sourcing/RFxCreate.tsx:421. Login, termos, privacidade e as páginas internas de teste ficam fora do sistema e não mudam. A animação `animate-fade-in` da raiz não muda: já dura 0,2 s.
- Arquivos: `src/features/layout/components/MainLayout.tsx`, `src/components/navigation/RouteSkeleton.tsx`, `src/pages/admin/HealthDashboard.tsx`, `src/pages/admin/DependencyHealth.tsx`, `src/pages/admin/ERPConnections.tsx`, `src/pages/admin/SSOConfig.tsx`, `src/pages/compliance/ComplianceDashboard.tsx`, `src/pages/perfil/MeuPerfil.tsx`, `src/pages/recebimento/RecebimentoOffline.tsx`, `src/pages/sourcing/RFxCreate.tsx`, arquivos do comando do aceite
- Aceite: `g '^ {4,8}(<(div|motion\.div)[^>]*|className=)"?[^"]*"?[^"]*\b(container mx-auto|space-y-[0-9]+ p-[46]|p-[46] (space-y|max-w)|max-w-[2-7]xl mx-auto|mx-auto (py-8|space-y))' src/pages | grep -v 'src/pages/legal/' | wc -l` → 0 (hoje 25). Em 1366 px com o menu aberto, a borda esquerda do `h1` fica no mesmo x em /pedidos, /perfil, /recebimento, /compliance, /admin/health, /admin/erp e /admin/sso (tolerância de 2 px).
- Impacto: A · Esforço: M · Risco: B
- Depende de: E004, E050
- Status: [ ]

### E071 — Criar um só cartão de indicador e aposentar os 6 atuais

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: Há 6 componentes de indicador diferentes, com respiro de 12 a 32 px e número de 20 a 30 px; o maior repete o valor anterior e a meta em blocos extras.
- Usuário percebe: A faixa de números ocupa menos da metade da altura e sobra espaço para a lista.
- Evidência: `src/components/compras/executive/ExecutiveMetricCard.tsx:31`, `src/components/compras/EnhancedKpiCard.tsx:33`, `src/features/aprovacoes/components/ApprovalStats.tsx:54`, `src/pages/relatorios/RelatoriosCharts.tsx:77`, `src/pages/admin/DbHealthPanel.tsx:35`, `src/pages/admin/HistoricoSaudeBancoPanel.tsx:70`. 6 componentes com 47 usos em 11 arquivos
- Mudança: 1) Criar src/components/ui/indicador.tsx (`Indicador`) com as props de `ExecutiveMetricCard`, para a troca ser direta: `title`, `value` (número ou texto), `format`, `icon`, `subtitle`, `previousValue`, `change`, `invertChange`, `target`, `urgent`, `critical`, `trendData`, `onClick`, mais `tom` (default, success, warning, danger, info) e `loading`; 2) desenho: `Card` com `p-4`, altura máxima de 88 px; ícone de 20 px em caixa `h-9 w-9 rounded-lg` na cor do `tom`; rótulo `text-caption text-muted-foreground`; na linha de baixo o número `text-metric tabular-nums whitespace-nowrap` (como em E007: valor em reais a partir de 10 milhões usa `formatCurrencyCompact`, e o `title` traz o valor inteiro) e, ao lado, em `text-caption`, a variação com seta e o texto de apoio, que trunca com `title`; meta vira "72% da meta" e só aparece com `target !== undefined && target > 0`, `urgent` "3 urgentes", `critical` "2 críticos"; valor anterior vai no `title` da variação; `trendData` desenha `Sparkline` de 60 por 20 px à direita; com `onClick` a raiz é `<button>`; 3) fileira: `grid gap-4 sm:grid-cols-2 lg:grid-cols-4`; os 6 indicadores de src/components/pagamentos/PagamentoAdvancedKPIs.tsx continuam em `lg:grid-cols-3`, como em E007; 4) trocar `ExecutiveMetricCard`, `EnhancedKpiCard`, `StatCard`, `KPICards` e as duas `Metrica` e apagar os antigos, a pasta src/components/compras/enhanced-kpi e seus testes; 5) no teste ComprasDashboard.vencimento, simular `Indicador`. `ComparisonMetricCard` fica: mostra dois compradores lado a lado. Indicador montado direto na tela fica com a etapa da tela.
- Arquivos: `src/components/ui/indicador.tsx`, `src/components/compras/executive/ExecutiveMetricCard.tsx`, `src/components/compras/EnhancedKpiCard.tsx`, `src/components/compras/enhanced-kpi/EnhancedKpiHelpers.tsx`, `src/components/compras/ExecutiveDashboard.tsx`, `src/components/pagamentos/PagamentoAdvancedKPIs.tsx`, `src/pages/pedidos/PedidosKPIs.tsx`, `src/pages/solicitacoes/Solicitacoes.tsx`, `src/pages/fornecedores/Fornecedores.tsx`, `src/pages/devolucoes/Devolucoes.tsx`, `src/pages/dashboard/ComprasDashboard.tsx`, `src/pages/relatorios/RelatoriosCharts.tsx`, `src/features/aprovacoes/components/ApprovalStats.tsx`, `src/pages/admin/DbHealthPanel.tsx`, `src/pages/admin/HistoricoSaudeBancoPanel.tsx`, `src/pages/dashboard/__tests__/ComprasDashboard.vencimento.test.tsx`
- Aceite: `g '\b(ExecutiveMetricCard|EnhancedKpiCard|KPICards|StatCard|Metrica)\b' | wc -l` → 0 (hoje 64). Em 1366 px, cada indicador de /pedidos, /pagamentos, /fornecedores e /devolucoes mede no máximo 88 px de altura.
- Impacto: A · Esforço: G · Risco: M
- Depende de: E007, E038, E044, E061
- Status: [ ]

### E072 — Padronizar as janelas em 4 larguras, com título e botões no mesmo lugar

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: A largura de cada janela é escolhida à mão, em 12 medidas, e o tamanho pronto do componente nunca é usado.
- Usuário percebe: As janelas ficam do tamanho do conteúdo, não encostam na borda do celular e sempre cabem na altura da tela.
- Evidência: `src/components/ui/dialog.tsx:30`, `src/components/ui/dialog.tsx:47`, `src/components/ui/dialog.tsx:79`, `src/pages/admin/ERPConnections.tsx:592`, `src/pages/estoque/GestaoEstoque.tsx:320`. 71 de 105 janelas com largura própria, em 12 medidas; 37 com altura própria; 0 usam `size` NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) src/components/ui/dialog.tsx:30-36: `dialogSizeClass` → `sm` `max-w-md` (448 px), `md` `max-w-[640px]`, `lg` `max-w-4xl` (896 px), `xl` `max-w-6xl` (1152 px); saem `default` e `full`, sem uso; valor padrão (:41) → `size = "md"`; 2) :47: `w-full` → `w-[calc(100vw-2rem)]`, `sm:rounded-lg` → `rounded-xl`, acrescentar `max-h-[85vh] overflow-y-auto`, mantendo `p-6`; 3) `DialogTitle` (:79) → `text-section text-foreground`; `DialogHeader` (:65) → `text-left`; `DialogFooter` (:69) → `flex flex-col-reverse gap-2 sm:flex-row sm:justify-end`, com o botão principal por último no código; 4) nos `<DialogContent>` do comando do aceite, apagar `max-w-*`, `sm:max-w-*` e `max-h-*` e usar: `max-w-md` e `[425px]` → `size="sm"`; `max-w-lg`, `xl`, `2xl`, `[550px]` → `md`; `3xl`, `[760px]`, `4xl` → `lg`; `5xl`, `6xl`, `7xl` → `xl`; 5) apagar também `rounded-*`, `bg-*`, `border-white/*` e respiro próprio, salvo `p-0` de janela com cabeçalho próprio; nela, `overflow-hidden` com rolagem interna continua valendo. Exceção: src/features/layout/components/SupplierChat.tsx:271 → `size="lg" className="h-[min(600px,85vh)] grid-rows-[minmax(0,1fr)] overflow-hidden p-0 gap-0 max-md:min-h-dvh max-md:w-screen max-md:rounded-none"`, para o chat seguir em tela cheia no celular (E034). Traduzir "Close" fica com E121; o pedido de confirmação, com E113.
- Arquivos: `src/components/ui/dialog.tsx`, `src/pages/admin/ERPConnections.tsx`, `src/pages/estoque/GestaoEstoque.tsx`, `src/pages/pedidos/PedidoDetailsDialog.tsx`, `src/components/compras/ContractDetailsModal.tsx`, `src/components/compras/FornecedorModal.tsx`, arquivos do comando do aceite
- Aceite: `grep -rPzo '<(?:DialogContent)\b(?:=>|[^>])*?\bclassName=(?:"[^"]*|\{(?:=>|[^>])*?)max-[wh]-' src --include=*.tsx --exclude-dir=vendor --exclude-dir=__tests__ | tr '\0' '\n' | grep -c '^src/.*<'` → 0 (hoje 72). Em 375 px, a janela "Novo Item" de /estoque tem 16 px livres de cada lado; em 1366×768, nenhuma janela passa de 653 px de altura.
- Impacto: M · Esforço: M · Risco: B
- Depende de: E034, E038, E046, E048, E058
- Status: [ ]

### E073 — Dar às abas uma só aparência, sem apertar os nomes no celular

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: A lista de abas tem altura, canto e fundo diferentes por tela, e as grades de 3 a 6 colunas espremem os nomes no celular.
- Usuário percebe: Dá para ver qual aba está aberta e alcançar todas deslizando o dedo.
- Evidência: `src/components/ui/tabs.tsx:15`, `src/components/ui/tabs.tsx:30`, `src/pages/seguranca/Seguranca.tsx:138`, `src/pages/fornecedores/SupplierPerformance.tsx:49`, `src/pages/pedidos/PedidoDetailsDialog.tsx:462`, `src/pages/sourcing/Sourcing.tsx:228`, `src/pages/historico/HistoricoCompras.tsx:468`. 30 listas de abas em 30 arquivos; alturas de 40, 44, 48, 56 e 64 px NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) src/components/ui/tabs.tsx:15 (`TabsList`) → `flex h-10 w-full items-center justify-start gap-1 overflow-x-auto rounded-lg bg-muted p-1 text-muted-foreground sm:w-fit sm:max-w-full`; 2) :30 (`TabsTrigger`) → `inline-flex h-8 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md px-3 text-body font-medium transition-colors hover:text-foreground`, ativa `data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm`, mantendo o foco e o `disabled:` atuais; 3) nas 30 telas, apagar de `TabsList` e `TabsTrigger` as classes de grade (`grid`, `grid-cols-*`), altura, respiro, fundo, borda, canto, desfoque, tamanho e cor de texto, inclusive as que começam com `data-[state=active]:`; ficam só margem e `flex-1`; 4) as abas com linha embaixo de src/pages/sourcing/Sourcing.tsx:228 e src/pages/sourcing/RFxDetails.tsx:163 passam ao mesmo desenho; 5) em src/pages/seguranca/Seguranca.tsx:138, as 17 abas ficam numa linha que rola. Nome escondido no celular e agrupamento ficam com E103 e E142.
- Arquivos: `src/components/ui/tabs.tsx`, `src/pages/seguranca/Seguranca.tsx`, `src/pages/fornecedores/SupplierPerformance.tsx`, `src/pages/pedidos/PedidoDetailsDialog.tsx`, `src/pages/sourcing/Sourcing.tsx`, `src/pages/sourcing/RFxDetails.tsx`, `src/pages/relatorios/Relatorios.tsx`, `src/pages/pagamentos/Pagamentos.tsx`, `src/pages/historico/HistoricoCompras.tsx`, arquivos do comando do aceite
- Aceite: `grep -rPzo '<(?:Tabs(?:List|Trigger))\b(?:=>|[^>])*?\bclassName=(?:"[^"]*|\{(?:=>|[^>])*?)(?:rounded-|bg-|border|text-|(?<![-\w:])(?:h-|p[xy]?-|grid))' src --include=*.tsx --exclude-dir=vendor --exclude-dir=__tests__ | tr '\0' '\n' | grep -c '^src/.*<'` → 0 (hoje 67). Em 375 px, nenhum nome de aba quebra nem é cortado em /historico-compras e /supplier-performance, e a lista mede 40 px de altura.
- Impacto: M · Esforço: M · Risco: B
- Depende de: E038, E046, E047
- Status: [ ]

### E074 — Usar um só estado de lista vazia, compacto e com próximo passo

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: Quando não há dados, a maioria das telas mostra só uma frase solta, sem dizer o que fazer.
- Usuário percebe: A lista vazia explica o motivo e oferece o botão do próximo passo.
- Evidência: `src/components/ui/illustrated-empty-state.tsx:39`, `src/components/ui/illustrated-empty-state.tsx:128`, `src/components/compras/ActiveSourcingWidget.tsx:81`, `src/components/admin/telemetry/AppLogsView.tsx:94`, `src/pages/admin/PunchOutCatalogs.tsx:214`, `src/pages/fornecedores/Fornecedores.tsx:339`, `src/pages/buyer/buyerDashboardHelpers.tsx:45`. 42 frases soltas com respiro próprio em 30 arquivos contra 16 usos do componente; 14 modelos prontos sem uso NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) src/components/ui/illustrated-empty-state.tsx: tamanho padrão passa a ser `sm`: ícone de 24 px em círculo `h-12 w-12 rounded-full bg-muted text-muted-foreground` no lugar da ilustração, `px-4 py-8`, título `text-card-title`, frase `text-body text-muted-foreground`; `default` mantém a ilustração e é pedido só nos 3 usos de src/features/auth/components/ProtectedRoute.tsx; apagar `lg`, `animated` e as animações; o ícone do botão só aparece quando vem em `action.icon` (sai o "+" automático); 2) apagar os 14 modelos sem uso (:128 até o fim); 3) trocar as frases do comando do aceite pelo componente; em tabela, `<TableRow><TableCell colSpan={n} className="p-0">` com ele e `className="border-0 bg-transparent"`; título = a frase atual sem ponto; frase de apoio: "Mude a busca ou os filtros" quando há filtro ligado, ou o que faz a lista encher; botão só onde a tela já tem a ação de cadastrar, chamando a mesma função; 4) `EmptyState` de src/pages/buyer/buyerDashboardHelpers.tsx:45 → o componente; 5) "Nenhum item" em cada coluna de src/pages/kanban/KanbanWorkflow.tsx:232 continua frase, com `py-4`. Falha de leitura não é vazio: fica com E107.
- Arquivos: `src/components/ui/illustrated-empty-state.tsx`, `src/features/auth/components/ProtectedRoute.tsx`, `src/components/compras/ActiveSourcingWidget.tsx`, `src/components/admin/telemetry/AppLogsView.tsx`, `src/pages/admin/PunchOutCatalogs.tsx`, `src/pages/admin/WorkflowAdmin.tsx`, `src/pages/admin/HealthDashboard.tsx`, `src/pages/fornecedores/Fornecedores.tsx`, `src/pages/buyer/buyerDashboardHelpers.tsx`, `src/pages/kanban/KanbanWorkflow.tsx`, arquivos do comando do aceite
- Aceite: `grep -rPzo 'className="[^"]*\bpy-(?:8|10|12|14|16|20)\b[^"]*"[^<>]*>\s*(?:\{[^{}]*\}\s*)?(?:Nenhum|Sem |Não há|Ainda não|Clique em)' src --include=*.tsx --exclude-dir=vendor --exclude-dir=__tests__ | tr '\0' '\n' | grep -c '^src/'` → 0 (hoje 42); `grep -cE 'export const (Empty|Contextual|Inline)' src/components/ui/illustrated-empty-state.tsx` → 0 (hoje 14). Com a lista vazia, /admin/punchout mostra ícone, título, frase e o botão de cadastrar.
- Impacto: M · Esforço: M · Risco: B
- Depende de: E038, E058, E065
- Status: [ ]

### E075 — Dar ao carregamento a forma da tela e mostrá-lo nas 6 telas que abrem vazias

- Onda: 4 Componentes base
- Tipo: Correção
- Problema: Ao abrir uma tela, o bloco de carregamento é mais alto que a janela e o conteúdo pula; em 6 telas nem há carregamento, e aparece "nenhum registro" antes dos dados ou quando a leitura falha.
- Usuário percebe: A tela não salta mais ao carregar nem diz que está vazia quando ainda está carregando ou quando a leitura falhou.
- Evidência: `src/components/ui/skeletons/LayoutSkeletons.tsx:176`, `src/components/ui/skeletons/DomainSkeletons.tsx:6`, `src/features/layout/components/Shell.tsx:15`, `src/pages/buyer/buyerDashboardHelpers.tsx:25`, `src/pages/compliance/ComplianceDashboard.tsx:38`, `src/components/compras/ExecutiveDashboard.tsx:63`, `src/pages/kanban/KanbanWorkflow.tsx:43`, `src/pages/recompra/RecompraInteligente.tsx:20`. 19 esqueletos nunca usados e 2 com o mesmo nome; 6 telas ignoram o carregamento e 12 pontos mostram só texto; no erro, /kanban exibe 7 colunas com "Nenhum item"
- Mudança: 1) src/components/ui/skeletons/LayoutSkeletons.tsx: `data-skeleton` na raiz dos 6; `FullPageSkeleton` (:176) `min-h-screen` → `min-h-[calc(100vh-12rem)]`; `TableSkeleton` com linhas e cabeçalho `h-10 px-3` e prop `indicadores` que põe N blocos de 88 px em cima; `KPICardSkeleton` com 88 px; 2) Shell.tsx:15: `PageLoader` → `FullPageSkeleton`; `PageLoader` segue de tela cheia no login; 3) apagar DomainSkeletons.tsx, `PulseSkeleton`, `WaveSkeleton`, `ProgressSkeleton`, suas linhas em contextual-skeletons.tsx e o `DashboardSkeleton` de buyerDashboardHelpers.tsx:25; 4) Pedidos, Pagamentos, Fornecedores e Contratos: `<TableSkeleton indicadores={4} rows={8} columns={6} />`; 5) enquanto carrega: ComplianceDashboard.tsx (`loading`) e ExecutiveDashboard.tsx (`realDataLoading`) → `DashboardSkeleton`; SSOConfig.tsx (`isLoading`) e MeuPerfil.tsx (`loading` de `useAuth`, antes do aviso da :68) → `FormSkeleton`; 6) textos "Carregando…" do comando do aceite e de DocumentosFiscais.tsx:529 → 3 linhas `Skeleton h-4`, em tabela dentro das células; 7) KanbanWorkflow.tsx:43: ler `isLoading, error, refetch`; na :172, carregando → `<KanbanSkeleton columns={5} />`; com erro → `IllustratedEmptyState` "Não foi possível carregar o quadro", "A leitura falhou. Isso não significa que não há solicitações." e botão "Tentar de novo" (`refetch`), dentro de `role="alert"`; 8) RecompraInteligente.tsx:20: ler também `isError, refetch`; carregando → 5 linhas de 8 células `Skeleton h-4`; com erro → linha `colSpan={8}` com `role="alert"`, "Não foi possível carregar as sugestões" e "Tentar de novo"; vazio só com `!isLoading && !isError`; botão "Gerar Sugestões" desligado e indicadores com "—" nos dois casos; as duas mutações de descartar e aceitar ganham `onError` com `toast.error`.
- Arquivos: `src/components/ui/skeletons/LayoutSkeletons.tsx`, `src/components/ui/skeletons/SkeletonPrimitives.tsx`, `src/components/ui/skeletons/DomainSkeletons.tsx`, `src/components/ui/contextual-skeletons.tsx`, `src/features/layout/components/Shell.tsx`, `src/pages/buyer/buyerDashboardHelpers.tsx`, `src/pages/buyer/BuyerPerformanceDashboard.tsx`, `src/pages/pedidos/Pedidos.tsx`, `src/pages/pagamentos/Pagamentos.tsx`, `src/pages/fornecedores/Fornecedores.tsx`, `src/pages/contratos/Contratos.tsx`, `src/pages/documentos/DocumentosFiscais.tsx`, `src/pages/compliance/ComplianceDashboard.tsx`, `src/components/compras/ExecutiveDashboard.tsx`, `src/pages/admin/SSOConfig.tsx`, `src/pages/perfil/MeuPerfil.tsx`, `src/pages/kanban/KanbanWorkflow.tsx`, `src/pages/recompra/RecompraInteligente.tsx`, arquivos do comando do aceite
- Aceite: `g '>[^<{]*Carregando[^<]*<' src/pages | grep -vE 'pages/auth/|<Badge' | wc -l` → 0 (hoje 11); `grep -cE 'const \{ data: (solicitacoes|suggestions, isLoading) \} = useQuery' src/pages/kanban/KanbanWorkflow.tsx` → 0 (hoje 1); `grep -c 'const { data: suggestions, isLoading }' src/pages/recompra/RecompraInteligente.tsx` → 0 (hoje 1); `ls src/components/ui/skeletons/ | grep -c DomainSkeletons` → 0 (hoje 1). Com a resposta atrasada em 2 s, as 6 telas mostram `[data-skeleton]` e nunca a frase de vazio antes do fim. Com a leitura falhando, /kanban e /recompra-inteligente mostram a mensagem e "Tentar de novo". Em /pedidos, /pagamentos e /fornecedores a 1366 px, a 1ª linha do esqueleto e a da tela pronta diferem no máximo 16 px.
- Impacto: A · Esforço: G · Risco: B
- Depende de: E065, E070, E071, E074
- Status: [ ]

### E076 — Criar uma só paginação e usar nas 5 telas que têm

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: Cinco telas têm paginação em quatro desenhos, com "Próximo" numa e "Próxima" noutra, e em Pedidos não se vê em que página se está.
- Usuário percebe: Trocar de página funciona igual em todas as listas, e sempre se vê quantos itens existem.
- Evidência: `src/pages/auditoria/Auditoria.tsx:381`, `src/pages/pedidos/Pedidos.tsx:519`, `src/pages/solicitacoes/Solicitacoes.tsx:640`, `src/pages/fornecedores/Fornecedores.tsx:483`, `src/pages/catalogo-produtos/CatalogoProdutos.tsx:348`, `src/hooks/catalogoPaginacao.ts:34`. 5 telas, 4 desenhos, 2 funções `totalDePaginas` com argumentos trocados NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Criar src/components/ui/paginacao.tsx: `Paginacao` com `pagina` (começa em 1), `porPagina`, `total`, `visiveis`, `carregando`, `onMudar` e `data-testid`; à esquerda "1 a 50 de 296" em `text-body text-muted-foreground tabular-nums` com `aria-live="polite"`, seguido de " · 12 visíveis com o filtro" quando `visiveis` é menor que a faixa; à direita dois `Button variant="outline" size="icon-sm"` com setas e `aria-label` "Página anterior" e "Próxima página", e "3 / 6" entre eles; 40 px de altura; some quando tudo cabe em uma página; contas de src/lib/paginacao.ts; 2) usar nas 5 telas no lugar do rodapé atual; em src/pages/auditoria/Auditoria.tsx a página conta a partir de 0: passar `page + 1` e gravar `n - 1`; em Pedidos e Solicitações passar `visiveis` com o tamanho da lista filtrada; no catálogo manter `data-testid="catalogo-paginacao"`; 3) apagar `totalDePaginas` de src/hooks/catalogoPaginacao.ts:34 e usar a de src/lib/paginacao.ts, atenção à ordem (porPagina, total); 4) ajustar os testes que leem "Anterior", "Próxima" e "Mostrando": pedidosEstadosDeCarga, solicitacoesEstadosDeCarga e catalogoPaginacao; criar o teste do componente com primeira, última e única página.
- Arquivos: `src/components/ui/paginacao.tsx`, `src/components/ui/__tests__/paginacao.test.tsx`, `src/pages/auditoria/Auditoria.tsx`, `src/pages/pedidos/Pedidos.tsx`, `src/pages/solicitacoes/Solicitacoes.tsx`, `src/pages/fornecedores/Fornecedores.tsx`, `src/pages/catalogo-produtos/CatalogoProdutos.tsx`, `src/hooks/catalogoPaginacao.ts`, `src/hooks/__tests__/catalogoPaginacao.test.ts`, `src/pages/pedidos/__tests__/pedidosEstadosDeCarga.test.tsx`, `src/pages/solicitacoes/__tests__/solicitacoesEstadosDeCarga.test.tsx`
- Aceite: `grep -rnE '^\s*(Anterior|Próxim[oa])\s*$' src/pages/auditoria src/pages/pedidos src/pages/solicitacoes src/pages/fornecedores --include=*.tsx --exclude-dir=__tests__ | wc -l` → 0 (hoje 8); `grep -rl 'components/ui/paginacao' src/pages --include=*.tsx --exclude-dir=__tests__ | wc -l` → 5 (hoje 0); `grep -c 'export const totalDePaginas' src/hooks/catalogoPaginacao.ts` → 0 (hoje 1).
- Impacto: M · Esforço: M · Risco: B
- Depende de: E038, E058
- Status: [ ]

### E077 — Criar uma só barra de filtro, de uma linha

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: Busca e filtros aparecem em cartão próprio, com respiro de até 32 px e rótulos em cima, de um jeito diferente em cada tela.
- Usuário percebe: O filtro fica sempre no mesmo lugar e ocupa uma linha, deixando a lista mais alta.
- Evidência: `src/components/pagamentos/PagamentoAdvancedFilters.tsx:76`, `src/pages/contratos/Contratos.tsx:180`, `src/pages/auditoria/Auditoria.tsx:186`, `src/pages/fornecedores/Fornecedores.tsx:274`, `src/pages/pedidos/Pedidos.tsx:319`, `src/pages/solicitacoes/Solicitacoes.tsx:488`, `src/pages/licitacoes/Licitacoes.tsx:145`. 9 telas com barra própria: 6 dentro de cartão, 3 delas com 32 px de respiro; alturas de campo de 40 e 48 px NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Criar src/components/ui/barra-filtros.tsx: `BarraFiltros` = `flex flex-wrap items-center gap-2`, sem cartão, com `busca={{ value, onChange, placeholder, onEnter }}`, `children`, `ativos`, `onLimpar` e `data-tour`; busca `w-full sm:w-72` com lupa e `aria-label` igual ao `placeholder`; no fim, "Limpar (2)" `variant="ghost"` quando `ativos` > 0; 2) aplicar em Pagamentos, Contratos, Auditoria, Fornecedores, Pedidos, Solicitações, Devoluções, Licitações e Sourcing, sem trocar os textos de busca, que os testes leem; 3) seletores → `SelectTrigger className="w-full sm:w-44"`, com o rótulo de hoje em `aria-label`, sem ícone; ordem: busca, situação, demais filtros, extras; 4) Pagamentos: o botão "Filtros" e a grade avançada continuam, com a grade abaixo da barra; Solicitações: `EnhancedSearch` entra em `children` no lugar da busca e ficam "Meus Itens", `FiltrosAvancados`, `SavedFiltersMenu` e a limpeza com confirmação já existente; Auditoria: ficam "Buscar", Enter e atualizar; Fornecedores: `SupplierRiskAnalysis` e `PriceComparator` passam para as ações do topo da tela; 5) "Limpar" devolve cada filtro ao valor inicial e a página à primeira; 6) manter os `data-tour` atuais, usados pelo passeio guiado.
- Arquivos: `src/components/ui/barra-filtros.tsx`, `src/components/pagamentos/PagamentoAdvancedFilters.tsx`, `src/pages/contratos/Contratos.tsx`, `src/pages/auditoria/Auditoria.tsx`, `src/pages/fornecedores/Fornecedores.tsx`, `src/pages/pedidos/Pedidos.tsx`, `src/pages/solicitacoes/Solicitacoes.tsx`, `src/pages/devolucoes/Devolucoes.tsx`, `src/pages/licitacoes/Licitacoes.tsx`, `src/pages/sourcing/Sourcing.tsx`
- Aceite: `grep -rl 'components/ui/barra-filtros' src --include=*.tsx --exclude-dir=__tests__ | wc -l` → 9 (hoje 0). Em 1366 px com o menu aberto, a barra mede no máximo 48 px de altura nas 9 telas, com a grade avançada de /pagamentos fechada. `npx vitest run src/pages/pedidos src/pages/contratos src/pages/sourcing` passa.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E059, E063, E064
- Status: [ ]

### E078 — Ficar com um só sistema de avisos

- Onda: 4 Componentes base
- Tipo: Padronização
- Problema: Três sistemas de aviso estão ligados ao mesmo tempo, cada um com o seu canto e o seu estilo, e um deles nunca é chamado.
- Usuário percebe: Sucesso e erro aparecem sempre no mesmo canto, com a mesma cara.
- Evidência: `src/App.tsx:67`, `src/App.tsx:68`, `src/features/layout/components/MainLayout.tsx:222`, `src/pages/gerar-ordem/GerarOrdem.tsx:28`, `src/components/compras/DigitalSignature.tsx:44`, `src/pages/admin/HealthDashboard.tsx:12`. 24 arquivos fora do aviso oficial: o antigo, a biblioteca chamada direto e um terceiro montado sem uso NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Nos arquivos do comando do aceite, `toast` e `useToast` de `@/hooks/use-toast` → `toast` de `@/lib/feedbackToast`: `variant: 'destructive'` → `toast.error(title, { description })`; mensagem de validação ou de falta de dado → `toast.warning`; aviso de notificação recebida em src/hooks/useRealPushNotifications.ts:384 → `toast.info`; o resto → `toast.success`; `duration` passa para o segundo argumento; tirar `toast` das listas de dependências dos hooks; 2) importação direta de `sonner` → `import { toast } from '@/lib/feedbackToast'`, sem mudar as chamadas; em src/components/compras/PriceComparator.tsx:7 e :33 fica uma importação só; 3) src/App.tsx: tirar o `<Toaster />` da :67 e a importação, ficando `<Sonner />`; src/features/layout/components/MainLayout.tsx: tirar `UndoToastContainer` (:19 e :222); 4) apagar toast.tsx, toaster.tsx e undo-toast.tsx de src/components/ui, src/hooks/use-toast.ts e o teste useToastReducer.test.ts; o pacote do aviso antigo continua no package.json; 5) nos 6 testes que simulam `@/hooks/use-toast`, simular `@/lib/feedbackToast` com `success`, `error`, `warning` e `info` e conferir o texto no primeiro argumento. O módulo Tarefas não muda: já usa o mesmo aviso.
- Arquivos: `src/App.tsx`, `src/features/layout/components/MainLayout.tsx`, `src/hooks/use-toast.ts`, `src/hooks/useRealPushNotifications.ts`, `src/components/ui/toast.tsx`, `src/components/ui/toaster.tsx`, `src/components/ui/undo-toast.tsx`, `src/pages/gerar-ordem/GerarOrdem.tsx`, `src/components/compras/DigitalSignature.tsx`, `src/components/compras/PriceComparator.tsx`, `src/hooks/__tests__/useToastReducer.test.ts`, `src/hooks/__tests__/useRealPushNotifications.test.tsx`, `src/components/compras/__tests__/digitalSignatureCrud.test.tsx`, `src/pages/gerar-ordem/__tests__/cotacaoVencedoraPrecedencia.test.tsx`, arquivos do comando do aceite
- Aceite: `g "use-toast|undo-toast|from ['\"]sonner['\"]" | grep -vE 'src/(components/ui/sonner|lib/feedbackToast)' | wc -l` → 0 (hoje 26); `grep -rlE 'hooks/use-toast|/use-toast' src --include=*.test.ts --include=*.test.tsx | wc -l` → 0 (hoje 7). Em /gerar-ordem e em /pedidos, o aviso de sucesso aparece no mesmo canto da tela.
- Impacto: M · Esforço: M · Risco: B
- Depende de: —
- Status: [ ]

---

## Onda 5 · Telas das tarefas frequentes

### E079 — Compactar o topo do painel de compras para os indicadores caberem na primeira tela

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: O cabeçalho ocupa 380 px de altura e empurra os indicadores para baixo da dobra; o maior número da tela é o "clima", que não pede ação.
- Usuário percebe: Quem abre o sistema vê os números do dia sem rolar a página.
- Evidência: `src/pages/dashboard/ComprasDashboard.tsx:322`, `src/pages/dashboard/ComprasDashboard.tsx:326`, `src/pages/dashboard/ComprasDashboard.tsx:330`, `src/pages/dashboard/ComprasDashboard.tsx:347`, `src/components/compras/PurchaseClimateWidget.tsx:250`, `src/components/compras/PurchaseClimateWidget.tsx:260`, `src/stores/dashboardLayoutStore.ts:40`, `src/stores/dashboardLayoutStore.ts:51`. Em 1366x768 com alerta: topo de 268 a 648 px, título "Indicadores" em 743 px, 0 indicadores visíveis. Quatro blocos ocupam 3 de 4 colunas e deixam cerca de 250 px vazios ao lado.
- Mudança: 1) src/pages/dashboard/ComprasDashboard.tsx:322 `gap-6 p-8 rounded-[2rem] shadow-2xl shadow-primary/5` → `gap-4 p-4 rounded-xl shadow-sm`; 2) :326 `w-14 h-14 rounded-2xl` → `w-10 h-10 rounded-lg`, ícone :327 → `w-5 h-5`; 3) :330 `text-3xl font-black` → `text-page-title`; apagar a frase da :331; 4) :343 `gap-6 pt-2` → `gap-4`; :347, :363, :379 e :398 `h-12` → `h-10`; 5) src/components/compras/PurchaseClimateWidget.tsx: fechado, o card vira uma linha `flex items-center gap-4 p-4` de até 88 px, com círculo :250 `w-20 h-20` → `w-10 h-10` (ícone `w-5 h-5`, sem o `animate-ping` da :253), título, nota :260 `text-4xl` → `text-metric`, tendência e selo; a mensagem :277, a barra :278 e a dica :333 passam para dentro da parte que abre no clique; não mexer nas consultas; 6) src/stores/dashboardLayoutStore.ts:40, :41, :44 e :54 `size: 'large'` → `size: 'full'`; nova ordem: kpis 0 a 3, urgent-items 4, savings-goal 5, os demais na sequência atual de 6 a 18; 7) mesmo arquivo: `version: 1` → `version: 2` e, no início de `migrate`, devolver `{ ...estado, widgets: defaultWidgets }` quando `estado?.updatedAt` for nulo (nunca personalizou); quem personalizou mantém o seu. Os cartões de indicador ficam com E071.
- Arquivos: `src/pages/dashboard/ComprasDashboard.tsx`, `src/components/compras/PurchaseClimateWidget.tsx`, `src/stores/dashboardLayoutStore.ts`
- Aceite: `grep -c "size: 'large'" src/stores/dashboardLayoutStore.ts` → 0 (hoje 4); `grep -c "h-12" src/pages/dashboard/ComprasDashboard.tsx` → 0 (hoje 4); em /compras, 1366x768, com o alerta visível e o armazenamento do navegador limpo, os 4 indicadores aparecem inteiros acima de 768 px; quem já tinha layout salvo continua com ele.
- Impacto: A · Esforço: M · Risco: M
- Depende de: E002, E038, E050, E063, E069, E071
- Status: [ ]

### E080 — Trazer as solicitações para a primeira tela

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Título, três indicadores, faixa de IA e Planning Console ocupam 1.353 px antes da primeira coluna de solicitações.
- Usuário percebe: A pessoa abre Solicitações e não vê nenhuma solicitação: precisa rolar quase duas telas.
- Evidência: `src/pages/solicitacoes/Solicitacoes.tsx:389`, `src/pages/solicitacoes/Solicitacoes.tsx:392`, `src/pages/solicitacoes/Solicitacoes.tsx:399`, `src/pages/solicitacoes/Solicitacoes.tsx:411`, `src/pages/solicitacoes/Solicitacoes.tsx:456`, `src/pages/solicitacoes/Solicitacoes.tsx:481`, `src/pages/solicitacoes/Solicitacoes.tsx:488`, `src/components/compras/IAAdvisor.tsx:21`. 1366x768: quadro começa em 1.477 px, 0 solicitações visíveis; indicadores de 211, 232 e 211 px. Em 375 o quadro começa em 2.502 px.
- Mudança: 1) src/pages/solicitacoes/Solicitacoes.tsx:389 `space-y-10 pb-20` → `space-y-6`; 2) :390-402 → `<PageHeader title="Solicitações" description={contador que hoje está na :398} />` dentro de `<div className="flex flex-wrap items-center justify-between gap-4" data-tour="solicitacoes-header">`, com as ações da :404 à direita em `flex flex-wrap items-center gap-2`; saem o quadrado de ícone e a frase "Ciclo Total de Suprimentos"; 3) :456 `gap-6` → `gap-4` (altura dos indicadores fica com E071); 4) reordenar os blocos: título, indicadores, filtros (:485-557), quadro e lista (:559-656), `IAAdvisor` (:481), `BulkPlanningConsole` (:483); só muda a posição e cada `data-tour` continua no mesmo elemento; 5) :405-451: tirar o `Sheet` de regras de dentro do alternador e pôr ao lado como botão `variant="outline" size="sm"` "Regras de aprovação"; no alternador, "KANBAN" → "Quadro", "LIST" → "Lista", `h-11` → `h-8`, classes de texto → `text-body`, e `aria-pressed={viewMode === 'kanban'}` e `aria-pressed={viewMode === 'list'}`; 6) src/components/compras/IAAdvisor.tsx:21 `rounded-[2rem] p-6 mb-8` → `rounded-xl p-4`; apagar a decoração :24-26. A caixa dos filtros fica com E077.
- Arquivos: `src/pages/solicitacoes/Solicitacoes.tsx`, `src/components/compras/IAAdvisor.tsx`
- Aceite: `grep -cE 'space-y-10|w-16 h-16|Ciclo Total|> KANBAN|> LIST' src/pages/solicitacoes/Solicitacoes.tsx` → 0 (hoje 5); em /solicitacoes, 1366x768, o quadro começa em até 420 px; `npx vitest run src/pages/solicitacoes src/components/onboarding` passa.
- Impacto: A · Esforço: M · Risco: M
- Depende de: E011, E012, E038, E050, E069, E071, E077
- Status: [ ]

### E081 — Compactar o quadro de Solicitações e traduzir as colunas

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Coluna de 320 px e cartão de cerca de 185 px, com quatro linhas de ícone, mostram 3 de 8 etapas e 2 cartões por coluna, com nomes em inglês.
- Usuário percebe: Cabe pouca coisa na tela e as etapas aparecem como "Pending Quote" e "PO Created". Solicitação rejeitada ou cancelada some sem aviso.
- Evidência: `src/components/compras/SolicitacaoKanban.tsx:112`, `src/components/compras/SolicitacaoKanban.tsx:123`, `src/components/compras/SolicitacaoKanban.tsx:159`, `src/components/compras/SolicitacaoKanban.tsx:183`, `src/components/compras/SolicitacaoKanban.tsx:205`, `src/components/compras/SolicitacaoKanban.tsx:266`, `src/components/compras/SolicitacaoKanban.tsx:274`, `src/pages/solicitacoes/Solicitacoes.tsx:637`. 1366: 3 de 8 colunas inteiras e 2 cartões por coluna. Com 250 registros carrega 100 e o quadro não avisa.
- Mudança: 1) src/lib/situacoes.ts, `SITUACOES.solicitacao` (E068 tirou o mapa de SolicitacaoKanban.tsx:52-63), rótulos na ordem AGUARDANDO_COTACAO a CANCELADA: "Aguardando cotação", "Em cotação", "Fornecedor escolhido", "Pedido gerado", "Aguardando pagamento", "Pago", "Em trânsito", "Entregue", "Rejeitada", "Cancelada"; 2) :112-114 "Atrasada", "Urgente", "Atenção"; 3) :123 apagar `whileHover`; :126 → `p-3 rounded-lg border border-border bg-card cursor-grab active:cursor-grabbing`; 4) :143 → `text-caption text-muted-foreground`; :148 `truncate` → `line-clamp-2` com `title={solicitacao.produto}`; 5) :152-165: duas linhas `text-caption text-muted-foreground`: empresa; e "{quantidade} un · {prazo}"; 6) :167-172: sem "VALUE", valor à direita em `text-body font-semibold tabular-nums`; 7) :183 `w-80` → `w-60`, `rounded-[2rem]` → `rounded-xl`; :186 `p-5` → `p-3`; :196 `p-4` → `p-3`; :287 `gap-6` → `gap-4`; :303 `w-72` → `w-60`; 8) :205 "Solte aqui" e "Nenhuma solicitação nesta etapa"; :266-267 "Solicitação movida" e "{produto} foi para {rótulo}"; 9) :273-277 incluir 'REJEITADA' e 'CANCELADA' no fim, só para consulta: em `handleDragEnd`, sair sem gravar quando origem ou destino for uma delas; 10) src/pages/solicitacoes/Solicitacoes.tsx:637-656: mover o paginador para fora do bloco da lista, logo após o quadro e a lista, valendo para os dois.
- Arquivos: `src/lib/situacoes.ts`, `src/components/compras/SolicitacaoKanban.tsx`, `src/pages/solicitacoes/Solicitacoes.tsx`
- Aceite: `grep -cE 'Pending Quote|PO Created|UNITS|DUE:|Empty Stage|Pipeline Updated|whileHover|w-80' src/components/compras/SolicitacaoKanban.tsx` → 0 (hoje 8); em /solicitacoes, 1366, cabem 4 colunas inteiras e cada cartão tem até 120 px; arrastar para Rejeitada ou Cancelada não grava nada; com 250 registros aparece "1 a 100 de 250" no quadro.
- Impacto: A · Esforço: M · Risco: M
- Depende de: E038, E039, E061, E067, E068, E076, E080
- Status: [ ]

### E082 — Encurtar o cartão da lista e mostrar número e valor da solicitação

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: O cartão da lista tem 344 px, mostra o código interno do banco no lugar do número SOL e não mostra o valor; um gráfico de 256 px vem antes.
- Usuário percebe: Na lista cabem duas solicitações por tela. O número que a pessoa procura (SOL-2026-…) não aparece, e o valor também não.
- Evidência: `src/components/compras/SolicitacaoCard.tsx:194`, `src/components/compras/SolicitacaoCard.tsx:215`, `src/components/compras/SolicitacaoCard.tsx:293`, `src/components/compras/SolicitacaoCard.tsx:333`, `src/components/compras/SolicitacaoCard.tsx:358`, `src/components/compras/SolicitacaoCard.tsx:371`, `src/components/compras/SolicitacaoCard.tsx:386`, `src/pages/solicitacoes/Solicitacoes.tsx:586`. 1366: cartão de 344 px, primeiro em 1.894 px, 13.415 px de página para 30 itens; código de 36 letras no lugar do número.
- Mudança: 1) src/components/compras/SolicitacaoCard.tsx:215 `#{solicitacao.id}` → `{solicitacao.itemNumber}` em `text-caption text-muted-foreground whitespace-nowrap`; 2) o produto (:293) sobe para o lugar da :216 em `text-card-title line-clamp-1` com `title`; a empresa desce para a linha :331; 3) antes do selo de prazo (:281), o valor: `formatCurrency(solicitacao.valorTotal)` em `text-card-title tabular-nums whitespace-nowrap`; sem valor, "Sem valor"; 4) :194 → só `p-4 rounded-xl border border-border bg-card`; :200 `gap-5` → `gap-3`; 5) :333 "UNITS" → "un"; :357 "Solicitante:"; :358 "Prazo:"; :371 "propostas recebidas"; :373 "Melhor:"; :380 "Fornecedor:"; 6) :386 `py-4 border-y` → `py-2`; envolver :386-389 e os botões :391-463 em `flex flex-col gap-2 md:flex-row md:items-center`; 7) :74-103 "Cotar", "Ver cotações", "Gerar pedido", "Pagar", "Acompanhar pedido", "Acompanhar entrega", "Ver", "Ver pedido", "Ver detalhes", "Duplicar"; 8) :438-462 botão principal `size="sm"` na variante padrão, sem verde; 9) src/pages/solicitacoes/Solicitacoes.tsx:586-611: mover a matriz para depois da lista, título "Prioridade por prazo e valor", eixos "Urgência" e "Valor" em `text-caption`; tirar `cursor-pointer` (:605); 10) trocar os rótulos em solicitacaoCardBotoesDestino.test.tsx.
- Arquivos: `src/components/compras/SolicitacaoCard.tsx`, `src/pages/solicitacoes/Solicitacoes.tsx`, `src/components/compras/__tests__/solicitacaoCardBotoesDestino.test.tsx`
- Aceite: `grep -cE '#\{solicitacao\.id\}|Quote Now|DUE:|BY:|UNITS|Pay Now|Proposals Received' src/components/compras/SolicitacaoCard.tsx` → 0 (hoje 7); em /solicitacoes na lista, 1366, cada cartão sem aviso extra tem até 200 px e mostra número, produto, empresa, prazo e valor; `npx vitest run src/components/compras/__tests__/solicitacaoCard` passa.
- Impacto: A · Esforço: M · Risco: M
- Depende de: E038, E058, E061, E067, E080
- Status: [ ]

### E083 — Alinhar os quatro passos da Nova Solicitação

- Onda: 5 Telas das tarefas frequentes
- Tipo: Padronização
- Problema: Cada passo tem margem, altura de campo e tipo de rótulo diferentes, e o item do pedido tem dois campos para o mesmo dado.
- Usuário percebe: O formulário parece mudar de tamanho a cada passo, os campos não alinham e a pessoa não sabe em qual campo digitar o produto.
- Evidência: `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:81`, `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:151`, `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:230`, `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:261`, `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:323`, `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:413`, `src/components/compras/NovaSolicitacaoModal.tsx:676`, `src/components/compras/solicitacao/SolicitacaoReviewStep.tsx:42`. 1366: campo começa em x=412 nos passos 1 e 2 e em x=380 no 3; alturas de 48, 32 e 40 px; passo 2 com 964 px de conteúdo.
- Mudança: 1) src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:81 e :225 tirar `px-8`; SolicitacaoReviewStep.tsx (mesma pasta) :35 `px-8 pb-8` → sem as duas; 2) alturas: :261 e :269 `h-12` → `h-10`; :323 `h-8` → `h-10` (os demais campos ficam com E064); 3) todo rótulo de campo → `text-body font-medium text-foreground`, sem ícone; `space-y-3` → `space-y-2`; grades `gap-4`; 4) textos: :151 "Prioridade"; :197 "Risco de atraso"; :230 "Categoria *"; :249 "Produto ou serviço *"; :269 "Buscar no catálogo..."; :332 "Quantidade *"; :341 "Prazo de entrega *"; :413 "Tipo de compra *"; :485 tirar "Neural"; 5) :317-325: acima do campo manual, rótulo "Ou escreva o nome" ligado por `htmlFor`; 6) :414 `grid gap-3` → `grid gap-3 sm:grid-cols-2`; :417 `p-4 rounded-2xl` → `p-3 rounded-lg`; 7) src/components/compras/NovaSolicitacaoModal.tsx:637 → `text-section text-foreground`; apagar o quadrado :638-640; :657-682 caixa com `p-4`, texto `h-16`, e o botão Processar abaixo, à direita (tirar `absolute bottom-2 right-2` da :676); 8) SolicitacaoReviewStep.tsx:40 "Identificação"; apagar os selos STEP das :42, :69 e :101; rótulos → `text-caption`, valores → `text-body`; 9) atualizar os nomes em src/components/compras/__tests__/formulariosRotulos.test.tsx:101, :134 e :138.
- Arquivos: `src/components/compras/NovaSolicitacaoModal.tsx`, `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx`, `src/components/compras/solicitacao/SolicitacaoReviewStep.tsx`, `src/components/compras/__tests__/formulariosRotulos.test.tsx`
- Aceite: `cat src/components/compras/solicitacao/SolicitacaoFormSteps.tsx src/components/compras/solicitacao/SolicitacaoReviewStep.tsx | grep -ciE 'neural|inteligente \*|precisa \*|metodologia|step 0|px-8'` → 0 (hoje 14); em /solicitacoes, Nova Solicitação, 1366, a borda esquerda dos campos é a mesma nos 4 passos, todo campo de uma linha tem 40 px e o passo 2 tem até 700 px de conteúdo; `npx vitest run src/components/compras/__tests__/formulariosRotulos.test.tsx` passa.
- Impacto: A · Esforço: M · Risco: M
- Depende de: E010, E038, E063, E064, E072
- Status: [ ]

### E084 — Mostrar 8 ou mais solicitações na escolha de cotação

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Cada linha tem 86 px em duas alturas, com o nome à esquerda, o valor na outra ponta e o título genérico em inglês.
- Usuário percebe: Para achar a solicitação certa é preciso rolar muito, e a tela se chama "Quotation Cockpit".
- Evidência: `src/pages/cotacao/Cotacao.tsx:929`, `src/pages/cotacao/Cotacao.tsx:968`, `src/pages/cotacao/Cotacao.tsx:974`, `src/pages/cotacao/Cotacao.tsx:979`, `src/pages/cotacao/Cotacao.tsx:985`, `src/pages/cotacao/Cotacao.tsx:1006`, `src/pages/cotacao/Cotacao.tsx:1009`. 1366x768: primeira linha em 330 px, 5 linhas de 86 px visíveis; 3.096 px de página para 30 itens.
- Mudança: Em src/pages/cotacao/Cotacao.tsx: 1) :927 `space-y-8 pb-20` → `space-y-6`; 2) :928-933 → `<PageHeader title="Cotações" description="Escolha a solicitação que você vai cotar" />`; 3) :944 e :946 e :954 `h-12` → `h-10`, sem as classes de negrito extremo e maiúsculas; 4) :967 → `overflow-hidden rounded-xl border border-border bg-card`; :968 `p-4 divide-y divide-white/5` → `p-0 divide-y divide-border`; 5) :974 → `grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 text-left hover:bg-muted md:grid-cols-[9rem_minmax(0,1fr)_10rem_9rem_1rem]`, com cinco filhos diretos nesta ordem: número (`text-body whitespace-nowrap`), título (`text-body font-medium truncate`, com `title={s.titulo}`), situação, valor (`text-body text-right tabular-nums whitespace-nowrap text-foreground`) e seta (`hidden md:block`); saem os `div` das :976, :977 e :983; 6) :979 → `<SeloSituacao assunto="solicitacao" valor={s.status} />` de E068; 7) :985 "TBD" → "Sem valor"; 8) :1005 → `text-card-title text-foreground`; :1006 "Cotação comercial e de gravação"; :1009 "Precisa de preço para produto fora do catálogo ou para uma gravadora? Registre aqui, sem solicitação." O detalhe da cotação, no mesmo arquivo, fica com E085.
- Arquivos: `src/pages/cotacao/Cotacao.tsx`
- Aceite: `grep -cE 'Cotacao comercial e de gravacao|Precisa de preco|[{]s\.status[}]</' src/pages/cotacao/Cotacao.tsx` → 0 (hoje 3); em /cotacao, 1366x768, aparecem ao menos 8 linhas de até 52 px sem rolar, valores alinhados à direita e nenhum texto EM_COTACAO.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E038, E061, E067, E068, E069
- Status: [ ]

### E085 — Pôr as propostas e o botão Escolher no centro da tela de cotação

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: O resumo do pedido, o título genérico e três cartões tomam a dobra; o ranking começa em y≈1.040 e cada proposta ocupa 284 px.
- Usuário percebe: A pessoa abre a cotação para comparar preços e o primeiro botão de escolher está na segunda tela, em cinza e em inglês.
- Evidência: `src/pages/cotacao/Cotacao.tsx:453`, `src/pages/cotacao/Cotacao.tsx:480`, `src/pages/cotacao/Cotacao.tsx:568`, `src/components/compras/StrategicQuoteTable.tsx:106`, `src/components/compras/StrategicQuoteTable.tsx:132`, `src/components/compras/RankingCotacoes.tsx:231`, `src/components/compras/RankingCotacoes.tsx:322`, `src/components/compras/RankingCotacoes.tsx:406`. 1366: primeiro botão de escolher em 1.072 px, 284 px por proposta, 10.652 px de página para 18 cotações; cerca de 9.000 px vazios à direita.
- Mudança: 1) src/pages/cotacao/Cotacao.tsx:446 → `space-y-6`; 2) :447-459 → `PageHeader` com `solicitacao.titulo` e, na descrição, número, tipo, quantidade, "Valor estimado", prioridade e departamento separados por " · "; apagar o cartão :476-519 e pôr `data-tour="cotacao-produto"` em volta do cabeçalho; 3) :462 `variant="outline"` "Adicionar cotação", sem degradê; :471 "Pedir pelo Zapp"; 4) :568 → `space-y-6`; :569 e :666 perdem a coluna, com o cartão :667 no fim; :571 `p-8` → `p-4`; :576 "Propostas ({n})" em `text-section`; 5) src/components/compras/StrategicQuoteTable.tsx: apagar o Comparador :106-120 e o import (fica o da Cotacao.tsx:580); :132 → `p-4 rounded-xl`; apagar :140-146; :150 `w-12 h-12` → `w-8 h-8`; :183 "Melhor opção"; 6) src/components/compras/RankingCotacoes.tsx: :231 → `p-4 rounded-xl`; :289 → `h-8 w-8`; :320 `md:grid-cols-4`; :378 → `mt-3 pt-3`; total :329 `text-metric`; :389-407 "Escolher" roxo na 1ª e `outline` nas outras, "Escolhida" quando marcada; 7) rótulos: :166 "Pesos", :180 e :355 "Prazo", :301 "Escolhida", :309 "Mais barata", :314 "Mais rápida", :322 "Unitário", :328 "Total", :381 "Frete:", :384 "Pagamento:", :482 "Melhor nota", :502 "Você está escolhendo um fornecedor diferente do recomendado. Explique o motivo."; 8) atualizar os 3 testes listados.
- Arquivos: `src/pages/cotacao/Cotacao.tsx`, `src/components/compras/StrategicQuoteTable.tsx`, `src/components/compras/RankingCotacoes.tsx`, `src/pages/cotacao/__tests__/cotacaoAvisoMoeda.test.tsx`, `src/pages/cotacao/__tests__/cotacaoQuantidadeCotada.test.tsx`, `src/pages/cotacao/__tests__/cotacaoSolicitacaoDoLink.test.tsx`
- Aceite: `grep -cE 'Unit Cost|Total Volume|Lead Time|Payment:|Logistic:|Prime Choice|SELECTED' src/components/compras/RankingCotacoes.tsx` → 0 (hoje 9); `grep -c 'VisualComparador' src/components/compras/StrategicQuoteTable.tsx` → 0 (hoje 2); em /cotacao?id=…, 1366x768, o primeiro "Escolher" fica em até 700 px, cada proposta tem até 210 px e não há coluna vazia ao lado; `npx vitest run src/pages/cotacao src/components/compras` passa.
- Impacto: A · Esforço: G · Risco: M
- Depende de: E013, E014, E038, E058, E061, E069
- Status: [ ]

### E086 — Colocar a fila de aprovação no topo e destacar valor e prazo

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: O painel de operações que falharam vem aberto antes da fila, e no cartão o valor e o prazo têm o mesmo peso que a data.
- Usuário percebe: Quem aprova vê primeiro o que decidir, com valor e prazo em destaque.
- Evidência: `src/components/compras/approval/WorkflowDLQPanel.tsx:47`, `src/components/compras/approval/WorkflowDLQPanel.tsx:56`, `src/components/compras/approval/WorkflowDLQPanel.tsx:86`, `src/components/compras/PendingApprovalsList.tsx:521`, `src/components/compras/PendingApprovalsList.tsx:545`, `src/components/compras/PendingApprovalsList.tsx:552`, `src/components/compras/PendingApprovalsList.tsx:558`, `src/components/compras/PendingApprovalsList.tsx:583`. 1366 com 30 falhas: a fila começa em cerca de 2.380 px (368 px sem falhas). Cartão de 183 px com 2 barras quase iguais.
- Mudança: 1) src/components/compras/approval/WorkflowDLQPanel.tsx: envolver a lista (:56 em diante) em `Collapsible` de `src/components/ui/collapsible.tsx`, fechado por padrão; fechado, uma linha de até 56 px com "{n} operações falharam e precisam ser refeitas" e o `CollapsibleTrigger` como botão `size="sm" variant="outline"` "Ver" (aberto: "Ocultar"); 2) mesmo arquivo: :47 acrescentar `mb-4` ao Card; :86 "Retry" → "Refazer"; :13 "Criar workflow" → "Criar aprovação"; 3) src/components/compras/PendingApprovalsList.tsx:520-522: apagar o ícone decorativo; 4) :545 descrição → `text-card-title mb-2`; 5) :552 valor `font-medium` → `text-body-lg font-semibold tabular-nums`; :558 prazo `font-medium` → `text-body-lg font-semibold`; solicitante e data continuam `text-body text-muted-foreground`; 6) :562 `mt-4` → `mt-3`; 7) :573-574 tirar `animate-pulse` e a sombra brilhante da barra de etapas; 8) :582-591: apagar a barra de prazo, porque o texto do prazo já diz o atraso, e remover do componente o que ficar sem uso (`timeProgress`, imports `Progress` e `Sparkles`); a função `getTimeProgress` continua onde é definida, pois tem teste próprio.
- Arquivos: `src/components/compras/approval/WorkflowDLQPanel.tsx`, `src/components/compras/PendingApprovalsList.tsx`
- Aceite: `grep -c "animate-pulse shadow" src/components/compras/PendingApprovalsList.tsx` → 0 (hoje 1); em /aprovacoes, 1366x768, com 30 falhas e sem o aviso de aprovador ausente, "Aprovações Pendentes" começa em até 440 px e cada cartão tem até 150 px; `npx vitest run src/components/compras/__tests__/pendingApprovals src/pages/aprovacoes` passa.
- Impacto: A · Esforço: M · Risco: M
- Depende de: E038, E061, E067
- Status: [ ]

### E087 — Dar proporção de lista de trabalho à tela de pedidos

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Título, cinco cartões altos e a caixa de filtros ocupam a tela toda; nenhum pedido aparece sem rolar.
- Usuário percebe: Ao abrir a tela, os pedidos já estão à vista e cabem bem mais por página.
- Evidência: `src/pages/pedidos/Pedidos.tsx:280`, `src/pages/pedidos/Pedidos.tsx:283`, `src/pages/pedidos/Pedidos.tsx:294`, `src/pages/pedidos/Pedidos.tsx:308`, `src/pages/pedidos/Pedidos.tsx:375`, `src/pages/pedidos/Pedidos.tsx:405`, `src/pages/pedidos/Pedidos.tsx:411`, `src/pages/pedidos/Pedidos.tsx:502`. 1366x768: 1ª linha em 799 px, 0 linhas visíveis, linha de 91 px; indicadores de 233 a 285 px.
- Mudança: Em src/pages/pedidos/Pedidos.tsx: 1) :280 `space-y-10 pb-20` → `space-y-6`; 2) :281-312 → `<div data-tour="pedidos-header"><PageHeader title="Pedidos" description={…} actions={[Atualizar, Exportar PDF]} /></div>`, as duas com `variant: 'outline'` e os `onClick` atuais; na descrição, a mesma conta da :296 (ex.: "1 de 137 pedidos") e " · {kpis.pendentes} aguardando aprovação"; saem o ícone de 64 px e a bolinha pulsante (:285-291); 3) :375 → `overflow-hidden rounded-xl border border-border bg-card shadow-sm`; 4) :404-415: tirar `pl-6`, `py-6`, `pr-10` e as classes de texto dos `TableHead` (valem as de E065); textos "Número", "Fornecedor", "Status", "Prazo", "Valor", mantendo `aria-sort` e a ordenação; 5) células do corpo sem `py-*` próprio (valem as de E065); :456 `w-10 h-10 rounded-xl` → `w-8 h-8 rounded-lg`; :463 `px-4 py-1.5` e sombra → `px-2 py-0.5`; :486 → `text-body font-semibold tabular-nums`; 6) :502 ícone `MoreHorizontal` → `Eye`, porque o botão só abre o detalhe; ajustar o import da :6; 7) erro: :255 `p-10 rounded-[2.5rem]` → `p-6 rounded-xl`; :261 → `text-section`; 8) src/pages/pedidos/PedidosKPIs.tsx:13 → `grid grid-cols-2 lg:grid-cols-5 gap-4`; 9) src/pages/pedidos/__tests__/pedidosEstadosDeCarga.test.tsx:131 passa a esperar o novo texto do contador. Filtros ficam com E077; formato da data, com E125.
- Arquivos: `src/pages/pedidos/Pedidos.tsx`, `src/pages/pedidos/PedidosKPIs.tsx`, `src/pages/pedidos/__tests__/pedidosEstadosDeCarga.test.tsx`
- Aceite: `grep -cE 'space-y-10|text-4xl|py-6|MoreHorizontal|Estado Logístico' src/pages/pedidos/Pedidos.tsx` → 0 (hoje 6); em /pedidos, 1366x768, 1º pedido em até 400 px e linha de até 52 px; em 375, 1º cartão em até 560 px; ordenar, selecionar, atualizar, exportar e paginar funcionam; `npx vitest run src/pages/pedidos` passa.
- Impacto: A · Esforço: G · Risco: M
- Depende de: E018, E038, E046, E065, E067, E069, E071, E077
- Status: [ ]

### E088 — Deixar as ações do pedido sempre à vista no detalhe

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Pedir pagamento e liberar coleta ficam no fim de um conteúdo de milhares de pixels, atrás de listas sem limite, e o botão mais forte é o de devolução.
- Usuário percebe: As ações do dia ficam fixas no rodapé da janela, com a principal em destaque.
- Evidência: `src/pages/pedidos/PedidoDetailsDialog.tsx:379`, `src/pages/pedidos/PedidoDetailsDialog.tsx:460`, `src/pages/pedidos/PedidoDetailsDialog.tsx:778`, `src/pages/pedidos/PedidoDetailsDialog.tsx:798`, `src/pages/pedidos/PedidoDetailsDialog.tsx:820`, `src/pages/pedidos/PedidoDetailsDialog.tsx:826`, `src/components/compras/ProductionRoutingEngine.tsx:144`, `src/components/compras/SupplierInteractionLog.tsx:58`. 1366x768: janela de 653 px com 7.826 px de conteúdo e botões a cerca de 7.100 px do topo; lista de fornecedores com 2.942 px e de contatos com 3.068 px.
- Mudança: 1) src/pages/pedidos/PedidoDetailsDialog.tsx:379 classes → `size="lg" className="flex flex-col gap-0 overflow-hidden p-0"`, mantendo o `aria-describedby`; apagar a faixa colorida :381; 2) :383 `p-8 pb-0` → `shrink-0 p-6 pb-4`; :460 `p-8` → `min-h-0 flex-1 overflow-y-auto px-6 pb-6`; 3) :462 tirar `h-14 p-1 rounded-2xl mb-8` → `mb-4`; :463-466 sem classes de texto, textos "Andamento", "Itens", "Financeiro", "Histórico"; 4) cartões :476, :510, :597, :642 e :778 → `p-4 rounded-xl border-border bg-card`; :795 → `text-metric`; apagar o selo "ATIVO ASSEGURADO" (:797-799); 5) rodapé :820 `p-8 pt-0 flex justify-end gap-3` → `shrink-0 flex flex-wrap justify-end gap-2 border-t border-border p-4`; :821 "Fechar" com `variant="ghost"`; :826 `variant="outline"`, sem degradê, "Abrir devolução", que é o que o botão faz; 6) src/components/pedidos/SolicitarPagamentoDialog.tsx:33-39 `variant="default"`; src/components/pedidos/LiberarColetaDialog.tsx:40-46 continua `outline`; nos dois tirar `rounded-xl` e as classes de texto, mantendo o rótulo (fica com E133); 7) src/components/compras/ProductionRoutingEngine.tsx:144 `space-y-3` → `max-h-64 space-y-2 overflow-y-auto`; src/components/compras/SupplierInteractionLog.tsx:58 `space-y-4` → `max-h-64 space-y-2 overflow-y-auto`.
- Arquivos: `src/pages/pedidos/PedidoDetailsDialog.tsx`, `src/components/compras/ProductionRoutingEngine.tsx`, `src/components/compras/SupplierInteractionLog.tsx`, `src/components/pedidos/SolicitarPagamentoDialog.tsx`, `src/components/pedidos/LiberarColetaDialog.tsx`
- Aceite: `grep -cE 'p-8|AUTORIZAR REDESPACHO|LOG DE AUDITORIA|ATIVO ASSEGURADO' src/pages/pedidos/PedidoDetailsDialog.tsx` → 0 (hoje 7); em /pedidos, 1366x768, abrir um pedido com 30 itens: "Pedir pagamento" visível sem rolar nas 4 abas, e as listas de fornecedores e de contatos com até 256 px e rolagem própria; `npx vitest run src/pages/pedidos src/components/pedidos` passa.
- Impacto: A · Esforço: G · Risco: M
- Depende de: E019, E038, E039, E061, E072, E073
- Status: [ ]

### E089 — Pôr os pedidos na primeira tela do acompanhamento

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Indicadores altos, faixa de urgência e filtros empurram a lista; o botão que abre o pedido só aparece com o mouse e a barra de prazo quase não se vê.
- Usuário percebe: Os pedidos aparecem logo ao abrir, mais por tela, e o botão de ver detalhes está sempre lá.
- Evidência: `src/pages/acompanhamento/Acompanhamento.tsx:368`, `src/pages/acompanhamento/Acompanhamento.tsx:396`, `src/pages/acompanhamento/Acompanhamento.tsx:422`, `src/pages/acompanhamento/Acompanhamento.tsx:445`, `src/pages/acompanhamento/Acompanhamento.tsx:513`, `src/pages/acompanhamento/Acompanhamento.tsx:529`, `src/pages/acompanhamento/Acompanhamento.tsx:554`, `src/pages/acompanhamento/Acompanhamento.tsx:572`. 1366x768: 1º pedido em cerca de 754 px, 0 visíveis; indicador de 145 px, faixa de urgência de 204 px, cartão de 272 a 300 px.
- Mudança: Em src/pages/acompanhamento/Acompanhamento.tsx: 1) :327 → `space-y-6`; :329-341 → `PageHeader` "Acompanhamento", descrição "{n} pedidos"; :362-369 `variant="outline"`, "Atualizar"; 2) :387-388 saem; :396 → `relative p-4 rounded-xl border border-border bg-card`, `cursor-pointer` só se `filtravel`; ícone :400 → `absolute right-4 top-4 w-8 h-8 rounded-lg`; rótulo :407 `text-caption`, número :408 `text-metric`, filhos diretos do cartão (teste exige); 3) :422 → `p-4 rounded-xl`; :423-425 e :427-429 saem; :431 "Precisam de atenção agora" em `text-card-title mb-2`; :432 → `sm:grid-cols-2 xl:grid-cols-4 gap-2`; :441 `p-2 min-w-0`; :443 `min-w-0`; :444 `shrink-0 whitespace-nowrap`; :445 sem `max-w-[150px]`, com `title`; 4) :462 caixa sem fundo, borda e `p-6`; 5) :513 → `p-4 rounded-xl border-border bg-card shadow-sm`; :517 `gap-6`; :518 `space-y-2`; :527 `text-body font-medium line-clamp-2` com `title`; :529 `variant="outline" size="sm"`, texto "Ver detalhes", mesmo `aria-label`, sem `opacity-0`; :534 `flex flex-wrap gap-x-4 gap-y-1`; :545 "Valor"; :553-559 saem; :564 `mt-3`; :566 "Prazo"; 6) :572 atrasado = 100%; :573 atrasado e critico `bg-destructive`, atencao `bg-warning`, no_prazo `bg-success`, sem_prazo `bg-muted-foreground`; 7) src/components/compras/PedidoTimeline.tsx:119 `w-8 h-8`; :100 e :104 `top-4`; :121 sem `animate-pulse`.
- Arquivos: `src/pages/acompanhamento/Acompanhamento.tsx`, `src/components/compras/PedidoTimeline.tsx`
- Aceite: `grep -cE 'Flow Monitoring|Live Feed|opacity-0 group-hover:opacity-100|max-w-\[150px\]|Equity Value|SLA HEALTH' src/pages/acompanhamento/Acompanhamento.tsx` → 0 (hoje 6); em /acompanhamento, 1366x768, 1º pedido em até 500 px, cartão de até 190 px, indicador de até 88 px e "Ver detalhes" visível sem mouse; `npx vitest run src/pages/acompanhamento` passa.
- Impacto: A · Esforço: G · Risco: M
- Depende de: E038, E039, E046, E061, E069, E071, E077
- Status: [ ]

### E090 — Completar o detalhe do acompanhamento e tirar o segundo X

- Onda: 5 Telas das tarefas frequentes
- Tipo: Correção
- Problema: A janela tem dois botões de fechar e não mostra fornecedor, valor nem prazo, que é o que se procura ao cobrar uma entrega.
- Usuário percebe: Ao abrir um pedido atrasado, já se vê de quem cobrar, quanto vale e quando vencia.
- Evidência: `src/pages/acompanhamento/Acompanhamento.tsx:592`, `src/pages/acompanhamento/Acompanhamento.tsx:602`, `src/pages/acompanhamento/Acompanhamento.tsx:603`, `src/pages/acompanhamento/Acompanhamento.tsx:606`, `src/pages/acompanhamento/Acompanhamento.tsx:612`, `src/pages/acompanhamento/Acompanhamento.tsx:632`, `src/pages/acompanhamento/Acompanhamento.tsx:636`. 2 botões de fechar; 1.101 px de conteúdo em 653 px; 0 de 3 dados de cobrança.
- Mudança: Em src/pages/acompanhamento/Acompanhamento.tsx: 1) :591 → `<DialogContent size="md" className="p-0">`; apagar a faixa roxa :592; :593 `p-8` → `p-6`; :595 `space-y-8` → `space-y-4`; 2) :598 `w-16 h-16 rounded-[1.5rem]` → `w-10 h-10 rounded-lg`, ícone :599 → `w-5 h-5`; 3) :602 `<h2 …>PEDIDO #` → `<DialogTitle className="text-section">Pedido #…</DialogTitle>` (já importado); apagar a :603 e o segundo botão de fechar :606-608; o `X` continua importado, pois a :475 usa; 4) :611 `grid-cols-2 gap-6` → `sm:grid-cols-2 gap-4`; blocos :612 e :616 `p-5 rounded-3xl` → `p-4 rounded-xl`; rótulos :613 e :617 → `text-caption text-muted-foreground`; 5) acrescentar 3 blocos iguais: "Fornecedor" com `fornecedorSelecionado` (vazio: "Não definido"); "Valor" com `formatCurrency(valorTotal)` (vazio: "Sem valor"); "Prazo" com `formatDate(prazoEntrega)`, importando de `@/lib/utils` (vazio: "Sem prazo definido"), e ao lado `sla.label` com a classe `sla.color`; 6) :626 `p-8 rounded-[2rem]` → `p-4 rounded-xl`; 7) :631 `gap-4` → `flex-wrap gap-2`; :632 e :636 tirar `h-14 rounded-2xl text-xs font-black uppercase tracking-widest`, os dois com `variant="outline"`, textos "Ver NF-e" e "Histórico".
- Arquivos: `src/pages/acompanhamento/Acompanhamento.tsx`
- Aceite: `grep -cE 'Dossiê de Acompanhamento|h-14 rounded-2xl|bg-primary h-2' src/pages/acompanhamento/Acompanhamento.tsx` → 0 (hoje 4); em /acompanhamento, 1366x768, a janela de um pedido tem 1 só botão de fechar e mostra fornecedor, valor e prazo sem rolar; o leitor de tela anuncia "Pedido #…" ao abrir.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E038, E058, E072
- Status: [ ]

### E091 — Fixar o botão de registrar na conferência

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: O botão "Registrar Recebimento" fica no fim da página, depois do histórico de qualidade sem limite, e quando está desligado não diz por quê.
- Usuário percebe: Quem confere sempre vê quanto já contou e o botão de registrar, sem descer a tela toda.
- Evidência: `src/pages/recebimento/ReceivingFormView.tsx:109`, `src/pages/recebimento/ReceivingFormView.tsx:119`, `src/pages/recebimento/ReceivingFormView.tsx:303`, `src/pages/recebimento/ReceivingFormView.tsx:310`, `src/pages/recebimento/ReceivingFormView.tsx:314`, `src/pages/recebimento/ReceivingChecklistCard.tsx:165`. Com 3 itens: botão em 2.399 px do topo em 1366 e 2.891 px abaixo da dobra em 375; cartão de qualidade de 1.120 px.
- Mudança: 1) src/pages/recebimento/ReceivingFormView.tsx:303 `flex gap-3` → `sticky bottom-16 md:bottom-0 z-sticky flex flex-wrap items-center gap-3 border-t border-border bg-background py-3 pr-20`; o `bottom-16` deixa livre a barra de navegação do celular e o `pr-20` deixa livre o botão flutuante; 2) antes dos botões, `<p className="w-full text-caption text-muted-foreground">`: com `totalReceived === 0`, "Informe a quantidade de pelo menos um item para registrar."; senão, "{totalReceived} de {totalOrdered} conferidos"; 3) :308 `flex-1` → `flex-[2]`; :314 "Registrar recebimento" e "Salvar sem conexão"; a regra de `disabled` (:310) não muda; 4) :109 `truncate` → `line-clamp-2` com `title` igual ao texto; :119 "Qty Recebida:" → "Recebido:"; :77 `text-base` → `text-card-title`; 5) src/pages/recebimento/ReceivingChecklistCard.tsx:165 `space-y-2` → `max-h-48 space-y-2 overflow-y-auto`. A barra só fica fixa com a troca de `overflow` feita em E022; não acrescentar `pb-24` aqui, pois E004 já põe na página.
- Arquivos: `src/pages/recebimento/ReceivingFormView.tsx`, `src/pages/recebimento/ReceivingChecklistCard.tsx`
- Aceite: `grep -cE 'Qty Recebida|className="flex gap-3"' src/pages/recebimento/ReceivingFormView.tsx` → 0 (hoje 2); em /recebimento, 1366x768 e 375x812, com o formulário aberto no topo, "Registrar recebimento" aparece sem rolar, sem cobrir a barra de baixo e sem ficar sob o botão flutuante; com total 0 a frase do motivo aparece; `npx vitest run src/pages/recebimento` passa.
- Impacto: A · Esforço: M · Risco: M
- Depende de: E004, E022, E038, E048, E058
- Status: [ ]

### E092 — Trazer a lista de pagamentos para perto do topo

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: A lista só começa em 1.664 px, depois de alertas, 6 indicadores e 5 painéis; o botão mais forte da tela é "Atualizar".
- Usuário percebe: Quem confere pagamentos vê a lista quase de cara, e os gráficos continuam a um clique.
- Evidência: `src/pages/pagamentos/Pagamentos.tsx:53`, `src/pages/pagamentos/Pagamentos.tsx:157`, `src/pages/pagamentos/Pagamentos.tsx:161`, `src/pages/pagamentos/Pagamentos.tsx:174`, `src/pages/pagamentos/Pagamentos.tsx:258`, `src/pages/pagamentos/Pagamentos.tsx:279`, `src/components/pagamentos/PagamentoAdvancedKPIs.tsx:101`. 1366: 1ª linha em 1.664 px, 0 linhas visíveis, linha de 81 px.
- Mudança: 1) src/pages/pagamentos/Pagamentos.tsx:153 `space-y-8` → `space-y-6`; 2) :155-168 → `PageHeader` "Pagamentos" com a descrição `${filteredPagamentos.length} transações`, e as três ações à direita em `flex flex-wrap items-center gap-2`; saem o quadrado de ícone :157 e o `text-3xl` da :161; 3) :174 `variant="default"` → `variant="outline"` e `h-11 px-6` → sem classe; :170 `h-11` → sem classe; 4) :53 `useState(true)` → `useState(false)`; rótulos do botão :170 "Ver gráficos" e "Ocultar gráficos", com `aria-expanded={showDashboard}`; 5) src/components/pagamentos/PagamentoAdvancedKPIs.tsx: nova prop obrigatória `mostrarGraficos: boolean`; os dois cartões :101-160 só aparecem quando ela é verdadeira; os indicadores acima deles aparecem sempre; em Pagamentos.tsx passar `mostrarGraficos={showDashboard}`; 6) tabela: :258 `py-5 pl-4` → `pl-4`; células sem `py-*` próprio (valem as de E065); número e selo de situação na mesma linha: `flex items-center gap-2 whitespace-nowrap` em volta, tirando o `mt-1` da :279; :299 `whitespace-nowrap`; :305 `whitespace-nowrap tabular-nums`. Os textos dos selos e as abas não mudam. A caixa em volta do filtro (:199) fica com E077; o formato da data, com E125.
- Arquivos: `src/pages/pagamentos/Pagamentos.tsx`, `src/components/pagamentos/PagamentoAdvancedKPIs.tsx`
- Aceite: `grep -cE 'useState\(true\)|variant="default" onClick=[{]\(\) => refetch|text-3xl' src/pages/pagamentos/Pagamentos.tsx` → 0 (hoje 3); em /pagamentos, 1366x768, com os gráficos fechados, a 1ª linha começa em até 560 px, com 3 linhas visíveis de até 56 px; "Ver gráficos" mostra os mesmos painéis de hoje; `npx vitest run src/pages/pagamentos` passa.
- Impacto: A · Esforço: M · Risco: M
- Depende de: E007, E028, E038, E065, E069, E071, E077
- Status: [ ]

### E093 — Juntar a importação ao título e adensar a tabela de notas fiscais

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Um card inteiro existe só para dois botões de importar, e a tabela começa em 621 px.
- Usuário percebe: Mais notas aparecem de uma vez, sem rolar.
- Evidência: `src/pages/documentos/DocumentosFiscais.tsx:365`, `src/pages/documentos/DocumentosFiscais.tsx:395`, `src/pages/documentos/DocumentosFiscais.tsx:411`, `src/pages/documentos/DocumentosFiscais.tsx:443`, `src/pages/documentos/DocumentosFiscais.tsx:449`, `src/pages/documentos/DocumentosFiscais.tsx:450`. 1366: 1ª linha em 621 px, 1 linha visível, linha de 93 px; card de importação com 110 px.
- Mudança: Em src/pages/documentos/DocumentosFiscais.tsx: 1) :366-374 → `<div className="flex flex-wrap items-center justify-between gap-4">` com o `PageHeader` à esquerda e, à direita, `<div className="flex flex-wrap items-center gap-2">` com os dois `<label>` de importar (:403-420) movidos inteiros, mantendo o `<input>` dentro do `<label>`, o `Button asChild` com `<span>` e o texto "Importar PDF (IA)"; 2) apagar o card :395-424, que fica vazio, e o import de `CardDescription` se nada mais o usar; 3) :405 (XML) `variant="default"`, por ser o caminho principal; :411 (PDF) `variant="outline"`, tirando `bg-gradient-to-r from-indigo-600 to-purple-600` e o `hover` do degradê, mas mantendo `pointer-events-none opacity-50` durante a leitura; 4) :443 em diante: tirar altura e `py-*` próprios do cabeçalho e das células (valem as de E065); valor (:463) com `tabular-nums whitespace-nowrap`; 5) :449 coluna "Status" → "Revisão"; :450 "Conciliação" → "Pedido", porque hoje as duas mostram "Pendente" com sentidos diferentes; se houver rótulo igual no cartão de celular, trocar junto. A margem da página fica com E070, os indicadores com E071 e os botões da linha com E029.
- Arquivos: `src/pages/documentos/DocumentosFiscais.tsx`
- Aceite: `grep -cE 'from-indigo-600|<CardTitle>Upload NF-e' src/pages/documentos/DocumentosFiscais.tsx` → 0 (hoje 2); em /documentos-fiscais, 1366x768, a 1ª linha começa em até 420 px e há pelo menos 5 linhas visíveis de até 56 px; importar XML e PDF abre a escolha de arquivo; `npx vitest run src/pages/documentos` passa.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E029, E058, E065, E069, E071
- Status: [ ]

### E094 — Fazer a lista de fornecedores aparecer sem rolar

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Título gigante, card de IA dentro da linha de botões, indicadores de 210 a 233 px e filtro em duas linhas empurram a tabela para fora da tela.
- Usuário percebe: Ao abrir a tela, a pessoa já vê os fornecedores e encontra o que procura sem rolar.
- Evidência: `src/pages/fornecedores/Fornecedores.tsx:222`, `src/pages/fornecedores/Fornecedores.tsx:229`, `src/pages/fornecedores/Fornecedores.tsx:231`, `src/pages/fornecedores/Fornecedores.tsx:238`, `src/pages/fornecedores/Fornecedores.tsx:279`, `src/pages/fornecedores/Fornecedores.tsx:352`, `src/pages/fornecedores/Fornecedores.tsx:373`, `src/pages/fornecedores/Fornecedores.tsx:413`. 1366x768: 1ª linha em 991 px, 0 linhas visíveis, linha de 88 px; 1 linha visível em 1920.
- Mudança: Em src/pages/fornecedores/Fornecedores.tsx: 1) :222 `space-y-10 pb-20` → `space-y-6`; 2) :223-236 → `PageHeader` "Fornecedores", ícone `Network`, descrição `${kpis.ativos} ativos`, dentro de `<div className="flex flex-wrap items-center justify-between gap-4" data-tour="fornecedor-header">` com os botões à direita; hoje a :231 mostra o total do filtro com o rótulo "Ativos"; 3) :238 mover `<AISupplierSuggestion />` inteiro para depois do Card da tabela (:489); 4) :239 `variant="outline"` sem classes de texto e altura; :242 variante padrão, sem degradê e sombra, "Novo fornecedor"; 5) :248 `gap-6` → `gap-4`; 6) :279 "Descoberta de Parceiros" → "Buscar"; :292 "Categoria de Suprimentos" → "Tipo de empresa", que é o que o filtro faz; 7) :334 → `overflow-hidden rounded-xl border border-border bg-card`; :352-357 tirar `py-6` e classes de texto; textos "Fornecedor", "Tipo", "Status", "Avaliação", "Integração"; 8) :371 em diante sem `py-*` próprio; :373 `w-12 h-12 rounded-2xl` → `h-8 w-8 rounded-lg`; :377 `truncate max-w-[320px]` com `title`; :378 "Sem CNPJ"; :401-405 "Integrado" e "Manual" em `text-caption whitespace-nowrap`; :413 tirar `opacity-0 group-hover:opacity-100`. Filtros ficam com E077, indicadores com E071 e paginação com E076.
- Arquivos: `src/pages/fornecedores/Fornecedores.tsx`
- Aceite: `grep -cE 'space-y-10|text-4xl|py-6|opacity-0 group-hover|CLOUD ACTIVE|Legado / Manual|Descoberta de Parceiros|ENTIDADE INDIVIDUAL' src/pages/fornecedores/Fornecedores.tsx` → 0 (hoje 8); em /fornecedores, 1366x768, a 1ª linha começa em até 430 px, com pelo menos 5 linhas visíveis de até 56 px; `npx vitest run src/pages/fornecedores` passa.
- Impacto: A · Esforço: M · Risco: M
- Depende de: E006, E038, E039, E065, E069, E071, E076, E077
- Status: [ ]

### E095 — Manter o botão Salvar à vista no cadastro de fornecedor

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Os botões ficam no fim da rolagem da janela, a lista de categorias cresce sem limite e "Adicionar ramo" parece um botão solto em vez de um campo.
- Usuário percebe: Dá para salvar a qualquer momento e o formulário fica alinhado.
- Evidência: `src/components/compras/FornecedorModal.tsx:163`, `src/components/compras/FornecedorModal.tsx:175`, `src/components/compras/FornecedorModal.tsx:253`, `src/components/compras/FornecedorModal.tsx:292`, `src/components/compras/FornecedorModal.tsx:373`. 1366: com a lista de categorias aberta, o botão Salvar fica fora da área visível; "Adicionar ramo" tem texto e seta colados no meio.
- Mudança: Em src/components/compras/FornecedorModal.tsx: 1) :163 `max-w-2xl max-h-[85vh] overflow-y-auto p-4 sm:p-6` → `size="md" className="flex flex-col gap-0 overflow-hidden p-0"` (o limite de 85vh vem de E072), mantendo o `aria-describedby`; 2) `DialogHeader` com `shrink-0 px-6 pt-6 pb-4`; 3) :175 `<form … className="space-y-4">` → `className="flex min-h-0 flex-1 flex-col"`; logo dentro, um `<div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 pb-4">` que envolve tudo até antes do rodapé; 4) :373 `flex justify-end gap-3 pt-4` → `flex shrink-0 justify-end gap-2 border-t border-border px-6 py-4`, fora da área que rola e ainda dentro do `<form>`, para o envio continuar igual; 5) :253 "Adicionar ramo": `w-full justify-between font-normal` → `h-10 w-full rounded-lg border-input bg-background px-3 text-body font-normal [&>span]:w-full [&>span]:justify-between`, porque o `Button` põe o conteúdo dentro de um `span` e anula o alinhamento; 6) :292 lista de categorias: acrescentar `max-h-40 overflow-y-auto`. A altura dos campos fica com E064; as máscaras, com E128.
- Arquivos: `src/components/compras/FornecedorModal.tsx`
- Aceite: `grep -cE 'overflow-y-auto p-4 sm:p-6|w-full justify-between font-normal|gap-3 pt-4' src/components/compras/FornecedorModal.tsx` → 0 (hoje 3); em /fornecedores, Novo fornecedor, 1366x768 e 375x812: "Cadastrar Fornecedor" visível ao abrir, sem rolar, e Enter num campo continua enviando; `npx vitest run src/components/compras/__tests__/fornecedorModal src/components/compras/__tests__/formulariosRotulos2` passa.
- Impacto: A · Esforço: M · Risco: M
- Depende de: E058, E063, E064, E072
- Status: [ ]

### E096 — Trocar os nomes difíceis e subir a lista de contratos

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: A tela usa "Dossiê contratual", "Equity Value" e "Legal & Compliance", e a vigência, dado mais importante, está em 10 px cinza.
- Usuário percebe: A pessoa entende cada coluna e enxerga logo quando o contrato vence.
- Evidência: `src/pages/contratos/Contratos.tsx:134`, `src/pages/contratos/Contratos.tsx:170`, `src/pages/contratos/Contratos.tsx:201`, `src/pages/contratos/Contratos.tsx:222`, `src/pages/contratos/Contratos.tsx:225`, `src/pages/contratos/Contratos.tsx:247`, `src/pages/contratos/Contratos.tsx:263`. 1366: 1ª linha em 527 px, 2 linhas visíveis (4 em 1920); o filtro deixa de fora 2 das 4 situações do contrato.
- Mudança: Em src/pages/contratos/Contratos.tsx: 1) :124 `space-y-8 pb-10` → `space-y-6`; 2) :125-145 → `<div className="flex flex-wrap items-center justify-between gap-4">` com `PageHeader` "Contratos", ícone `FileSignature`, descrição `${activeContracts.length} ativos`, e à direita `DigitalSignature` e o botão "Novo contrato"; sai "Legal & Compliance"; 3) :147 `gap-6` → `gap-4`; :170 "Equity Value" → "Valor dos vigentes"; 4) :197-202 incluir no filtro `pending_approval` "Aguardando aprovação" e `expired` "Expirado", que já existem nas :55 e :57; 5) :218 `rounded-[2rem]` e sombra → `rounded-xl`; 6) :222-226 tirar `py-5`, `pl-8` e as classes de texto; textos "Contrato", "Fornecedor", "Vence em", "Valor"; 7) :245 `pl-8` → `pl-3`; título e selos (:246-252) numa linha só, `flex items-center gap-2`: título :247 `font-medium truncate max-w-[360px]` com `title={contract.title}`, selos com `shrink-0`; :104 e :105 sem classes de texto; 8) :258 ícone com `shrink-0`; :259 `truncate max-w-[240px]` com `title`; 9) :263 → `text-body text-foreground whitespace-nowrap`; :268 → `font-medium tabular-nums whitespace-nowrap`. Filtros ficam com E077, cartões com E071, botões da linha com E030 e formato da data com E125.
- Arquivos: `src/pages/contratos/Contratos.tsx`
- Aceite: `grep -cE 'Dossiê|Equity|Legal & Compliance|text-3xl|py-5 pl-8' src/pages/contratos/Contratos.tsx` → 0 (hoje 5); em /contratos, 1366x768, a 1ª linha começa em até 430 px, com pelo menos 5 linhas visíveis de até 56 px, nenhuma data quebrada em duas linhas, e o filtro lista 5 situações; `npx vitest run src/pages/contratos` passa.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E030, E038, E065, E069, E071, E077
- Status: [ ]

### E097 — Mostrar mais produtos por tela no catálogo

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: A imagem ocupa quase metade do cartão e a grade para em 3 colunas até em telas grandes; "Último" mostra uma porcentagem em vez do preço e só o olho pequeno abre o produto.
- Usuário percebe: Cabem mais produtos, o preço fica claro e basta clicar no cartão para abrir.
- Evidência: `src/pages/catalogo-produtos/CatalogoProdutos.tsx:108`, `src/pages/catalogo-produtos/CatalogoProdutos.tsx:235`, `src/pages/catalogo-produtos/CatalogoProdutos.tsx:241`, `src/pages/catalogo-produtos/CatalogoProdutos.tsx:246`, `src/pages/catalogo-produtos/CatalogoProdutos.tsx:258`, `src/pages/catalogo-produtos/CatalogoProdutos.tsx:264`, `src/pages/catalogo-produtos/CatalogoProdutos.tsx:270`, `src/pages/catalogo-produtos/CatalogoProdutos.tsx:280`. 1366: 1º cartão em 458 px, 410 px de altura, 0 cartões inteiros visíveis. Em 1920 continuam 3 colunas. Modo lista: linha de 77 px.
- Mudança: Em src/pages/catalogo-produtos/CatalogoProdutos.tsx: 1) :101 `space-y-4` → `space-y-6`; 2) :108-111 `Card` → `<p className="text-caption text-muted-foreground">`, com o fim do texto trocado para "segue editável abrindo o produto."; 3) :115-133: em dia, sem fundo nem borda e `p-0 text-caption`; atrasado, continua em destaque; manter o `data-testid`; 4) botões de grade e lista (:204-219) com `size="sm"` e `aria-pressed`; 5) :225 e :235 `md:grid-cols-2 lg:grid-cols-3` → `sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-6`; 6) :239 o cartão abre o detalhe: `role="button" tabIndex={0} aria-label={`Detalhes de ${p.nome}`} onClick={() => openDetails(p)}`, Enter e Espaço também, `cursor-pointer`; apagar o botão do olho :261-268; 7) :241 e :251 `aspect-video` → `h-32`; :246 `object-cover` → `object-contain`, sem `group-hover:scale-105`; 8) :255 `p-4` → `p-3`; :258 `truncate` → `line-clamp-2` com `title`; :270-272 tirar a descrição do cartão (continua no detalhe); 9) :278-286 "Último": `formatCurrency(p.ultimo_preco)` em `tabular-nums` e, ao lado, a variação que já existe; sem preço, "Sem preço"; 10) :287-291 selo só quando inativo; 11) lista :313-334: células sem `py-*` próprio, código com `whitespace-nowrap`, botão `size="icon-sm"`.
- Arquivos: `src/pages/catalogo-produtos/CatalogoProdutos.tsx`
- Aceite: `grep -cE 'aspect-video|lg:grid-cols-3|group-hover:scale-105' src/pages/catalogo-produtos/CatalogoProdutos.tsx` → 0 (hoje 4); em /catalogo-produtos, 1366x768, pelo menos 4 cartões inteiros visíveis, de até 260 px; em 1920, 6 colunas; no modo lista, linha de até 48 px; Tab e Enter abrem o produto; `npx vitest run src/pages/catalogo-produtos` passa.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E058, E061, E065, E069, E071, E077
- Status: [ ]

### E098 — Colocar os produtos SPOT antes do aviso técnico

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: Um painel sobre a leitura de pedidos, com alerta vermelho, abre a aba Catálogo e empurra a busca e os produtos para fora da tela.
- Usuário percebe: Ao abrir, a pessoa busca e compra; o aviso técnico continua lá, sem assustar.
- Evidência: `src/pages/catalogo-spot/CatalogoSpot.tsx:139`, `src/pages/catalogo-spot/CatalogoSpot.tsx:179`, `src/pages/catalogo-spot/CatalogoSpot.tsx:214`, `src/pages/catalogo-spot/SpotCatalogTab.tsx:111`, `src/pages/catalogo-spot/SpotCatalogTab.tsx:125`, `src/pages/catalogo-spot/SpotCatalogTab.tsx:147`, `src/pages/catalogo-spot/SpotCatalogTab.tsx:210`, `src/pages/catalogo-spot/SpotSyncPanel.tsx:96`. 1366: busca em 721 px, 1º produto em 956 px, 0 produtos visíveis; painel técnico de 334 px; cartão de 465 px.
- Mudança: 1) src/pages/catalogo-spot/CatalogoSpot.tsx:127 `p-6 space-y-6` → `space-y-6`; :129-151 → `PageHeader` "SPOT / Stricker" com selo e botões à direita; :137-139 "Desconectado" → "Portal não conectado", `variant="outline"`; :179-180 catálogo primeiro, `SpotSyncPanel` depois; :214 "Stock" → "Estoque"; :229 e :240 `h-7 w-7` → `h-8 w-8`; 2) src/pages/catalogo-spot/SpotSyncPanel.tsx:73-130: uma faixa `flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border p-3`, com o nome da leitura, o selo, a última leitura, "Hoje: {usadas}/{limite}" e o botão de atualizar; o alerta :95-104 vira texto `text-body text-warning-text` na mesma faixa, com a mesma mensagem; manter todos os `data-testid` e `aria-label`; 3) src/pages/catalogo-spot/SpotCatalogTab.tsx: apagar título e descrição :107-116; :125-145 e :147-167: as duas listas de selos → dois `Select` com `aria-label` "Coleção" e "Categoria", `w-44`, na linha da busca, primeira opção "Todas" (valor `todas` = `null` no estado atual) e os mesmos itens; :198 e :210 `lg:grid-cols-3` → `lg:grid-cols-4 2xl:grid-cols-6`; :226 `line-clamp-2` com `title`; :242-243 `h-32` → `h-28`; :277-297: o `<label>` da quantidade em linha própria, acima do campo e do botão, sem mudar o texto. Nomes dos botões só com ícone ficam com E121.
- Arquivos: `src/pages/catalogo-spot/CatalogoSpot.tsx`, `src/pages/catalogo-spot/SpotCatalogTab.tsx`, `src/pages/catalogo-spot/SpotSyncPanel.tsx`
- Aceite: `cat src/pages/catalogo-spot/CatalogoSpot.tsx src/pages/catalogo-spot/SpotCatalogTab.tsx | grep -cE 'lg:grid-cols-3|>Stock<|h-7 w-7|[(]cache local[)]'` → 0 (hoje 6); em /catalogo-spot, 1366x768, busca em até 260 px, 1º produto em até 340 px e 4 produtos visíveis na primeira fileira; filtrar por coleção e categoria dá o mesmo resultado de hoje; `npx vitest run src/pages/catalogo-spot` passa.
- Impacto: A · Esforço: M · Risco: M
- Depende de: E039, E058, E061, E067, E069, E077
- Status: [ ]

### E099 — Dar leitura e figuras próprias aos itens do menu lateral

- Onda: 5 Telas das tarefas frequentes
- Tipo: Ajuste
- Problema: No tema claro o item ativo quase some, três figuras se repetem entre itens próximos e o item desliza para o lado ao passar o mouse.
- Usuário percebe: A pessoa acha o item pela figura e sabe onde está também no tema claro.
- Evidência: `src/features/layout/components/AppSidebar.tsx:113`, `src/features/layout/components/AppSidebar.tsx:125`, `src/features/layout/components/AppSidebar.tsx:126`, `src/features/layout/components/AppSidebar.tsx:133`, `src/features/layout/components/AppSidebar.tsx:234`, `src/features/layout/components/AppSidebar.tsx:235`, `src/features/layout/components/AppSidebar.tsx:338`, `src/features/layout/components/AppSidebar.tsx:433`. 3 figuras repetidas (martelo, fábrica e brilho); item desliza 4 px ao passar o mouse; título de seção em 10 px com 50% de opacidade.
- Mudança: Em src/features/layout/components/AppSidebar.tsx: 1) :234 `bg-violet-500/10 text-violet-300 shadow-sm` → `bg-primary/10 text-primary-text`; 2) :235 tirar `hover:translate-x-1 hover:shadow-sm`; 3) :231 `duration-300` → `duration-150`, `text-[13px]` → `text-body`, `rounded-xl` → `rounded-lg`; 4) :242 `bg-violet-500` e a sombra brilhante → `bg-primary`; 5) :338 `text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/50` → `text-caption font-medium text-muted-foreground`; 6) :471 e :478 `text-[13px]` → `text-body`, para igualar aos itens; 7) figuras de `lucide-react`, sem mudar rótulo, rota nem ordem: Licitações (:113) `Gavel` → `Landmark`; Portal do Fornecedor (:133) `Factory` → `Store`; SPOT (:125) `Sparkles` → `Tag`; XBZ (:126) `Sparkles` → `Gift`; Sourcing (:112) mantém `Gavel` e Cadastros (:124) mantém `Factory`; incluir os 4 no import e tirar `Sparkles` (:27), que fica sem uso; 8) :433 `top-[68px] h-7 w-7` → `top-[72px] h-8 w-8`, para sair de cima da linha do cabeçalho. A linha do item "Dashboard" não muda, porque um teste confere o texto dela.
- Arquivos: `src/features/layout/components/AppSidebar.tsx`
- Aceite: `grep -cE 'violet-300|bg-violet-500 |hover:translate-x-1|icon: Sparkles' src/features/layout/components/AppSidebar.tsx` → 0 (hoje 5); em /tarefas no tema claro, 1366, o item ativo tem contraste de pelo menos 4,5:1 e o texto não se desloca ao passar o mouse (hoje 4 px); `npx vitest run src/features/layout` passa.
- Impacto: M · Esforço: P · Risco: B
- Depende de: E038, E039, E046
- Status: [ ]

---

## Onda 6 · Demais telas

### E100 — Trazer a lista do histórico de compras para a primeira tela

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: Título alto, seis indicadores de 154 px, filtro em duas faixas, gráfico vazio e mais quatro indicadores vêm antes da primeira linha da tabela.
- Usuário percebe: Quem busca um preço antigo vê a lista assim que abre a tela.
- Evidência: `src/pages/historico/HistoricoCompras.tsx:292`, `src/pages/historico/HistoricoCompras.tsx:321`, `src/pages/historico/HistoricoCompras.tsx:322`, `src/pages/historico/HistoricoCompras.tsx:376`, `src/pages/historico/HistoricoCompras.tsx:468`, `src/pages/historico/HistoricoCompras.tsx:530`, `src/pages/historico/HistoricoSourcingTab.tsx:161`, `src/pages/historico/HistoricoSourcingTab.tsx:201`. 1ª linha da tabela em 1.094 px a 1366, nenhuma linha visível sem rolar
- Mudança: 1) src/pages/historico/HistoricoCompras.tsx:292-293: título e descrição → `PageHeader`, sem o ícone de 32 px. 2) :321-362: os 6 cards `border-l-4` → `Indicador`, em `grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4`; os textos "% vs comparacao" vão para a variação do indicador; a frase do SLA ("… pedido(s) entregue(s) com previsão e data de entrega") vira uma linha `text-caption text-muted-foreground` logo abaixo da grade (os testes leem esse texto). 3) Filtros: busca :376 `min-w-[300px]` → `min-w-[200px]`; :388, :398 e :411 `w-40` → `w-36`; :431 `w-[220px]` → `w-44`; :443 `w-[240px]` → `w-52`. 4) :468: `mb-8` → `mb-4`. 5) :530 (previsão indisponível): `p-12` → `p-4`, texto e link em uma linha. 6) src/pages/historico/HistoricoSourcingTab.tsx:153-161: mostrar o gráfico só com `priceBenchmarkData.length > 1`, tirar o ponto falso `N/A` e trocar o título por "Preço do item selecionado". 7) :181-197: os 4 indicadores → uma linha `text-body text-muted-foreground` no topo do card da tabela, com os mesmos 4 números. 8) :201 e painel lateral: `h-[700px]` → `h-[560px]`; :466 `opacity-40` → `text-muted-foreground`. Manter "Buscar por produto", "Comparar com" e "Console de Sourcing".
- Arquivos: `src/pages/historico/HistoricoCompras.tsx`, `src/pages/historico/HistoricoSourcingTab.tsx`
- Aceite: `grep -nE 'border-l-4' src/pages/historico/HistoricoCompras.tsx | wc -l` → 0 (hoje 6). `grep -nE "date: 'N/A'" src/pages/historico/HistoricoSourcingTab.tsx | wc -l` → 0 (hoje 1). Em /historico-compras a 1366×768, aba Console de Sourcing: 1ª linha da tabela até 520 px e pelo menos 4 linhas visíveis. Os testes de src/pages/historico passam.
- Impacto: A · Esforço: M · Risco: M
- Depende de: E031, E038, E065, E069, E071, E073
- Status: [ ]

### E101 — Reduzir a moldura da aba Visão Geral de Relatórios

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: Título, abas, cartões e gráficos têm margens grandes demais, e os números disputam espaço com enfeites e palavras em inglês.
- Usuário percebe: O resumo e os gráficos do período cabem na primeira tela, sem etiquetas que não dizem nada.
- Evidência: `src/pages/relatorios/Relatorios.tsx:199`, `src/pages/relatorios/Relatorios.tsx:203`, `src/pages/relatorios/Relatorios.tsx:205`, `src/pages/relatorios/Relatorios.tsx:269`, `src/pages/relatorios/RelatoriosCharts.tsx:88`, `src/pages/relatorios/RelatoriosCharts.tsx:90`, `src/pages/relatorios/RelatoriosCharts.tsx:125`, `src/pages/relatorios/RelatoriosCharts.tsx:128`. 1ª linha da tabela em 1.172 px a 1366; indicador com 182 px; linha com 81 px
- Mudança: 1) src/pages/relatorios/Relatorios.tsx:196 e :230: `space-y-8` → `space-y-6`; grades `gap-8` → `gap-4`. 2) :199-206: título → `PageHeader` com "Relatórios", sem o quadro de ícone e sem os textos "Business Intelligence" e "Deep Insights"; o seletor de período (:213) perde `h-11` e fica à direita do título. 3) :241: `px-6` e `text-[9px]` → `px-4 text-body`. 4) :269 (Relatórios Customizados): `h-full p-8` → `h-fit p-6`, sem o ícone `PieChart` de 128 px. 5) src/pages/relatorios/RelatoriosCharts.tsx:88: "Eficiência" → "Pedidos"; :90: "Network" → "Fornecedores ativos" e "top-tier" → "bem avaliados". 6) :123-126: tirar o selo "Analytics Live" com o ponto. 7) :117, :153, :185 e :214: respiro `p-8` → `p-6`. 8) :128, :163, :193 e :222: `h-72` → `h-60`. 9) Tabela (:249 em diante): cabeçalho e células sem `py-6`, `py-5` nem `px-8`, para valer o `px-3 py-2` da tabela padrão. 10) :308: tirar `opacity-0 group-hover:opacity-100 transition-opacity`, para a seta ficar sempre visível, e dar `aria-label="Abrir fornecedores"`. Indicadores ficam com E071.
- Arquivos: `src/pages/relatorios/Relatorios.tsx`, `src/pages/relatorios/RelatoriosCharts.tsx`
- Aceite: `grep -nE 'Analytics Live|Network|top-tier|Eficiência|h-72|opacity-0 group-hover' src/pages/relatorios/RelatoriosCharts.tsx | wc -l` → 0 (hoje 8). Em /relatorios a 1366×768: os dois primeiros gráficos começam até 330 px e a linha da tabela tem até 48 px.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E038, E046, E061, E066, E069, E071, E073
- Status: [ ]

### E102 — Pôr a trilha de auditoria antes dos painéis técnicos

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: Três painéis de segurança vêm antes do título, e a trilha que dá nome à tela só começa depois de duas telas de rolagem.
- Usuário percebe: Quem abre a Auditoria vê logo quem fez o quê e quando.
- Evidência: `src/pages/auditoria/Auditoria.tsx:105`, `src/pages/auditoria/Auditoria.tsx:106`, `src/pages/auditoria/Auditoria.tsx:107`, `src/pages/auditoria/Auditoria.tsx:111`, `src/pages/auditoria/Auditoria.tsx:128`, `src/pages/auditoria/Auditoria.tsx:189`, `src/pages/auditoria/Auditoria.tsx:200`, `src/pages/auditoria/Auditoria.tsx:289`. título em 1.590 px e 1ª linha da trilha em 1.977 px a 1366, como administrador
- Mudança: 1) src/pages/auditoria/Auditoria.tsx:105-107: mover `AuditIntegrityPanel`, `RlsCompliancePanel` e `SecurityDefinerPanel` para depois do card da tabela e da paginação, no mesmo contêiner, na mesma ordem e com a mesma condição `isAdmin`. 2) :111: título → `PageHeader`, com "Exportar CSV" em `actions`. 3) :128, :142, :156 e :170: os 4 cards → `Indicador`, com os mesmos rótulos e números. 4) :186: `pt-4` → `p-4`. 5) :189: `top-3` → `top-1/2 -translate-y-1/2`. 6) :200 e :213: `w-[160px]` → `w-48`, para "Todas Entidades" não cortar. 7) :289: `font-mono text-xs` → `whitespace-nowrap text-body tabular-nums`; o formato da data não muda aqui.
- Arquivos: `src/pages/auditoria/Auditoria.tsx`
- Aceite: `grep -nE 'w-\[160px\]|font-mono text-xs' src/pages/auditoria/Auditoria.tsx | wc -l` → 0 (hoje 3). Em /auditoria a 1366×768, como administrador: título até 120 px, pelo menos 6 linhas da trilha visíveis e os 3 painéis depois da paginação.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E006, E038, E065, E069, E071, E077
- Status: [ ]

### E103 — Organizar as 17 abas de Segurança em quatro assuntos

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: As 17 abas ocupam três linhas centralizadas, com "Tours" sozinha na última, e no celular ficam só os ícones, sem nome.
- Usuário percebe: A pessoa acha a opção pelo assunto e, no celular, lê o nome de cada uma.
- Evidência: `src/pages/seguranca/Seguranca.tsx:38`, `src/pages/seguranca/Seguranca.tsx:137`, `src/pages/seguranca/Seguranca.tsx:138`, `src/pages/seguranca/Seguranca.tsx:141`, `src/pages/seguranca/Seguranca.tsx:213`. 17 abas em 3 linhas a 1366 e 2 linhas a 1920; 17 nomes escondidos abaixo de 640 px
- Mudança: 1) src/pages/seguranca/Seguranca.tsx:38: título → `PageHeader`. 2) :137: em `Tabs`, `className="lg:grid lg:grid-cols-[220px_1fr] lg:gap-6"`. 3) :138: `flex flex-wrap h-auto gap-2 bg-muted/50 p-2` → `flex h-auto flex-col items-stretch justify-start gap-4 bg-transparent p-0`. 4) Dentro dela, 4 blocos `<div className="hidden has-[[role=tab]]:block">` (sem aba permitida, o bloco some), cada um com o nome em `<p className="mb-1 px-3 text-caption text-muted-foreground">` e as abas em `<div className="flex gap-1 overflow-x-auto lg:flex-col">`; cada aba com `justify-start`. 5) Minha conta: notifications "Notificações", passkeys "Chaves de acesso", mfa "Verificação em duas etapas", sessions "Sessões", password-reset "Redefinir senha", tours "Tours". 6) Bloqueios: blocked "IPs bloqueados", whitelist "IPs permitidos", geo "Países permitidos", geo-blocked "Países bloqueados", lockouts "Contas bloqueadas". 7) Registros: geo-logs "Acessos por país", logins "Tentativas de login", ratelimit "Limite de requisições", logs "Eventos". 8) Administração: permissions "Permissões", secret-rotation "Segredos". 9) Tirar `hidden sm:inline` dos nomes. Os `value`, `PermissionGate` e `isAdmin` de cada aba não mudam. 10) Os 4 cards de número → `Indicador`, com os mesmos rótulos. Endereço por aba fica com E119.
- Arquivos: `src/pages/seguranca/Seguranca.tsx`
- Aceite: `grep -cE 'flex flex-wrap h-auto gap-2|text-3xl font-bold|hidden sm:inline' src/pages/seguranca/Seguranca.tsx` → 0 (hoje 19). Em /seguranca a 1366 o conteúdo da aba começa até 340 px; a 375 cada aba mostra o nome. O teste Seguranca.kpiAdmin passa.
- Impacto: A · Esforço: M · Risco: M
- Depende de: E038, E069, E071, E073
- Status: [ ]

### E104 — Dar proporção de lista à tela de estoque e nome ao botão Movimentar

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: O título diz "Gestão de Estoque 10/10", cada linha tem 77 px e lançar entrada ou saída é um ícone de prancheta sem nome.
- Usuário percebe: Aparecem mais produtos por tela e o botão "Movimentar" se entende de primeira.
- Evidência: `src/pages/estoque/GestaoEstoque.tsx:129`, `src/pages/estoque/GestaoEstoque.tsx:130`, `src/pages/estoque/GestaoEstoque.tsx:140`, `src/pages/estoque/GestaoEstoque.tsx:141`, `src/pages/estoque/GestaoEstoque.tsx:145`, `src/pages/estoque/GestaoEstoque.tsx:192`, `src/pages/estoque/GestaoEstoque.tsx:274`, `src/pages/estoque/GestaoEstoque.tsx:285`. 3 linhas visíveis a 1366×768; linha de 77 px, 109 px com nome longo
- Mudança: 1) src/pages/estoque/GestaoEstoque.tsx:129: título → "Estoque"; :130 → "Saldo por produto e localização". 2) :140: `grid-cols-1 md:grid-cols-4` → `grid-cols-2 lg:grid-cols-4`; :141, :153, :165 e :177: cards com degradê → `Indicador`, com os mesmos rótulos e números; só o de "abaixo do mínimo" usa `text-destructive-text`. 3) :192-211: tirar o `Card` em volta dos filtros; busca :200 sem `bg-muted/20`, `border-border/50`, `focus:border-primary/50` nem `transition-all`; contador :207 `text-[10px]` → `text-caption`. O botão continua "Filtros Avançados" (há teste). 4) :253: `font-semibold` → `block max-w-[320px] truncate font-medium`, com `title` igual ao nome; :256: `text-xs font-mono` → `text-caption`. 5) :268: tirar `animate-in fade-in zoom-in duration-300`; :269: "Crítico" → "Abaixo do mínimo". 6) :273: `flex flex-col items-end gap-1` → `flex items-center justify-end gap-2`; :274: `text-lg font-bold` → `text-body font-semibold tabular-nums`; :275 e :281: `toLocaleString()` → `toLocaleString('pt-BR')`. 7) :285-298: ícone → `<Button variant="outline" size="sm" title="Movimentação manual">Movimentar</Button>` com o mesmo `onClick`; o ícone de extrato (:299-306) ganha `aria-label="Extrato de movimentações"`; :223: `w-[100px]` → `w-44`. 8) Janela :497: tirar `rounded-3xl`; :499, :517, :525 e :537: tirar `font-black uppercase tracking-widest text-[10px]`. Aviso de falha fica com E108.
- Arquivos: `src/pages/estoque/GestaoEstoque.tsx`
- Aceite: `grep -cE '10/10|neural|bg-gradient-to-br' src/pages/estoque/GestaoEstoque.tsx` → 0 (hoje 6). `grep -cE 'text-\[10px\]' src/pages/estoque/GestaoEstoque.tsx` → 0 (hoje 4). Em /estoque a 1366×768: 1ª linha até 400 px, linha de até 52 px e pelo menos 6 linhas visíveis. Os testes gestaoEstoqueFiltros e gestaoEstoqueAjuste passam.
- Impacto: M · Esforço: M · Risco: B
- Depende de: E024, E038, E039, E065, E071
- Status: [ ]

### E105 — Neutralizar as colunas e enxugar os botões do Kanban

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: Colunas pintadas inteiras, até quatro botões iguais de 24 px por cartão, e a prioridade "urgente" sai cinza porque o código procura "critica", que não existe.
- Usuário percebe: A cor passa a destacar só o que importa, e as solicitações urgentes aparecem como urgentes e podem ser filtradas.
- Evidência: `src/pages/kanban/KanbanWorkflow.tsx:17`, `src/pages/kanban/KanbanWorkflow.tsx:141`, `src/pages/kanban/KanbanWorkflow.tsx:160`, `src/pages/kanban/KanbanWorkflow.tsx:172`, `src/pages/kanban/KanbanWorkflow.tsx:176`, `src/pages/kanban/KanbanWorkflow.tsx:197`, `src/pages/kanban/KanbanWorkflow.tsx:217`. 3 de 7 colunas inteiras a 1366; botões de mover com 24 px; 0 cartões urgentes destacados
- Mudança: 1) src/pages/kanban/KanbanWorkflow.tsx:141: `space-y-4 p-4 md:p-6` → `space-y-6`; :142-151: `PageHeader` "Kanban", "Solicitações por etapa". 2) :17-23: `color` e `textColor` → `ponto`: pendente `bg-warning`, em_cotacao `bg-primary`, aprovada `bg-info`, em_andamento `bg-warning`, rejeitada `bg-destructive`, concluida `bg-success`, cancelada `bg-muted-foreground`. 3) :155: `aria-label="Filtrar por prioridade"`; :160: `value="critica"` "Crítica" → `value="urgente"` "Urgente"; :197: `"critica"` → `"urgente"`; :166: `aria-label="Atualizar quadro"`. 4) :172: tirar `minHeight`; :176: `w-72 rounded-lg` e a cor → `w-60 rounded-xl border border-border bg-muted p-3`; :178: `text-foreground` com ponto `h-2 w-2 rounded-full` antes do nome; :181: `max-h-[65vh]` → `max-h-[calc(100vh-272px)]`. 5) :186: tirar `cursor-pointer hover:shadow-md transition-shadow`, pôr `rounded-lg border-border bg-card p-3`; número e departamento em uma linha `truncate text-caption`; prioridade escrita Baixa, Média, Alta, Urgente; valor em `text-body font-semibold tabular-nums`. 6) :213-226: primeiro destino em `Button variant="outline" size="sm"`; os outros em `DropdownMenu`, aberto por `size="icon-sm"` com `aria-label` "Mover" e o número; Rejeitada e Cancelada em `text-destructive-text`. As regras de decisão e de alçada não mudam. Falha e carregamento ficam com E075.
- Arquivos: `src/pages/kanban/KanbanWorkflow.tsx`
- Aceite: `grep -nE 'h-6 text-\[10px\]|"critica"' src/pages/kanban/KanbanWorkflow.tsx | wc -l` → 0 (hoje 3). Em /kanban a 1366×768: 4 colunas inteiras, cartão de até 152 px, pelo menos 3 cartões inteiros por coluna e nenhum botão com menos de 32 px. O filtro Urgente lista as solicitações urgentes. O teste kanbanNaoAprovaSemTrilha passa.
- Impacto: M · Esforço: M · Risco: M
- Depende de: E038, E039, E058, E061, E067, E069, E075
- Status: [ ]

### E106 — Compactar os filtros e equilibrar as colunas do painel executivo

- Onda: 6 Demais telas
- Tipo: Ajuste
- Problema: O filtro ocupa duas linhas com metade vazia, os indicadores começam em 425 px e a matriz de Kraljic usa só metade do card.
- Usuário percebe: O diretor vê os quatro números principais e o primeiro alerta sem rolar, e abre a pendência por um botão visível.
- Evidência: `src/components/compras/ExecutiveDashboard.tsx:219`, `src/components/compras/ExecutiveDashboard.tsx:235`, `src/components/compras/ExecutiveDashboard.tsx:337`, `src/components/compras/executive/ExecutiveFiltersBar.tsx:46`, `src/components/compras/executive/ExecutiveFiltersBar.tsx:106`, `src/components/compras/executive/KraljicMatrix.tsx:151`, `src/components/compras/executive/ExecutivePendingActions.tsx:92`. barra de filtro com 165 px em 2 linhas a 1366; indicadores em 425 px
- Mudança: 1) src/components/compras/ExecutiveDashboard.tsx:219: `space-y-8 pb-10` → `space-y-6 pb-6`; :293: `gap-6` → `gap-4`; :337, :338 e :361: `gap-8` → `gap-6` e `space-y-8` → `space-y-6`; :364: `p-8 rounded-[2.5rem]` → `p-6 rounded-xl`. 2) :235-242: quadro de ícone, título e selos → `PageHeader` com "Painel executivo". 3) src/components/compras/executive/ExecutiveFiltersBar.tsx:46-49 e :106-109: apagar as pílulas "Filter Engine" e "AI Smart Optimization" (não clicam) e os imports que sobrarem; :45: `gap-6` → `gap-4`; seletores :55 e :70: `w-[190px] h-11` e as classes de cor → `w-44`. 4) src/components/compras/executive/KraljicMatrix.tsx:151: `aspect-square max-h-[450px]` → `min-h-[320px]` (vale também para Relatórios, aba Estratégia). 5) src/components/compras/executive/ExecutivePendingActions.tsx:90-95: a seta que só aparece com o mouse e não faz nada → `<Button asChild variant="ghost" size="sm"><Link to={item.type === 'Aprovação' ? '/aprovacoes' : '/pedidos'}>Abrir</Link></Button>`, sempre visível.
- Arquivos: `src/components/compras/ExecutiveDashboard.tsx`, `src/components/compras/executive/ExecutiveFiltersBar.tsx`, `src/components/compras/executive/KraljicMatrix.tsx`, `src/components/compras/executive/ExecutivePendingActions.tsx`
- Aceite: `grep -cE 'Filter Engine|AI Smart Optimization' src/components/compras/executive/ExecutiveFiltersBar.tsx` → 0 (hoje 2). Em /dashboard-executivo a 1366: filtro em 1 linha de até 88 px e os 4 indicadores terminam antes de 600 px. "Abrir" leva a /aprovacoes nas aprovações e a /pedidos nos pedidos atrasados.
- Impacto: M · Esforço: M · Risco: B
- Depende de: E038, E058, E069, E071, E077
- Status: [ ]

---

## Onda 7 · Estados e retorno

### E107 — Criar o aviso de falha com "Tentar de novo" e usar nas 8 telas principais

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: Quando a leitura falha, 8 telas do dia a dia mostram zero ou lista vazia, como se não houvesse nada cadastrado.
- Usuário percebe: A tela diz que não conseguiu carregar e oferece "Tentar de novo", em vez de fingir que está vazia.
- Evidência: `src/pages/dashboard/ComprasDashboard.tsx:112`, `src/pages/pagamentos/Pagamentos.tsx:71`, `src/pages/fornecedores/Fornecedores.tsx:94`, `src/pages/recebimento/RecebimentoOffline.tsx:701`, `src/pages/relatorios/Relatorios.tsx:66`, `src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx:91`, `src/pages/contratos/Contratos.tsx:81`, `src/pages/cotacao/CotacoesComerciais.tsx:74`. 8 telas sem aviso de falha
- Mudança: 1) Criar src/components/ui/estado-erro.tsx: `EstadoErro({ titulo, descricao, onTentar, compacto })`, com `role="alert"`, `AlertTriangle` 20 px `text-destructive-text`, título `text-card-title`, descrição `text-body text-muted-foreground` e `Button variant="outline" size="sm"` "Tentar de novo"; `compacto` = uma linha `p-3 rounded-lg border border-border`; sem mensagem técnica. Título sempre "Não foi possível carregar …"; com falha, indicadores mostram "—". 2) src/hooks/useDashboardKPIs.ts:78 e :230: devolver `refetch`; src/pages/dashboard/ComprasDashboard.tsx:112: ler `error` e `refetch` (incluir os dois também no tipo do `as { … }` dessa linha) e pôr o aviso compacto acima dos indicadores. 3) src/pages/pagamentos/Pagamentos.tsx:71: ler `error`; aviso no lugar da lista vazia do celular (:248) e da tabela (:317); com falha, esconder `PagamentoFinancialDashboard` e passar `falhou` a src/components/pagamentos/PagamentoAdvancedKPIs.tsx, que calcula os indicadores da lista vazia: com `falhou`, os indicadores mostram "—" e os cartões de atraso e previsão somem; :319 `py-20` → `py-8`. 4) src/hooks/useFornecedores.ts:391 (`useFornecedoresKPIs`): devolver também `error` e `refetch`, para os indicadores mostrarem "—" na falha; src/pages/fornecedores/Fornecedores.tsx:94: ler `error` e `refetch`; aviso no lugar da lista vazia em :338 e :362; lista vazia na tabela: "Nenhum fornecedor encontrado" com "Limpar filtros". 5) src/pages/recebimento/RecebimentoOffline.tsx:216: estado `falhaCarga`, ligado na falha e em :162 sem cópia salva, desligado ao carregar; :697: com `falhaCarga` e sem pedidos, o aviso; com busca, "Nenhum pedido com essa busca" e "Limpar busca"; :613: com `falhaCarga`, "Online, mas a lista não carregou". 6) src/pages/relatorios/Relatorios.tsx:66, :79 e :88: `isError` das 3 consultas. 7) src/pages/relatorio-negociacoes/useRelatorioNegociacoes.ts: devolver `isError` e `refetch` das 6 consultas; aviso no lugar dos gráficos. 8) src/pages/contratos/Contratos.tsx:81: estado `erro`; aviso em :230; sem nenhum contrato, "Nenhum contrato ainda" com "Novo contrato"; com filtro, manter "Nenhum contrato encontrado". 9) src/pages/cotacao/CotacoesComerciais.tsx:74: ler `error`; aviso antes de :317; com busca, "Nenhuma cotação encontrada" e "Limpar busca".
- Arquivos: `src/components/ui/estado-erro.tsx`, `src/pages/dashboard/ComprasDashboard.tsx`, `src/pages/pagamentos/Pagamentos.tsx`, `src/pages/fornecedores/Fornecedores.tsx`, `src/pages/recebimento/RecebimentoOffline.tsx`, `src/pages/relatorios/Relatorios.tsx`, `src/pages/relatorio-negociacoes/RelatorioNegociacoes.tsx`, `src/pages/contratos/Contratos.tsx`, `src/pages/cotacao/CotacoesComerciais.tsx`, `src/hooks/useDashboardKPIs.ts`, `src/hooks/useFornecedores.ts`, `src/components/pagamentos/PagamentoAdvancedKPIs.tsx`, `src/pages/relatorio-negociacoes/useRelatorioNegociacoes.ts`
- Aceite: `grep -L EstadoErro src/pages/{dashboard/ComprasDashboard,pagamentos/Pagamentos,fornecedores/Fornecedores,recebimento/RecebimentoOffline,relatorios/Relatorios,relatorio-negociacoes/RelatorioNegociacoes,contratos/Contratos,cotacao/CotacoesComerciais}.tsx | wc -l` → 0 (hoje 8). Com o banco respondendo 500, a 1366 e a 375, as 8 telas mostram "Tentar de novo", clicar refaz a consulta e nenhum indicador mostra 0.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E038, E058, E071, E074
- Status: [ ]

### E108 — Levar o aviso de falha com "Tentar de novo" às outras 28 telas

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: Em 21 telas a falha de leitura aparece como lista vazia ou zero, e em outras 7 o aviso existe mas não deixa tentar de novo.
- Usuário percebe: Em qualquer tela, falha é falha e lista vazia é lista vazia, sempre com um botão para tentar outra vez.
- Evidência: `src/pages/orcamentos/Orcamentos.tsx:40`, `src/pages/devolucoes/Devolucoes.tsx:34`, `src/pages/estoque/GestaoEstoque.tsx:40`, `src/pages/licitacoes/Licitacoes.tsx:28`, `src/pages/perfil/MeuPerfil.tsx:47`, `src/components/compras/scorecard/supplierScorecardData.ts:64`, `src/pages/compliance/ComplianceDashboard.tsx:47`, `src/pages/admin/ERPConnections.tsx:449`. 21 telas sem aviso e 7 com aviso sem botão (31 arquivos)
- Mudança: Em cada arquivo, antes do ramo de lista vazia: `EstadoErro` "Não foi possível carregar …" com `onTentar` = `refetch`; indicadores com falha mostram "—". 1) Devolver `error` e `refetch` em src/hooks: useBudgetManagement.ts:156, useDevolucoes.ts:747 e :796, useEstoque.ts:140, useProdutos.ts:169, useLicitacoes.ts:167, useBuyerPerformanceData.ts:369, usePurchaseHistory.ts:419 (só `refetch`), useSupplierQualification.ts:295; useExecutiveDashboardData.ts:679 devolve `isError` e `refetch` das 9 consultas; src/features/solicitacoes/hooks/useSolicitacoes.ts:560 devolve `erroCostCenters` e `recarregarCostCenters`. 2) Lançar o erro que hoje some: src/components/compras/scorecard/supplierScorecardData.ts:64 (4 respostas) e src/pages/compliance/ComplianceDashboard.tsx:47 (2 respostas, com estado `erro` e esqueleto enquanto `loading`). 3) Listas: Orcamentos:284, Devolucoes:118 e :184, GestaoEstoque:238, Licitacoes:163, CatalogoProdutos:230, SpotCatalogTab:203, PortalFornecedor:157, QualificacaoFornecedores:221 e :334, BuyerPerformanceDashboard:115, HistoricoCompras:52, SupplierScorecard:118, SupplierRankingPanel:271, SupplierAlertsPanel:178, RiskHeatMap:76, NegociacaoIA:56, ConfiguracoesCentroCusto:358 (saldo com falha: "Saldo indisponível"). 4) Aviso compacto no topo: ExecutiveDashboard:219. 5) Admin: ERPConnections:448, PunchOutCatalogs:213, FiscalDashboard:172 (selo :94: "SEFAZ: sem leitura"), WorkflowAdmin:215 e :227, SSOConfig:24, AdminTelemetria:300. 6) MeuPerfil:47: ler `error`; com falha, aviso compacto e "Salvar" desligado, para não apagar o nome. 7) Já avisam, falta o botão: RFxCreate:680, DependencyHealth:402, ScimProvisioningLog:154, SourcingPipeline:183 e :252, HealthDashboard:424, AlertDetail:243. 8) Textos: "No partner data found" → "Nenhum fornecedor ativo no período"; "No active partners in network" → "Nenhum fornecedor ativo"; "No active surveillance alerts" → "Nenhum alerta". /kanban e /recompra-inteligente ficam com E075.
- Arquivos: `src/components/compras/SupplierScorecard.tsx`, `src/components/compras/SupplierRankingPanel.tsx`, `src/components/compras/SupplierAlertsPanel.tsx`, `src/components/compras/RiskHeatMap.tsx`, `src/components/compras/ExecutiveDashboard.tsx`, `src/pages/buyer/BuyerPerformanceDashboard.tsx`, `src/pages/historico/HistoricoCompras.tsx`, `src/pages/compliance/ComplianceDashboard.tsx`, `src/pages/catalogo-spot/SpotCatalogTab.tsx`, `src/pages/qualificacao/QualificacaoFornecedores.tsx`, `src/pages/orcamentos/Orcamentos.tsx`, `src/pages/negociacao-ia/NegociacaoIA.tsx`, `src/pages/devolucoes/Devolucoes.tsx`, `src/pages/catalogo-produtos/CatalogoProdutos.tsx`, `src/pages/estoque/GestaoEstoque.tsx`, `src/pages/licitacoes/Licitacoes.tsx`, `src/pages/admin-telemetria/AdminTelemetria.tsx`, `src/pages/perfil/MeuPerfil.tsx`, `src/pages/portal-fornecedor/PortalFornecedor.tsx`, `src/pages/configuracoes/ConfiguracoesCentroCusto.tsx`, `src/pages/sourcing/RFxCreate.tsx`, `src/pages/admin/SSOConfig.tsx`, `src/pages/admin/PunchOutCatalogs.tsx`, `src/pages/admin/ERPConnections.tsx`, `src/pages/admin/FiscalDashboard.tsx`, `src/pages/admin/DependencyHealth.tsx`, `src/pages/admin/ScimProvisioningLog.tsx`, `src/pages/admin/SourcingPipeline.tsx`, `src/pages/admin/WorkflowAdmin.tsx`, `src/pages/admin/HealthDashboard.tsx`, `src/pages/admin/AlertDetail.tsx`, `src/hooks/useBudgetManagement.ts`, `src/hooks/useDevolucoes.ts`, `src/hooks/useEstoque.ts`, `src/hooks/useProdutos.ts`, `src/hooks/useExecutiveDashboardData.ts`, `src/hooks/useBuyerPerformanceData.ts`, `src/hooks/usePurchaseHistory.ts`, `src/hooks/useLicitacoes.ts`, `src/hooks/useSupplierQualification.ts`, `src/features/solicitacoes/hooks/useSolicitacoes.ts`, `src/components/compras/scorecard/supplierScorecardData.ts`, `src/components/compras/executive/ExecutivePendingActions.tsx`
- Aceite: `grep -L EstadoErro src/components/compras/{SupplierScorecard,SupplierRankingPanel,SupplierAlertsPanel,RiskHeatMap,ExecutiveDashboard}.tsx src/pages/{buyer/BuyerPerformanceDashboard,historico/HistoricoCompras,compliance/ComplianceDashboard,catalogo-spot/SpotCatalogTab,qualificacao/QualificacaoFornecedores,orcamentos/Orcamentos,negociacao-ia/NegociacaoIA,devolucoes/Devolucoes,catalogo-produtos/CatalogoProdutos,estoque/GestaoEstoque,licitacoes/Licitacoes,admin-telemetria/AdminTelemetria,perfil/MeuPerfil,portal-fornecedor/PortalFornecedor,configuracoes/ConfiguracoesCentroCusto,sourcing/RFxCreate}.tsx src/pages/admin/{SSOConfig,PunchOutCatalogs,ERPConnections,FiscalDashboard,DependencyHealth,ScimProvisioningLog,SourcingPipeline,WorkflowAdmin,HealthDashboard,AlertDetail}.tsx | wc -l` → 0 (hoje 31). Com o banco respondendo 500, cada uma das 28 rotas mostra o botão "Tentar de novo".
- Impacto: M · Esforço: G · Risco: B
- Depende de: E075, E107
- Status: [ ]

### E109 — Parar de afirmar coisa falsa na migração, no Sourcing e na Auditoria quando a leitura falha

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: Quatro telas transformam falha de leitura em afirmação: "Migração completa", "Evento não encontrado", leilão "SEM STATUS" e trilha de auditoria com zero registros.
- Usuário percebe: O sistema só diz que algo não existe, ou que terminou, quando conseguiu ler os dados.
- Evidência: `src/pages/admin/StorageMigration.tsx:105`, `src/pages/admin/StorageMigration.tsx:107`, `src/hooks/useLicitacoes.ts:456`, `src/pages/sourcing/RFxDetails.tsx:75`, `src/pages/sourcing/RFxDetails.tsx:80`, `src/pages/sourcing/AuctionRoom.tsx:127`, `src/services/auditService.ts:118`, `src/pages/auditoria/Auditoria.tsx:44`. 4 telas com afirmação falsa
- Mudança: 1) src/pages/admin/StorageMigration.tsx:95 e :100: com `error`, "—"; :105: com `error`, `<Badge variant="outline">Sem leitura</Badge>` antes do ramo `totalLegacy === 0`; :121-122: a mensagem técnica → `EstadoErro` "Não foi possível conferir os arquivos", `onTentar={refetch}`. 2) src/hooks/useLicitacoes.ts:392 e :456: ler e devolver também `error` e `refetch`. 3) src/pages/sourcing/RFxDetails.tsx:75: antes de `if (!event)`, `if (error)` → `EstadoErro` "Não foi possível abrir o evento"; "Evento não encontrado" fica só para `!event` sem erro. 4) src/pages/sourcing/AuctionRoom.tsx:127: carregando → esqueleto de `h-12 w-64`, 3 blocos `h-24` em grade de 3 e um `h-64`; depois, o mesmo `EstadoErro` com erro; depois, com `!event`, "Evento não encontrado" e botão "Voltar para concorrências" (`/sourcing`); ficam antes do `return` atual. Falha dos lances (:330): acrescentar "Tentar de novo", com o `refetch` que `useAuctionBids` passa a devolver em src/hooks/useSourcingWorkflow.ts:150. 5) src/services/auditService.ts:111-118: sucesso devolve `error: null`; no `catch`, `{ data: [], count: 0, error: err as Error }`. 6) src/pages/auditoria/Auditoria.tsx:44: ler `error` e guardar em estado; com erro, os 4 indicadores mostram "—" e o corpo da tabela mostra `EstadoErro` "Não foi possível ler a trilha de auditoria", `onTentar={loadLogs}`. Recebimento e Contratos ficam com E107; Conexões de ERP, com E108.
- Arquivos: `src/pages/admin/StorageMigration.tsx`, `src/hooks/useLicitacoes.ts`, `src/pages/sourcing/RFxDetails.tsx`, `src/pages/sourcing/AuctionRoom.tsx`, `src/hooks/useSourcingWorkflow.ts`, `src/services/auditService.ts`, `src/pages/auditoria/Auditoria.tsx`
- Aceite: `grep -L EstadoErro src/pages/{admin/StorageMigration,sourcing/RFxDetails,sourcing/AuctionRoom,auditoria/Auditoria}.tsx | wc -l` → 0 (hoje 4). Com o banco respondendo 500, nenhuma das 4 telas mostra "Migração completa", "Evento não encontrado", "SEM STATUS" nem indicador com 0. Os testes de src/pages/sourcing passam.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E102, E107
- Status: [ ]

### E110 — Não mostrar "Clima favorável" quando a leitura dos dados falha

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: As quatro consultas do clima ignoram o erro e tratam falha como lista vazia, então o cartão fica verde com nota 77.
- Usuário percebe: O cartão só dá nota quando leu os dados; se falhar, avisa e deixa tentar de novo.
- Evidência: `src/components/compras/PurchaseClimateWidget.tsx:62`, `src/components/compras/PurchaseClimateWidget.tsx:77`, `src/components/compras/PurchaseClimateWidget.tsx:78`, `src/components/compras/PurchaseClimateWidget.tsx:79`, `src/components/compras/PurchaseClimateWidget.tsx:114`. nota "77/100, Bom, Clima favorável para compras" com todas as consultas falhando
- Mudança: 1) src/components/compras/PurchaseClimateWidget.tsx, antes de :77: `const falha = solRes.error ?? pedRes.error ?? pagRes.error; if (falha) throw falha;`. 2) Na quarta consulta (:114, `solCmp`): ler também `error: erroCmp` e `if (erroCmp) throw erroCmp;`. 3) :62: `const { data: stats }` → `const { data: stats, isLoading, isError, refetch }`. 4) Antes do `return` atual, depois dos hooks, três saídas no mesmo `Card` com o título "Clima de Compras", borda `border-border`, sem degradê, nota nem clique: com `isLoading`, `Skeleton` de `h-20`; com `isError`, `EstadoErro compacto` "Não foi possível calcular o clima", `onTentar={() => { void refetch(); }}`; com `stats.totalSol === 0 && stats.totalPed === 0`, o texto "Sem dados para calcular ainda" em `text-body text-muted-foreground`. 5) A conta da nota e os pesos não mudam.
- Arquivos: `src/components/compras/PurchaseClimateWidget.tsx`
- Aceite: `grep -c 'const { data: stats } = useQuery' src/components/compras/PurchaseClimateWidget.tsx` → 0 (hoje 1). Com o banco respondendo 500, em /compras e /dashboard-executivo o cartão mostra "Tentar de novo" e nenhum número; com as listas vazias mostra "Sem dados para calcular ainda".
- Impacto: A · Esforço: P · Risco: B
- Depende de: E107
- Status: [ ]

### E111 — Não dizer "nenhum bloqueio" quando a leitura de segurança falhou

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: Oito painéis tratam falha de leitura como lista vazia; o de países chega a afirmar "Todos os países podem acessar o sistema".
- Usuário percebe: Quem cuida da segurança sabe se não há bloqueio ou se o sistema não conseguiu ler a lista.
- Evidência: `src/components/security/BlockedCountriesPanel.tsx:120`, `src/components/security/BlockedCountriesPanel.tsx:124`, `src/components/security/BlockedIPsPanel.tsx:106`, `src/components/security/IPWhitelistPanel.tsx:85`, `src/components/security/GeoWhitelistPanel.tsx:173`, `src/components/security/SecurityLogsPanel.tsx:116`, `src/components/security/LoginAttemptsPanel.tsx:91`, `src/components/security/ActiveSessionsPanel.tsx:110`. 8 painéis sem aviso de falha NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) src/hooks/useSecurityLogs.ts:82, :98, :114, :129 e :163: ler `error` e `refetch` de cada consulta, como já é feito com `rateLimitError` (:144), e devolver `securityLogsError`, `loginAttemptsError`, `blockedIPsError`, `ipWhitelistError`, `activeSessionsError` e os `refetch…` de mesmo nome. 2) src/hooks/useGeoRestriction.ts:67 e :152: devolver `allowedCountriesError` e `refetchAllowedCountries`. 3) Em cada painel, no lugar da lista e antes do teste de vazio, `EstadoErro` com `onTentar`: src/components/security/BlockedIPsPanel.tsx:106 "Não foi possível carregar os IPs bloqueados"; IPWhitelistPanel.tsx:85 "… os IPs permitidos"; GeoWhitelistPanel.tsx:173 "… os países permitidos", escondendo também o alerta de :142; SecurityLogsPanel.tsx:116 "… os eventos"; LoginAttemptsPanel.tsx:91 "… as tentativas de login"; ActiveSessionsPanel.tsx:110 "… as sessões". 4) BlockedCountriesPanel.tsx:36 e GeoAccessLogsPanel.tsx:29: ler `isError` e `refetch` da própria consulta; textos "… os países bloqueados" (:120) e "… os acessos por país", com os contadores do cabeçalho em "—". 5) src/pages/seguranca/Seguranca.tsx: os 4 indicadores mostram "—" quando a consulta deles falhou. 6) AccountLockoutsPanel.tsx:32: trocar a mensagem técnica pelo mesmo `EstadoErro`.
- Arquivos: `src/components/security/BlockedCountriesPanel.tsx`, `src/components/security/BlockedIPsPanel.tsx`, `src/components/security/IPWhitelistPanel.tsx`, `src/components/security/GeoWhitelistPanel.tsx`, `src/components/security/SecurityLogsPanel.tsx`, `src/components/security/LoginAttemptsPanel.tsx`, `src/components/security/ActiveSessionsPanel.tsx`, `src/components/security/GeoAccessLogsPanel.tsx`, `src/components/security/AccountLockoutsPanel.tsx`, `src/hooks/useSecurityLogs.ts`, `src/hooks/useGeoRestriction.ts`, `src/pages/seguranca/Seguranca.tsx`
- Aceite: `grep -L EstadoErro src/components/security/{BlockedCountriesPanel,BlockedIPsPanel,IPWhitelistPanel,GeoWhitelistPanel,SecurityLogsPanel,LoginAttemptsPanel,ActiveSessionsPanel,GeoAccessLogsPanel}.tsx | wc -l` → 0 (hoje 8). Com o banco respondendo 500, em /seguranca nenhuma aba mostra "Nenhum país bloqueado" nem "Todos os países podem acessar o sistema". Os testes de src/hooks e src/components/security passam.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E103, E107
- Status: [ ]

### E112 — Mostrar o giro de carregando dentro do botão que foi clicado

- Onda: 7 Estados e retorno
- Tipo: Padronização
- Problema: O botão tem estado de carregando, mas ele deixa o texto e o giro transparentes; por isso cada tela monta o próprio giro.
- Usuário percebe: Ao clicar, o próprio botão mostra que está trabalhando, sempre do mesmo jeito, e não aceita um segundo clique.
- Evidência: `src/components/ui/button.tsx:49`, `src/components/ui/button.tsx:59`, `src/pages/catalogo-spot/CatalogoSpot.tsx:261`, `src/pages/gerar-ordem/GerarOrdem.tsx:823`, `src/pages/admin/HealthDashboard.tsx:419`. 91 giros montados à mão em botões, em 71 arquivos; `loading` usado em 1 botão NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) src/components/ui/button.tsx:49-53: com `loading`, `<Loader2 className="size-4 animate-spin" aria-hidden="true" />` à esquerda do conteúdo, na cor do texto; nos tamanhos `icon` e `icon-sm` o giro entra no lugar do ícone. 2) :59: tirar `relative text-transparent transition-none hover:text-transparent`; acrescentar `aria-busy={loading ? true : undefined}`. O botão continua desligado durante o carregamento. Com `asChild` nada muda. 3) Nos arquivos do comando do aceite: `{x && <Loader2 … animate-spin />}` dentro de `<Button>` → `<Button loading={x}>`, sem repetir `x` em `disabled`; `{x ? <><Loader2 … /> Salvando...</> : <><Check /> Salvar</>}` → `loading={x}` com `{x ? 'Salvando...' : <><Check /> Salvar</>}`; ícone de atualizar com `animate-spin` condicional → `loading={isFetching}` e o ícone parado. Textos não mudam. 4) Em lista, só a linha clicada gira: comparar o id da mutação (`mutation.isPending && mutation.variables === item.id`). 5) Giros fora de botão (página, painel, campo de busca) continuam. 6) Criar src/components/ui/__tests__/button.loading.test.tsx.
- Arquivos: `src/components/ui/button.tsx`, `src/components/ui/__tests__/button.loading.test.tsx`, `src/pages/catalogo-spot/CatalogoSpot.tsx`, `src/components/compras/NovaSolicitacaoModal.tsx`, `src/components/compras/ContractDetailsModal.tsx`, `src/pages/admin/DependencyHealth.tsx`, `src/pages/auth/Auth.tsx`, arquivos do comando do aceite
- Aceite: `grep -rPzo '<(Button|EliteButton)\b(?:(?!</(Button|EliteButton)>)[\s\S])*?animate-spin' src --include=*.tsx --exclude-dir=vendor --exclude-dir=__tests__ | tr '\0' '\n' | grep -c 'animate-spin'` → 0 (hoje 91). Teste: `<Button loading>Salvar</Button>` mostra o giro e o texto "Salvar", fica desligado e tem `aria-busy="true"`.
- Impacto: A · Esforço: G · Risco: B
- Depende de: E058, E060
- Status: [ ]

### E113 — Pedir confirmação, com o nome do item, antes de excluir, cancelar ou liberar

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: Em 19 ações o primeiro clique já apaga, descarta, cancela ou libera; uma usa a janela do navegador e duas perguntam sem dizer o nome do item.
- Usuário percebe: Um clique errado não apaga, não cancela compra nem libera fornecedor: a tela pergunta antes, dizendo o nome.
- Evidência: `src/components/compras/FilterFavoritesManager.tsx:224`, `src/components/compras/PenaltyEscalationConfigPanel.tsx:156`, `src/components/security/BlockedIPsPanel.tsx:153`, `src/pages/configuracoes/ConfiguracoesCentroCusto.tsx:225`, `src/pages/admin/StorageMigration.tsx:165`, `src/pages/licitacoes/LicitacaoDetailDialog.tsx:141`, `src/pages/kanban/KanbanWorkflow.tsx:219`, `src/pages/qualificacao/QualificacaoFornecedores.tsx:295`. 22 ações em 19 arquivos: 19 sem pergunta, 1 com a janela do navegador, 2 sem o nome
- Mudança: 1) Criar src/hooks/useConfirmar.tsx: devolve `confirmar({ titulo, descricao, acao, destrutivo, onConfirmar })` e `dialogo` (um `AlertDialog` a pôr no fim da tela); botões "Voltar" e `acao`, este com `buttonVariants({ variant: 'destructive' })`, e na cor principal com `destrutivo: false` (Homologar, Mover e Desbloquear); só ele chama `onConfirmar`; `descricao` é opcional e, sem ela, aparece "Não dá para desfazer por aqui." Chamar o hook antes de qualquer `return` antecipado da tela. 2) Trocar o `onClick` direto, com "Excluir {nome}?" e ação "Excluir": src/components/compras/FilterFavoritesManager.tsx:224 (`filter.name`), PenaltyEscalationConfigPanel.tsx:156 ("o nível {level}"), src/pages/admin/AlertSubscriptionsPanel.tsx:328 (tipo e canal; criar `onError` com toast), src/pages/configuracoes/ConfiguracoesCentroCusto.tsx:225 (`cc.name`, mesmo aviso do extrato). 3) "Remover {nome}?": em src/components/security, BlockedCountriesPanel.tsx:161, BlockedIPsPanel.tsx:153 ("Desbloquear {ip}?"), IPWhitelistPanel.tsx:115, GeoWhitelistPanel.tsx:228; src/pages/catalogo-spot/CatalogoSpot.tsx:258; src/pages/catalogo-xbz/XbzCarrinhoTab.tsx:103; src/pages/admin/SSOConfig.tsx:222. 4) SSOConfig.tsx:250, só com `scimConfigured`: "Gerar novo token?", "O token atual para de funcionar." 5) "Descartar {nome}?": src/pages/recompra/RecompraInteligente.tsx:316; src/components/compras/approval/WorkflowDLQPanel.tsx:92 e :104 ("todas as operações"). 6) Trocar a janela de confirmação que já existe por `useConfirmar`, com o nome no título: DynamicApprovalMatrix.tsx:255 ("Excluir {rule.nome}?" e "Excluir a delegação de {delegante} para {delegado}?", com `getUserName`) e executive/CategoryStrategyDialog.tsx:160 ("Remover {categoria} da matriz de Kraljic?", mantendo a descrição atual e a ação "Remover"). 7) src/pages/admin/StorageMigration.tsx:165: "Mover {totalLegacy} arquivos?", "Não dá para desfazer por aqui." 8) src/pages/licitacoes/LicitacaoDetailDialog.tsx:141: "Cancelar" → "Cancelar licitação" (`outline`), pergunta com o número; :210: "Homologar {fornecedor}?" com o valor; trocar a citação "Cancelar" em Licitacoes.tsx:263 e src/hooks/useLicitacoes.ts:54. 9) src/pages/kanban/KanbanWorkflow.tsx:219: só Rejeitada e Cancelada, com o número. 10) src/pages/qualificacao/QualificacaoFornecedores.tsx:295: "Desbloquear {nome}?". 11) Ajustar centroCustoExtratoExclusao.test.tsx e bloqueioFornecedor.test.tsx para confirmar.
- Arquivos: `src/hooks/useConfirmar.tsx`, `src/components/compras/FilterFavoritesManager.tsx`, `src/components/compras/PenaltyEscalationConfigPanel.tsx`, `src/components/compras/DynamicApprovalMatrix.tsx`, `src/components/compras/approval/WorkflowDLQPanel.tsx`, `src/components/compras/executive/CategoryStrategyDialog.tsx`, `src/components/security/BlockedCountriesPanel.tsx`, `src/components/security/BlockedIPsPanel.tsx`, `src/components/security/IPWhitelistPanel.tsx`, `src/components/security/GeoWhitelistPanel.tsx`, `src/pages/catalogo-spot/CatalogoSpot.tsx`, `src/pages/catalogo-xbz/XbzCarrinhoTab.tsx`, `src/pages/recompra/RecompraInteligente.tsx`, `src/pages/admin/SSOConfig.tsx`, `src/pages/admin/AlertSubscriptionsPanel.tsx`, `src/pages/admin/StorageMigration.tsx`, `src/pages/configuracoes/ConfiguracoesCentroCusto.tsx`, `src/pages/licitacoes/LicitacaoDetailDialog.tsx`, `src/pages/kanban/KanbanWorkflow.tsx`, `src/pages/qualificacao/QualificacaoFornecedores.tsx`, `src/pages/licitacoes/Licitacoes.tsx`, `src/hooks/useLicitacoes.ts`, `src/pages/configuracoes/__tests__/centroCustoExtratoExclusao.test.tsx`, `src/pages/qualificacao/__tests__/bloqueioFornecedor.test.tsx`
- Aceite: `grep -L useConfirmar src/components/compras/{FilterFavoritesManager,PenaltyEscalationConfigPanel,DynamicApprovalMatrix}.tsx src/components/compras/approval/WorkflowDLQPanel.tsx src/components/compras/executive/CategoryStrategyDialog.tsx src/components/security/{BlockedCountriesPanel,BlockedIPsPanel,IPWhitelistPanel,GeoWhitelistPanel}.tsx src/pages/{catalogo-spot/CatalogoSpot,catalogo-xbz/XbzCarrinhoTab,recompra/RecompraInteligente,admin/SSOConfig,admin/AlertSubscriptionsPanel,admin/StorageMigration,configuracoes/ConfiguracoesCentroCusto,licitacoes/LicitacaoDetailDialog,kanban/KanbanWorkflow,qualificacao/QualificacaoFornecedores}.tsx | wc -l` → 0 (hoje 19). `grep -c 'if (!confirm(' src/pages/configuracoes/ConfiguracoesCentroCusto.tsx` → 0 (hoje 1). Nos 22 pontos o primeiro clique abre a pergunta com o nome do item e nada é gravado antes do segundo.
- Impacto: A · Esforço: G · Risco: B
- Depende de: E058, E072, E105
- Status: [ ]

### E114 — Trocar o clique no cartão de sugestão por um botão Escolher com confirmação

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: O cartão inteiro grava o fornecedor vencedor com um clique; só uma seta indica a ação e o teclado não chega até ela.
- Usuário percebe: Quem clica no cartão só para olhar não escolhe mais o fornecedor sem perceber.
- Evidência: `src/components/compras/StrategicQuoteTable.tsx:46`, `src/components/compras/StrategicQuoteTable.tsx:130`, `src/components/compras/StrategicQuoteTable.tsx:133`, `src/components/compras/StrategicQuoteTable.tsx:187`, `src/pages/cotacao/Cotacao.tsx:185`. 3 de 3 cartões gravam com 1 clique, em duas telas
- Mudança: 1) src/components/compras/StrategicQuoteTable.tsx:130: tirar o `onClick` do cartão; :133: tirar a linha `onSelecionar && "cursor-pointer active:scale-95"`. 2) :187-189: a seta → `<Button size="sm" variant="outline" aria-label={`Escolher ${strat.supplier}`}>Escolher</Button>`, só quando existe `onSelecionar`. 3) O botão chama `confirmar` de `useConfirmar`: título "Escolher {strat.supplier}?", descrição "Total de {formatCurrency(strat.value)}. Esta cotação fica marcada como vencedora.", ação "Escolher", `destrutivo: false`; ao confirmar, chama o `selecionar(strat.cotacaoId, strat.label)` de hoje. 4) Renderizar `dialogo` no fim do componente. O comparador visual acima dos cartões já saiu em E085. 5) src/components/compras/__tests__/sugestaoEstrategicaGrava.test.tsx: nos 3 primeiros casos, clicar em "Escolher {fornecedor}" e depois em "Escolher"; acrescentar um caso em que clicar no texto do cartão não chama `onSelecionar`; no último, conferir que não há botão "Escolher".
- Arquivos: `src/components/compras/StrategicQuoteTable.tsx`, `src/components/compras/__tests__/sugestaoEstrategicaGrava.test.tsx`
- Aceite: `grep -c 'onClick={onSelecionar ? () => selecionar' src/components/compras/StrategicQuoteTable.tsx` → 0 (hoje 1). Em /cotacao/:id e /negociacao-ia: clicar no corpo do cartão não grava, Tab chega ao botão Escolher e a gravação só acontece depois de confirmar. O teste sugestaoEstrategicaGrava passa.
- Impacto: A · Esforço: P · Risco: M
- Depende de: E014, E058, E085, E113
- Status: [ ]

### E115 — Explicar em Gerar Ordem o que falta: solicitação, dados ou motivo do botão desligado

- Onda: 7 Estados e retorno
- Tipo: Correção
- Problema: Sem solicitação ou com falha, a tela mostra um formulário cheio de "N/A" e R$ 0,00; e o motivo do botão desligado está numa dica de mouse que nunca aparece.
- Usuário percebe: A pessoa entende se precisa esperar, tentar de novo, escolher uma solicitação ou resolver algo antes de finalizar.
- Evidência: `src/pages/gerar-ordem/GerarOrdem.tsx:96`, `src/pages/gerar-ordem/GerarOrdem.tsx:211`, `src/pages/gerar-ordem/GerarOrdem.tsx:233`, `src/pages/gerar-ordem/GerarOrdem.tsx:234`, `src/pages/gerar-ordem/GerarOrdem.tsx:486`, `src/pages/gerar-ordem/GerarOrdem.tsx:814`, `src/pages/gerar-ordem/GerarOrdem.tsx:817`, `src/components/ui/button.tsx:8`. 6 "N/A" e 5 valores zerados na tela de falha; 8 condições desligam o botão e nenhum motivo aparece nele
- Mudança: 1) src/pages/gerar-ordem/GerarOrdem.tsx:96: ler também `isLoading: carregandoSolicitacao, isError: erroSolicitacao, refetch: recarregarSolicitacao`. 2) Antes do `return` de :472, três saídas com o mesmo título e botão de voltar: sem `solicitacaoId`, `IllustratedEmptyState size="sm"` "Escolha uma solicitação aprovada", "A ordem de compra nasce de uma solicitação.", ação "Ir para solicitações" (`/solicitacoes`); com `carregandoSolicitacao`, a grade de :494 com 2 `Skeleton h-40` à esquerda e 1 `h-96` à direita; com `erroSolicitacao` e também sem `solicitacaoData`, `EstadoErro` "Não foi possível carregar a solicitação", `onTentar={recarregarSolicitacao}`. 3) :486: `solicitacao.id` → `solicitacaoData.numero`. 4) Card do fornecedor (:544): sem `selectedCotacao`, no lugar dos campos "N/A", o texto "Nenhuma cotação vencedora escolhida" e `Button asChild variant="outline" size="sm"` "Ver cotações" para `/cotacao/${solicitacaoId}`. 5) :814-820: apagar o `title` e calcular `motivoBloqueio` nesta ordem: `pimBloqueia` e `jaTemOC` → `null` (já têm aviso próprio); status diferente de `aprovada` → "A solicitação precisa estar aprovada para gerar a ordem de compra."; sem fornecedor, cotação ou preço → "Escolha uma cotação com fornecedor e preço para gerar a ordem."; `descontoInvalido` → "O desconto é maior que o subtotal.". 6) Acima do botão: `<p id="motivo-ordem" role="status" className="text-caption text-muted-foreground">`, só com motivo, e `aria-describedby="motivo-ordem"` no botão. A regra do `disabled` (:813) não muda.
- Arquivos: `src/pages/gerar-ordem/GerarOrdem.tsx`
- Aceite: `grep -cE 'const \{ data: solicitacaoData \} = useQuery|title=\{pimBloqueia' src/pages/gerar-ordem/GerarOrdem.tsx` → 0 (hoje 2). /gerar-ordem sem parâmetro: nenhum "N/A" e botão "Ir para solicitações"; com o banco respondendo 500: "Tentar de novo". Com solicitação não aprovada, a 1366 e a 375, o motivo aparece acima do botão sem usar o mouse. Os testes de src/pages/gerar-ordem passam.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E038, E074, E075, E107
- Status: [ ]

### E116 — Mostrar o foco do teclado em todo controle, com o mesmo anel

- Onda: 7 Estados e retorno
- Tipo: Padronização
- Problema: Cada controle mostra o foco de um jeito: anel que aparece também com o mouse, anel de outra cor ou só o contorno do navegador.
- Usuário percebe: Quem navega com a tecla Tab sempre vê onde está, com o mesmo destaque em todas as telas.
- Evidência: `src/components/ui/select.tsx:20`, `src/components/ui/dialog.tsx:54`, `src/components/ui/sheet.tsx:60`, `src/components/ui/floating-input.tsx:94`, `src/components/ui/page-header.tsx:97`, `src/features/layout/components/ClearFiltersShortcutEditor.tsx:145`, `src/styles/components.css:50`, `src/styles/utilities.css:98`. 32 linhas com `focus:` no lugar de `focus-visible:`; 58 botões nativos sem anel, em 37 arquivos NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) src/styles/base.css:53-55: apagar a regra `.dark :focus-visible` e pôr no lugar `button:focus-visible, a:focus-visible, summary:focus-visible, [role="button"]:focus-visible, [role="tab"]:focus-visible, tr[tabindex="0"]:focus-visible { outline: 2px solid hsl(var(--ring)); outline-offset: 2px; }`; cobre os botões nativos sem editar cada um, e os componentes com `focus-visible:outline-none` seguem com o próprio anel. 2) Nas linhas do comando do aceite: `focus:outline-none` → `focus-visible:outline-none`; `focus:ring-2` (e `ring-1`, `ring-4`) → `focus-visible:ring-2`; cor do anel (`primary`, `primary/20`, `primary/30`, `primary/50`, `violet-*`) → `focus-visible:ring-ring`; `focus:ring-offset-*` → `focus-visible:ring-offset-2`; `focus:border-*` → apagar; em erro e sucesso de src/components/ui/floating-input.tsx:98-100, manter a cor com `focus-visible:`. 3) src/features/layout/components/CommandPalette.tsx:262: `focus:ring-0` → `focus-visible:ring-0`. 4) `focus-visible:ring-primary` e `focus-visible:ring-primary/40` → `focus-visible:ring-ring` em MiscIndicators.tsx:49, PedidoMobileCard.tsx:141, src/styles/components.css:22 e :59, src/styles/utilities.css:97 e :98. 5) src/features/layout/components/ClearFiltersShortcutEditor.tsx:145: `ring-primary/40` → `ring-ring`. 6) Itens de menu (`focus:bg-accent`) não mudam.
- Arquivos: `src/styles/base.css`, `src/styles/components.css`, `src/styles/utilities.css`, `src/components/ui/select.tsx`, `src/components/ui/dialog.tsx`, `src/components/ui/sheet.tsx`, `src/components/ui/floating-input.tsx`, `src/components/ui/enhanced-search.tsx`, `src/components/ui/indicators/MiscIndicators.tsx`, `src/components/pedidos/PedidoMobileCard.tsx`, `src/features/layout/components/CommandPalette.tsx`, `src/features/layout/components/ClearFiltersShortcutEditor.tsx`, arquivos do comando do aceite
- Aceite: `g '[" ]focus:(ring|outline|border)' | wc -l` → 0 (hoje 32). `g 'focus-visible:ring-(primary|violet)' | wc -l` → 0 (hoje 7). Em /pedidos, /pagamentos e /seguranca a 1366, nos temas claro e escuro, percorrer com Tab: todo botão, link, aba e campo mostra anel de 2 px na mesma cor.
- Impacto: M · Esforço: P · Risco: B
- Depende de: E043, E058, E063
- Status: [ ]

---

## Onda 8 · Navegação e acessibilidade

### E117 — Dar um nome só a cada tela no menu, na trilha, no título, na busca e na aba do navegador

- Onda: 8 Navegação e acessibilidade
- Tipo: Padronização
- Problema: A mesma tela tem um nome no menu, outro na trilha e outro no título, e a aba do navegador mostra sempre o nome do sistema.
- Usuário percebe: Quem clica em "Fornecedores" chega numa tela chamada "Fornecedores". Com várias abas abertas no navegador, dá para saber qual é qual.
- Evidência: `src/features/layout/components/AppSidebar.tsx:124`, `src/components/navigation/ModernBreadcrumbs.tsx:11`, `src/features/layout/components/Breadcrumbs.tsx:28`, `src/components/navigation/SmartBackButton.tsx:59`, `src/features/layout/components/CommandPalette.tsx:130`, `src/components/mobile/BottomNavigation.tsx:59`, `src/pages/fornecedores/Fornecedores.tsx:229`, `src/pages/admin/HealthDashboard.tsx:375`. 8 listas de nomes; só 5 dos 48 itens do menu têm o mesmo nome no menu, na trilha e no título; 1 tela muda o título da aba
- Mudança: 1) Criar src/routes/nomes.ts com NOMES_ROTA (rota → nome) e nomeDaRota(caminho): acha a rota exata; sem ela, tira o último trecho e tenta de novo; nada achado → "". 2) Nome = título atual do menu em src/features/layout/components/AppSidebar.tsx, só com a 1ª letra maiúscula (siglas e marcas ficam como estão: IA, SSO, SCIM, ERP, SPOT, Stricker, XBZ, PunchOut), exceto: /compras Painel de compras; /dashboard-executivo Painel executivo; /catalogo-produtos Catálogo de produtos; /sourcing Concorrências; /documentos-fiscais Documentos fiscais; /fornecedores Fornecedores; /compliance Conformidade; /admin/sourcing-pipeline Funil de compras; /admin/erp Conectores ERP; /supplier-performance Notas de fornecedores; /relatorios/negociacoes Relatório de negociações; /admin/workflows Fluxos de aprovação; /admin/dependency-health Saúde das dependências; /admin/storage-migration Migração de arquivos. Fora do menu: /perfil Meu perfil; /seguranca Segurança; /gerar-ordem Gerar pedido; /cotacao/comercial Cotações comerciais. 3) Usar nomeDaRota no title do menu (href continua literal), no h1 das telas de lista e painel, em Breadcrumbs, SmartBackButton, ModernBreadcrumbs, MainLayout, CommandPalette, searchConfig, BottomNavigation e useKeyboardShortcuts, apagando os mapas routeLabels. Tela de detalhe mantém o nome do registro no h1. 4) h1 que usa t(): mudar o valor em src/locales/pt/translation.json. 5) Criar src/hooks/useTituloAba.ts, chamado em MainLayout: document.title = nome + " · Promo Supply"; apagar o efeito de HealthDashboard.tsx:374-376. 6) Atualizar os testes que citam "Dashboard".
- Arquivos: `src/routes/nomes.ts`, `src/hooks/useTituloAba.ts`, `src/features/layout/components/AppSidebar.tsx`, `src/features/layout/components/Breadcrumbs.tsx`, `src/features/layout/components/MainLayout.tsx`, `src/features/layout/components/CommandPalette.tsx`, `src/features/layout/components/search/searchConfig.ts`, `src/components/navigation/SmartBackButton.tsx`, `src/components/navigation/ModernBreadcrumbs.tsx`, `src/components/mobile/BottomNavigation.tsx`, `src/hooks/useKeyboardShortcuts.ts`, `src/locales/pt/translation.json`, `src/pages/admin/HealthDashboard.tsx`, `src/features/layout/__tests__/AppSidebar.ativo.test.ts`, `src/features/layout/__tests__/AppSidebar.a11y.test.tsx`, `src/features/layout/components/__tests__/CommandPalette.atalhos.test.tsx`, `src/hooks/__tests__/keyboardShortcutsData.test.ts`, `src/i18n/__tests__/locales.test.ts`, telas de src/pages com <h1
- Aceite: `g 'routeLabels' | wc -l` → 0 (hoje 9). Teste novo em src/routes/nomes.test.ts: todo href de AppSidebar.tsx tem entrada própria em NOMES_ROTA e nenhum nome se repete. Em /fornecedores, menu, título e aba do navegador dizem "Fornecedores" (aba: "Fornecedores · Promo Supply"). `npx vitest run src/features/layout src/hooks src/i18n src/routes` passa.
- Impacto: A · Esforço: G · Risco: M
- Depende de: E069
- Status: [ ]

### E118 — Mostrar uma trilha de navegação só, em toda largura, sem link para página inexistente

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: Há duas trilhas diferentes, nenhuma aparece entre 768 e 1023 px, e o trecho "Admin" leva a uma página que não existe.
- Usuário percebe: A pessoa sempre vê onde está e volta um nível sem cair em "página não encontrada".
- Evidência: `src/components/navigation/SmartBackButton.tsx:190`, `src/components/navigation/SmartBackButton.tsx:192`, `src/components/navigation/ModernBreadcrumbs.tsx:47`, `src/features/layout/components/MainLayout.tsx:197`, `src/features/layout/components/MainLayout.tsx:202`, `src/features/layout/components/Breadcrumbs.tsx:113`, `src/hooks/useNavigation.tsx:21`. 2 trilhas; 0 entre 768 e 1023 px; o link /admin quebra em 16 telas; o nome do registro nunca é preenchido
- Mudança: 1) Apagar src/components/navigation/ModernBreadcrumbs.tsx e, em src/components/navigation/SmartBackButton.tsx, o import da linha 10 e o bloco 189-194. 2) Em src/features/layout/components/MainLayout.tsx:197, "mb-6 md:hidden" → "mb-4" (aparece em toda largura) e trocar o motion.div por div. 3) Em src/features/layout/components/Breadcrumbs.tsx manter só a forma compact e apagar a prop variant: lista em text-caption text-muted-foreground, item atual em text-foreground, sem uppercase, tracking, font-black nem animação. Nomes vindos de NOMES_ROTA (src/routes/nomes.ts). Trecho sem entrada própria (admin, alerts) vira texto: admin → "Administração", alerts → "Alertas". Não mostrar nada quando a rota só tem um nível. aria-label do nav: "Trilha de navegação"; texto oculto da linha 89 "Toggle menu" → "Mostrar níveis". 4) Em src/pages/sourcing/RFxDetails.tsx, src/pages/cotacao/Cotacao.tsx e src/pages/admin/AlertDetail.tsx, chamar setBreadcrumbLabel (src/hooks/useNavigation.tsx) com o número ou título do registro quando ele carregar e com null ao sair da tela; enquanto carrega, a trilha mostra "Detalhe", nunca o código interno.
- Arquivos: `src/components/navigation/ModernBreadcrumbs.tsx`, `src/components/navigation/SmartBackButton.tsx`, `src/features/layout/components/MainLayout.tsx`, `src/features/layout/components/Breadcrumbs.tsx`, `src/pages/sourcing/RFxDetails.tsx`, `src/pages/cotacao/Cotacao.tsx`, `src/pages/admin/AlertDetail.tsx`
- Aceite: `g 'ModernBreadcrumbs' | wc -l` → 0 (hoje 3). Em /admin/usuarios a 375, 800, 1366 e 1920 px existe exatamente 1 nav "Trilha de navegação" visível e nenhum link dela aponta para /admin; em /pedidos não aparece trilha.
- Impacto: M · Esforço: M · Risco: B
- Depende de: E117
- Status: [ ]

### E119 — Guardar no endereço da página a aba que está aberta

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: Nas telas com abas, atualizar a página ou mandar o link sempre abre a primeira aba.
- Usuário percebe: Atualizar, mandar o link ou voltar de outra tela abre a mesma aba em que a pessoa estava.
- Evidência: `src/pages/pagamentos/Pagamentos.tsx:52`, `src/pages/pagamentos/Pagamentos.tsx:212`, `src/pages/aprovacoes/Aprovacoes.tsx:165`, `src/pages/historico/HistoricoCompras.tsx:56`, `src/pages/relatorios/Relatorios.tsx:63`, `src/pages/sourcing/RFxDetails.tsx:55`. 17 telas com abas de seção sem guardar a aba NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Criar src/hooks/useAbaUrl.ts: useAbaUrl(padrao, validas) lê ?aba= com useSearchParams e devolve [aba, setAba]; valor fora de validas → padrao; ao trocar, copiar os parâmetros atuais (new URLSearchParams(atual)) para não apagar id, busca nem status, tirar aba quando for a padrão e gravar com { replace: true }. 2) Nas telas que já têm useState de aba, trocar só o useState pelo gancho, com o mesmo valor inicial: CatalogoSpot, WorkflowAdmin, Devolucoes, QualificacaoFornecedores, Relatorios, SupplierPerformance, CatalogoXbz, Pagamentos, HistoricoCompras, Sourcing, RFxDetails. 3) Nas que usam defaultValue, passar a value={aba} onValueChange={setAba}: DeveloperDocs (architecture), AdminTelemetria (queries), PortalFornecedor (pedidos), ComplianceDashboard (ranking), Aprovacoes (pendentes). Seguranca (notifications) também usa defaultValue hoje (src/pages/seguranca/Seguranca.tsx:137): mesma troca. validas = os value dos TabsTrigger da tela. 4) Ficam de fora as abas dentro de src/pages/pedidos/PedidoDetailsDialog.tsx (janela) e a escolha WhatsApp/e-mail de src/pages/gerar-ordem/GerarOrdem.tsx. 5) Testes: nos que simulam react-router-dom só com useNavigate, manter o resto do módulo real (vi.importActual) e envolver em MemoryRouter; envolver também os dois que montam a tela sem rota.
- Arquivos: `src/hooks/useAbaUrl.ts`, `src/hooks/__tests__/useAbaUrl.test.tsx`, `src/pages/pagamentos/Pagamentos.tsx`, `src/pages/aprovacoes/Aprovacoes.tsx`, `src/pages/historico/HistoricoCompras.tsx`, `src/pages/relatorios/Relatorios.tsx`, `src/pages/sourcing/Sourcing.tsx`, `src/pages/sourcing/RFxDetails.tsx`, `src/pages/seguranca/Seguranca.tsx`, `src/pages/sourcing/__tests__/sourcingListaKpiAbas.test.tsx`, `src/pages/admin/__tests__/WorkflowAdmin.etapas.test.tsx`, `src/pages/admin/__tests__/WorkflowAdmin.monitoramento.test.tsx`, `src/pages/admin/__tests__/WorkflowAdmin.cancelarInstancia.test.tsx`, `src/pages/admin-telemetria/__tests__/simulacaoConfirmacao.test.tsx`, `src/pages/seguranca/__tests__/Seguranca.kpiAdmin.test.tsx`, arquivos do comando do aceite
- Aceite: `grep -rl '<Tabs ' src/pages --include=*.tsx --exclude-dir=__tests__ | xargs grep -L useAbaUrl | grep -vE 'PedidoDetailsDialog|GerarOrdem' | wc -l` → 0 (hoje 17). Teste do gancho: aba inválida cai na padrão e trocar de aba mantém ?busca=. `npx vitest run src/hooks src/pages` passa.
- Impacto: M · Esforço: M · Risco: B
- Depende de: E073, E103
- Status: [ ]

### E120 — Manter filtro, busca e página ao abrir um registro e voltar

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: Busca, filtros e página da lista ficam só na memória da tela e somem quando a pessoa sai ou atualiza.
- Usuário percebe: A pessoa filtra a lista, abre um item, volta e encontra tudo como deixou. O link da lista filtrada pode ser mandado para um colega.
- Evidência: `src/pages/sourcing/Sourcing.tsx:25`, `src/pages/cotacao/Cotacao.tsx:875`, `src/pages/cotacao/Cotacao.tsx:973`, `src/pages/pedidos/Pedidos.tsx:58`, `src/pages/auditoria/Auditoria.tsx:34`, `src/pages/pagamentos/Pagamentos.tsx:48`, `src/pages/contratos/Contratos.tsx:67`, `src/pages/fornecedores/Fornecedores.tsx:72`. 24 telas guardam filtro só na memória; esta etapa cobre as 9 listas de uso mais frequente NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Criar src/hooks/useFiltrosUrl.ts: useFiltrosUrl(padroes) devolve [filtros, setFiltros]; setFiltros(parcial) grava todos os campos de uma vez, porque duas gravações seguidas no endereço perdem a primeira. Preservar parâmetros de fora (id, aba), omitir valor igual ao padrão e usar { replace: true }. Mudar qualquer filtro volta pagina a 1. 2) Trocar os useState de filtro, sem mudar a consulta: src/pages/pedidos/Pedidos.tsx busca, status, fornecedor; src/pages/contratos/Contratos.tsx busca, status, tipo; src/pages/fornecedores/Fornecedores.tsx busca, tipo, status, pagina; src/pages/auditoria/Auditoria.tsx busca, entidade, acao, pagina (o estado conta de 0: gravar +1); src/pages/devolucoes/Devolucoes.tsx e src/pages/licitacoes/Licitacoes.tsx busca, status; src/pages/sourcing/Sourcing.tsx busca; src/pages/cotacao/Cotacao.tsx (EscolhaDaSolicitacao) busca, lendo buscaAplicada do endereço; src/pages/pagamentos/Pagamentos.tsx os campos search, status, formaPagamento, fornecedorId e periodoVencimento de INITIAL_FILTERS (valor e datas livres seguem na memória). busca em Fornecedores e status em Contratos já vêm de links existentes: manter esses nomes. 3) "Limpar" chama setFiltros uma vez com os padrões. Telas com filtro salvo por conta (Solicitações, Histórico, Acompanhamento, Painel) não mudam.
- Arquivos: `src/hooks/useFiltrosUrl.ts`, `src/hooks/__tests__/useFiltrosUrl.test.tsx`, `src/pages/pedidos/Pedidos.tsx`, `src/pages/contratos/Contratos.tsx`, `src/pages/fornecedores/Fornecedores.tsx`, `src/pages/auditoria/Auditoria.tsx`, `src/pages/devolucoes/Devolucoes.tsx`, `src/pages/licitacoes/Licitacoes.tsx`, `src/pages/sourcing/Sourcing.tsx`, `src/pages/cotacao/Cotacao.tsx`, `src/pages/pagamentos/Pagamentos.tsx`
- Aceite: `grep -L useFiltrosUrl src/pages/{pedidos/Pedidos,contratos/Contratos,fornecedores/Fornecedores,auditoria/Auditoria,devolucoes/Devolucoes,licitacoes/Licitacoes,sourcing/Sourcing,cotacao/Cotacao,pagamentos/Pagamentos}.tsx | wc -l` → 0 (hoje 9). Em /sourcing e /cotacao: buscar, abrir um item, voltar → a busca continua. Em /fornecedores: página 3, recarregar → continua na 3. Teste do gancho: gravar dois campos juntos mantém os dois.
- Impacto: A · Esforço: G · Risco: M
- Depende de: E077, E119
- Status: [ ]

### E121 — Dar nome em português a todo botão que só tem ícone, inclusive o de fechar

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: 94 botões só com ícone não dizem o que fazem a quem usa leitor de tela, e o de fechar janela é lido em inglês.
- Usuário percebe: O leitor de tela diz "Remover aprovador 2" em vez de só "botão". Ao parar o mouse nos ícones de ação, aparece a explicação.
- Evidência: `src/components/compras/approval/ApprovalRuleModal.tsx:141`, `src/components/fornecedores/FornecedorMobileCard.tsx:221`, `src/pages/gerar-ordem/GerarOrdem.tsx:477`, `src/pages/admin/ERPConnections.tsx:422`, `src/components/compras/DraggableDashboard.tsx:164`, `src/components/ui/dialog.tsx:56`, `src/components/ui/sheet.tsx:62`, `src/components/navigation/SmartBackButton.tsx:126`. 94 botões em 59 arquivos (81 sem nada, 9 só com title, 4 só com dica); 5 textos ocultos em inglês NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Em cada botão listado pelo comando do aceite, pôr aria-label com verbo + objeto e, em linha de lista, o item: "Remover aprovador 2", "Copiar mensagem do WhatsApp", "Excluir país Brasil", "Voltar para concorrências". Botão que alterna usa o estado no nome ("Ocultar bloco"/"Mostrar bloco") e, quando abre conteúdo, aria-expanded. Em src/components/compras/EnhancedPedidoTimeline.tsx:473 usar só "Mostrar detalhes"/"Ocultar detalhes", sem o nome da etapa: o cartão em volta já é um botão com esse nome. Incluir src/pages/sourcing/RFxCreate.tsx:576, que o comando não enxerga. 2) Onde já há title, usar o mesmo texto no aria-label; em src/components/compras/FilterFavoritesManager.tsx:202 e 218 traduzir: "Set as default" → "Tornar padrão", "Current default" → "Filtro padrão", "Remove preset" → "Excluir filtro". 3) Onde não há dica visível, pôr title igual ao aria-label. 4) Textos ocultos: "Close" → "Fechar" em src/components/ui/dialog.tsx:56 e src/components/ui/sheet.tsx:62; "More" → "Mais níveis" em src/components/ui/breadcrumb.tsx:77; "Toggle language" → "Trocar idioma" em src/features/layout/components/LanguageSwitcher.tsx:26; "Toggle menu", se ainda existir em Breadcrumbs.tsx, → "Mostrar níveis". 5) No botão de fechar de dialog.tsx e sheet.tsx pôr data-fechar; em src/components/navigation/SmartBackButton.tsx:126 procurar [role="dialog"][data-state="open"] [data-fechar] no lugar de aria-label="Close", que nunca encontra nada: assim o botão voltar fecha a janela aberta. 6) Em src/pages/estoque/__tests__/gestaoEstoqueFiltros.test.tsx:70 trocar `/^Close$/i` por `/^Fechar$/i`.
- Arquivos: `src/components/ui/dialog.tsx`, `src/components/ui/sheet.tsx`, `src/components/ui/breadcrumb.tsx`, `src/features/layout/components/LanguageSwitcher.tsx`, `src/components/navigation/SmartBackButton.tsx`, `src/components/fornecedores/FornecedorMobileCard.tsx`, `src/components/compras/FilterFavoritesManager.tsx`, `src/pages/sourcing/RFxCreate.tsx`, `src/pages/gerar-ordem/GerarOrdem.tsx`, `src/features/layout/components/Breadcrumbs.tsx`, `src/pages/estoque/__tests__/gestaoEstoqueFiltros.test.tsx`, arquivos do comando do aceite
- Aceite: `find src -name '*.tsx' -not -path '*/vendor/*' -not -path '*/__tests__/*' | xargs perl -0777 -CS -ne 'while(/<(Button|button|motion\.button)\b((?:=>| > |[^>])*)(?<!\/)>((?:(?!<\/\1>).)*)<\/\1>/gs){my($a,$c,$p)=($2,$3,$-[0]);next if $a=~/aria-label|asChild|\{\.\.\./;$c=~s/\{\/\*.*?\*\/\}//gs;$c=~s/<[A-Za-z.\/](?:=>| > |[^<>])*>/\x01/gs;$c=~s/\{(?![^{}]*\x01\s*(?:\w|:\s*["\x27]))[^{}]*\x01[^{}]*\}//g;print "$ARGV:",1+(substr($_,0,$p)=~tr/\n//),"\n" unless $c=~/\w/}' | wc -l` → 0 (hoje 94). `g '>(Close|More|Toggle menu|Toggle language)<' | wc -l` → 0 (hoje 5).
- Impacto: A · Esforço: M · Risco: B
- Depende de: E058
- Status: [ ]

### E122 — Dar rótulo ligado a todo campo de formulário e de filtro

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: 115 campos não têm nome para o leitor de tela: 109 sem rótulo nenhum e 6 com o rótulo ao lado, mas desligado.
- Usuário percebe: Clicar no nome do campo passa a pôr o cursor nele, e quem usa leitor de tela sabe o que está preenchendo.
- Evidência: `src/components/compras/contract/ContractItemsEditor.tsx:45`, `src/pages/devolucoes/DevolucoesModals.tsx:263`, `src/pages/gerar-ordem/GerarOrdem.tsx:578`, `src/pages/contratos/Contratos.tsx:193`, `src/pages/pedidos/Pedidos.tsx:404`, `src/pages/admin/ERPConnections.tsx:566`, `src/pages/cotacao/CotacoesComerciais.tsx:203`. 115 de 538 campos sem nome (21%): 35 de texto, 35 seletores, 12 caixas de seleção, 10 chaves, 9 réguas, 8 outros e 6 com rótulo solto NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: Percorrer os campos listados pelo comando do aceite e aplicar a primeira regra que servir. 1) Há um texto visível ao lado (Label, span ou título do bloco): Label com htmlFor igual ao id do campo, no formato campo-<tela>-<nome> já usado em src/pages/gerar-ordem/GerarOrdem.tsx; texto em span vira Label sem mudar a aparência. Em linha repetida o id leva o índice. 2) Coluna com rótulo só na primeira linha (src/pages/devolucoes/DevolucoesModals.tsx, src/components/compras/contract/ContractItemsEditor.tsx): aria-label com campo e número da linha, como "Quantidade do item 2". 3) Filtro ou busca sem texto visível: aria-label com o que filtra ("Filtrar por status", "Buscar licitação"); o placeholder continua. 4) Caixa de seleção: cabeçalho "Selecionar todos os pedidos"; linha "Selecionar pedido 1042", com o número do registro. Mesmo formato em src/pages/pagamentos/Pagamentos.tsx:257 e 276. 5) Em Select o nome vai no SelectTrigger; em Slider, no próprio Slider. 6) Rótulo solto, ligar com id e htmlFor: src/pages/admin/ERPConnections.tsx:566, src/pages/admin/PunchOutCatalogs.tsx:289, src/pages/cotacao/CotacoesComerciais.tsx:203 e 224, GerarOrdem.tsx:665. Não mudar validação, valor nem ordem dos campos.
- Arquivos: `src/components/compras/contract/ContractItemsEditor.tsx`, `src/pages/devolucoes/DevolucoesModals.tsx`, `src/pages/gerar-ordem/GerarOrdem.tsx`, `src/pages/contratos/Contratos.tsx`, `src/pages/pedidos/Pedidos.tsx`, `src/pages/pagamentos/Pagamentos.tsx`, `src/pages/admin/ERPConnections.tsx`, `src/pages/admin/PunchOutCatalogs.tsx`, `src/pages/cotacao/CotacoesComerciais.tsx`, `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx`, arquivos do comando do aceite
- Aceite: `find src -name '*.tsx' -not -path '*/vendor/*' -not -path '*/__tests__/*' | xargs perl -0777 -ne 's/\{\/\*.*?\*\/\}/$&=~s![^\n]!!gr/gse;while(/<(Input|Textarea|SelectTrigger|Checkbox|Switch|Slider|InputOTP|input|textarea|select)\b((?:=>| > |[^>])*)>/gs){my($a,$p)=($2,$-[0]);next if $a=~/aria-label|\bid=|\{\.\.\.|\blabel=|"hidden"|sr-only/;my $b=substr($_,0,$p);my $o=()=$b=~/<(?:Label|label|FormControl)\b/g;my $f=()=$b=~/<\/(?:Label|label|FormControl)>/g;next if $o>$f;print "$ARGV:",1+($b=~tr/\n//),"\n"}' | wc -l` → 0 (hoje 114). `grep -c 'htmlFor="produto-manual"' src/components/compras/solicitacao/SolicitacaoFormSteps.tsx` → 1 (feito em E083; conferir que continua). Em /pedidos, a caixa da primeira linha é encontrada por getByRole('checkbox', { name: /Selecionar pedido/ }).
- Impacto: A · Esforço: G · Risco: B
- Depende de: E063, E064, E083
- Status: [ ]

### E123 — Abrir pelo teclado tudo o que hoje só abre com clique

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: 22 linhas, cartões e etiquetas clicáveis não recebem foco nem respondem à tecla Enter; em Pedidos, a linha responde, mas impede marcar a caixa pelo teclado.
- Usuário percebe: Dá para percorrer a lista com Tab e abrir o item com Enter, sem mouse.
- Evidência: `src/pages/contratos/Contratos.tsx:244`, `src/pages/pagamentos/Pagamentos.tsx:274`, `src/pages/fornecedores/Fornecedores.tsx:369`, `src/pages/sourcing/Sourcing.tsx:108`, `src/pages/licitacoes/Licitacoes.tsx:180`, `src/pages/admin/WorkflowAdmin.tsx:788`, `src/components/compras/SourcingHistoryConsole.tsx:440`, `src/pages/pedidos/Pedidos.tsx:435`. 22 elementos em 21 arquivos, mais o conflito em Pedidos NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Criar src/lib/teclado.ts com aoTeclar(acao): se e.target !== e.currentTarget, sair (a tecla é do botão ou da caixa de dentro); em Enter ou espaço, preventDefault e acao(). 2) Linhas de tabela, com tabIndex={0} e onKeyDown={aoTeclar(...)} na mesma ação do clique, sem role="button" para não quebrar a leitura da tabela (em src/pages): DependencyHealth:1220, Auditoria:278 (mais aria-expanded), Contratos:244, Devolucoes:142, Fornecedores:363, HistoricoSourcingTab:229, Licitacoes:180, Pagamentos:271. 3) Cartões, com role="button", tabIndex={0}, onKeyDown e aria-label com o nome do item: Sourcing:108 e PortalFornecedor:137 (src/pages) e, em src/components/compras, PurchaseClimateWidget:222 (com aria-expanded), SupplierRankingPanel:64 (com aria-expanded), executive/ExecutiveTablesRow:52 e 131; também src/components/mobile/SwipeableListItem.tsx:237 (só com as ações abertas, aria-label "Fechar ações"). EnhancedKpiCard:81 e executive/ExecutiveMetricCard:58 foram apagados pela E071 (`Indicador` já é botão); se ainda existirem, mesmo tratamento, só com `onClick`. Exceção: em EnhancedPedidoTimeline:170 o clique está dentro de um `TooltipTrigger`, que já é botão: passar o `onClick` da `motion.div` para o `TooltipTrigger`, com `type="button"` e aria-expanded, sem role nem tabIndex na `motion.div`. Quando o clique é opcional, só com a ação presente. 4) Etiquetas: envolver o Badge num <button type="button"> e passar o onClick para ele: SourcingHistoryConsole:440 (aria-pressed), src/components/ui/enhanced-search.tsx:441, WorkflowAdmin:788 (aria-label "Remover papel" + nome). 5) Em src/pages/pedidos/Pedidos.tsx:435-440 trocar o onKeyDown por aoTeclar e tirar o role="button" da linha; em src/pages/pedidos/__tests__/pedidosA11y.test.tsx:101 trocar `getByRole("button"` por `getByRole("row"`. 6) Todos recebem focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring.
- Arquivos: `src/lib/teclado.ts`, `src/lib/__tests__/teclado.test.ts`, `src/pages/pedidos/Pedidos.tsx`, `src/pages/contratos/Contratos.tsx`, `src/pages/pagamentos/Pagamentos.tsx`, `src/pages/fornecedores/Fornecedores.tsx`, `src/pages/sourcing/Sourcing.tsx`, `src/pages/licitacoes/Licitacoes.tsx`, `src/pages/devolucoes/Devolucoes.tsx`, `src/pages/auditoria/Auditoria.tsx`, `src/pages/admin/WorkflowAdmin.tsx`, `src/pages/pedidos/__tests__/pedidosA11y.test.tsx`, arquivos do comando do aceite
- Aceite: `find src -name '*.tsx' -not -path '*/vendor/*' -not -path '*/__tests__/*' | xargs perl -0777 -ne 'while(/<(div|span|tr|td|li|Card|TableRow|TableCell|Badge|motion\.(?:div|tr|li|span))\b((?:=>| > |[^>])*)>/gs){my($a,$p)=($2,$-[0]);next if $a!~/\bonClick=/||$a=~/onKeyDown|inset-0|onClick=\{\(?\w*\)?\s*=>\s*\w+\.stopPropagation\(\)\}/;print "$ARGV:",1+(substr($_,0,$p)=~tr/\n//),"\n"}' | wc -l` → 0 (hoje 21). `grep -c 'aoTeclar' src/pages/contratos/Contratos.tsx` → pelo menos 2 (hoje 0). Em /pedidos, com o foco na caixa da linha, espaço marca a caixa e não abre o pedido; com o foco na linha, Enter abre.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E071, E114, E116
- Status: [ ]

### E124 — Pôr Aprovações e Recebimento na barra do celular, por perfil, e tirar o "Voltar" repetido

- Onda: 8 Navegação e acessibilidade
- Tipo: Correção
- Problema: A barra do celular mostra telas que o perfil não pode abrir, esconde Aprovações e Recebimento e gasta um dos seis espaços com um "Voltar" que já existe no topo.
- Usuário percebe: No celular, quem aprova acha Aprovações em dois toques e quem recebe acha Recebimento. Os botões ficam maiores e ninguém cai em "Acesso restrito".
- Evidência: `src/components/mobile/BottomNavigation.tsx:62`, `src/components/mobile/BottomNavigation.tsx:65`, `src/components/mobile/BottomNavigation.tsx:70`, `src/components/mobile/BottomNavigation.tsx:125`, `src/components/mobile/BottomNavigation.tsx:233`, `src/features/layout/components/MainLayout.tsx:168`. 6 botões em 375 px (cerca de 60 px cada); 9 atalhos sem filtro de perfil; Aprovações e Recebimento ausentes
- Mudança: Tudo em src/components/mobile/BottomNavigation.tsx. 1) Remover o bloco do botão "Voltar" (linhas 120-130), handleBack, isHome se ficar sem uso e os imports ChevronLeft e AnimatePresence; o voltar do topo (src/features/layout/components/MainLayout.tsx:168) continua. 2) Filtrar mainNavItems e moreNavItems com a regra do menu lateral: const papeis = PAPEIS_POR_HREF[item.path] (de @/routes/papeisPorRota); mostrar se !papeis ou hasRole(papeis), com hasRole de useAuth (@/features/auth). 3) Em moreNavItems, pôr no início Aprovações (ícone ClipboardCheck, /aprovacoes, badgeKey aprovacoes) e Recebimento (PackageCheck, /recebimento); em Acompanhamento, Settings → Truck. 4) "Fornec." → "Fornecedores"; em NavButton, "min-w-[52px] sm:min-w-[60px]" → "flex-1 min-w-0" e "px-2 sm:px-3" → "px-0.5", com o rótulo em text-caption e truncate. São no máximo 5 botões de cerca de 73 px. 5) aria-current={isActive ? "page" : undefined} em NavButton e nos botões do "Mais"; aria-label="Navegação principal" no nav. 6) No "Mais", incluir DrawerDescription com "Outras telas que você pode abrir" em sr-only. Camada e esconder a barra com o menu aberto ficam com E136.
- Arquivos: `src/components/mobile/BottomNavigation.tsx`, `src/components/mobile/__tests__/BottomNavigation.perfis.test.tsx`
- Aceite: `grep -cE 'back-button|Fornec\.|<Settings' src/components/mobile/BottomNavigation.tsx` → 0 (hoje 3). Teste: perfil viewer vê só Início e Solicitações, além de "Mais" quando houver item; perfil coordinator vê Aprovações e Recebimento no "Mais"; perfil buyer não vê Aprovações. Em 375 px, "Solicitações" e "Fornecedores" aparecem inteiros com 12 px.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E005, E053
- Status: [ ]

---

## Onda 9 · Responsivo, textos e formatos

### E125 — Mostrar toda data em dd/mm/aaaa e no dia certo

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: A mesma data aparece como "22 DEC 2026", "22/12/26" e "22/12/2026", e 22 lugares mostram o dia anterior porque leem a data sem o fuso do Brasil.
- Usuário percebe: Toda data sai como 22/12/2026, igual em todas as telas. Um prazo do dia 22 deixa de aparecer como dia 21.
- Evidência: `src/pages/pedidos/Pedidos.tsx:451`, `src/pages/pedidos/PedidoDetailsDialog.tsx:395`, `src/pages/contratos/Contratos.tsx:264`, `src/components/compras/SolicitacaoKanban.tsx:163`, `src/components/compras/SolicitacaoCard.tsx:358`, `src/pages/acompanhamento/Acompanhamento.tsx:539`, `src/pages/gerar-ordem/GerarOrdem.tsx:531`, `src/pages/devolucoes/Devolucoes.tsx:153`. 13 datas em outro formato; 22 lidas com um dia a menos
- Mudança: 1) Usar sempre `formatDate` de src/lib/utils.ts, que já devolve dd/MM/yyyy e lê a data sem perder o dia. 2) Nas linhas dos dois comandos do aceite, trocar a expressão inteira por `formatDate(valor)`: `format(new Date(x), "dd MMM yyyy", …)` → `formatDate(x)`; `new Date(x).toLocaleDateString("pt-BR")` → `formatDate(x)`; o mesmo para "dd/MM/yy". Tirar os imports de `format` e `ptBR` que sobrarem. 3) Quando o valor pode vir vazio, guardar: `x ? formatDate(x) : "—"`. É obrigatório em src/components/compras/solicitacao/SolicitacaoReviewStep.tsx:83 (o prazo começa vazio), porque data inválida derruba a tela. 4) Não mexer em src/components/compras/DemandPredictionPanel.tsx:126: esse mês não aparece na tela, só vai no pedido enviado à função ai-demand-prediction (linhas 156-157). 5) Data com hora em registros e históricos ("dd/MM/yy HH:mm") fica como está. 6) Não mexer nas contas de atraso (`isPast`, `differenceInDays`): aqui só muda o texto mostrado. 7) Fora dos dois primeiros comandos do aceite, corrigir também, com `formatDate` e `parseDateValue` de @/lib/utils: em src/components/compras/SourcingHistoryConsole.tsx, 181 `new Date(iso)` → `parseDateValue(iso)`, 554 `new Date(record.purchaseDate).toLocaleDateString('pt-BR')` → `formatDate(record.purchaseDate)` e 674 `new Date(p.date)` → `parseDateValue(p.date)`; em src/hooks/usePurchaseHistory.ts:378, `new Date(month + "-01")` → ``parseDateValue(`${month}-01`)`` (hoje o gráfico do fornecedor mostra o mês anterior). 8) Pagamentos fica com E027; o topo do detalhe do pedido, com E019.
- Arquivos: `src/pages/pedidos/Pedidos.tsx`, `src/pages/contratos/Contratos.tsx`, `src/pages/devolucoes/Devolucoes.tsx`, `src/pages/acompanhamento/Acompanhamento.tsx`, `src/pages/gerar-ordem/GerarOrdem.tsx`, `src/pages/gerar-ordem/gerarOrdemHelpers.ts`, `src/pages/qualificacao/QualificacaoFornecedores.tsx`, `src/pages/portal-fornecedor/PortalFornecedor.tsx`, `src/pages/historico/HistoricoRegistrosTab.tsx`, `src/components/pedidos/PedidoMobileCard.tsx`, `src/components/compras/SolicitacaoCard.tsx`, `src/components/compras/SolicitacaoKanban.tsx`, `src/components/compras/KanbanBoard.tsx`, `src/components/compras/SupplierBonificationsPanel.tsx`, `src/components/compras/SourcingHistoryConsole.tsx`, `src/hooks/usePurchaseHistory.ts`, `src/components/compras/solicitacao/SolicitacaoReviewStep.tsx`, arquivos dos comandos do aceite
- Aceite: `g "[\"'](dd MMM yyyy|dd/MM/yy)[\"']" | wc -l` → 0 (hoje 13). `g "new Date\([^)]*(prazoEntrega|end_date|start_date|data_previsao|data_emissao|period_start|period_end|next_expiry_date|issue_date|expiry_date)!?\)(\.toLocaleDateString|, ['\"]dd)" | wc -l` → 0 (hoje 22). `grep -cE 'new Date\((iso|record\.purchaseDate|p\.date)\)' src/components/compras/SourcingHistoryConsole.tsx` → 0 (hoje 3). `grep -cF 'new Date(month + "-01")' src/hooks/usePurchaseHistory.ts` → 0 (hoje 1). Com o fuso em America/Sao_Paulo, um prazo gravado como 2026-12-22 aparece 22/12/2026 em /solicitacoes e /acompanhamento.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E019, E027, E087
- Status: [ ]

### E126 — Escrever percentual e decimal com vírgula e usar um só formatador de valor

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: Percentuais e notas saem com ponto ("12.5%") e nove telas têm a própria função de R$, cada uma tratando valor vazio de um jeito.
- Usuário percebe: Os números saem como na planilha: 12,5% e 4,5. O mesmo valor aparece igual em qualquer tela.
- Evidência: `src/components/compras/SourcingHistoryConsole.tsx:585`, `src/components/compras/SupplierRankingPanel.tsx:88`, `src/pages/historico/HistoricoCompras.tsx:339`, `src/pages/relatorios/RelatoriosCharts.tsx:89`, `src/features/aprovacoes/components/ApprovalStats.tsx:101`, `src/components/compras/DynamicApprovalMatrix.tsx:68`, `src/components/compras/ProductSupplierManager.tsx:22`, `src/pages/admin/SourcingPipeline.tsx:79`. 82 percentuais com ponto, 140 textos com toFixed e 9 funções de R$ repetidas NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Em src/lib/utils.ts criar `formatPercent(v, casas = 1)` (12.5 → "12,5%"; o valor já vem em pontos), `formatNumber(v, casas = 0)` e `formatCurrencyOrDash(v)`; as três usam `Intl.NumberFormat("pt-BR")` e devolvem "—" para nulo. Não acrescentar parâmetro em `formatCurrency`. 2) Nas linhas dos comandos do aceite: `${x.toFixed(1)}%` → `formatPercent(x, 1)`; `x.toFixed(1)` → `formatNumber(x, 1)`, com as casas de hoje. 3) Funções próprias: `formatMoney` (ExecutiveAIInsights) e `formatarBRL` (SupplierEcosystemSection) → `formatCurrency`; `moeda` (ProdutoPersonalizacoes), `formatCurrency` local (ProductSupplierManager, CatalogoProdutos) e `formatBRL` (xbzHelpers, priceHistoryHelpers) → `formatCurrencyOrDash`; `moeda` (RegistrarPropostaDialog) → `formatarNaMoeda`, de src/pages/cotacao/moedaDaCotacao.ts; DynamicApprovalMatrix.tsx:68 vira `limiteLegivel`, que mantém "∞" a partir de 999999999. 4) src/pages/admin/SourcingPipeline.tsx:77-79 → `formatCurrencyCompact`; `toLocaleString()` sem idioma → `toLocaleString("pt-BR")`. 5) CSV de src/components/pagamentos/PagamentoExportPanel.tsx:24-26: `.toFixed(2).replace(".", ",")`. Conta, log e atributo de gráfico continuam com `toFixed`. 6) Ajustar os testes que esperam ponto.
- Arquivos: `src/lib/utils.ts`, `src/components/compras/executive/ExecutiveAIInsights.tsx`, `src/components/compras/SupplierEcosystemSection.tsx`, `src/components/compras/ProdutoPersonalizacoes.tsx`, `src/components/compras/ProductSupplierManager.tsx`, `src/components/compras/DynamicApprovalMatrix.tsx`, `src/components/compras/price-history/priceHistoryHelpers.ts`, `src/pages/catalogo-produtos/CatalogoProdutos.tsx`, `src/pages/catalogo-xbz/xbzHelpers.ts`, `src/pages/admin/SourcingPipeline.tsx`, `src/components/pagamentos/PagamentoExportPanel.tsx`, `src/lib/__tests__/utils.test.ts`, arquivos dos comandos do aceite
- Aceite: `g '\.toFixed\([0-9]\)\}?\)?%' | wc -l` → 0 (hoje 82). `g '\.toFixed\(' | grep -vE 'Number\(.*\.toFixed\([0-9]\)\)|logger|replace\(|sparkline|avgDuration|PagamentoExportPanel|lib/utils\.ts' | wc -l` → 0 (hoje 140). `grep -rnE "(const|function) (format(Currency|BRL|Money|arBRL)|moeda)\b" src --include=*.ts --include=*.tsx --exclude-dir=__tests__ --exclude-dir=vendor | grep -vE 'src/lib/(utils|exportData|negotiationOutreach)\.ts' | wc -l` → 0 (hoje 9). `g 'toLocale(Date|Time)?String\(\)' | wc -l` → 0 (hoje 9).
- Impacto: M · Esforço: G · Risco: B
- Depende de: E071, E104
- Status: [ ]

### E127 — Criar um campo de dinheiro com vírgula e milhar

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: Nenhum dos 32 campos de valor tem máscara, e "1.500" vira 1,50 em umas telas e 1.500,00 em outras.
- Usuário percebe: O campo mostra 1.500,00 ao sair dele. Valor escrito errado é avisado na hora, em vez de ser gravado errado.
- Evidência: `src/pages/orcamentos/Orcamentos.tsx:56`, `src/pages/orcamentos/Orcamentos.tsx:61`, `src/pages/orcamentos/Orcamentos.tsx:77`, `src/pages/cotacao/CotacoesComerciais.tsx:101`, `src/pages/sourcing/RegistrarPropostaDialog.tsx:32`, `src/pages/sourcing/AuctionRoom.tsx:120`, `src/components/compras/NovaSolicitacaoModal.tsx:534`, `src/components/compras/contract/ContractPenaltiesTab.tsx:98`. 32 campos de valor em 21 arquivos, 0 com máscara NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Criar src/components/ui/campo-valor.tsx com `lerValor(texto)` e `CampoValor`. `lerValor` segue a regra de `valorMonetarioDigitado` (src/pages/documentos/revisaoFiscal.ts:41), mas aceita zero: "1500,5", "1.500,50" e "1500.50" valem; "1.500" sozinho é recusado por ser ambíguo. 2) `CampoValor` usa o `Input`, `type="text"`, `inputMode="decimal"`, "R$" à esquerda (`prefixo` troca a moeda), `text-right tabular-nums`. Recebe `value` e chama `onValueChange` a cada tecla com o decimal em ponto ("1500.5"), vazio quando não há valor válido. Ao focar, seleciona tudo; ao sair, mostra "1.500,50". Inválido: só ao sair do campo, `aria-invalid` e, embaixo, "Use vírgula nos centavos: 1.500,00"; o `aria-invalid` e o `aria-describedby` recebidos da tela continuam valendo. O texto digitado manda enquanto o campo tem foco: `value` vindo de fora só entra sem foco. 3) Trocar os `Input` de valor em R$ dos arquivos listados (em NovaSolicitacaoModal é um `<input>` puro), passando `id`, `required`, `disabled`, `placeholder` e os `aria-*`; tirar `type`, `step`, `min` e `max`, o `<span>` "R$" e o `pl-10` que já existem em GerarOrdem.tsx (2 campos) e ReverseAuctionRoom.tsx, para não duplicar o "R$"; em RegistrarPropostaDialog e AuctionRoom, `prefixo` com a moeda do evento quando não for BRL: `onChange={(e) => f(parseFloat(e.target.value))}` → `onValueChange={(v) => f(parseFloat(v))}`. 4) Trocar por `parseFloat(v)` as conversões de Orcamentos.tsx:61 e :77 e de NovaSolicitacaoModal.tsx:534, que apagam o ponto e multiplicariam o valor por 100. Não usar `Number(v)`: `Number('')` é 0 e gravaria orçamento de R$ 0,00 com o campo vazio ou inválido. Em NovaSolicitacaoModal.tsx, o estado também passa a guardar o decimal em ponto: :160 `useState('0,00')` → `useState('')` e :524 `valorEstimado.toFixed(2).replace('.', ',')` → `String(valorEstimado)`. 5) Percentual, quantidade e dias não mudam. Para valor inválido não ser gravado como zero ou "sem limite", exportar de campo-valor.tsx `focarValorInvalido()` (foca o primeiro campo de valor inválido da tela, marcado com `data-valor-invalido`, e devolve `true`) e pôr `if (focarValorInvalido()) return;` no começo do salvar de Licitacoes, RFxCreate, ConfiguracoesCentroCusto, SavingsGoalPanel, DevolucoesModals, src/components/compras/ContractModal.tsx, SourcingPipelineDialogs, CotacoesComerciais, GerarOrdem (`finalizarOrdem`), NovaSolicitacaoModal (`handleNext`), ApprovalRuleModal e ApprovalDelegationModal (no botão que chama `onSave`); em CotacaoManualModal, depois da checagem do valor unitário. 6) Teste do componente em src/components/ui/__tests__/campo-valor.test.tsx. 7) Ajustar o valor mostrado nos testes que leem o campo: src/pages/orcamentos/__tests__/Orcamentos.exclusao.test.tsx ('10000' → '10.000,00'), src/components/compras/__tests__/cotacaoManualEdicao.test.tsx:64 ('12.5' → '12,50') e src/pages/documentos/__tests__/revisaoDocumentoFiscalDialog.test.tsx:87 ("1500.5" → "1.500,50").
- Arquivos: `src/components/ui/campo-valor.tsx`, `src/components/ui/__tests__/campo-valor.test.tsx`, `src/pages/orcamentos/Orcamentos.tsx`, `src/pages/cotacao/CotacoesComerciais.tsx`, `src/pages/sourcing/RegistrarPropostaDialog.tsx`, `src/pages/sourcing/AuctionRoom.tsx`, `src/pages/sourcing/RFxCreate.tsx`, `src/pages/licitacoes/Licitacoes.tsx`, `src/pages/licitacoes/LicitacaoDetailDialog.tsx`, `src/pages/gerar-ordem/GerarOrdem.tsx`, `src/pages/configuracoes/ConfiguracoesCentroCusto.tsx`, `src/pages/devolucoes/DevolucoesModals.tsx`, `src/pages/documentos/RevisaoDocumentoFiscalDialog.tsx`, `src/pages/admin/SourcingPipelineDialogs.tsx`, `src/components/licitacoes/ReverseAuctionRoom.tsx`, `src/components/compras/NovaSolicitacaoModal.tsx`, `src/components/compras/CotacaoManualModal.tsx`, `src/components/compras/SavingsGoalPanel.tsx`, `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx`, `src/components/compras/contract/ContractItemsEditor.tsx`, `src/components/compras/contract/ContractPenaltiesTab.tsx`, `src/components/compras/approval/ApprovalRuleModal.tsx`, `src/components/compras/approval/ApprovalDelegationModal.tsx`, `src/components/compras/ContractModal.tsx`, `src/pages/orcamentos/__tests__/Orcamentos.exclusao.test.tsx`, `src/components/compras/__tests__/cotacaoManualEdicao.test.tsx`, `src/pages/documentos/__tests__/revisaoDocumentoFiscalDialog.test.tsx`
- Aceite: `grep -c 'replace(/\[^\\d,\]/g' src/pages/orcamentos/Orcamentos.tsx` → 0 (hoje 2). Teste do componente: digitar "1500,50" e "1.500,50" entrega 1500.5; "1.500" mostra o aviso e entrega vazio; ao sair do campo aparece "1.500,50". Em /orcamentos, abrir um orçamento de R$ 1.500,55 e salvar sem mexer mantém R$ 1.500,55.
- Impacto: A · Esforço: G · Risco: M
- Depende de: E063
- Status: [ ]

### E128 — Pôr máscara em CNPJ, CPF e telefone onde falta

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: Quatro campos de documento e telefone aceitam qualquer texto; em outros três a máscara já existe, presa dentro do cadastro de fornecedor.
- Usuário percebe: CNPJ, CPF e telefone se arrumam enquanto a pessoa digita, em todas as telas.
- Evidência: `src/pages/catalogo-xbz/XbzCredenciaisDialog.tsx:90`, `src/pages/catalogo-xbz/XbzPortadorDialog.tsx:116`, `src/pages/perfil/MeuPerfil.tsx:98`, `src/pages/admin/Usuarios.tsx:316`, `src/components/compras/FornecedorModal.tsx:140`, `src/components/compras/FornecedorModal.tsx:149`. 4 de 7 campos sem máscara NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Criar src/lib/mascaras.ts com `mascaraCnpj` ("00.000.000/0000-00") e `mascaraTelefone` ("(11) 91234-5678", 10 ou 11 dígitos), movidas de src/components/compras/FornecedorModal.tsx:140 e :149, e `mascaraCpf` ("000.000.000-00"). A de telefone tira o 55 do começo quando há 12 dígitos para cima. As três ignoram letras e cortam o que passar do tamanho. 2) FornecedorModal.tsx passa a importar as duas de lá, sem mudar o comportamento. 3) src/pages/catalogo-xbz/XbzCredenciaisDialog.tsx: no campo CNPJ, `onChange` aplica `mascaraCnpj`; placeholder "Somente números" → "00.000.000/0000-00". A gravação já retira a pontuação (:33). 4) src/pages/catalogo-xbz/XbzPortadorDialog.tsx:116: `onChange` aplica `mascaraCpf`; a gravação já usa `somenteDigitos` (:54). 5) src/pages/perfil/MeuPerfil.tsx:98 e src/pages/admin/Usuarios.tsx:316 desenham os campos em laço: aplicar `mascaraTelefone` só quando `campo === "phone"`, com `inputMode="tel"`. O telefone do perfil continua gravado com a máscara, como hoje. 6) Os campos de documento recebem `inputMode="numeric"`. 7) Teste em src/lib/__tests__/mascaras.test.ts.
- Arquivos: `src/lib/mascaras.ts`, `src/lib/__tests__/mascaras.test.ts`, `src/components/compras/FornecedorModal.tsx`, `src/pages/catalogo-xbz/XbzCredenciaisDialog.tsx`, `src/pages/catalogo-xbz/XbzPortadorDialog.tsx`, `src/pages/perfil/MeuPerfil.tsx`, `src/pages/admin/Usuarios.tsx`
- Aceite: `grep -cE 'const format(CNPJ|Phone)' src/components/compras/FornecedorModal.tsx` → 0 (hoje 2). Teste: "12345678000199" vira "12.345.678/0001-99"; "12345678901" vira "123.456.789-01"; "5511912345678" vira "(11) 91234-5678". Em /perfil, digitar 11912345678 mostra (11) 91234-5678.
- Impacto: M · Esforço: P · Risco: B
- Depende de: —
- Status: [ ]

### E129 — Corrigir os textos sem acento e com letras trocadas por "?"

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: Avisos, mensagens ao fornecedor e os termos legais saem sem acento ("Nao foi possivel"), e duas telas têm letras trocadas por interrogação ("per?odo").
- Usuário percebe: Os textos aparecem em português correto, inclusive os que vão para o fornecedor. Os termos legais ficam legíveis no tema claro.
- Evidência: `src/pages/cotacao/transmissaoFornecedor.ts:51`, `src/pages/cotacao/transmissaoFornecedor.ts:204`, `src/components/compras/ExecutiveDashboard.tsx:228`, `src/pages/admin/PunchOutCatalogs.tsx:165`, `src/pages/admin/PunchOutCatalogs.tsx:179`, `src/hooks/useDevolucoes.ts:320`, `src/pages/legal/Legal.tsx:35`, `src/pages/legal/Legal.tsx:97`. 455 textos em 81 arquivos; 8 linhas com "?" no lugar da letra
- Mudança: 1) src/components/compras/ExecutiveDashboard.tsx:228-229 → "O volume de dados do período passou do limite de leitura: os números abaixo são um recorte, não o total. Reduza o período para ver o valor completo."; :224 → `border-warning/30 bg-warning/10 text-warning-text`. 2) src/pages/admin/PunchOutCatalogs.tsx: :161 "Falha ao iniciar a sessão PunchOut."; :162 "A função punchout-setup não devolveu o XML de SetupRequest."; :165 "SetupRequest gerado. Envie ao fornecedor para validar a conexão."; :179 "Não foi possível copiar o XML. Selecione o texto manualmente."; :318-319 "catálogo", "sessão", "só", "é". 3) Acentuar só texto entre aspas e entre tags, sem mudar o sentido, nesta ordem: src/pages/cotacao/transmissaoFornecedor.ts e src/lib/negotiationOutreach.ts (vão para fora da empresa), src/pages/legal/Legal.tsx, telas e hooks, src/pages/admin/alertRunbooks.ts. Nome de variável, coluna, valor gravado e comentário não mudam. 4) Não mexer em src/pages/recebimento/recebimentoHelpers.ts:74-76, :300 e :344 nem em RecebimentoOffline.tsx:496: um texto é comparado com o outro para decidir se tenta de novo. 5) Legal.tsx, aparência: :97 `bg-zinc-950 text-zinc-300 px-6 py-12` → `bg-background text-foreground px-6 pt-12 pb-24`; :98 `max-w-3xl` → `max-w-prose`; :10 → `text-section text-foreground`; :11 → `text-body-lg text-muted-foreground`; :125 → `text-page-title text-foreground`; :128 `text-zinc-500` → `text-muted-foreground`; :71 `text-amber-400` → `text-primary-text`; abas (:90-93) `min-h-11 rounded-lg px-4 text-body font-medium whitespace-nowrap`, ativa `bg-primary text-primary-foreground border-primary`, inativa `border-border text-muted-foreground hover:text-foreground`; :108 ganha `flex-wrap`; :101-105 texto "Voltar para o login" com ícone `ArrowLeft`. 6) Ajustar os testes que citam os textos.
- Arquivos: `src/pages/cotacao/transmissaoFornecedor.ts`, `src/lib/negotiationOutreach.ts`, `src/pages/legal/Legal.tsx`, `src/components/compras/ExecutiveDashboard.tsx`, `src/pages/admin/PunchOutCatalogs.tsx`, `src/pages/admin/alertRunbooks.ts`, `src/hooks/useDevolucoes.ts`, `src/hooks/useSupplierQualification.ts`, `src/hooks/useWebAuthn.ts`, `src/features/auth/hooks/useAuth.tsx`, `src/pages/pagamentos/TrilhaFinanceiraPanel.tsx`, `src/pages/gerar-ordem/GerarOrdem.tsx`, arquivos dos comandos do aceite
- Aceite: `grep -rnE 'per\?odo|n\?o|N\?o|n\?meros|sess\?o|cat\?logo|poss\?vel|gerado \? envie' src/components/compras/ExecutiveDashboard.tsx src/pages/admin/PunchOutCatalogs.tsx | wc -l` → 0 (hoje 8). `g "[\"'>][^\"'<>={}]*\b([Nn]ao|[Ss]essao|[Pp]ermissao|[Pp]ossivel|[Cc]ondicoes)\b[^\"'<>={}]*[\"'<]" | grep -vE ':[0-9]+: *(//|\*|/\*|\{/\*)|recebimentoHelpers|logger\.' | wc -l` → 0 (hoje 136). `grep -ciE 'politica|usuarios|seguranca|servico|solicitacoes|informacoes' src/pages/legal/Legal.tsx` → 0 (hoje 13). Em /termos a 375 px nenhuma aba quebra linha; no tema claro o fundo é claro.
- Impacto: A · Esforço: G · Risco: B
- Depende de: E038, E039
- Status: [ ]

### E130 — Traduzir os textos em inglês das telas de uso diário

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: Títulos, botões e indicadores de telas usadas todo dia estão em inglês: "Quotation Cockpit", "SELECT", "Overdue".
- Usuário percebe: Botões, títulos e indicadores ficam em português. Ninguém precisa adivinhar o que "Cash Out Forecast" quer dizer.
- Evidência: `src/pages/cotacao/Cotacao.tsx:453`, `src/pages/cotacao/Cotacao.tsx:463`, `src/components/compras/RankingCotacoes.tsx:301`, `src/components/compras/RankingCotacoes.tsx:406`, `src/components/pagamentos/PagamentoAdvancedKPIs.tsx:93`, `src/components/compras/FiltrosAvancados.tsx:284`, `src/components/compras/SupplierScorecard.tsx:114`, `src/components/compras/RiskHeatMap.tsx:175`. 384 textos em inglês nas telas diárias; 104 linhas no comando do aceite
- Mudança: 1) Em cada arquivo listado, ler os textos visíveis e traduzir todos os que estão em inglês. Pares fixos: Quotation Cockpit → Cotações; ADD QUOTE → Adicionar cotação; Quotation Benchmarking → Comparação de propostas; Market Intelligence → Preços de mercado; Target Price → Preço-alvo; Unit Cost → Unitário; SELECT → Escolher; SELECTED e CONFIRMED → Escolhida; Best Value → Mais barata; Fastest Delivery → Mais rápida; Decision Weights → Pesos; Pending → Pendentes; Overdue → Vencidos; Due Today → Vencem hoje; Cash Out Forecast → Previsão de pagamentos; Aging Report → Vencidos por tempo de atraso; Apply Filters → Aplicar filtros; Timeframe → Período; Executive Dashboard → Painel executivo; Risk Map → Mapa de risco; Equity Value → Valor; Maverick Spend → Compras fora do contrato; PO Cycle Time → Tempo até o pedido. 2) Demais: Supplier e Partner → fornecedor; Order → pedido; Score → nota; Lead Time → prazo de entrega; Compliance → conformidade; AI Strategic Insights → Análises da IA. 3) src/stores/kpiTargetsStore.ts guarda o nome no navegador: traduzir `name` e pôr `version: 1` com `migrate` que troca o nome pelo `id` e mantém as metas. 4) SolicitacaoCard e SolicitacaoKanban ficam com E082 e E081. 5) Ajustar os testes de Cotação.
- Arquivos: `src/pages/cotacao/Cotacao.tsx`, `src/components/compras/RankingCotacoes.tsx`, `src/components/compras/AdvancedProcurementKPIs.tsx`, `src/components/compras/SupplierScorecard.tsx`, `src/components/compras/SupplierRankingPanel.tsx`, `src/components/compras/SupplierAlertsPanel.tsx`, `src/components/compras/RiskHeatMap.tsx`, `src/components/compras/FiltrosAvancados.tsx`, `src/components/compras/FilterFavoritesManager.tsx`, `src/components/compras/ExecutiveDashboard.tsx`, `src/components/compras/AISupplierSuggestion.tsx`, `src/components/compras/SourcingHistoryConsole.tsx`, `src/components/pagamentos/PagamentoAdvancedKPIs.tsx`, `src/pages/fornecedores/SupplierPerformance.tsx`, `src/pages/relatorios/RelatoriosCharts.tsx`, `src/stores/kpiTargetsStore.ts`, `src/pages/cotacao/__tests__/cotacaoSolicitacaoDoLink.test.tsx`, `src/pages/cotacao/__tests__/cotacaoAvisoMoeda.test.tsx`, `src/pages/cotacao/__tests__/cotacaoQuantidadeCotada.test.tsx`, arquivos do comando do aceite
- Aceite: `g '(Quotation (Cockpit|Benchmarking)|ADD QUOTE|Target Price|Market Intelligence|Price Vari|Awaiting offers|Automated Inquiry|Strategic (Insight|Intel|Supplier)|(Apply|Active) Filters|Advanced Filtering|Timeframe$|Value Range|Filter Preset|SAVE PRESET|Saved Presets|Weight Config|(Decision|Ranking) Weights|(Price|Timeline) Index|Best Value|Fastest Del|Unit Cost|SELECTED|CONFIRMED|Selection Var|Confirm Sel|Gold Choice|(Low|High|Moderate) Risk|Partner Entity|Network (Vol|Average|Matrix)|Critical (Exposure|Action|Risks|Partners)|Executive Dashboard<|EXPORT REPORT|Orders Volume|Top 5 Supp|Buyer Performance<|Supply Risk|"(Overdue|Pending|On Time|Due Today)"|Paid .Month|Aging Report|Cash Out|(Next|Last) [0-9]+ [Dd]ays|Intelligence Hub|Risk Map|Global Orders|COMPLIANCE DROP|PRODUCT QUALITY|Avg (days|Partner)|All Categories|Active Surv|Alert Stream|Equity Value|SPEND ANALYTICS|FULL REPORT|STEP 0|Cost Avoidance|Maverick Spend|PO Cycle|First-Time Match|Savings Real|Supplier Analysis|Not Run|Key Arguments|Price Benchmark|CLOUD ACTIVE|Deep Scan|GENERAL SUPPLIER)' | grep -vE ':[0-9]+: *(//|\{/\*)' | wc -l` → 0 (hoje 104). Em /cotacao, /pagamentos, /supplier-performance e /dashboard-executivo nenhum título, botão ou indicador visível está em inglês.
- Impacto: A · Esforço: G · Risco: B
- Depende de: E081, E082, E085, E117
- Status: [ ]

### E131 — Trocar os termos em inglês no meio das frases em português

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: Frases misturam português com "saving", "score", "workflow", "sourcing" e enfeites como "Prioridade Neural".
- Usuário percebe: Cada coisa tem um só nome em português: economia, nota, desempenho, fluxo de aprovação.
- Evidência: `src/components/compras/AISupplierSuggestion.tsx:141`, `src/components/compras/PriceHistoryModal.tsx:120`, `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:151`, `src/pages/pedidos/PedidoDetailsDialog.tsx:811`, `src/pages/admin/WorkflowAdmin.tsx:398`, `src/hooks/useSourcingPipeline.ts:146`, `src/pages/historico/HistoricoSourcingTab.tsx:471`, `src/pages/negociacao-ia/NegociacaoIA.tsx:424`. 85 textos entre tags e 68 entre aspas com 8 termos em inglês NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Nas linhas dos dois comandos do aceite, trocar o termo e acertar a concordância: saving e savings → economia; score → nota; performance → desempenho; dashboard → painel; insight e insights → análise e análises; benchmark → comparativo; neural e elite → apagar a palavra. 2) workflow → "fluxo de aprovação"; em src/pages/admin/DependencyHealth.tsx e src/components/admin/DateFnsUsagePanel.tsx, onde é a rotina do GitHub, → "automação". 3) sourcing tem três sentidos: em src/pages/sourcing/, src/pages/portal-fornecedor/ e src/components/compras/ActiveSourcingWidget.tsx → "concorrência"; em src/pages/historico/, src/components/compras/SourcingHistoryConsole.tsx, PriceHistoryModal.tsx, AISupplierSuggestion.tsx e src/lib/sourcingAnalytics.ts → "cotação"; em src/pages/admin/SourcingPipeline.tsx, SourcingPipelineDialogs.tsx, src/hooks/useSourcingPipeline.ts, src/lib/sourcingPipeline.ts e src/components/compras/BulkPlanningConsole.tsx → "projeto de compra". 4) Exemplos: "Planning Console" (src/components/compras/BulkPlanningConsole.tsx:195) → "Planejamento de cotações"; "Nível de Prioridade Neural" → "Prioridade"; "Novo Evento de Sourcing" → "Nova concorrência". 5) src/stores/dashboardLayoutStore.ts guarda os títulos no navegador e no layout salvo do usuário: `version: 2` (posta em E079) → `version: 3`; o `migrate` mantém o que E079 fez e passa a trocar `title` pelo do padrão de mesmo `id`; em `loadFromDb`, ao montar `mergedWidgets`, trocar `title` do mesmo jeito (só na leitura, sem mudar o banco). 6) Ficam: SLA, KPI, SKU, `id`, rota e coluna do banco. 7) Ajustar os testes.
- Arquivos: `src/pages/admin/SourcingPipeline.tsx`, `src/pages/admin/SourcingPipelineDialogs.tsx`, `src/pages/admin/WorkflowAdmin.tsx`, `src/pages/historico/HistoricoSourcingTab.tsx`, `src/pages/historico/HistoricoCompras.tsx`, `src/components/compras/SourcingHistoryConsole.tsx`, `src/components/compras/BulkPlanningConsole.tsx`, `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx`, `src/hooks/useSourcingPipeline.ts`, `src/lib/sourcingPipeline.ts`, `src/lib/sourcingAnalytics.ts`, `src/stores/dashboardLayoutStore.ts`, `src/components/compras/__tests__/formulariosRotulos.test.tsx`, `src/components/compras/__tests__/comparadorEscolhaSemInventar.test.tsx`, `src/components/compras/__tests__/pendingApprovalsHistorico.test.tsx`, `src/pages/historico/__tests__/HistoricoCompras.consoleTab.test.tsx`, `src/hooks/__tests__/useSourcingPipeline.test.tsx`, arquivos dos comandos do aceite
- Aceite: `g '>[^<{}=;()]*\b([Ss]ourcing|[Ss]avings?|[Pp]erformance|[Ss]core|[Ww]orkflows?|[Dd]ashboard|[Nn]eural|[Ii]nsights?)\b[^<{}=;()]*(<|$)' | grep -v '<code' | wc -l` → 0 (hoje 85). `T='([Ss]ourcing|[Ss]avings?|[Pp]erformance|[Ss]core|[Ww]orkflow|[Dd]ashboard|[Nn]eural|[Ii]nsights?)'; g "['\"][^'\"<>{}=/_:.-]*([[:alpha:]] $T|$T [[:alpha:]])[^'\"<>{}=/_]*['\"]" | grep -vE 'logger|import|searchConfig|skipped|:[0-9]+: *(//|\*|/\*|\{/\*)' | wc -l` → 0 (hoje 68). `grep -c '>Planning Console<' src/components/compras/BulkPlanningConsole.tsx` → 0 (hoje 1).
- Impacto: M · Esforço: G · Risco: B
- Depende de: E079, E117, E130
- Status: [ ]

### E132 — Trocar mensagem técnica por frase que diz o que fazer

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: Quando algo falha, o aviso repassa o texto do banco, em inglês: "Erro: new row violates row-level security policy".
- Usuário percebe: O aviso diz o que não deu certo e o que fazer: tentar de novo, conferir a internet, pedir acesso.
- Evidência: `src/pages/auth/Auth.tsx:199`, `src/hooks/useSourcingWorkflow.ts:131`, `src/hooks/useLicitacoes.ts:121`, `src/components/compras/NovaSolicitacaoModal.tsx:461`, `src/hooks/useDevolucoes.ts:459`, `src/features/pedidos/hooks/usePedidos.ts:305`, `src/features/cotacoes/hooks/useCotacoes.ts:183`, `src/pages/admin/ERPConnections.tsx:203`. 108 avisos repassam a mensagem técnica: 70 diretos e 38 por variável NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Criar src/lib/mensagemErro.ts: `mensagemErro(erro, acao)`, com `acao` no infinitivo ("salvar o pedido"). Regras, nesta ordem: a) sem internet (`!navigator.onLine`, "Failed to fetch") → "Sem internet. Confira a conexão e tente de novo."; b) código 23505 → "Já existe um registro igual. Confira os dados."; c) 401 e "JWT expired" → "Sua sessão expirou. Entre de novo."; d) permission denied, row-level security, forbidden e not authenticated → "Você não tem permissão para {acao}."; e) erro de login (`__isAuthError`) e mensagem com violates, invalid input, does not exist, null value, PGRST, schema cache, non-2xx, timeout ou unexpected → "Não foi possível {acao}. Tente de novo; se continuar, avise o suporte."; f) qualquer outra é frase nossa, do código ou das travas do banco: devolver como veio. Toda chamada grava o erro completo com `logger.error`. 2) Nos avisos dos dois comandos do aceite: `toast.error("Erro ao salvar: " + err.message)` → `toast.error(mensagemErro(err, "salvar …"))`. 3) Nos `throw new Error` que embutem a mensagem do banco, tirar só o trecho técnico e manter o aviso do que ficou gravado. 4) Erro mostrado no corpo da tela fica com E107 e E108. 5) Testes: cada regra e os que esperam "Erro ao …".
- Arquivos: `src/lib/mensagemErro.ts`, `src/lib/__tests__/mensagemErro.test.ts`, `src/hooks/useLicitacoes.ts`, `src/hooks/useSourcingWorkflow.ts`, `src/hooks/useDevolucoes.ts`, `src/hooks/useSupplierQualification.ts`, `src/hooks/useMFA.ts`, `src/hooks/usePagamentos.ts`, `src/features/cotacoes/hooks/useCotacoes.ts`, `src/features/pedidos/hooks/usePedidos.ts`, `src/features/solicitacoes/hooks/useSolicitacoes.ts`, `src/pages/admin/ERPConnections.tsx`, `src/pages/auth/Auth.tsx`, `src/components/compras/NovaSolicitacaoModal.tsx`, arquivos dos comandos do aceite
- Aceite: `g 'toast\.(error|warning)\([^)]*\b(err|error|e)(\)| as Error\))?\.message' | wc -l` → 0 (hoje 70). `g 'toast\.(error|warning)\([^)]*\+ (msg|mensagem|message)\)' | wc -l` → 0 (hoje 38). Teste: erro com código 42501 e texto "permission denied for table pedidos" devolve a frase de permissão; `new Error('Nada foi gravado: item inexistente')` volta igual.
- Impacto: A · Esforço: G · Risco: M
- Depende de: E078
- Status: [ ]

### E133 — Reescrever os textos digitados em CAIXA ALTA

- Onda: 9 Responsivo, textos e formatos
- Tipo: Ajuste
- Problema: Botões, selos e títulos foram digitados em maiúsculas, então continuam gritando mesmo depois de tirar a caixa alta do estilo.
- Usuário percebe: Os botões passam a dizer "Novo contrato" em vez de "NOVO CONTRATO". A tela fica mais calma de ler.
- Evidência: `src/components/compras/ExecutiveDashboard.tsx:375`, `src/components/compras/BulkPlanningConsole.tsx:462`, `src/pages/perfil/MeuPerfil.tsx:80`, `src/pages/pedidos/Pedidos.tsx:309`, `src/pages/acompanhamento/Acompanhamento.tsx:638`, `src/pages/contratos/Contratos.tsx:142`, `src/components/pedidos/LiberarColetaDialog.tsx:45`, `src/pages/relatorios/Relatorios.tsx:234`. 52 textos entre tags e 17 entre aspas NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Nas linhas dos dois comandos do aceite, deixar maiúscula só a primeira letra da frase: "ABRIR COTAÇÕES" → "Abrir cotações"; "NOVO CONTRATO" → "Novo contrato"; "FINALIZAR SOLICITAÇÃO" → "Finalizar solicitação"; "LIMPAR FILTROS" → "Limpar filtros"; "VISÃO GERAL" → "Visão geral"; "MEU PERFIL" → "Meu perfil"; "SEM CONEXÃO" → "Sem conexão". 2) Siglas continuam: SLA, NF-e, SKU, CNPJ, ERP, XBZ ("SLA EXCEDIDO" → "SLA excedido"; "CONECTORES ERP" → "Conectores ERP"). 3) Trocar também a frase quando ela não diz o que é: "ECOSSISTEMA SUPRA" → "Fornecedores sugeridos"; "HISTÓRICO DE LOGS" → "Histórico"; "PIPELINE DE PRODUÇÃO" → "Etapas de produção"; "NOVO PARCEIRO" → "Novo fornecedor"; "ENTIDADE CONFIDENCIAL" → "Fornecedor não informado"; "MONITORAMENTO RÍGIDO" → "Em produção"; "VER DASHBOARD" e "OCULTAR STATS" já viraram "Ver gráficos" e "Ocultar gráficos" em E092; "PEDIR PELO ZAPP" → "Pedir pelo Zapp". 4) Ficam em maiúsculas a marca "PROMO SUPPLY" e os títulos do PDF em src/lib/pdfGenerator.ts, que é documento impresso. 5) Ajustar os testes que procuram o texto antigo.
- Arquivos: `src/components/compras/BulkPlanningConsole.tsx`, `src/components/compras/ExecutiveDashboard.tsx`, `src/components/compras/NovaSolicitacaoModal.tsx`, `src/components/compras/UrgentItemsList.tsx`, `src/pages/pedidos/PedidoDetailsDialog.tsx`, `src/pages/pedidos/Pedidos.tsx`, `src/pages/acompanhamento/Acompanhamento.tsx`, `src/pages/relatorios/Relatorios.tsx`, `src/pages/contratos/Contratos.tsx`, `src/pages/perfil/MeuPerfil.tsx`, `src/components/pedidos/LiberarColetaDialog.tsx`, `src/components/pedidos/SolicitarPagamentoDialog.tsx`, `src/components/pedidos/TriagemRecebimentoCard.tsx`, `src/components/pedidos/__tests__/liberarColetaBotao.test.tsx`, `src/components/pedidos/__tests__/pedirPagamentoBotao.test.tsx`, `src/components/pedidos/__tests__/triagemRecebimentoCard.test.tsx`, arquivos dos comandos do aceite
- Aceite: `g '(^|>) *[[:upper:]]{3,}([ -][[:upper:]&]+)+ *(<|\{|$)' | grep -v 'PROMO SUPPLY' | wc -l` → 0 (hoje 52). `g "['\"] *[[:upper:]]{4,}( [[:upper:]]{2,})+[^'\"]*['\"]" | grep -vE ':[0-9]+: *(//|\*|/\*)|pdfGenerator|alertRunbooks' | wc -l` → 0 (hoje 17).
- Impacto: M · Esforço: M · Risco: B
- Depende de: E052, E092, E130
- Status: [ ]

### E134 — Garantir 44 px de área de toque no celular

- Onda: 9 Responsivo, textos e formatos
- Tipo: Ajuste
- Problema: No celular há botões de 16 a 28 px, difíceis de acertar com o dedo, e o de remover foto só aparece com o mouse em cima.
- Usuário percebe: No celular cada toque acerta o botão certo. Dá para remover uma foto sem mouse.
- Evidência: `src/pages/admin/SSOConfig.tsx:221`, `src/pages/devolucoes/DevolucoesModals.tsx:301`, `src/pages/devolucoes/DevolucoesModals.tsx:532`, `src/components/compras/executive/ExecutiveFiltersBar.tsx:140`, `src/components/ui/checkbox.tsx:14`, `src/components/ui/switch.tsx:12`. 52 botões abaixo de 32 px: 3 de 16, 2 de 20, 17 de 24 e 30 de 28 NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Em src/styles/base.css acrescentar `@media (pointer: coarse)`, que só vale em tela de toque, com três regras: a) altura mínima de 44 px em `button:not([role="switch"]):not([role="checkbox"]):not([role="radio"])`, `[role="button"]:not(button)`, `select` e `input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]):not([type="hidden"])`. As exceções são necessárias porque chave e caixa de seleção também são `<button>` e ficariam deformadas; b) `[role="switch"]`, `[role="checkbox"]` e `[role="radio"]` recebem `position: relative` e um `::before` com `content: ""; position: absolute; inset: -12px`, que aumenta o toque sem mudar o desenho; c) `[role="tablist"] { min-height: 52px }`, para a aba de 44 px caber na barra. 2) Em src/components/ui/button.tsx, os tamanhos `icon` e `icon-sm` ganham `pointer-coarse:min-w-11`. 3) Os 5 alvos de 16 e 20 px → `size="icon-sm"`, sem altura própria: src/pages/admin/SSOConfig.tsx:218, src/components/compras/executive/ExecutiveFiltersBar.tsx:137 e :150 e, trocando `<button>` por `Button variant="destructive"`, src/pages/devolucoes/DevolucoesModals.tsx:298 e :529. 4) Nos dois de DevolucoesModals, `opacity-0 group-hover:opacity-100` sai: o botão fica sempre visível, com `aria-label="Remover foto"`.
- Arquivos: `src/styles/base.css`, `src/components/ui/button.tsx`, `src/pages/admin/SSOConfig.tsx`, `src/pages/devolucoes/DevolucoesModals.tsx`, `src/components/compras/executive/ExecutiveFiltersBar.tsx`
- Aceite: `grep -cE 'w-4 h-4 flex items-center justify-center opacity-0' src/pages/devolucoes/DevolucoesModals.tsx` → 0 (hoje 2). Em 375 px com toque emulado, nenhum botão, campo ou aba visível de /pedidos, /pagamentos, /aprovacoes e /recebimento mede menos de 44 px de altura, e a chave liga e desliga continua com 24 px. Em 1366 px com mouse, as alturas não mudam.
- Impacto: M · Esforço: M · Risco: M
- Depende de: E058, E059, E063, E073
- Status: [ ]

### E135 — Mostrar tabela como lista de cartões no celular

- Onda: 9 Responsivo, textos e formatos
- Tipo: Ajuste
- Problema: No celular, sete telas de lista usam a tabela do computador: é preciso arrastar para o lado para ver valor e situação.
- Usuário percebe: No celular cada registro vira um cartão com número, situação e valor, sem arrastar para o lado.
- Evidência: `src/components/ui/table.tsx:7`, `src/pages/contratos/Contratos.tsx:219`, `src/pages/auditoria/Auditoria.tsx:240`, `src/pages/devolucoes/Devolucoes.tsx:125`, `src/pages/licitacoes/Licitacoes.tsx:168`, `src/pages/documentos/DocumentosFiscais.tsx:442`, `src/pages/estoque/GestaoEstoque.tsx:215`, `src/pages/admin/CambioCotacoes.tsx:286`. 9 tabelas em 7 telas; só pedidos, pagamentos e fornecedores têm versão de celular NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Criar src/components/ui/lista-celular.tsx: `ListaCelular` recebe itens com `id`, `titulo`, `situacao`, `dados` (até 3 pares rótulo e valor), `acoes` e `onAbrir`. Cartão `rounded-xl border border-border bg-card p-4`; título em `text-card-title` (vira `<button>` quando há `onAbrir`) com a situação à direita; dados em `text-body`, rótulo em `text-caption text-muted-foreground`, valor `tabular-nums`. 2) Em cada tela, `const isMobile = useIsMobile()` (src/hooks/use-mobile.tsx) e `isMobile ? <ListaCelular/> : <Table/>`, só no trecho com registros; 3) Conteúdo (título; situação; dados; ações): Contratos: título; status; fornecedor, vence em, valor; editar. Auditoria: ação; entidade; data, usuário, descrição; abrir detalhe. Devoluções: número; status; fornecedor, valor, data; abrir. Créditos: fornecedor; status; valor, utilizado, saldo. Licitações: título; status; número, valor, abertura; sala ao vivo, ver, excluir. Documentos: número; revisão e pedido; data, valor, chave cortada com `truncate`; os mesmos botões. Estoque: produto; situação; código, local, saldo com mínimo; movimentar e extrato. Moedas: código e nome; ativa; símbolo, casas. Cotações de câmbio: par; sem situação; data, taxa, origem; editar. 4) Usar os mesmos selos e handlers da tabela. O extrato do estoque fica com E024.
- Arquivos: `src/components/ui/lista-celular.tsx`, `src/components/ui/__tests__/lista-celular.test.tsx`, `src/pages/contratos/Contratos.tsx`, `src/pages/auditoria/Auditoria.tsx`, `src/pages/devolucoes/Devolucoes.tsx`, `src/pages/licitacoes/Licitacoes.tsx`, `src/pages/documentos/DocumentosFiscais.tsx`, `src/pages/estoque/GestaoEstoque.tsx`, `src/pages/admin/CambioCotacoes.tsx`
- Aceite: `grep -L 'ListaCelular' src/pages/contratos/Contratos.tsx src/pages/auditoria/Auditoria.tsx src/pages/devolucoes/Devolucoes.tsx src/pages/licitacoes/Licitacoes.tsx src/pages/documentos/DocumentosFiscais.tsx src/pages/estoque/GestaoEstoque.tsx src/pages/admin/CambioCotacoes.tsx | wc -l` → 0 (hoje 7). Em 375 px, nas 7 telas, `document.scrollingElement.scrollWidth` ≤ 375 e nenhuma `<table>` visível na lista principal; em 1366 px a tabela continua.
- Impacto: M · Esforço: G · Risco: B
- Depende de: E024, E065, E067, E093, E096, E102, E104
- Status: [ ]

### E136 — Deixar "Sair da conta" alcançável no menu do celular

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: No celular a barra de baixo e os botões flutuantes ficam por cima do menu aberto: "Sair da conta" fica atrás da barra e o toque abre outra tela.
- Usuário percebe: Com o menu aberto, só o menu responde ao toque, e dá para sair da conta.
- Evidência: `src/features/layout/components/MainLayout.tsx:117`, `src/features/layout/components/MainLayout.tsx:128`, `src/features/layout/components/MainLayout.tsx:133`, `src/components/mobile/BottomNavigation.tsx:113`, `src/features/layout/components/AppSidebar.tsx:399`, `src/features/layout/components/AppSidebar.tsx:476`. Em 375×812: "Sair da conta" em y 769 a 805, barra de baixo de 755 a 812; gaveta de 288 px para um menu de 256
- Mudança: 1) src/features/layout/components/MainLayout.tsx:128 (gaveta): a camada (`z-40` hoje, `z-sidebar` depois de E048) e `h-screen w-72 bg-[#05020a]/95 border-r border-white/5` → `z-overlay h-dvh w-64 border-r border-border bg-background`, e a duração da animação → `duration-200`. `z-overlay` (50) fica acima da barra de baixo, em 40; `h-dvh` desconta a barra do navegador; `w-64` tem a largura do menu e acaba com a faixa vazia de 32 px. 2) src/features/layout/components/MainLayout.tsx:117 (fundo escurecido): a camada (`z-30` hoje) → `z-overlay`; vem antes da gaveta no código, por isso cobre a barra de baixo e fica atrás do menu. 3) No mesmo arquivo, chamar `useSuppressFloatingFabs(mobileMenuOpen)`, de src/lib/floating-fab-layer.ts, junto dos outros hooks: esconde os botões flutuantes enquanto o menu está aberto. 4) src/features/layout/components/AppSidebar.tsx:399: `h-screen` → `h-dvh`. O menu no computador não muda.
- Arquivos: `src/features/layout/components/MainLayout.tsx`, `src/features/layout/components/AppSidebar.tsx`
- Aceite: `grep -c '05020a' src/features/layout/components/MainLayout.tsx` → 0 (hoje 1). `grep -c 'w-72' src/features/layout/components/MainLayout.tsx` → 0 (hoje 1). Em /pedidos a 375×812 com o menu aberto: `document.elementFromPoint` no centro de "Sair da conta" devolve o próprio botão; nenhum `.floating-fab` visível; gaveta e menu com 256 px.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E048, E099
- Status: [ ]

### E137 — Trazer o botão Nova Solicitação para dentro da tela do celular

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: O alternador de visão e o botão principal ficam na mesma linha sem quebrar, e "Nova Solicitação" sai pela direita da tela.
- Usuário percebe: No celular o botão Nova Solicitação aparece inteiro, na largura da tela. O filtro e a lista de produtos também cabem.
- Evidência: `src/pages/solicitacoes/Solicitacoes.tsx:404`, `src/pages/solicitacoes/Solicitacoes.tsx:405`, `src/components/compras/NovaSolicitacaoModal.tsx:624`, `src/components/compras/FiltrosAvancados.tsx:150`, `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:267`, `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:297`. Em 375 px o botão vai de x 354 a 402; filtro e lista de produtos com 400 px fixos
- Mudança: 1) src/pages/solicitacoes/Solicitacoes.tsx:404 (o bloco do alternador, de Regras de aprovação e do botão; `flex items-center gap-4` hoje, `flex flex-wrap items-center gap-2` depois de E080) → `flex w-full flex-col-reverse gap-3 sm:w-auto sm:flex-row sm:items-center`, para o botão principal ficar em cima no celular. 2) Solicitacoes.tsx:405 (caixa do alternador): acrescentar `w-full sm:w-auto`; nos dois botões, Quadro e Lista, `flex-1 sm:flex-none`. O botão Regras de aprovação, ao lado, recebe `w-full sm:w-auto`. 3) src/components/compras/NovaSolicitacaoModal.tsx:624: `className="w-full sm:w-auto"` no botão; a altura de toque já vem de E134. 4) src/components/compras/FiltrosAvancados.tsx:150: `w-[400px] sm:w-[540px]` → `w-full sm:w-[540px]`. 5) src/components/compras/solicitacao/SolicitacaoFormSteps.tsx:267: `w-[400px]` → `w-[min(400px,calc(100vw-2rem))]`; :289 acrescentar `min-w-0`; :297 `flex flex-col` → `flex min-w-0 flex-col`, com `truncate` no nome do produto (:298); o selo do fornecedor (:304) ganha `shrink-0`.
- Arquivos: `src/pages/solicitacoes/Solicitacoes.tsx`, `src/components/compras/NovaSolicitacaoModal.tsx`, `src/components/compras/FiltrosAvancados.tsx`, `src/components/compras/solicitacao/SolicitacaoFormSteps.tsx`
- Aceite: `cat src/components/compras/FiltrosAvancados.tsx src/components/compras/solicitacao/SolicitacaoFormSteps.tsx | grep -cE 'w-\[400px\]'` → 0 (hoje 2). Em /solicitacoes a 375×812: o botão Nova Solicitação começa em x ≥ 16 e termina em x ≤ 359, com o texto inteiro e 44 px de altura; o painel de filtros e a lista de produtos medem no máximo 375 px.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E011, E080, E134
- Status: [ ]

### E138 — Fazer o detalhe do pedido caber no celular

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: No celular a janela do pedido rola para o lado: as abas Financeiro e Histórico e a data de entrega ficam fora da tela.
- Usuário percebe: No celular as quatro abas e as ações do pedido cabem na tela.
- Evidência: `src/pages/pedidos/PedidoDetailsDialog.tsx:383`, `src/pages/pedidos/PedidoDetailsDialog.tsx:385`, `src/pages/pedidos/PedidoDetailsDialog.tsx:419`, `src/pages/pedidos/PedidoDetailsDialog.tsx:491`, `src/pages/pedidos/PedidoDetailsDialog.tsx:657`, `src/pages/pedidos/PedidoDetailsDialog.tsx:820`. Em 375 px: conteúdo de 611 px numa janela de 373; a última aba termina em 575 px
- Mudança: Tudo em src/pages/pedidos/PedidoDetailsDialog.tsx, sobre o resultado de E088. 1) Cabeçalho (:383): `p-6 pb-4` → `p-4 pb-3 sm:p-6 sm:pb-4`. 2) :385 acrescentar `min-w-0`, e também na `<div>` do título (:389). 3) Botões do topo (:419): `flex items-center gap-3` → `flex flex-wrap items-center gap-2`. 4) Corpo (:460): `px-6 pb-6` → `px-4 pb-4 sm:px-6 sm:pb-6`. 5) Contato do fornecedor (:491): `grid grid-cols-2` → `grid grid-cols-1 sm:grid-cols-2`. 6) Item do pedido (:657): `flex items-center justify-between` → `flex flex-wrap items-start justify-between gap-2`; nome (:658) com `min-w-0 break-words`; selo (:660) com `shrink-0`. 7) Rodapé (:820): acrescentar `[&>button]:flex-1 sm:[&>button]:flex-none`, para as ações dividirem a largura no celular. A grade fixa das abas (:462) já sai em E073, e a altura de toque vem de E134.
- Arquivos: `src/pages/pedidos/PedidoDetailsDialog.tsx`
- Aceite: `grep -c 'grid grid-cols-2 gap-3 pt-2' src/pages/pedidos/PedidoDetailsDialog.tsx` → 0 (hoje 1). Em /pedidos a 375×812, com um pedido aberto: em cada uma das 4 abas o `scrollWidth` da janela é igual ao `clientWidth`; as 4 abas são alcançadas rolando só a barra de abas; nenhum botão do rodapé passa de x 375.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E019, E020, E073, E088, E134
- Status: [ ]

### E139 — Fazer o acompanhamento caber no celular

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: No celular a linha do tempo perde a última etapa, "Solicitação" cola em "Cotação" e o botão do topo sai cortado.
- Usuário percebe: No celular se lê em que etapa o pedido está, sem texto colado nem cortado.
- Evidência: `src/pages/acompanhamento/Acompanhamento.tsx:343`, `src/pages/acompanhamento/Acompanhamento.tsx:368`, `src/pages/acompanhamento/Acompanhamento.tsx:374`, `src/pages/acompanhamento/Acompanhamento.tsx:560`, `src/components/compras/PedidoTimeline.tsx:110`, `src/components/compras/PedidoTimeline.tsx:115`, `src/components/compras/PedidoTimeline.tsx:135`. Em 375 px a etapa "Entregue" e o botão "NOVA ATUALIZAÇÃO" saem cortados
- Mudança: 1) src/components/compras/PedidoTimeline.tsx, orientação horizontal (:98 em diante): dentro da `<div className="relative">`, envolver as duas linhas (:100 e :103) e a fila de etapas (:110) em `<div className="relative hidden sm:block">`. 2) Antes dela, para o celular: `<p className="sm:hidden text-body">Etapa {n} de {etapas.length}: <strong>{nome}</strong></p>`. A posição sai de `const atual = etapas.findIndex((e) => e.status === "atual")` e `const i = atual >= 0 ? atual : Math.max(0, etapas.filter((e) => e.status === "concluido").length - 1)`; `n` é `i + 1` e `nome` é `etapas[i].nome`. Vale para o cartão e para o detalhe, que usam o mesmo componente. 3) PedidoTimeline.tsx:115: `flex flex-col items-center` → `flex min-w-0 flex-1 flex-col items-center px-1`; :135 (nome da etapa) acrescentar `break-words`, para não colar entre 640 e 1024 px. 4) src/pages/acompanhamento/Acompanhamento.tsx:343: acrescentar `flex-wrap`, para o botão Atualizar descer inteiro. 5) Acompanhamento.tsx:374: os 5 indicadores ficam em 2 colunas; o último recebe `col-span-2 md:col-span-1`. 6) Teste do componente: com "Pedido" atual, mostra "Etapa 3 de 6: Pedido"; com tudo concluído, "Etapa 6 de 6: Entregue".
- Arquivos: `src/components/compras/PedidoTimeline.tsx`, `src/components/compras/__tests__/PedidoTimeline.celular.test.tsx`, `src/pages/acompanhamento/Acompanhamento.tsx`
- Aceite: `grep -c '<div key={etapa.id} className="flex flex-col items-center">' src/components/compras/PedidoTimeline.tsx` → 0 (hoje 1). Em /acompanhamento a 375 px: nenhum cartão com `scrollWidth` maior que `clientWidth`, o botão Atualizar inteiro e a etapa escrita por extenso. A 768 px nenhum nome de etapa encosta no vizinho.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E089
- Status: [ ]

### E140 — Dar tamanho de toque aos controles da conferência

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: No celular os botões − e + têm 32 px, o botão "Tudo" é cortado para "TU" e as notas de qualidade são quadrados de 32 px.
- Usuário percebe: Quem confere em pé, com uma mão, acerta o botão na primeira. "Recebi tudo" aparece inteiro.
- Evidência: `src/pages/recebimento/ReceivingFormView.tsx:117`, `src/pages/recebimento/ReceivingFormView.tsx:124`, `src/pages/recebimento/ReceivingFormView.tsx:141`, `src/pages/recebimento/ReceivingFormView.tsx:146`, `src/pages/recebimento/ReceivingFormView.tsx:155`, `src/pages/recebimento/ReceivingFormView.tsx:166`, `src/pages/recebimento/ReceivingChecklistCard.tsx:94`, `src/pages/recebimento/ReceivingChecklistCard.tsx:103`. 3 controles de 32 px por item; "Tudo" mostra 32 dos 99 px de que precisa
- Mudança: 1) src/pages/recebimento/ReceivingFormView.tsx:117: `flex items-center gap-3` → `flex flex-wrap items-center gap-3`; :118 `flex items-center gap-2 flex-1` → `flex min-w-0 flex-1 flex-wrap items-center gap-2`. 2) Botões − e + (:124 e :146): apagar `h-8 w-8` e deixar `size="icon"`, que dá 40 px no mouse e 44 no toque; `aria-label={`Diminuir ${item.descricao}`}` e `aria-label={`Aumentar ${item.descricao}`}`. 3) Campo da quantidade (:141): `w-16 text-center h-8` → `w-16 px-2 text-center tabular-nums`, com `inputMode="numeric"` e `aria-label={`Quantidade recebida de ${item.descricao}`}`. 4) :155 (total do item): acrescentar `whitespace-nowrap`. 5) Botão "Tudo" (:157-166): `variant="ghost" className="text-xs"` e `size="sm"` → `variant="outline" className="w-full sm:w-auto"`, tamanho padrão, texto "Recebi tudo". 6) Observação (:185): apagar `h-8 text-xs`. 7) src/pages/recebimento/ReceivingChecklistCard.tsx:94: acrescentar `flex-wrap`; :103 apagar `h-8 w-8`: as 5 notas com 44 px somam 236 px e cabem embaixo do nome do critério. Os dois seletores do estoque (:236 e :257) ficam com E064; a barra fixa, com E091.
- Arquivos: `src/pages/recebimento/ReceivingFormView.tsx`, `src/pages/recebimento/ReceivingChecklistCard.tsx`
- Aceite: `cat src/pages/recebimento/ReceivingFormView.tsx src/pages/recebimento/ReceivingChecklistCard.tsx | grep -c 'h-8'` → 0 (hoje 5). Em /recebimento a 375 px com toque emulado, com uma conferência aberta: −, + e o campo medem 44 px de altura; "Recebi tudo" tem `scrollWidth` ≤ `clientWidth`; nada passa da borda do cartão.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E059, E064, E091, E134
- Status: [ ]

### E141 — Arrumar o cartão de fornecedor no celular e fazer o toque abrir o cadastro

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: No celular o botão WhatsApp sai do cartão, e tocar no fornecedor não faz nada, embora a seta sugira que abre.
- Usuário percebe: No celular dá para tocar no fornecedor para abrir o cadastro e usar os dois botões de contato.
- Evidência: `src/components/fornecedores/FornecedorMobileCard.tsx:137`, `src/components/fornecedores/FornecedorMobileCard.tsx:150`, `src/components/fornecedores/FornecedorMobileCard.tsx:166`, `src/components/fornecedores/FornecedorMobileCard.tsx:268`, `src/components/fornecedores/FornecedorMobileCard.tsx:282`, `src/pages/fornecedores/Fornecedores.tsx:337`, `src/pages/fornecedores/Fornecedores.tsx:344`. Em 375 px o WhatsApp é cortado na borda; onEdit chega ao cartão e nenhum toque o chama no celular
- Mudança: 1) src/components/fornecedores/FornecedorMobileCard.tsx:150 (linha com ícone, nome, CNPJ e seta): trocar a `<div>` por `<button type="button" onClick={onEdit} aria-label={`Abrir cadastro de ${fornecedor.nomeFantasia}`} className="mb-2 flex w-full min-w-0 items-center gap-2 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">`, trocando por `<span>` com `block` ou `flex` as `<div>` e `<p>` de dentro; o selo API (:158) desce para a linha de selos da :170. Sem `onEdit`, continua `<div>` e a seta some. É um botão só no cabeçalho, e não o cartão inteiro, para não pôr botão dentro de botão. 2) :137-138: tirar `border-l-4` e `tipoConfig.borderColor`; o tipo já aparece no selo. 3) :268 e :282: `className="flex-1"` → `className="min-w-0 flex-1"`. 4) :272 e :286: `w-full h-10 font-medium gap-2` → `w-full px-3`; na do WhatsApp saem também a borda e o texto verdes. 5) :277 e :291: tirar o ícone `ExternalLink`, que ocupa o espaço do nome; :276 "Email" → "E-mail". 6) src/pages/fornecedores/Fornecedores.tsx:337: `p-5 space-y-5` → `p-3 space-y-3`. O topo da tela e o cartão de sugestão da IA ficam com E094.
- Arquivos: `src/components/fornecedores/FornecedorMobileCard.tsx`, `src/pages/fornecedores/Fornecedores.tsx`
- Aceite: `grep -cE 'border-l-4|className="flex-1" whileTap' src/components/fornecedores/FornecedorMobileCard.tsx` → 0 (hoje 3). `grep -c 'ExternalLink' src/components/fornecedores/FornecedorMobileCard.tsx` → 0 (hoje 3). Em /fornecedores a 375 px: nenhum botão do cartão com `scrollWidth` maior que `clientWidth`; tocar no nome abre o cadastro; tocar em E-mail e WhatsApp não abre.
- Impacto: A · Esforço: P · Risco: B
- Depende de: E058, E094, E134
- Status: [ ]

### E142 — Mostrar o nome das abas no celular em Segurança, Conformidade e Fornecedores

- Onda: 9 Responsivo, textos e formatos
- Tipo: Correção
- Problema: No celular as abas de Notas de fornecedores mostram só ícones, os nomes de Conformidade são longos demais e Segurança tem 17 abas para procurar.
- Usuário percebe: No celular dá para ler o nome de cada aba. Em Segurança, as 17 opções viram uma lista de escolha separada por assunto.
- Evidência: `src/pages/fornecedores/SupplierPerformance.tsx:49`, `src/pages/fornecedores/SupplierPerformance.tsx:52`, `src/pages/compliance/ComplianceDashboard.tsx:142`, `src/pages/compliance/ComplianceDashboard.tsx:146`, `src/pages/compliance/ComplianceDashboard.tsx:155`, `src/pages/seguranca/Seguranca.tsx:138`, `src/pages/seguranca/Seguranca.tsx:141`. 22 abas sem nome a 375 px: 17 em Segurança e 5 em Notas de fornecedores
- Mudança: 1) A grade de colunas iguais das abas já sai em E073, que faz a barra rolar de lado; aqui ficam os nomes. 2) src/pages/fornecedores/SupplierPerformance.tsx:50-70: apagar `hidden sm:inline` dos 5 nomes, para aparecerem ao lado do ícone em qualquer largura. 3) src/pages/compliance/ComplianceDashboard.tsx, nomes das abas: "Ranking de Compliance" → "Classificação"; "Regras de Escalonamento" → "Regras de multa"; "Alterações de orçamento" → "Orçamento"; "Bonificações" fica; `gap-1` → `gap-2` nas 4 abas. 4) src/pages/seguranca/Seguranca.tsx: abaixo de 1024 px, trocar as fileiras de abas por um seletor. A `TabsList` recebe `hidden lg:flex`, no lugar do `flex` de E103. Antes dela, `<div className="mb-4 lg:hidden">` com um `Select` de largura total, `value={aba}` e `onValueChange={setAba}` (os mesmos de `Tabs`, vindos de E119) e `aria-label="Assunto de segurança"` no `SelectTrigger`. 5) Dentro do seletor, um `SelectGroup` com `SelectLabel` para cada grupo de E103: Minha conta, Bloqueios, Registros e Administração, com um `SelectItem` por aba, na mesma ordem e com o mesmo `value` e nome. 6) Cada item repete a condição de acesso da aba (`isAdmin` ou `PermissionGate`), e o grupo sem item some com `className="hidden has-[[role=option]]:block"` no `SelectGroup`. 7) As abas do pedido ficam com E073 e E138; as de Aprovações, com E015; Histórico, contrato e SPOT, com E073.
- Arquivos: `src/pages/fornecedores/SupplierPerformance.tsx`, `src/pages/compliance/ComplianceDashboard.tsx`, `src/pages/seguranca/Seguranca.tsx`
- Aceite: `grep -c 'hidden sm:inline' src/pages/fornecedores/SupplierPerformance.tsx` → 0 (hoje 5). Em 375 px: /supplier-performance e /compliance mostram o nome de todas as abas, sem um cobrir o outro; em /seguranca aparece o seletor com o nome do assunto atual e, ao escolher outro, o conteúdo troca; quem não é administrador não vê os assuntos restritos. Em 1366 px, /seguranca continua com as abas à esquerda.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E063, E073, E103, E119
- Status: [ ]

### E143 — Empilhar título e botões no celular em 12 telas de administração

- Onda: 9 Responsivo, textos e formatos
- Tipo: Padronização
- Problema: No celular título e botões dividem a mesma linha: "Novo Workflow" some inteiro e "Atualizar" e "Nova cotação" saem cortados.
- Usuário percebe: No celular o botão principal aparece inteiro, embaixo do título.
- Evidência: `src/pages/admin/WorkflowAdmin.tsx:378`, `src/pages/admin/CambioCotacoes.tsx:176`, `src/pages/admin/ERPConnections.tsx:311`, `src/pages/admin/PunchOutCatalogs.tsx:185`, `src/pages/admin/SourcingPipeline.tsx:85`, `src/pages/admin/HealthDashboard.tsx:408`, `src/pages/admin/Usuarios.tsx:129`, `src/pages/admin/ScimProvisioningLog.tsx:95`. 12 telas; em Fluxos de aprovação o botão principal fica fora da tela
- Mudança: 1) Nas 11 linhas do primeiro comando do aceite (o bloco que junta título e botões), trocar a classe inteira — `flex justify-between items-center`, `flex items-center justify-between`, `flex justify-between items-center gap-4`, `flex justify-between items-start gap-4` e `flex items-start justify-between gap-4` — por `flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between`. Tela que já usa `PageHeader` não tem essa linha e já empilha sozinha. 2) Na `<div>` do título, dentro desse bloco, acrescentar `min-w-0`. 3) Onde há mais de um botão e onde há selos, o bloco da direita → `flex flex-wrap gap-2 sm:shrink-0`: src/pages/admin/WorkflowAdmin.tsx:385, FiscalDashboard.tsx:92 e SourcingPipeline.tsx:90; os selos do Fiscal recebem `whitespace-nowrap`. 4) Onde há um botão só (Câmbio, ERP, PunchOut, Saúde, Migração, Usuários), ele recebe `className="w-full sm:w-auto"`, somado ao `gap-2` que já tiver. 5) src/pages/admin/ScimProvisioningLog.tsx:95: `flex flex-row items-start justify-between gap-4 space-y-0` → `flex flex-col gap-4 space-y-0 sm:flex-row sm:items-start sm:justify-between`. 6) Texto, ordem e ação dos botões não mudam.
- Arquivos: `src/pages/admin/CambioCotacoes.tsx`, `src/pages/admin/DependencyHealth.tsx`, `src/pages/admin/ERPConnections.tsx`, `src/pages/admin/FiscalDashboard.tsx`, `src/pages/admin/HealthDashboard.tsx`, `src/pages/admin/PunchOutCatalogs.tsx`, `src/pages/admin/SSOConfig.tsx`, `src/pages/admin/ScimProvisioningLog.tsx`, `src/pages/admin/SourcingPipeline.tsx`, `src/pages/admin/StorageMigration.tsx`, `src/pages/admin/Usuarios.tsx`, `src/pages/admin/WorkflowAdmin.tsx`
- Aceite: `g '^ {6,8}<(div|header) className="flex (items-center justify-between|items-start justify-between gap-4|justify-between items-(center|start)( gap-4)?)">$' src/pages/admin | wc -l` → 0 (hoje 11). `grep -c 'flex flex-row items-start justify-between' src/pages/admin/ScimProvisioningLog.tsx` → 0 (hoje 1). A 375 px, nas 12 telas, nenhum botão nem selo do cabeçalho passa de x 359 e nenhum texto de botão é cortado.
- Impacto: A · Esforço: M · Risco: B
- Depende de: E058, E069
- Status: [ ]

---

## Onda 10 · Blindagem

### E144 — Reprovar cor fora do padrão na verificação de código

- Onda: 10 Blindagem
- Tipo: Padronização
- Problema: Nada impede que a próxima tela volte a usar cor fixa em vez das cores do sistema.
- Usuário percebe: As cores continuam iguais em todas as telas, inclusive nas que forem criadas depois.
- Evidência: `eslint.config.js:24`, `src/components/ui/button.tsx:12`, `src/components/ui/card.tsx:7`, `src/features/layout/components/MainLayout.tsx:117`. 2.623 trechos com cor crua hoje (fora do login e do véu das janelas); 0 regra que reprove NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: Em eslint.config.js: 1) antes do export, criar const restricoesVisuais = [], lista única que E145 e E146 vão ampliar (o ESLint não soma duas configurações da mesma regra: a última substitui a anterior). 2) Pôr nela dois itens { selector, message }. O selector é :matches(Literal[value=/RE/], TemplateElement[value.raw=/RE/]):not([value=/fixed inset-0/]), com RE = nome de utilitário seguido de white, black ou uma das 22 famílias do Tailwind com número (slate a rose, 2 ou 3 dígitos), e, no segundo item, RE = colchete seguido de # e 3 a 8 dígitos hexadecimais. Mensagem: "Padrão visual: use as cores do sistema (primary, success, warning, destructive, info, muted, border)". 3) Criar um bloco novo no fim da configuração: files src/**/*.{ts,tsx}; ignores src/pages/auth/**, **/__tests__/**, **/*.test.* e src/tests/**; rules "no-restricted-syntax": ["error", ...restricoesVisuais]. O véu das janelas (fixed inset-0) é a única exceção por texto. 4) Se sobrar ocorrência, trocar pela cor do sistema; não usar eslint-disable. 5) Criar src/tests/regras/padraoVisualLint.test.ts, que passa trechos pelo ESLint com a configuração do projeto: bg-emerald-500, text-white e bg-[#05020a] reprovam; bg-primary e "fixed inset-0 bg-black/80" passam.
- Arquivos: eslint.config.js, `src/tests/regras/padraoVisualLint.test.ts`
- Aceite: `npx eslint src --quiet | grep -c 'Padrão visual'` → 0 (com a regra ligada no código de hoje seriam 2.623). `npx vitest run src/tests/regras/padraoVisualLint.test.ts` passa.
- Impacto: M · Esforço: P · Risco: B
- Depende de: E041, E042, E043, E044, E045
- Status: [ ]

### E145 — Reprovar letra, canto, sombra, camada e duração fora do padrão

- Onda: 10 Blindagem
- Tipo: Padronização
- Problema: Sem regra, letra de 9 px, peso 900, canto de 40 px e sombra própria voltam na próxima tela.
- Usuário percebe: Textos continuam legíveis e cartões e janelas novos nascem com o mesmo acabamento.
- Evidência: `eslint.config.js:24`, `src/pages/pedidos/Pedidos.tsx:451`, `src/components/ui/card.tsx:6`, `src/components/ui/dialog.tsx:22`. 6.423 trechos fora do padrão hoje: tamanho 3.934, caixa 951, peso 763, canto 333, movimento 241, sombra 189, camada 12 NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: Em eslint.config.js, acrescentar 7 itens à lista restricoesVisuais (criada em E144), com o mesmo formato de selector em Literal e TemplateElement. Cada expressão começa no início do texto, espaço ou dois-pontos, para pegar também md: e hover:. 1) Tamanho: text- com [..px], [..rem] ou xs, sm, base, lg, xl, 2xl a 9xl → "use text-caption, text-body, text-body-lg, text-card-title, text-section, text-page-title, text-metric". 2) Peso: font-black, font-extrabold → "use font-semibold ou font-bold". 3) Caixa: uppercase, tracking-wide, wider, widest, tight, tighter e tracking-[ → "sem caixa alta e sem espaço entre letras". 4) Canto: rounded (e lados) -2xl, -3xl, -sm e -[, menos [inherit] → "use rounded-md, lg, xl ou full". 5) Sombra: shadow-xl, 2xl, inner, glow e [ → "use shadow-sm, md ou lg". 6) Camada: z-[ → "use z-sticky, z-header, z-sidebar, z-overlay, z-toast, z-tooltip ou z-skip". 7) Movimento: duration-300, 500, 700, 1000 e transition-all → "use duration-150, 200 ou 250 e transition-colors". Toda mensagem começa com "Padrão visual:". Nível error, sem exceção por pasta além das de E144. Em src/tests/regras/padraoVisualLint.test.ts, um caso que reprova e um que passa por item (text-[10px]/text-caption, rounded-[2rem]/rounded-lg e assim por diante).
- Arquivos: eslint.config.js, `src/tests/regras/padraoVisualLint.test.ts`
- Aceite: `npx eslint src --quiet | grep -c 'Padrão visual'` → 0 (com a regra ligada no código de hoje seriam 6.423). `npx vitest run src/tests/regras/padraoVisualLint.test.ts` passa com os 14 casos novos.
- Impacto: M · Esforço: P · Risco: B
- Depende de: E046, E047, E048, E049, E051, E052, E053, E054, E144
- Status: [ ]

### E146 — Reprovar seletor, tabela, título e aviso montados à mão

- Onda: 10 Blindagem
- Tipo: Padronização
- Problema: Sem regra, cada tela nova volta a montar o próprio seletor, a própria tabela e o próprio aviso.
- Usuário percebe: Seletores, tabelas, títulos e avisos se comportam igual em todas as telas novas.
- Evidência: `eslint.config.js:24`, `src/pages/estoque/GestaoEstoque.tsx:327`, `src/pages/admin/HealthDashboard.tsx:521`, `src/pages/licitacoes/Licitacoes.tsx:237`, `src/components/compras/FornecedorModal.tsx:10`, `src/pages/pedidos/Pedidos.tsx:294`. hoje: 7 seletores, 18 tabelas, 4 caixas ou datas nativas, 57 títulos sem o estilo de título de página e 23 arquivos com aviso direto NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: Em eslint.config.js: 1) acrescentar 4 itens à lista restricoesVisuais (criada em E144): JSXOpeningElement[name.name="select"] → "use Select"; JSXOpeningElement[name.name="table"] → "use Table"; JSXOpeningElement[name.name="input"] com type checkbox ou date → "use Checkbox ou Input"; JSXOpeningElement[name.name="h1"]:not(:has(Literal[value=/text-page-title/])) → "título de página usa PageHeader ou text-page-title". Mensagens começam com "Padrão visual:". 2) No fim, criar um bloco para src/components/ui/**, src/pages/legal/** e src/pages/NotFound.tsx que repete "no-restricted-syntax" com a lista sem esses 4 itens (restricoesVisuais.filter), porque ali eles são a própria base ou páginas de texto. 3) No bloco de E144, "no-restricted-imports": ["error", { paths: ["sonner", "@/hooks/use-toast"] com a mensagem "Padrão visual: use toast de @/lib/feedbackToast" }] e um bloco que desliga essa regra em src/components/ui/sonner.tsx e src/lib/feedbackToast.ts. 4) "no-restricted-properties": ["warn", { property: "toFixed", message: "Para mostrar na tela use formatPercent ou formatNumber" }], só aviso, porque em cálculo é permitido. 5) Título que ainda reprovar recebe text-page-title no lugar do tamanho próprio. 6) Casos novos em src/tests/regras/padraoVisualLint.test.ts. Botão nativo não entra: cartão e linha clicável continuam <button>.
- Arquivos: eslint.config.js, `src/tests/regras/padraoVisualLint.test.ts`, telas de src/pages com <h1 sem text-page-title
- Aceite: `npx eslint src --quiet | grep -c 'Padrão visual'` → 0 (com a regra ligada no código de hoje seriam 109). `npx vitest run src/tests/regras/padraoVisualLint.test.ts` passa: <select>, <table> e import de sonner reprovam; <Select> passa.
- Impacto: M · Esforço: M · Risco: B
- Depende de: E054, E064, E066, E069, E078, E126, E144
- Status: [ ]

### E147 — Criar uma página de referência com todos os componentes do padrão visual

- Onda: 10 Blindagem
- Tipo: Padronização
- Problema: Não há um lugar único que mostre como cada cor, texto e componente deve ficar.
- Usuário percebe: Quem faz a próxima tela copia do lugar certo. A página existe só no ambiente de desenvolvimento e não aparece para quem usa o sistema.
- Evidência: `src/routes/AppRoutes.tsx:190`, `src/routes/AppRoutes.tsx:198`, `src/pages/admin/DeveloperDocs.tsx:299`. 0 página de referência; 2 páginas internas já usam o caminho /__dev NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Criar src/pages/dev/DesignSystem.tsx, com carregamento sob demanda, e a rota /__dev/design-system em src/routes/AppRoutes.tsx, dentro de import.meta.env.DEV, igual à de /__dev/visual-comparador (linha 198). 2) A página tem um PageHeader, um botão que alterna o tema claro e escuro e 17 blocos, cada um uma <section> com data-bloco e h2 em text-section: cores (amostra, nome e contraste calculado sobre o fundo), textos (os 8 papéis), espaços, cantos, sombras, botões (toda variante e tamanho, desligado e carregando), campos (normal, com erro, desligado), tabela, selo, indicador, janela, abas, vazio, erro, carregando, paginação e filtros. 3) Cada exemplo usa o componente real de src/components/ui (button, input, select, checkbox, table, badge, indicador, dialog, tabs, estado-erro, paginacao, barra-filtros, o estado vazio e os esqueletos), com dado fixo escrito na página e sem consulta ao banco. Embaixo de cada exemplo, o nome da classe ou do componente em text-caption text-muted-foreground. 4) Nenhum estilo próprio na página: se algo ficar feio, corrigir é tarefa do componente. 5) Largura max-w-[1200px], blocos em uma coluna no celular.
- Arquivos: `src/pages/dev/DesignSystem.tsx`, `src/routes/AppRoutes.tsx`
- Aceite: `grep -c '/__dev/design-system' src/routes/AppRoutes.tsx` → 1 (hoje 0). No servidor de desenvolvimento, em 375, 1366 e 1920 px, a página mostra 17 elementos com data-bloco, sem rolagem lateral, nos dois temas. Nenhum pedido de rede ao banco vem dos blocos.
- Impacto: M · Esforço: M · Risco: B
- Depende de: E058, E063, E065, E067, E071, E072, E073, E074, E075, E076, E077, E107
- Status: [ ]

### E148 — Medir o padrão visual a cada mudança e impedir que piore

- Onda: 10 Blindagem
- Tipo: Padronização
- Problema: Ninguém vê quantos valores fora do padrão existem, nem se o número subiu.
- Usuário percebe: O avanço do refinamento vira um número que dá para acompanhar, e mudança que piora é barrada.
- Evidência: `package.json:43`, `.github/workflows/guards.yml:86`, `scripts/ci/contagens-repo.mjs:1`. hoje, ocorrências fora do padrão: cor 3.568, texto 4.006, caixa e espaço entre letras 1.692, peso 763, canto 345, movimento 324, sombra 215, hexadecimal 45, camada 12 NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Criar scripts/ci/medir-padrao-visual.mjs, só com módulos do Node, no estilo de contagens-repo.mjs: exportar medir(raiz), que lê .tsx, .ts e .css de src (fora src/vendor, __tests__, *.test.* e types.ts) e devolve o total de ocorrências por família: cor, hexadecimal, texto, peso, caixa, canto, sombra, camada e movimento. As expressões ficam numa constante exportada e são as mesmas de E144 e E145; aqui valem também para .css, que o ESLint não lê. 2) Sem argumento, imprime a tabela; --check compara com docs/qa/baseline-padrao-visual.json e sai com 1 se alguma família subir, dizendo qual e em que arquivos; --gravar regrava o arquivo e só aceita número igual ou menor. 3) Gerar o arquivo com o código do momento da etapa. 4) Criar scripts/ci/medir-padrao-visual.unit.mjs com três testes: conta certo numa pasta temporária, --check reprova quando sobe, e o repositório atual passa contra o arquivo gravado. Este último é o que faz a verificação rodar sozinha: guards.yml:86 já executa scripts/ci/*.unit.mjs, sem mexer em workflow. 5) Em package.json, scripts "padrao-visual": "node scripts/ci/medir-padrao-visual.mjs" e, no fim de "guards", && node scripts/ci/medir-padrao-visual.mjs --check. 6) Citar o comando em scripts/ci/README.md.
- Arquivos: `scripts/ci/medir-padrao-visual.mjs`, `scripts/ci/medir-padrao-visual.unit.mjs`, `docs/qa/baseline-padrao-visual.json`, package.json, `scripts/ci/README.md`
- Aceite: `node scripts/ci/medir-padrao-visual.mjs --check; echo $?` → 0. Acrescentar text-[9px] num arquivo de src faz o mesmo comando terminar com 1 e citar o arquivo. `node --test scripts/ci/medir-padrao-visual.unit.mjs` e `node scripts/ci/check-test-inventory.mjs` passam.
- Impacto: M · Esforço: M · Risco: B
- Depende de: E038, E144, E145
- Status: [ ]

### E149 — Conferir automaticamente se as 12 telas principais cabem em 3 larguras

- Onda: 10 Blindagem
- Tipo: Padronização
- Problema: Texto estourado e botão fora da tela só são vistos quando alguém reclama, porque o layout esconde o que passa da borda.
- Usuário percebe: Botão cortado ou texto para fora é pego antes de chegar em quem usa.
- Evidência: `src/features/layout/components/MainLayout.tsx:103`, `playwright.config.ts:10`, `tests-e2e/critical-flows.spec.ts:34`. 0 verificação de largura nos 7 arquivos de teste de tela; 56 de 56 telas medidas passavam da borda direita em 1366 px NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: Criar tests-e2e/quebras-visuais.spec.ts. 1) Nada vai à produção: page.route("**/*") deixa passar só localhost:8080; o que for para outro endereço é respondido no teste (REST do banco com lista fixa por tabela, funções RPC, /auth/v1/user) ou abortado. O teste falha se algum pedido externo escapar. 2) Sessão falsa: page.addInitScript grava em localStorage a chave sb-<ref>-auth-token com usuário fictício e validade futura; <ref> é o primeiro trecho do endereço em process.env.VITE_SUPABASE_URL (o leitor de sessão aceita texto simples). Responder profiles, user_roles (admin), current_tenant_id, user_tenants e active_sessions. 3) Telas: /compras, /solicitacoes, /cotacao, /cotacao/<id fictício>, /gerar-ordem, /pedidos, /acompanhamento, /recebimento, /aprovacoes, /pagamentos, /fornecedores e /documentos-fiscais, com 20 registros e nomes compridos. 4) Em 375×812, 1366×768 e 1920×1080: nenhum elemento visível com texto ou ação passa de innerWidth + 1, ignorando quem está dentro de área com rolagem horizontal própria e enfeite com aria-hidden; o h1 mede no máximo 24 px. Medir com getBoundingClientRect, porque a rolagem da página está escondida. 5) Em 1366×768, a 1ª linha da tabela de /pedidos, /pagamentos, /fornecedores e /documentos-fiscais termina antes de 768 px.
- Arquivos: `tests-e2e/quebras-visuais.spec.ts`
- Aceite: `VITE_SUPABASE_URL=https://teste.supabase.co VITE_SUPABASE_PUBLISHABLE_KEY=chave VITE_SUPABASE_PROJECT_ID=teste npx playwright test tests-e2e/quebras-visuais.spec.ts --project=chromium` → 40 verificações passam (36 de largura e 4 de primeira linha), sem outro servidor aberto na porta 8080.
- Impacto: M · Esforço: M · Risco: B
- Depende de: E003, E054, E065, E069
- Status: [ ]

### E150 — Testar nome, rótulo, título de janela e teclado a cada mudança

- Onda: 10 Blindagem
- Tipo: Padronização
- Problema: Botão sem nome e campo sem rótulo passam pela verificação atual, e três janelas abrem sem título para o leitor de tela.
- Usuário percebe: O que foi corrigido para leitor de tela e teclado não se perde nas próximas telas.
- Evidência: `eslint.config.js:30`, `src/components/ui/command.tsx:29`, `src/features/layout/components/SupplierChat.tsx:271`, `src/pages/acompanhamento/Acompanhamento.tsx:591`. 94 botões, 115 campos e 22 elementos clicáveis passaram pela regra atual; 3 de 110 janelas e gavetas sem título NÃO VERIFICADO VISUALMENTE (lido no código).
- Mudança: 1) Dar título às três janelas: em src/components/ui/command.tsx:29, primeira linha do DialogContent, <DialogTitle className="sr-only">Buscar páginas e ações</DialogTitle>; em src/features/layout/components/SupplierChat.tsx:271 trocar o h2 "Chat Fornecedores" por DialogTitle com as mesmas classes; em src/pages/acompanhamento/Acompanhamento.tsx o título do pedido já virou DialogTitle em E090: só conferir. 2) Criar src/components/ui/__tests__/acessibilidade.test.ts: com o pacote typescript, já instalado, ler cada .tsx de src (fora src/vendor e testes) como árvore de código e reprovar, com arquivo e linha: a) Button ou button cujo conteúdo é só ícone, sem aria-label, aria-labelledby ou texto sr-only (title sozinho não vale); b) Input, Textarea, SelectTrigger, Checkbox, Switch, Slider, InputOTP e nativos sem aria-label, sem Label em volta e sem id citado por htmlFor no mesmo arquivo; c) DialogContent, AlertDialogContent e SheetContent sem o título correspondente dentro ou num componente filho do mesmo arquivo; d) onClick em div, span, tr, li, Card, TableRow, Badge ou motion sem onKeyDown, menos fundo que fecha janela e função que só chama stopPropagation. Elemento que repassa props ({...props}) é ignorado. 3) Sem lista de exceções. 4) Cada regra tem um trecho de exemplo que reprova e um que passa, no próprio teste.
- Arquivos: `src/components/ui/__tests__/acessibilidade.test.ts`, `src/components/ui/command.tsx`, `src/features/layout/components/SupplierChat.tsx`, `src/pages/acompanhamento/Acompanhamento.tsx`
- Aceite: `npx vitest run src/components/ui/__tests__/acessibilidade.test.ts` passa com 0 exceções; retirar um aria-label de src/pages/pedidos/Pedidos.tsx faz o teste reprovar com arquivo e linha.
- Impacto: M · Esforço: M · Risco: B
- Depende de: E090, E121, E122, E123
- Status: [ ]

---

## Backlog além das 150

Achados reais, de menor impacto ou em tela menos usada. Só o título.

- Apagar as classes de CSS próprias que ninguém usa
- Usar letra de máquina só em código, hash e chave
- Passar os gráficos para um só contêiner e uma só dica
- Apagar componentes visuais que ninguém usa
- Unificar as quatro linhas do tempo
- Corrigir a ordem dos títulos dentro das telas
- Trocar rótulos vagos de botão por verbo e objeto
- Ajustar a proporção da tela de Tarefas ao resto do sistema
- Acertar hierarquia e alvos de toque da tela de login
- Alinhar a tela de nova senha ao login e ao tema
- Dizer em palavras simples que a página não existe e dar o caminho de volta
- Reduzir o convite de instalação e lembrar de quem disse não
- Acertar o painel do sino para caber no celular e não abrir vazio e alto
- Juntar os três avisos de falta de conexão em um
- Alinhar os grupos e as colunas das Cotações comerciais
- Ocupar o espaço vazio da Negociação IA e tirar o enfeite
- Parar de dizer que moveu antes de gravar no quadro de Solicitações
- Dizer por que não dá para gerar a estratégia na Negociação IA
- Manter o campo de busca quando a cotação não acha nada
- Arrumar no celular a lista e os botões de comparação da cotação
- Quebrar o cabeçalho do Kanban no celular
- Mostrar inteiro o botão da Negociação IA no celular
- Afinar o peso visual da tela de gerar ordem
- Ajustar largura e densidade da lista de recebimento
- Dar proporção de lista à tela de devoluções
- Ajustar o formulário de nova devolução
- Dar proporção de lista à recompra
- Trocar o falso carregamento do histórico por um aviso honesto
- Não cortar o botão de gerar mensagem no celular
- Mostrar status e valor da devolução no celular
- Pôr aceitar e descartar ao alcance no celular
- Ajustar alerta e cartão de clima do painel para o celular
- Quebrar cabeçalho e filtros do painel executivo no celular
- Ajustar botões, abas e indicadores de pagamentos no celular
- Mostrar por que a nota ficou divergente ou foi rejeitada
- Mostrar notas fiscais em cartões no celular
- Reduzir os gráficos e adensar a lista de orçamentos
- Traduzir as decisões e completar as linhas nas abas Histórico e Métricas
- Adensar a tabela de centros de custo e alinhar os valores
- Mostrar centros de custo em cartões no celular
- Dar nome claro e densidade à tela de desempenho de fornecedores
- Compactar mapa de risco, ranking e alertas
- Mostrar o nome das abas e caber os números no celular
- Paginar a qualificação e deixar cada fornecedor em uma faixa curta
- Mostrar o nome do fornecedor inteiro na qualificação no celular
- Compactar a tabela de conformidade e soltar o valor das multas do ícone
- Caber botões e valor dos contratos no celular
- Alinhar o formulário e as abas do contrato
- Encurtar o topo do catálogo no celular
- Caber o topo e as abas do SPOT no celular
- Destacar a busca no catálogo XBZ e separar disponível de indisponível
- Trazer o botão Credenciais de volta para a tela no celular
- Encurtar a escolha de fornecedor e esclarecer a aba sem lista
- Caber o painel do fornecedor no celular
- Compactar a lista de eventos de Sourcing
- Alinhar o formulário de novo evento e prender os botões ao cartão
- Pôr a melhor oferta e a próxima ação no topo do evento de Sourcing
- Equilibrar indicadores, gráfico e lances da sala de leilão
- Aumentar as linhas visíveis e o espaço do título em Licitações
- Dar título à tela de negociações e encurtar a faixa de indicadores
- Dar um só peso aos números do desempenho do comprador
- Avisar quando o evento não tem critérios nem lotes
- Avisar o que falta em cada passo do novo evento
- Encaixar critérios e botões do novo evento no celular
- Encaixar lista, detalhe e sala de Sourcing no celular
- Mostrar status e ações das licitações no celular
- Mostrar mais pessoas por tela em Usuários e papéis
- Pôr as cotações antes do cadastro de moedas
- Dar mais espaço às conexões e menos às explicações no ERP
- Reduzir a altura da linha de catálogo PunchOut
- Alinhar os filtros e tirar a rolagem dupla do histórico SCIM
- Compactar o topo do funil de compras e falar português
- Tirar o vermelho de "Nenhuma rejeição" e compactar o painel fiscal
- Compactar o topo de fluxos de aprovação e trocar nomes técnicos
- Subir a lista de consultas lentas e apagar o botão de teste
- Mostrar os pacotes antes do manual em Saúde das dependências
- Trazer os alertas que pedem ação para o topo da saúde do banco
- Usar o tipo do alerta como título e acertar os textos
- Limpar o cabeçalho e os textos do login corporativo
- Deixar um título só na documentação técnica
- Traduzir a migração de arquivos e formatar os números
- Pôr os totais antes da lista de bloqueios em Limite de requisições
- Tirar o e-mail do título e mostrar o nome no perfil
- Quebrar a linha de "Recentes do mesmo tipo" no celular
- Empilhar os botões da migração de arquivos no celular

## Propostas além do refinamento

Mudam estrutura, fluxo ou função. Precisam de decisão do dono; não fazem parte das 150.

- Unir o Kanban ao quadro de Solicitações
- Página de detalhe da solicitação
- Visão própria para o Planning Console
- Tabela de comparação lado a lado no lugar dos cartões do ranking
- Botão "Gerar pedido" depois de escolher o fornecedor
- Juntar a Negociação por IA à tela da cotação
- Pôr as cotações comerciais no menu
- Unir as duas linhas do tempo do detalhe do pedido
- "Recebi tudo" para o pedido inteiro
- Aceitar recompra já abrindo a solicitação preenchida
- Histórico real de alterações do pedido
- Cartão inteiro clicável no Acompanhamento
- Menu de status só com os próximos passos permitidos
- Lista antes dos gráficos em Pagamentos
- Ação em lote para os pagamentos marcados, ou retirar as caixas
- Orçamentos em tabela, com busca, ano e filtro
- Alerta crítico do painel levando à lista já filtrada
- Menos informação repetida entre os blocos do painel de compras
- Retirar do painel executivo o clima repetido e o cartão de texto fixo
- Justificativa e itens na janela de decisão
- Unir as duas buscas do cabeçalho em uma janela só
- Itens favoritos fixados no menu lateral
- Tirar Aprovações do fim do menu
- Chat de fornecedores em tela própria
- Levar as correções de Tarefas ao repositório de origem
- Ficha única do fornecedor: desempenho, qualificação e conformidade
- Tela de detalhe do fornecedor
- Um catálogo só, com SPOT e XBZ como filtro
- Uma lista só de pedidos SPOT
- Aba "A vencer" em Contratos, aberta por padrão
- Separar o portal externo do fornecedor da consulta interna
- Unir Sourcing e Licitações em um só fluxo
- Painéis técnicos da Auditoria em tela própria
- Unir a aba Console à aba Sourcing do histórico
- Unir os relatórios de Negociações e de Desempenho do Comprador
- Tirar das telas o que não tem dado
- Página única "Saúde do sistema"
- Separar "Minha conta" de "Segurança da empresa"
- Índice navegável na documentação técnica
- Exportar o histórico SCIM
