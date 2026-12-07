import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { useExecutiveDashboardData } from '../useExecutiveDashboardData';

// Dashboard executivo: nenhum numero pode vir de multiplicador fixo (0.08, 0.92, 0.9,
// 0.85, 4 dias, 90%, 96%). Tudo sai de pedidos/solicitacoes; sem base, null.

const FIXTURES: Record<string, unknown[]> = {
  pedidos: [
    { id: 'p1', status: 'entregue', valor_total: 1000, fornecedor_id: 'F1', data_emissao: '2026-12-02', data_previsao: '2026-12-10', data_entrega: '2026-12-08', comprador_id: 'U1', numero: '1', created_at: '2026-12-02T00:00:00Z', solicitacao_id: 'S1' },
    { id: 'p2', status: 'entregue', valor_total: 3000, fornecedor_id: 'F1', data_emissao: '2026-11-10', data_previsao: '2026-11-15', data_entrega: '2026-11-20', comprador_id: 'U1', numero: '2', created_at: '2026-11-10T00:00:00Z', solicitacao_id: 'S2' },
    { id: 'p3', status: 'entregue', valor_total: 2000, fornecedor_id: 'F1', data_emissao: '2026-03-05', data_previsao: null, data_entrega: null, comprador_id: 'U1', numero: '3', created_at: '2026-03-05T00:00:00Z', solicitacao_id: null },
    { id: 'p4', status: 'emitido', valor_total: 500, fornecedor_id: 'F2', data_emissao: '2026-10-01', data_previsao: null, data_entrega: null, comprador_id: 'U2', numero: '4', created_at: '2026-10-01T00:00:00Z', solicitacao_id: 'S3' },
  ],
  solicitacoes: [
    { id: 'S1', status: 'aprovada', valor_estimado: 1000, valor_aprovado: 900, created_at: '2026-12-01T00:00:00Z', data_conclusao: null, categoria_id: 'C1', solicitante_id: 'U1', fornecedor_id: 'F1' },
    { id: 'S2', status: 'aprovada', valor_estimado: 3000, valor_aprovado: 2700, created_at: '2026-11-09T00:00:00Z', data_conclusao: null, categoria_id: 'C1', solicitante_id: 'U1', fornecedor_id: 'F1' },
    { id: 'S3', status: 'aprovada', valor_estimado: 500, valor_aprovado: 500, created_at: '2026-10-01T00:00:00Z', data_conclusao: null, categoria_id: 'C2', solicitante_id: 'U2', fornecedor_id: 'F2' },
    { id: 'S4', status: 'aprovada', valor_estimado: 2000, valor_aprovado: 1800, created_at: '2026-03-01T00:00:00Z', data_conclusao: null, categoria_id: 'C1', solicitante_id: 'U1', fornecedor_id: 'F1' },
  ],
  fornecedores: [
    { id: 'F1', razao_social: 'Alfa', status: 'ativo', avaliacao: null },
    { id: 'F2', razao_social: 'Beta', status: 'ativo', avaliacao: null },
  ],
  categorias: [
    { id: 'C1', nome: 'Brindes', cor: null },
    { id: 'C2', nome: 'Papelaria', cor: null },
  ],
  profiles: [
    { id: 'pr1', user_id: 'U1', full_name: 'Ana', email: null },
    { id: 'pr2', user_id: 'U2', full_name: 'Bia', email: null },
  ],
};

vi.mock('@/features/auth', () => ({ useAuth: () => ({ organizationId: 'org1' }) }));

vi.mock('@/lib/paginatedFetch', () => ({
  fetchAllRows: (tabela: string) => Promise.resolve(FIXTURES[tabela] ?? []),
  resultadoFoiLimitado: vi.fn(() => false),
}));

const montar = (options?: Parameters<typeof useExecutiveDashboardData>[0]) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client }, children);
  return renderHook(() => useExecutiveDashboardData(options), { wrapper });
};

const pronto = async (view: ReturnType<typeof montar>) => {
  await waitFor(() => expect(view.result.current.loading).toBe(false));
  return view.result.current;
};

