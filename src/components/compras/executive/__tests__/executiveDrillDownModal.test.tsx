import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ExecutiveDrillDownModal } from '../ExecutiveDrillDownModal';

const renderModal = (drillDown: Parameters<typeof ExecutiveDrillDownModal>[0]['drillDown']) =>
  render(<ExecutiveDrillDownModal drillDown={drillDown} onClose={vi.fn()} pendingItems={[]} />);

describe('ExecutiveDrillDownModal - variacao calculada, sem +8.4% fixo', () => {
  it('fornecedor com periodo anterior: mostra a variacao real do gasto', () => {
    renderModal({
      type: 'supplier',
      data: { name: 'Alfa', spend: 4000, previousSpend: 2000, orders: 2, savings: 400, compliance: 50 },
    });
    const texto = screen.getByTestId('executivo-drilldown-variacao').textContent ?? '';
    expect(texto).toContain('+100.0%');
    expect(texto).not.toContain('8.4');
  });

  it('queda tambem aparece com sinal negativo', () => {
    renderModal({ type: 'category', data: { name: 'Brindes', value: 500, previousValue: 1000, percentage: 10, orders: 1 } });
    expect(screen.getByTestId('executivo-drilldown-variacao').textContent).toContain('-50.0%');
  });

  it('comprador sem periodo anterior: avisa que nao ha base e nao inventa percentual', () => {
    renderModal({
      type: 'buyer',
      data: { name: 'Bia', orders: 3, previousOrders: null, savings: null, avgCycle: null, compliance: null },
    });
    const texto = screen.getByTestId('executivo-drilldown-variacao').textContent ?? '';
    expect(texto).toContain('Sem dados nos 6 meses anteriores');
    expect(texto).not.toMatch(/\d%/);
    expect(screen.queryByText('4 Dias')).toBeNull();
    // ciclo, rigor e economia sem base viram traco
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(3);
  });

  it('comprador com ciclo e conformidade medidos mostra os valores reais', () => {
    renderModal({
      type: 'buyer',
      data: { name: 'Ana', orders: 2, previousOrders: 1, savings: 400, avgCycle: 8, compliance: 50 },
    });
    expect(screen.getByText('8 Dias')).toBeTruthy();
    expect(screen.getByText('50%')).toBeTruthy();
  });
});
