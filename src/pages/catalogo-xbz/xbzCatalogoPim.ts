/**
 * Etapa 166: catálogo da XBZ passa a vir do PIM, não do portal da XBZ.
 *
 * Até aqui a aba `XbzCatalogoTab` chamava `buscarProdutosDetalhado`, que vai na
 * edge `xbz-proxy` e bate nos endpoints de catálogo da XBZ. O `AGENTS.md` proíbe:
 * catálogo, estoque e preço nascem no Promo Gifts V4 (PIM) e chegam aqui por
 * leitura, pela `external-db-bridge` → view `v_compras_catalogo`. É o mesmo
 * caminho que `useSpotCatalog` já usa para o SPOT e que `useCatalogoPim` usa em
 * Gerar Ordem e Recompra. Nada de catálogo é gravado neste banco.
 *
 * O que NÃO muda: carrinho, pedido, portador e status continuam na API da XBZ —
 * isso é transação, e é exatamente o que o `AGENTS.md` permite.
 *
 * Medições no PIM em 02/12/2026 que sustentam o mapeamento abaixo:
 *   - 14.056 linhas com `supplier_code = 'XBZ'`
 *   - `supplier_external_id` numérico em 13.951 delas (99,25%) — é o `IdProduto`
 *     da XBZ, o único dado desta view que o carrinho precisa
 *   - `supplier_reference` presente nas 14.056, no formato `09182-CRE`
 *     (código + cor), que é o código por cor da XBZ
 *   - `min_order_value` **vazio** nas 14.056: inútil
 *   - `min_quantity` presente nas 14.056; `min_order_quantity` em 10.705, e os
 *     dois são IGUAIS em 10.680 dos 10.705 casos em que ambos existem
 */

import { escapeIlike } from '@/lib/supabaseQuery';

/** Código do fornecedor XBZ no PIM. */
export const XBZ_SUPPLIER_CODE = 'XBZ';

/** Teto de linhas por busca — espelha o limite que a aba já anunciava. */
export const XBZ_PIM_LIMITE = 200;

/** Uma linha de `v_compras_catalogo`, só com o que esta tela usa. */
export interface XbzPimRow {
  supplier_external_id?: string | null;
  supplier_reference?: string | null;
  sku?: string | null;
  name?: string | null;
  color_name?: string | null;
  cost_price?: number | string | null;
  stock_quantity?: number | string | null;
  is_stockout?: boolean | null;
  min_quantity?: number | string | null;
  min_order_quantity?: number | string | null;
  image_url?: string | null;
  xbz_stock_reliability_text?: string | null;
}

/**
 * Produto do catálogo XBZ como a tela consome. Mesmos campos de
 * `XbzProdutoView` (xbzHelpers.ts), para a aba não precisar de outro formato.
 */
export interface XbzProdutoPim {
  /** `IdProduto` da XBZ. 0 quando o PIM não tem o id — aí não dá para comprar. */
  id: number;
  sku: string;
  nome: string;
  cor: string | null;
  preco: number | null;
  quantidade: number | null;
  vendaMinima: number;
  multiplos: number;
  disponivel: string;
  imagem: string | null;
  /** false quando o PIM não traz `supplier_external_id`: o carrinho não aceita. */
  podeComprar: boolean;
}

const numero = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

const texto = (v: unknown): string | null => {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t === '' ? null : t;
};

/** Inteiro positivo, ou o padrão. Protege contra 0, negativo, fracionário e lixo. */
const inteiroPositivo = (v: unknown, padrao: number): number => {
  const n = numero(v);
  if (n === null || !Number.isFinite(n)) return padrao;
  const i = Math.floor(n);
  return i > 0 ? i : padrao;
};

/**
 * Converte uma linha do PIM no produto que a aba XBZ desenha.
 *
 * Decisões, cada uma com motivo:
 *
 * - **preço = `cost_price`**, não `sale_price`. Esta é a tela de COMPRAS: o que
 *   importa é quanto se paga ao fornecedor. É a mesma escolha de
 *   `useSpotCatalog` (linha 122), para as duas telas não divergirem.
 * - **id = `supplier_external_id`**, que é o `IdProduto` da XBZ. Sem ele o
 *   carrinho da XBZ não aceita o item, então `podeComprar` fica false e a tela
 *   desabilita o botão — antes a tela apenas não fazia nada no clique.
 * - **`multiplos` sai de `min_quantity`**, o mesmo campo de `vendaMinima`,
 *   porque **o PIM não expõe múltiplo separado hoje**. Medido: `min_quantity` e
 *   `min_order_quantity` são iguais em 10.680 de 10.705. Isto é uma limitação
 *   declarada, não uma suposição: quando o PIM ganhar a coluna de múltiplo,
 *   troca-se aqui, num só lugar.
 * - **`disponivel`** usa o texto de confiabilidade de estoque que o PIM já
 *   calcula para a XBZ (`xbz_stock_reliability_text`); sem ele, cai para
 *   "Indisponível"/"Disponível" conforme `is_stockout` e a quantidade.
 */
