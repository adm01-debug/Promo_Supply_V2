import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { PurchaseRecord } from '@/hooks/usePurchaseHistory';

// Regressao do KPI "SLA On-Time": o denominador era toda entrega (entrega sem data de previsao
// contava como atraso). Ao trocar, o filtro de status caiu junto — e `deliveredOnTime` existe
// para qualquer pedido com as duas datas, cancelado inclusive. Alem disso `purchaseRecords` tem
// um registro por linha de item, logo um pedido de 3 itens valia 3 entregas.

const linha = (p: Partial<PurchaseRecord> & { id: string; pedidoId: string }): PurchaseRecord => ({
  orderNumber: p.pedidoId,
  productId: `prod-${p.id}`,
  productName: 'Produto',
  productCategory: 'Geral',
  supplierId: 'f1',
  supplierName: 'Fornecedor A',
  purchaseDate: '2026-01-01',
  quantity: 1,
  unitPrice: 10,
  totalPrice: 10,
  discount: 0,
  status: 'delivered',
  ...p,
});

const RECORDS: PurchaseRecord[] = [
  // 1 pedido entregue no prazo, 3 linhas de item
  linha({ id: 'a1', pedidoId: 'A', deliveredOnTime: true }),
  linha({ id: 'a2', pedidoId: 'A', deliveredOnTime: true }),
  linha({ id: 'a3', pedidoId: 'A', deliveredOnTime: true }),
  // 1 pedido entregue atrasado
  linha({ id: 'b1', pedidoId: 'B', deliveredOnTime: false }),
  // cancelado com as duas datas: nao e entrega
  linha({ id: 'c1', pedidoId: 'C', status: 'returned', deliveredOnTime: true }),
  // entregue sem previsao ou sem data de entrega: fora da amostra
  linha({ id: 'd1', pedidoId: 'D' }),
];

vi.mock('@/hooks/usePurchaseHistory', () => ({
  usePurchaseHistory: () => ({
    purchaseRecords: RECORDS,
    productsHistory: [],
    suppliersHistory: [],
    productCategories: [],
    isLoading: false,
  }),
}));
vi.mock('@/hooks/useGlobalUndo', () => ({ useGlobalUndo: () => ({ undo: vi.fn(), canUndo: () => false }) }));
vi.mock('@/hooks/useAccountFilters', () => ({
  useAccountFilters: (_key: string, defaults: Record<string, unknown>) => ({ filters: defaults, patchFilters: vi.fn(), clearFilters: vi.fn(), loading: false }),
}));
vi.mock('@/hooks/useClearFiltersFlow', () => ({ useClearFiltersFlow: () => ({ requestClear: vi.fn(), ConfirmDialog: null }) }));
vi.mock('@/components/compras/SourcingHistoryConsole', () => ({ SourcingHistoryConsole: () => null }));
vi.mock('@/components/compras/SupplierIntelligenceConsole', () => ({ SupplierIntelligenceConsole: () => null }));
vi.mock('@/pages/historico/HistoricoSourcingTab', () => ({ HistoricoSourcingTab: () => null }));
vi.mock('@/pages/historico/HistoricoProdutosTab', () => ({ HistoricoProdutosTab: () => null }));
vi.mock('@/pages/historico/HistoricoFornecedoresTab', () => ({ HistoricoFornecedoresTab: () => null }));
vi.mock('@/pages/historico/HistoricoRegistrosTab', () => ({ HistoricoRegistrosTab: () => null }));
vi.mock('@/pages/historico/HistoricoDrilldownModal', () => ({ HistoricoDrilldownModal: () => null }));

import HistoricoCompras from '@/pages/historico/HistoricoCompras';

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <HistoricoCompras />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('HistoricoCompras — KPI SLA On-Time', () => {
  it('conta por pedido entregue e ignora cancelado com as duas datas', () => {
    renderPage();
    // Amostra: pedidos A (no prazo) e B (atrasado) → 50%.
    // Sem o filtro de status e contando linhas seriam 5 "entregas" e 80%.
    expect(screen.getByText('50.0%')).toBeTruthy();
    expect(
      screen.getByText('2 pedido(s) entregue(s) com previsão e data de entrega'),
    ).toBeTruthy();
    expect(screen.queryByText('80.0%')).toBeNull();
  });
});
