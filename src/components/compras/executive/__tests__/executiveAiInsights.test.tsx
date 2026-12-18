import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));

import { ExecutiveAIInsights } from '@/components/compras/executive/ExecutiveAIInsights';
import type { ExecutiveMetrics } from '@/hooks/useExecutiveDashboardData';

const metrics: ExecutiveMetrics = {
  totalSpend: { value: 100000, target: 102000 },
  savings: { value: 5000, target: 4000 },
  savingsPercent: 4,
  ordersThisMonth: { value: 3, target: 10 },
  avgCycleTime: { value: 6, target: 5 },
  supplierCount: { value: 4, target: 50 },
  pendingApprovals: { value: 2, urgent: 1 },
  overdueOrders: { value: 0, critical: 0 },
  contractCompliance: { value: 100, target: 90, contracted: 8, total: 8 },
  maverickSpend: { value: 0, percentage: 0 },
  tailSpend: { value: 12000, percentage: 12 },
};

const renderInsights = (onAction = vi.fn(), metaEconomiaPct?: number) => {
  render(
    <ExecutiveAIInsights
      metrics={metrics}
      metaEconomiaPct={metaEconomiaPct}
      spendByCategory={[{ name: 'Brindes', value: 40000, previousValue: 40000, percentage: 40, orders: 1, supplier: 'Fornecedor A', risk: 'low' }]}
      topSuppliers={[]}
      onAction={onAction}
    />,
  );
  return onAction;
};

describe('ExecutiveAIInsights', () => {
  it('nao mostra numero inventado nem referencia a benchmark externo', () => {
    renderInsights();

    expect(screen.queryByText(/142\.500/)).toBeNull();
    expect(screen.queryByText(/média do setor/)).toBeNull();
    expect(screen.queryByText(/22\.000/)).toBeNull();
    expect(screen.queryByText(/2\.4 dias/)).toBeNull();
  });

  it('calcula o potencial do insight de negociacao a partir do gasto real da categoria', () => {
    renderInsights();

    // gasto 40.000 x (15% de meta - 4% de economia atual) = 4.400
    expect(screen.getByText(/^Até R\$\s?4\.400$/)).toBeTruthy();
  });

  it('liga o botao do insight a rota correspondente', () => {
    const onAction = renderInsights();

    fireEvent.click(screen.getByRole('button', { name: /abrir cotações/i }));
    expect(onAction).toHaveBeenCalledWith('cotacoes');

    fireEvent.click(screen.getByRole('button', { name: /analisar histórico/i }));
    expect(onAction).toHaveBeenCalledWith('historico');
  });

  it('usa a meta de economia configurada pela empresa no potencial de negociação', () => {
    renderInsights(vi.fn(), 30);

    expect(screen.getByText(/abaixo da meta interna de 30%/)).toBeTruthy();
    // (30 - 4)% de R$ 40.000 = R$ 10.400 de potencial.
    expect(screen.getByText(/At\u00e9 R\$\s*10\.400/)).toBeTruthy();
  });
});