describe('useExecutiveDashboardData - dados reais, sem multiplicador fixo', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-15T12:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('fornecedor: periodo anterior, economia, conformidade vem dos pedidos (nao 0.9 / 0.08 / 90)', async () => {
    const r = await pronto(montar());
    const alfa = r.topSuppliers.find((s) => s.name === 'Alfa')!;
    expect(alfa.spend).toBe(4000);
    expect(alfa.previousSpend).toBe(2000);
    expect(alfa.savings).toBe(400);
    expect(alfa.compliance).toBe(50);

    const beta = r.topSuppliers.find((s) => s.name === 'Beta')!;
    expect(beta.previousSpend).toBeNull();
    expect(beta.compliance).toBeNull();
  });

  it('comprador: ciclo medio e conformidade reais; sem entrega fica null (nao 4 dias / 96%)', async () => {
    const r = await pronto(montar());
    const ana = r.buyerPerformance.find((b) => b.name === 'Ana')!;
    expect(ana.orders).toBe(2);
    expect(ana.previousOrders).toBe(1);
    expect(ana.avgCycle).toBe(8);
    expect(ana.compliance).toBe(50);
    expect(ana.savings).toBe(400);
    expect(ana.previousSavings).toBeNull();

    const bia = r.buyerPerformance.find((b) => b.name === 'Bia')!;
    expect(bia.avgCycle).toBeNull();
    expect(bia.compliance).toBeNull();
    expect(bia.previousOrders).toBeNull();
  });

  it('categoria: valor anterior real da janela anterior, null quando nao ha (nao valor * 0.92)', async () => {
    const r = await pronto(montar());
    const brindes = r.spendByCategory.find((c) => c.name === 'Brindes')!;
    expect(brindes.value).toBe(3600); // S1 + S2 aprovados, jul..dez
    expect(brindes.previousValue).toBe(1800); // S4 (mar/2026)
    const papelaria = r.spendByCategory.find((c) => c.name === 'Papelaria')!;
    expect(papelaria.previousValue).toBeNull();
  });

  it('savings mensal = estimado - aprovado da solicitacao do mes (nao 8% do valor)', async () => {
    const r = await pronto(montar());
    const dez = r.monthlyTrend[5];
    expect(dez.month).toBe('Dez');
    expect(dez.savings).toBe(100);
    expect(r.monthlyTrend[4].savings).toBe(300); // nov
  });

  it('cycleTrend em dias por mes de entrega, nao ticket medio em reais', async () => {
    const r = await pronto(montar());
    expect(r.kpiSnapshot.poCycleTime.trend).toEqual([
      { month: 'Nov', days: 10 },
      { month: 'Dez', days: 6 },
    ]);
  });

  it('pedidos do mes anterior ate o mesmo dia servem de base para o card de pedidos', async () => {
    const r = await pronto(montar());
    expect(r.ordersLastMonthToDate).toBe(1);
  });

  it('filtro de categoria recalcula as series sobre os pedidos da categoria (nao 40% do total)', async () => {
    const todos = await pronto(montar());
    expect(todos.chartMonthlyTrend[3].spend).toBe(500); // out, sem filtro

    const brindes = await pronto(montar({ category: 'Brindes' }));
    expect(brindes.chartMonthlyTrend[3].spend).toBe(0); // out era de Papelaria
    expect(brindes.chartMonthlyTrend[4].spend).toBe(3000);
    expect(brindes.chartMonthlyTrend[5].spend).toBe(1000);
    expect(brindes.chartComparisonTrend[5].currentSavings).toBe(100);
    // as series sem filtro (usadas pelos cartoes) nao mudam
    expect(brindes.monthlyTrend[3].spend).toBe(500);
  });

  it('filtro de fornecedor usa o gasto real do fornecedor (nao 30% do total)', async () => {
    const beta = await pronto(montar({ supplier: 'Beta' }));
    expect(beta.chartMonthlyTrend.map((m) => m.spend)).toEqual([0, 0, 0, 500, 0, 0]);
  });

  it('filtros "all" mantem as series completas', async () => {
    const r = await pronto(montar({ category: 'all', supplier: 'all' }));
    expect(r.chartMonthlyTrend).toEqual(r.monthlyTrend);
    expect(r.chartComparisonTrend).toEqual(r.comparisonTrend);
  });
});
