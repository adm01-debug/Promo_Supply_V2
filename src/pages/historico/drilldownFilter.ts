import type { PurchaseRecord } from '@/hooks/usePurchaseHistory';

// Drill-down dos graficos do historico de compras: o mes clicado no ponto da evolucao de preco
// (produto) ou na barra do volume mensal (fornecedor) abre o detalhamento so com as compras
// daquele mes e daquele item. Antes o modal recebia sempre a lista inteira.
export function filterDrilldownByMonth(
  records: PurchaseRecord[],
  mesArquivo: string,
  campo: 'productId' | 'supplierId',
  id: string,
): PurchaseRecord[] {
  return records.filter((r) => r.purchaseDate.substring(0, 7) === mesArquivo && r[campo] === id);
}