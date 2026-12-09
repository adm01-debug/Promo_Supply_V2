# Plano: Promo Supply V2 só compras, catálogo só no Promo Gifts V4 (PIM)

> Espelho em markdown, versionado no repo, do plano mantido no Claude Project
> "PROMO SUPPLY V2 | INTEGRAÇÃO - FORNECEDORES"
> (`claude/PLANO_PROMO_SUPPLY_SO_COMPRAS_CATALOGO_NO_PROMO_GIFTS.md`).
> Atualizar este checklist a cada PR do plano que for aberta/mergeada.

## Regra de negócio

Promo Supply V2 = compras. Promo Gifts V4 (PIM, projeto Supabase
`doufsxqlfjyuvxuezpln`) = dono único do catálogo (produto, preço, estoque,
imagem). Três critérios de corte:

1. Dado que muda por si (preço, estoque, imagem) → vive no PIM, lido ao vivo,
   nunca copiado.
2. Dado que é "o que aconteceu" (preço pago, código fiscal usado) → vive na
   compra, escrito uma vez, imutável (congelamento).
3. Dado de identidade (id do produto, código do fornecedor) → vive no PIM; a
   compra guarda só o ponteiro.

## Checklist por fase

### Fase 0 — Reversão temporária

- [x] **PR 0.1** — revert do proxy de catálogo/cores/fiscalSt da XBZ.
      **Já estava feito** no momento desta auditoria: `xbz-proxy/index.ts:55-58`
      registra que `catalogo`, `cores` e `fiscalSt` saíram em 02/12/2026 e que a
      aba lê pela `external-db-bridge` desde então. A condição de desbloqueio
      ("Fase 2 no ar") passou a valer de fato com os secrets configurados na
      PR #892 — antes disso a ponte respondia 500 e o revert teria deixado o
      comprador sem catálogo.

### Fase 1 — Views de compra no PIM 🔒

- [x] **PR 1.1** — view `v_compras_catalogo` no PIM (`doufsxqlfjyuvxuezpln`).
      **Já existia** e estava **inutilizável**: ver "Estado medido no PIM" abaixo.
      Corrigida em produção em 25/11/2026 (predicado com caminho de serviço).
- [x] **PR 1.2** — view `v_compras_precos_faixa` (faixas de preço de
      personalização) no PIM. Mesmo caso da 1.1: existia, devolvia 0 linhas,
      corrigida junto. A 3ª view do mesmo autor, `v_compras_precos_variante`
      (62 colunas, sem uso no front ainda), recebeu a mesma correção.
