# scripts/migracao

Scripts de apoio à migração do catálogo (Promo Supply V2 → Promo Gifts V4 / PIM),
parte do plano "Promo Supply só compras, catálogo no Promo Gifts".

## reconcilia-produtos-pim.mjs

PR 4.1 do plano. Para cada linha de `produtos` (Promo Supply V2), procura o
produto correspondente no PIM (`doufsxqlfjyuvxuezpln`) nesta ordem de critério:

1. `codigo` (SKU do Promo Supply) → `products.sku` do PIM
2. `supplier_sku` (via `produto_fornecedores.codigo_no_fornecedor`) → `product_variants.supplier_sku`
3. nome normalizado → `products.name` normalizado (match "provável", não exato)

**Script somente leitura.** Não escreve em nenhum banco, local ou remoto.

### Uso

```bash
node scripts/migracao/reconcilia-produtos-pim.mjs [--out <dir>] [--json] [--help]
```

- `--out <dir>`: diretório de saída do CSV (padrão `docs/migracao`)
- `--json`: imprime o resultado (caminho do CSV + relatório por fornecedor) em JSON no stdout
- `--help`: mostra o uso e sai

### Variáveis de ambiente obrigatórias

| Variável | Projeto | Uso |
|---|---|---|
| `SUPABASE_URL` | Promo Supply V2 (`lmypcdfsrgfftzhxawao`) | ler `produtos`, `produto_fornecedores` |
| `SUPABASE_SERVICE_ROLE_KEY` | idem | service role, bypassa RLS |
| `PROMO_GIFTS_SUPABASE_URL` | PIM (`doufsxqlfjyuvxuezpln`) | ler `products`, `product_variants`, `suppliers` |
| `PROMO_GIFTS_SUPABASE_SECRET_KEY` | idem | service role |

As quatro já existem como secret no GitHub Actions deste repo.

### Saída

- CSV em `<out>/reconcilia-produtos-pim-<timestamp>.csv` com colunas
  `produto_id,codigo,nome,fornecedor_codigo,status,pim_product_id,pim_variant_id,criterio`,
  onde `status` é `match_exato`, `match_provavel` ou `sem_match`.
- Relatório de cobertura por fornecedor no stdout (ou no JSON, se `--json`).

### Resultado da primeira execução real (2026-12-07)

Executado contra produção. Números medidos, não estimados:

| Medida | Valor |
|---|---|
| `produtos` no Supply | 12 |
| Tenants | 1 |
| `produto_fornecedores` | 0 linhas |
| `match_exato` | **0** |
| `match_provavel` | 1 (`COP-001` — nome ambíguo) |
| `sem_match` | 11 |

**Não há catálogo real a migrar.** Os 12 produtos são de demonstração
(`CAN-001`, `MOCH-002`, `TI-001 "Notebook Dell Latitude 5440"`…), num único
tenant. Como `produto_fornecedores` está vazio, os critérios 1 e 2 não têm
entrada: só resta o nome normalizado, que dá ambíguo.

Consequência para o plano:

- A **PR 4.2** (backfill de `pim_product_id`) não tem o que fazer nesta base —
  um backfill aqui só espalharia o match ambíguo de `COP-001`.
- A cobertura alta prevista só aparece depois que o Supply receber o catálogo
  real (via vendas do Champions → Finance → Supply), que é quando este script
  deve ser rodado de novo.

### Resultado esperado para fornecedores de catálogo (XBZ, SPOT); baixa para itens de
serviço ou consumo interno, que não são catálogo e permanecem como texto livre
no documento de compra — isso é esperado, não é falha do script.