export function mapearProdutoPim(row: XbzPimRow): XbzProdutoPim {
  const idExterno = texto(row.supplier_external_id);
  const idNumerico = idExterno !== null && /^[0-9]+$/.test(idExterno) ? Number(idExterno) : 0;

  const estoque = numero(row.stock_quantity);
  const semReposicao = row.is_stockout === true;

  const disponivel =
    texto(row.xbz_stock_reliability_text) ??
    (semReposicao || (estoque !== null && estoque <= 0) ? 'Indisponível' : 'Disponível');

  const minimo = inteiroPositivo(row.min_order_quantity ?? row.min_quantity, 1);

  return {
    id: idNumerico,
    sku: texto(row.supplier_reference) ?? texto(row.sku) ?? '—',
    nome: texto(row.name) ?? '—',
    cor: texto(row.color_name),
    preco: numero(row.cost_price),
    quantidade: estoque,
    vendaMinima: minimo,
    // Mesmo campo do mínimo: o PIM não tem múltiplo separado (ver nota acima).
    multiplos: inteiroPositivo(row.min_quantity, 1),
    disponivel,
    imagem: texto(row.image_url),
    podeComprar: idNumerico > 0,
  };
}

/** Página do bridge. O teto de 500 linhas é imposto pela própria edge. */
const XBZ_PIM_PAGINA = 200;

/**
 * Lê o catálogo da XBZ no PIM.
 *
 * O filtro do bridge é uma CONJUNÇÃO de colunas — não existe `OR`. A aba busca
 * por "nome ou código amigável", então são duas leituras (uma por `name`, uma
 * por `supplier_reference`) e a união das duas, deduplicada. Fazer só por `name`
 * tiraria da tela a busca por código, que ela anuncia hoje.
 *
 * Sem termo, devolve a primeira página — o PIM tem 14.056 linhas de XBZ e
 * despejar tudo na tela não serve a ninguém.
 */
export async function lerCatalogoXbzNoPim(
  termo: string,
  invocar: (
    tabela: string,
    opts: { filters?: Record<string, unknown>; limit?: number; offset?: number },
  ) => Promise<XbzPimRow[]>,
): Promise<XbzProdutoPim[]> {
  const base: Record<string, unknown> = {
    supplier_code: { operator: 'eq', value: XBZ_SUPPLIER_CODE },
  };

  const colunasDeBusca = termo ? (['name', 'supplier_reference'] as const) : ([null] as const);
  const linhas: XbzPimRow[] = [];

  for (const coluna of colunasDeBusca) {
    const filtros = { ...base };
    // O termo cru deixava `%` e `_` do usuario valerem como curinga no ilike:
    // digitar `%` abria o catalogo inteiro do fornecedor. Mesmo escape que o SPOT.
    if (coluna) filtros[coluna] = { operator: 'ilike', value: `%${escapeIlike(termo)}%` };

    for (let offset = 0; offset < XBZ_PIM_LIMITE; offset += XBZ_PIM_PAGINA) {
      const pagina = await invocar('v_compras_catalogo', {
        filters: filtros,
        limit: Math.min(XBZ_PIM_PAGINA, XBZ_PIM_LIMITE - offset),
        offset,
      });
      linhas.push(...pagina);
      if (pagina.length < XBZ_PIM_PAGINA) break;
    }
  }

  // Dedupe: as duas buscas se sobrepõem quando o termo casa nome E referência.
  const vistos = new Set<string>();
  const produtos: XbzProdutoPim[] = [];
  for (const linha of linhas) {
    const chave = `${linha.supplier_reference ?? ''}|${linha.supplier_external_id ?? ''}|${linha.color_name ?? ''}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    produtos.push(mapearProdutoPim(linha));
    if (produtos.length >= XBZ_PIM_LIMITE) break;
  }
  return produtos;
}