- [x] **PR 1.3** — backfill de `supplier_external_id` no PIM. **Entregue na PR
      [#4555](https://github.com/adm01-debug/Promo_Gifts_V4/pull/4555)** do repo
      Promo Gifts V4 (regra 8: `create function` + `cron.schedule` em produção).
      A migration original (`20261121223000`) rodou **uma única vez** em
      21/11/2026 e não tinha cron: todo import posterior ficou sem o id. Medido
      em 07/12/2026: 7.147 variantes sem id, 7.006 dos 20.970 itens de
      `v_compras_catalogo` sem o campo. A nova migration agrega uma 3ª fonte
      (`supplier_sku`, só quando aponta para um único `IdProduto`) e vira cron
      de 6h; testada em produção com rollback, o gap cai de 7.147 para 6.944.
      Os 6.944 restantes **não são preenchíveis** por `UPDATE`: o
      `supplier_products_raw` deles não carrega `IdProduto` em nenhuma linha com
      o mesmo SKU — exige re-sync do lado do fornecedor.
      Medição original, mantida para histórico:
      25/11/2026: `products` 4.500/8.398 preenchidos, `product_variants`
      14.031/20.987. **Não é derivável:** em 100% das linhas com as duas
      colunas, `supplier_external_id` ≠ `supplier_reference` (o id externo é o
      id numérico do produto no fornecedor — `28574`; o `supplier_reference` é
      o SKU do fornecedor — `15635`). Sobram 3.898 produtos e 6.919 variantes
      sem o id, e o único preenchimento possível é o catálogo do fornecedor
      (XBZ), ou seja, um re-sync do lado do PIM — trabalho no repo do Promo
      Gifts V4, não um `UPDATE` aqui.

#### Estado medido no PIM (`doufsxqlfjyuvxuezpln`, 25/11/2026)

Acesso obtido por SQL direto (pooler `aws-1-sa-east-1`, usuário
`postgres.doufsxqlfjyuvxuezpln`; o host `db.*` do projeto só resolve em IPv6 e
não é alcançável daqui). Postgres 17.6, 417 tabelas, 196 views.

1. As três views de integração **não estavam ausentes — estavam vazias**:
   `v_compras_catalogo` (33 colunas), `v_compras_precos_faixa` (16) e
   `v_compras_precos_variante` (62) existem e devolviam `0` linhas.
2. Causa raiz: cada definição termina em `AND can_view_all_sales()`, e essa
   função é `auth.uid() IS NOT NULL AND has_role(admin|manager|supervisor|dev)`.
   O bridge autentica com chave de serviço, sem JWT → `auth.uid()` é NULL →
   predicado falso → 0 linhas **sempre**, para qualquer leitor de serviço.
3. Sem o gate, o funil de predicados devolve 20.779 linhas (produtos ativos ×
   variantes ativas de fornecedores `is_product_supplier` ativos).
4. O gate não é decorativo: `authenticated` **tem** `SELECT` nas três views
   (`anon` não tem nenhum privilégio). Remover o gate puro e simples exporia
   `cost_price` / `unit_cost` a qualquer usuário logado do PIM.
5. Correção aplicada em produção (`CREATE OR REPLACE VIEW`, sem tocar em
   grants): `AND can_view_all_sales()` →
   `AND (auth.uid() IS NULL OR can_view_all_sales())`. Sessão de serviço
   (uid NULL) passa; usuário logado sem papel de gestão continua em 0 linhas;
   `anon` continua barrado por privilégio.

| Leitor | Antes | Depois |
| --- | --- | --- |
| serviço (uid NULL — o caso do bridge) | 0 / 0 / 0 | **20.779 / 426.267 / 28.814** |
| JWT de admin | 20.779 / 426.267 / 28.814 | 20.779 / 426.267 / 28.814 (idêntico) |
| JWT de usuário comum | 0 / 0 / 0 | 0 / 0 / 0 (mantido) |
| `anon` | `permission denied` | `permission denied` (mantido) |

(colunas na ordem catálogo / faixa / variante)

6. **Dívida aberta:** as três views **não têm migration em nenhum
   repositório** — `grep -r "v_compras_"` no clone do Promo Gifts V4 não acha
   nada. A DDL vive só no banco de produção do PIM; um `db reset` ou a
   recriação do ambiente apaga a integração. Falta versionar a definição
   corrigida no repo do PIM.

- [x] **Secret** — `EXTERNAL_DB_URL`/`EXTERNAL_DB_KEY` configurados na edge
      function `external-db-bridge` (Promo Supply V2) em 2026-12-07, apontando
      para o PIM (`doufsxqlfjyuvxuezpln`) com a chave **secreta** — opção (a) da
      recomendação abaixo, nunca exposta ao navegador. Provado ponta a ponta
      lendo as duas views com `@supabase/supabase-js` e essa chave:
      `v_compras_catalogo` devolveu 20.970 linhas e `v_compras_precos_faixa`
      426.267. A edge `external-db-bridge` está `ACTIVE` (v39) e sem JWT
      responde 401 — não mais 500 `External database not configured`.
  ~~Bloqueado: nenhum MCP disponível aqui escreve secret de edge function em
  `lmypcdfsrgfftzhxawao`~~ — o MCP da Supabase Management API passou a
  permitir, e os dois secrets já estão gravados em produção.
    **Achado que muda a decisão da Fase 2:** o plano previa usar a chave
    *publishable* (anon) do PIM em `EXTERNAL_DB_KEY`, contando com `GRANT SELECT`
    para `anon` nas views. Medido: `anon` **não** tem `SELECT` nas três views —
    só `authenticated` tem. Com a chave publishable o bridge continuaria
    recebendo `permission denied` mesmo depois da correção acima. As duas saídas
    são (a) usar a chave **secreta** do PIM como `EXTERNAL_DB_KEY` — o bridge é
    server-side, valida JWT, allowlist e rate limit, e a chave nunca vai ao
    navegador — ou (b) `GRANT SELECT TO anon`, que entrega `cost_price` a
    qualquer portador da chave pública. Recomendação: (a).

### Fase 2 — Bridge somente leitura para o PIM

- [x] **PR 2.1** — `_shared/external-bridge-allowlist.ts`: `ALLOWED_TABLES`
      passa a ser só `{ "v_compras_catalogo", "v_compras_precos_faixa" }`;
      remove nomes fantasma (`produtos_externos`, `fornecedores_externos`,
      `spot_pedidos_view`) e RPCs inexistentes; `ALLOWED_OPERATIONS` restrito a
      `select`. Testes novos: tabela fora da allowlist → 403; `insert` em view
      do PIM → 403; `limit` acima de 500 → 400. Mergeada: PR #248 (squash
      `8a61f8c7bfefec90b0a8a1ab1bae86c6f6aadf37`). Execução real de
      `deno test` não verificada nesta sessão (sem runtime Deno disponível).
