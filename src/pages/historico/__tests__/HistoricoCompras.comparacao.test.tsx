import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { PurchaseRecord } from '@/hooks/usePurchaseHistory';

// Regressao: o seletor de comparacao e o de periodo existiam so no estado do componente
// (`comparisonEnabled`, `comparisonPeriod`, `applyPeriodPreset` sem chamador). Sem controle
// na tela o gestor nao tinha como comparar o periodo escolhido com o anterior.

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

const hoje = new Date();
const diasAtras = (d: number) => new Date(hoje.getTime() - d * 86400000).toISOString().slice(0, 10);

// Periodo atual (ultimos 30 dias): 1 compra de 300. Periodo anterior: 1 compra de 100.
const RECORDS: PurchaseRecord[] = [
  linha({ id: 'a1', pedidoId: 'A', purchaseDate: diasAtras(5), totalPrice: 300, discount: 10 }),
  linha({ id: 'b1', pedidoId: 'B', purchaseDate: diasAtras(45), totalPrice: 100, discount: 5 }),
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

const escolher = (rotulo: string, opcao: string) => {
  const trigger = screen.getByRole('combobox', { name: rotulo });
  fireEvent.keyDown(trigger, { key: 'Enter' });
  fireEvent.click(screen.getByRole('option', { name: opcao }));
};

describe('Historico de compras: comparacao de periodo', () => {
  it('sem comparacao escolhida nao mostra variacao', () => {
    renderPage();
    expect(screen.queryByText(/vs comparacao/)).toBeNull();
    expect(screen.queryByText(/vs R\$/)).toBeNull();
  });

  it('sem periodo escolhido a comparacao nao tem janela', () => {
    renderPage();
    escolher('Comparar com', 'Periodo anterior');
    expect(screen.queryByText(/vs comparacao/)).toBeNull();
  });

  it('com periodo e comparacao ligada mostra a variacao contra o periodo anterior', () => {
    renderPage();
    escolher('Filtrar por periodo', 'Ultimos 30 dias');
    escolher('Comparar com', 'Periodo anterior');
    // 1 pedido agora x 1 pedido antes -> variacao de 0%
    expect(screen.getByText(/0\.0% vs comparacao/)).toBeTruthy();
    // 300 agora contra 100 antes -> alta de 200% no total investido
    expect(screen.getByText(/200\.0% vs/)).toBeTruthy();
    // o rodape explica a janela usada
    expect(screen.getByText(/usando os mesmos filtros de busca, categoria e status/)).toBeTruthy();
  });
});
