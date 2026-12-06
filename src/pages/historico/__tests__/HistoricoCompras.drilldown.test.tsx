import { describe, it, expect } from 'vitest';
import { filterDrilldownByMonth } from '@/pages/historico/drilldownFilter';
import type { PurchaseRecord } from '@/hooks/usePurchaseHistory';

// Regressao: o `handleDrilldown` e o modal de detalhamento existiam em HistoricoCompras, mas
// nenhum grafico chamava o handler (drill-down inalcancavel) e o modal recebia sempre a lista
// inteira, sem filtrar pelo mes clicado.
const record = (id: string, productId: string, supplierId: string, when: string): PurchaseRecord => ({
  id, pedidoId: `p${id}`, orderNumber: `ORD-${id}`, productId, productName: `Produto ${productId}`,
  productCategory: 'Brinquedo', supplierId, supplierName: `Fornecedor ${supplierId}`,
  purchaseDate: when, quantity: 10, unitPrice: 5, totalPrice: 50, discount: 0, status: 'delivered',
});

const registros = [
  record('a', 'prod-1', 's1', '2026-01-15'),
  record('b', 'prod-1', 's1', '2026-02-10'),
  record('c', 'prod-2', 's1', '2026-01-20'),
  record('d', 'prod-1', 's2', '2026-01-05'),
];

describe('filterDrilldownByMonth', () => {
  it('filtra pelo mes e pelo produto clicados', () => {
    expect(filterDrilldownByMonth(registros, '2026-01', 'productId', 'prod-1').map((r) => r.id)).toEqual(['a', 'd']);
  });

  it('filtra pelo mes e pelo fornecedor clicados', () => {
    expect(filterDrilldownByMonth(registros, '2026-01', 'supplierId', 's1').map((r) => r.id)).toEqual(['a', 'c']);
  });

  it('mes sem compras devolve lista vazia', () => {
    expect(filterDrilldownByMonth(registros, '2025-12', 'productId', 'prod-1')).toEqual([]);
  });
});