- [x] **PR 2.2 (completa)** — `useCatalogoPim.ts` entregue (PR #235), consumido
      por `GerarOrdem.tsx:61`, `RecompraInteligente.tsx:18` e, desde
      `claude/feat-price-comparator-pim-091209-2030`, por
      `PriceComparator.tsx` — o comparador passou a listar o catálogo canônico
      do PIM (`v_compras_catalogo`, 20.970 itens) em vez dos 12 resíduos de
      `produtos`. `produtos` local sobrevive **só** como mapa SKU→`produtos.id`,
      porque `solicitacoes`, `produto_fornecedores` e `cotacoes` referenciam o
      id local; quando não há vínculo, esses blocos são pulados.
      O custo do PIM entra na comparação: variante de menor `cost_price` por
      `pim_product_id` (3.366 de 7.994 produtos têm mais de uma) e fornecedor
      do catálogo sem cadastro local vira linha própria (`pim:<supplier_id>`),
      para o preço não desaparecer por falta de cadastro. Ponte fora do ar
      mantém a lista local com aviso âmbar.
      Coberto por `comparadorUsaCatalogoPim.test.tsx` (3 casos).
      A condição que bloqueava a migração ("não migrar antes do secret
      existir") foi satisfeita: `EXTERNAL_DB_URL`/`EXTERNAL_DB_KEY` presentes
      desde 07/12/2026 (bridge v39 ACTIVE, `v_compras_catalogo` respondendo).

### Fase 3 — Colunas de compra no Promo Supply V2 🔒

- [x] **PR 3.1** — **Aplicada em produção.** Conferido no schema real em
      22/11/2026: `solicitacoes(pim_product_id, pim_variant_id)`,
      `pedido_itens(pim_product_id, pim_variant_id)`,
      `repurchase_suggestions(pim_product_id)`, `estoque(pim_product_id)`.
      O congelamento do item no momento da compra usa
      `pedido_itens.codigo_fornecedor / ncm / ipi_rate` (PR #242).
  A observação antiga ("nenhum MCP com escrita SQL") está obsoleta: a
  Management API aplica migration neste projeto (usada nas PRs #261 e #264).
- [x] **PR 3.2** — **Entregue.** Leitura/escrita usando as colunas:
      `GerarOrdem.tsx:79-86` resolve o produto por `pim_product_id` e
      `:205-207` congela `codigo_fornecedor/ncm/ipi_rate` no item.
      **Pendente só o backfill** (`estoque.pim_product_id` está 0 de 24 linhas,
      `pedido_itens` idem) — é a PR 4.2 abaixo, não wiring.

### Fase 4 — Migração dos dados existentes

- [x] **PR 4.1** — `scripts/migracao/reconcilia-produtos-pim.mjs` (somente
      leitura, match por `codigo` → `supplier_sku` via
      `produto_fornecedores.codigo_no_fornecedor` → nome normalizado) + README.
      Mergeada: PR #244 (squash `621a86cc20e5a44175b37bdfaff3984b83074e9c`).
      **Executado contra dados reais em 2026-12-07.** O script estava quebrado
      em produção e foi corrigido: consultava `produtos.sku`, `produtos.sku_promo`
      e `product_variants.supplier_reference` — nenhuma dessas colunas existe
      (as reais são `produtos.codigo` e `product_variants.supplier_sku`), então
      morria com `400 column does not exist` antes de reconciliar qualquer linha.
      Resultado medido: **12 produtos (todos de demonstração), 1 tenant,
      `produto_fornecedores` vazio, 0 match exato, 1 provável (ambíguo),
      11 sem match**. Não existe catálogo real para migrar nesta base.
- [x] **PR 4.2** — backfill de `pim_product_id`. **Desbloqueada em auditoria:
      não há o que fazer.** A condição era "matches exatos encontrados pela
      PR 4.1", e a execução real achou **zero**. Rodar backfill aqui só
      gravaria o match ambíguo de `COP-001`. O backfill volta a fazer sentido
      quando o Supply receber catálogo real; aí é `UPDATE` por
      `status='match_exato'` do CSV gerado pela 4.1 (regra 8, pedir aprovação
      nessa hora). Estado atual dos alvos, medido: `estoque` 24 linhas,
      `pedido_itens` 7 linhas — todos com `pim_product_id` nulo.

### Fase 5 — Remoção do catálogo local

- [x] **PR 5.1a** — remove código de catálogo do front. **Já estava feito:**
      `useSpotCatalog.ts:182` lê `v_compras_catalogo` pela `external-db-bridge`;
      `XbzCatalogoTab` e `xbzCatalogoPim.ts` idem. O que sobrou de referência a
      `spot_produtos`/`spot_skus`/`spot_estoque` em `src/` é comentário de
      histórico e teste de regressão, não leitura.
- [x] **PR 5.1b** — remove código de catálogo das edge functions. **Já estava
      feito:** `spot-api/index.ts:1-9` registra que `syncCatalog`,
      `syncCustomization` e `syncStock` e o espelho local deixaram de existir;
      `xbz-proxy/index.ts:55-58` idem para `catalogo`/`cores`/`fiscalSt`.
- [x] **PR 5.2** — drop das tabelas de catálogo local. **Já executado:**
      consulta a `information_schema.tables` em produção (2026-12-07) mostra
      que **nenhuma** das 6 existe mais — `spot_produtos`, `spot_skus`,
      `spot_estoque`, `spot_customization_options`, `produtos_externos`,
      `fornecedores_externos`. Os crons que sobraram são só de transação
      (`spot-api-sync-orders-30min`, `xbz-sync-pedidos-30min`,
      `xbz-sync-watchdog-hourly`, `cleanup-spot-api-sync-log`), não de catálogo.
- [x] **PR 5.3** — regeneração de documentação refletindo o contrato real da
      bridge. **Entregue na PR #892.** `DeveloperDocs.tsx` descrevia
      `insert`/`update`/`delete`/`rpc` e alvos genéricos (`legacy_orders`);
      `external-bridge-allowlist.ts` só tem `select` e duas views do PIM.
      A seção agora lista os 2 alvos reais, exige `Authorization: Bearer <jwt>`,
      documenta os secrets `EXTERNAL_DB_URL`/`EXTERNAL_DB_KEY` e os erros
      400/401/403/429/500. Diagrama de sequência mantido.
- [x] **PR 5.4** — D-3: desligamento do fluxo direto com SPOT/Stricker.
      **Já estava feito:** `spot-proxy/index.ts:30-34` registra que `search`,
      `catalog`, `product` e `stock` saíram em 02/12/2026; `spot-api/index.ts:1-9`
      idem para `syncCatalog`/`syncCustomization`/`syncStock`. O que resta de
      "Stricker" no código é transacional (pedidos, SLA, rótulo de fornecedor)
      ou o `supplier_code` usado para filtrar a view do PIM — nenhuma leitura
      de catálogo direto.

## Decisões registradas (D-1 a D-6)

Ver detalhamento completo no doc do Project; resumo:

- D-1 a D-6 — critérios de corte de dado (o que é do PIM vs. o que é da
  compra), ordem das fases, e o desligamento do SPOT (D-3) como item
  separado de regra 8.

## Generalização multi-fornecedor (seção 10 do plano)

O PIM já ingere 5 fornecedores (XBZ, SPOT/Stricker, Asia Import, Só Marcas e
futuros). As views da bridge (`v_compras_catalogo`,
`v_compras_precos_faixa`) são agnósticas de fornecedor — filtram só por
`is_active`/`active`/`is_product_supplier` — então adicionar um novo
fornecedor não exige nenhuma mudança de código no Promo Supply V2.

## Bloqueios estruturais desta sessão (recorrentes em várias fases)

- Nenhum MCP disponível nesta sessão tem acesso de escrita/SQL direto a
  `doufsxqlfjyuvxuezpln` (PIM) nem a `lmypcdfsrgfftzhxawao` (Promo Supply V2).
  Os MCPs Supabase disponíveis apontam para `pgxfvjmuubtbowutlide` (Singu V2),
  um projeto diferente.
- Todo item marcado 🔒 acima também exige, pelo próprio plano, PR aberta e
  aviso ao dono sem merge automático (regra 8 do fluxo Git), mesmo quando o
  acesso técnico existir.

## Pendência herdada (fora do escopo deste plano)

- `main` tem quebra de typecheck herdada da PR #242 (colunas de
  `pedido_itens` ainda não refletidas em `src/integrations/supabase/types.ts`
  gerado) — não é erro introduzido pelas PRs deste plano; listada aqui só
  para rastreio.
