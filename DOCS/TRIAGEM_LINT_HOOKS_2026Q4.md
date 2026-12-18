# Triagem dos avisos de hooks do React Compiler (2026Q4)

Escopo: os 66 avisos `react-hooks/set-state-in-effect` e os 6 avisos
`react-hooks/exhaustive-deps` que apareceram no lint depois do bump para
`eslint-plugin-react-hooks@7` / `eslint@10` (#969). O `eslint.config.js` os deixa
em `warn` justamente porque nunca tinham sido olhados um por um.

**Conclusao da triagem: nenhum dos 66 e bug.** Sao o padrao idiomatico de
"inicializar estado derivado de prop/ambiente dentro de efeito", que o React
Compiler desaconselha por custo de render, nao por corretude. Os 6
`exhaustive-deps` tambem estao corretos ou sao deliberados. Nao ha justificativa
para refatorar 55 arquivos: o risco de regressao em telas que hoje funcionam e
maior que o ganho.

## Como reproduzir

```bash
npm ci
npx eslint . --format json -o /tmp/eslint.json   # exit 0, 957 avisos
```

Distribuicao dos avisos (medida em `main` @ e3f8deacc):

| Regra | Avisos |
| --- | --- |
| `@typescript-eslint/no-unused-vars` | 489 |
| `jsx-a11y/label-has-associated-control` | 171 |
| `@typescript-eslint/no-explicit-any` | 135 |
| `react-hooks/set-state-in-effect` | 66 |
| `jsx-a11y/control-has-associated-label` | 32 |
| `react-hooks/purity` | 24 |
| `react-hooks/preserve-manual-memoization` | 12 |
| `react-hooks/refs` | 12 |
| `react-hooks/exhaustive-deps` | 6 |

## Classificacao dos 66 `set-state-in-effect` (55 arquivos)

### 1. Inicializacao de formulario quando o modal/dialog abre

`setFormData/setForm/setCampos` copiando a entidade aberta, ou resetando para o
estado padrao quando `open` muda. Ex.: `ContractModal.tsx:138`,
`FornecedorModal.tsx:57,84`, `CategoryStrategyDialog.tsx:42`,
`SourcingPipelineDialogs.tsx:44,155`, `SolicitarPagamentoDialog.tsx:67`,
`NovaSolicitacaoModal.tsx:486`, `ConfirmClearFiltersDialog.tsx:35`,
`SSOConfig.tsx:65`, `MeuPerfil.tsx:35`, `GerarOrdem.tsx:240`,
`ContractPenaltiesTab.tsx:85`.

Correcao "de livro" seria remontar o formulario por `key` + estado inicial
derivado. Isso muda o ciclo de vida de 12 modais em uso. Iniciativa aceita, mas
nao como higiene: nao ha sintoma.

### 2. Busca inicial no mount (`fetch*()` ou `load()` em efeito)

`useContactNotes.ts:146`, `useDashboardFilters.ts:136`, `useTourPreferences.ts:74,213`,
`useWorkflowDLQ.ts:176`, `useApprovalWorkflow.ts:625`, `Auditoria.tsx:57`,
`CatalogoXbz.tsx:31`, `XbzCarrinhoTab.tsx:35`, `XbzPedidosTab.tsx:38`,
`XbzPortadorDialog.tsx:43`, `Contratos.tsx:90`, `ComplianceDashboard.tsx:58`,
`RecebimentoOffline.tsx:186,458`, `ReceivingChecklistCard.tsx:38`,
`Licitacoes.tsx:61`, `DependencyHealth.tsx:364`, `Cotacao.tsx:235`,
`XbzNetworkPanel.tsx:47`, `AdvancedSearch.tsx:157`, `useSupplierSlaConfig.ts:24`,
`useRealPushNotifications.ts:394`, `NovaSolicitacaoModal.tsx:204`,
`HistoricoCompras.tsx:129`, `DigitalSignature.tsx:169`, `ContractDetailsModal.tsx:121`.

Risco teorico aqui e **loop** (efeito -> setState -> efeito). Conferido um por um:
todas as funcoes chamadas sao `useCallback` (identidade estavel) ou nao entram na
lista de dependencias como objeto novo. `Cotacao.tsx:235` (`handleAiAnalyze`)
depende de `cotacoesAtivas` e escreve apenas `aiAnalysis`/`isAiAnalyzing`;
`RecebimentoOffline.tsx:458` se auto-extingue porque apos sincronizar nenhuma
entrada fica `!synced`. Nenhum loop.

### 3. Leitura de ambiente/plataforma no mount

`mounted` (hidratacao), `matchMedia`, `Notification.permission`, `localStorage`,
`window.history.state`, timers de barra de progresso. Ex.:
`CommandPalette.tsx:124`, `ThemeToggle.tsx:20`, `usePageTransition.ts:11`,
`use-mobile.tsx:14`, `useRealPushNotifications.ts:65`, `AdvancedSearch.tsx:60`,
`useFormDirty.ts:10`, `useNavigation.tsx:38`, `NavigationProgressBar.tsx:21`,
`useOfflineSync.ts:265`, `XbzNetworkPanelHarness.tsx:56`, `celebration.tsx:60`,
`enhanced-search.tsx:113`, `PasswordStrengthIndicator.tsx:89`,
`EliteImage.tsx:28`.

Todos leem valor que so existe no cliente. `setState` sincrono no mount e o
caminho correto; a alternativa (`useSyncExternalStore`) nao traz ganho aqui.

### 4. Reset de estado auxiliar quando filtro/pagina/aba muda

`Fornecedores.tsx:100`, `Pedidos.tsx:106`, `Solicitacoes.tsx:146`,
`Pagamentos.tsx:57`, `Acompanhamento.tsx:67`, `AdvancedSearch.tsx:91`,
`ReverseAuctionRoom.tsx:121`, `DigitalSignature.tsx:175`.

Reset de pagina/selecao e intencional e documentado no proprio codigo ("para nao
comparar contagens entre abas", "a fatia pedida ao banco nao existe mais depois do
recorte").

## Os 6 `react-hooks/exhaustive-deps`

| Local | Veredito |
| --- | --- |
| `hooks/useAccountFilters.ts:150` | **Falso positivo.** `filtersJson = JSON.stringify(filters)` esta nas deps; quando o conteudo muda a string muda e o efeito roda com o `filters` daquele render. Documentado no arquivo. |
| `hooks/useClearFiltersFlow.tsx:90,123,130` | Deliberado: `applySnapshot`, `runClear` e `requestClear` operam por `optsRef`/`scope`, identidade irrelevante. |
| `pages/dashboard/ComprasDashboard.tsx:315` | `useMemo` de paineis que le `compradores[id]` sem `compradores` nas deps. Nao e bug hoje (o objeto entra antes dos paineis montarem e o valor usado tambem esta em `urgentItems`), mas e uma bomba-relogio: quando o RPC `get_solicitacoes_compradores` responde depois, o painel nao re-renderiza com o comprador. **Corrigido**: `compradores` entrou nas deps. |
| `pages/pedidos/Pedidos.tsx:78` | `searchParams` e usado como "tick" para reprocessar o deep link quando a URL muda; o valor nao e lido porque o helper le `window.location`. Intencional. |

## O que NAO foi feito, de proposito

- Nao trocamos `warn` por `off`: as regras pegam regressao real de hooks quando
  alguem escreve setState em efeito com dependencia instavel.
- Nao refatoramos os 55 arquivos. Se algum dia houver sintoma (render duplo
  visivel, form abrindo com dado antigo), o caminho e remontar por `key` caso a
  caso, com medicao antes/depois.