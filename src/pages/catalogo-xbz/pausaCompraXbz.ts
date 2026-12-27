/**
 * Compra pela tela da XBZ pausada: o catálogo do Promo Gifts traz o código do produto no lugar do
 * código da cor, e o pedido sairia na cor errada. Volte para `null` quando o Gifts aplicar a
 * migration 20270103229000 e as cores forem conferidas pela referência.
 */
export const COMPRA_XBZ_PAUSADA: string | null =
  'Compra pausada: o código da cor no catálogo está sendo corrigido e o pedido poderia sair na cor errada.';
