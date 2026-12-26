import { describe, expect, it } from 'vitest';
import { buildCategoryBenchmark, type SourcingRecordLike } from '../sourcingAnalytics';

/**
 * Pedido sem itens detalhados vira UM registro sintetico em
 * `usePurchaseHistory`: nao se sabe o preco unitario, so o valor do pedido.
 * Esse valor nao pode entrar nas contas de PRECO UNITARIO (media por
 * categoria, tendencia, comparacao entre fornecedores) -- so nas de GASTO.
 */
const item = (unitPrice: number, extra: Partial<SourcingRecordLike> = {}): SourcingRecordLike => ({
  productName: 'Caneta',
  productCategory: 'Brindes',
  supplierName: 'Fornecedor A',
  purchaseDate: '2026-11-10',
  quantity: 100,
  unitPrice,
  totalPrice: unitPrice * 100,
  ...extra,
});

describe('preco unitario ignora pedido sem itens detalhados', () => {
  it('media por categoria nao e contaminada pelo valor do pedido inteiro', () => {
    const semItens: SourcingRecordLike = {
      productName: 'Sem itens detalhados',
      productCategory: 'Brindes',
      supplierName: 'Fornecedor B',
      purchaseDate: '2026-11-12',
      quantity: 1,
      unitPrice: 0,
      totalPrice: 50_000, // pedido inteiro
      semItensDetalhados: true,
    };
    const bench = buildCategoryBenchmark([item(10), item(12), semItens]);
    const brindes = bench.find((b) => b.categoria === 'Brindes');
    // Media dos precos reais: (10 + 12) / 2 = 11. Com o pedido inteiro entrando
    // como preco unitario daria (10 + 12 + 50000) / 3 = 16674.
    expect(brindes?.precoMedioNos).toBe(11);
  });

  it('fornecedor que so tem pedido sem itens nao entra na comparacao de preco', () => {
    const semItens: SourcingRecordLike = {
      productName: 'Sem itens detalhados',
      productCategory: 'Brindes',
      supplierName: 'Fornecedor B',
      purchaseDate: '2026-11-12',
      quantity: 1,
      unitPrice: 0,
      totalPrice: 50_000,
      semItensDetalhados: true,
    };
    const bench = buildCategoryBenchmark([item(10), semItens]);
    const brindes = bench.find((b) => b.categoria === 'Brindes');
    const nomes = JSON.stringify(brindes);
    expect(nomes).not.toContain('50000');
  });

  it('registro normal com quantity 1 continua usando o totalPrice como preco', () => {
    const unico = item(0, { quantity: 1, unitPrice: 0, totalPrice: 80 });
    const bench = buildCategoryBenchmark([unico]);
    expect(bench.find((b) => b.categoria === 'Brindes')?.precoMedioNos).toBe(80);
  });
});
