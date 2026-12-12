# Triagem: `react-hooks/set-state-in-effect` (66 avisos)

Data: 12/12/2026 · baseline: `main` em `44df7112` · comando: `npx eslint src`

O plugin do React Compiler acusa `setState` dentro de efeito. A regra olha o corpo do
`useEffect`, nao o momento real da chamada: `setState` dentro de `fetchX().then(...)` quando a
funcao e chamada no topo do efeito tambem entra na conta. Por isso o numero bruto (66) nao
significa 66 bugs.

## Veredito

**Nenhum defeito de comportamento foi encontrado.** Nao ha loop de render, nao ha dado velho em
tela: os casos sao padroes intencionais, que a regra trata como aviso. O aviso fica como `warn`
(nao quebra build nem CI); corrigir os 66 exigiria reescrever ~40 arquivos com risco de regressao
e zero efeito para o usuario.

As tres categorias medidas:

| Categoria | Qtd | O que e | Risco |
|---|---|---|---|
| Carregar dado (fetch no efeito) | ~38 | `useEffect` chama `fetchX()`/`load()` que faz `setDados`/`setCarregando` no retorno | nenhum — e o padrao de fetch do repo |
| Copiar props para estado de formulario | ~13 | modal/dialog copia o registro para `formData` ao abrir (`if (!open) return; setForm(...)`) | nenhum — o formulario precisa ser editavel local |
| Reset de filtro/paginacao ou flag de montagem | ~15 | `setPage(1)` quando muda filtro, `setMounted(true)`, `setIsMobile(...)` | nenhum |

## Casos que a regra acerta em teoria (e por que ficam como estao)

- `src/components/compras/ContractModal.tsx:160`, `src/components/compras/FornecedorModal.tsx:59`,
  `src/pages/admin/SourcingPipelineDialogs.tsx:44` e `:155`, `src/pages/perfil/MeuPerfil.tsx:35`:
  copiam o registro para o estado do formulario quando o modal abre. O caminho recomendado pelo
  React (derivar no render ou remontar com `key`) obrigaria a reescrever cada modal e mudaria o
  comportamento de "descartar edicao" — nao compensa.
- `src/pages/fornecedores/Fornecedores.tsx:100`, `src/pages/pagamentos/Pagamentos.tsx:57`,
  `src/pages/pedidos/Pedidos.tsx:106` e `:197`, `src/pages/solicitacoes/Solicitacoes.tsx:146`:
  resetam pagina/selecao quando muda busca, aba ou link direto. Funciona; a alternativa seria
  derivar a pagina do filtro, o que quebraria "voltar para a mesma pagina".
- `src/hooks/useFormDirty.ts:10`: sincroniza `shouldPrevent` com `isDirty`. E sincronizacao com
  um sistema externo (beforeunload), que e justamente o uso legitimo de efeito.

## Como reconferir

```bash
npx eslint src -f json -o /tmp/lint.json   # depois contar ruleId == react-hooks/set-state-in-effect
```

Se aparecer um caso novo em que o `setState` roda **incondicionalmente** e o estado entra na lista
de dependencias do mesmo efeito, aí sim e bug real (render em cascata) e deve ser corrigido.
