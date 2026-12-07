# Órfãos de `src/hooks` e `src/lib` — classificação

Complementa `docs/qa/orfaos-classificacao.md` (que cobre `src/components`). A mesma
régua: um arquivo sem importador é trabalho de agente que parou no meio; a decisão
é ligar, ou registrar por escrito por que não se liga.

Medido em 2026-12-07 sobre a `main`.

## Hooks

| Arquivo | Situação | Decisão | Motivo |
|---|---|---|---|
| `useFlashHighlight.ts` | Ligado | **CONCLUIDO** (PR #945) | `ReverseAuctionRoom` mostra o melhor lance, que muda por Realtime; o destaque sinaliza o novo preço. Tailwind já tinha keyframes e utility. |
| `useNProgress.ts` | Ligado | Já estava | `App.tsx:15,22`. |
| `useUnsavedChangesWarning.ts` | Ligado | **CONCLUIDO** (PR #946) | `NovaSolicitacaoModal` passou a avisar fechar-aba/navegar fora com rascunho preenchido. |
| `useFormDataProtection.ts` | Órfão | **MANTER** — biblioteca | Depende de `useFormContext` (`react-hook-form`). Nenhum formulário do app usa RHF: todos são manuais com `useState`. |
| `useFormDirty.ts` | Órfão | **MANTER** — duplicado | Faz o mesmo `beforeunload` de `useUnsavedChangesWarning`, com um `popstate` a mais que não bloqueia navegação (o próprio comentário admite). Ligar criaria dois avisos concorrentes. |
| `useFormDirty` + `useUnsavedChangesWarning` juntos | — | Escolha feita | Ficou o que avisa na navegação real (PR #946). |

## Libs

| Arquivo | Situação | Decisão | Motivo |
|---|---|---|---|
| `secureStorage.ts` (90 linhas, AES-GCM) | Órfão | **MANTER** — sem problema para resolver | Nenhum dado sensível vai para `localStorage`: só preferências (`selectedEmpresaId`, `command-palette-recent`, `shortcut:clear-filters`) e o rascunho de solicitação. Criptografar não protege contra XSS na mesma origem (o próprio cabeçalho do arquivo diz isso) e a chave vive no `sessionStorage`, então não sobrevive ao fechar a aba — trocar o armazenamento hoje só perderia o rascunho. Se um dia entrar token/credencial no `localStorage`, este é o arquivo a usar. |
| `types/browser-extensions.d.ts` | Órfão por definição | Não é órfão | Declaração de tipos global; não tem importador por natureza. |

## Dependência sem uso

`react-hook-form` está em `package.json:112` e só é referenciado por
`src/components/ui/form.tsx` (órfão) e por `useFormDataProtection.ts` (órfão).
Não removida: mexer em dependência é decisão do dono e o pacote não pesa no bundle
(nada o importa em produção).