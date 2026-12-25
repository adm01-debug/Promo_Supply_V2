# Prova de ausência: o Supply não depende do Bitrix24

Data: 25/12/2026. Complementa `RELATORIO_SUBSTITUICAO_BITRIX_2026-12-23.md`, que
documenta *o que foi substituído*. Este arquivo prova o **estado final**: não
sobrou nenhuma dependência ativa.

## Como foi medido

```bash
grep -rin 'bitrix' src/ supabase/ scripts/ .github/ \
  --include='*.ts' --include='*.tsx' --include='*.yml' --include='*.mjs' \
  | grep -viE '^\S+:[0-9]+: *(\*|//|/\*)'       # remove comentários
  | grep -viE 'bitrix24\.|bitrix\.com'          # remove menções a URL
```

## Resultado: 7 arquivos mencionam "Bitrix", nenhum integra

| arquivo | o que é | integra? |
|---|---|---|
| `src/pages/cotacao/CotacoesComerciais.tsx:69` | comentário: "…do Bitrix" | não |
| `src/pages/cotacao/cotacaoComercial.ts:2,6` | comentário: "No Bitrix eram duas SPAs" | não |
| `src/pages/cotacao/transmissaoFornecedor.ts:4` | comentário: "O Bitrix mandava a cotação por WhatsApp" | não |
| `src/pages/qualificacao/homologacao.ts:4` | comentário: "O plano Bitrix->Supply pede…" | não |
| `supabase/functions/process-outbox/index.ts:33` | tipo `target: string; // 'bitrix' \| 'inter' \| …` | não — é comentário numa união aberta |
| `supabase/functions/process-outbox/destino_test.ts:111,115` | fixture `https://bitrix.test/hook` | não — host `.test`, nunca resolve |
| `supabase/functions/_shared/promo-tarefas/contratos.gerado.ts` | descrição de schema do Singu citando `bitrix_contact_id` | não — campo de outro sistema |

### Nenhuma chamada de API

- `grep` por `bitrix24.`, `/rest/` com domínio do Bitrix, `BITRIX_URL`, `BITRIX_TOKEN`,
  `BITRIX_WEBHOOK`, `BITRIX_KEY`: **zero ocorrências** em `src/`, `supabase/`, `scripts/` e `.github/`.
- `grep` por `BITRIX` em manifests, `.env*`, `supabase/config.toml` e workflows: **zero**.

### Nenhuma variável de ambiente

Não existe no repositório nenhuma env var com `BITRIX` no nome. Nada a remover do
Supabase nem dos secrets do GitHub Actions.

## O que substituiu o Bitrix

| função que era do Bitrix | substituto no Supply | onde |
|---|---|---|
| 2 SPAs de cotação (2018, 2034) | módulo de cotação comercial | `src/pages/cotacao/` |
| envio de cotação por WhatsApp (n8n N2-129) | transmissão direta ao fornecedor | `src/pages/cotacao/transmissaoFornecedor.ts` |
| homologação de fornecedor como tarefa | checklist com banco e gatilhos | `20261231160000_rb020_homologacao_checklist.sql` |
| automações e workflows | barramento `promo-eventos` | `supabase/functions/eventos-despachante` |

O barramento entrega em 4 destinos (`estoki`, `finance`, `loggi`, `singu`), com
HMAC-SHA256 por destino. A prova de execução real está na seção 11 do relatório
de 23/12: os 4 eventos `kit.rota.teste` chegaram `entregue` na primeira tentativa.

## O que sobrou de Bitrix e por quê fica

**1. Comentários históricos.** Explicam de onde a funcionalidade veio. Apagar não
traz benefício e perde o rastro para quem for investigar depois.

**2. `target: string` no `process-outbox`.** É uma união aberta com `'bitrix'`
apenas como exemplo no comentário. O despachante lê o destino da tabela
`eventos_destino`; `'bitrix'` não é usado por nenhuma linha em produção.

**3. Fixture `https://bitrix.test/hook`.** Domínio `.test`, reservado por RFC 2606
para testes. Nunca resolve, nunca sai da máquina.

**4. `bitrix_contact_id` / `importacao_bitrix`.** São campos do **Singu**, não do
Supply, e aparecem em descrição de contrato de evento. Quem decide o destino deles
é o chat do Singu. O Supply só transporta o evento.

## Regra que fica valendo

Nenhuma funcionalidade nova do Supply deve nascer dependendo do Bitrix24. O que
existe hoje é memória histórica, não dependência.