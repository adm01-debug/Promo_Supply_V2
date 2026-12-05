/**
 * L02 (anexo-L01-L02-05): a lixeira do orcamento apagava no clique, sem confirmacao.
 * Agora abre um dialogo e so chama o delete quando o usuario confirma.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Orcamentos from '../Orcamentos';

const del = vi.hoisted(() => ({ mutate: vi.fn() }));

vi.mock('@/hooks/useBudgetManagement', () => ({
  useBudgetManagement: () => ({
    budgets: [{
      id: 'b1', cost_center_id: 'cc1', centro_custo: 'Marketing', departamento: 'Marketing',
      ano: 2026, mes: null, valor_total: 10000, valor_utilizado: 1000,
    }],
    loading: false,
    createBudget: { mutate: vi.fn(), isPending: false },
    updateBudget: { mutate: vi.fn(), isPending: false },
    deleteBudget: del,
    summary: { totalBudget: 10000, totalCommitted: 0, totalUsed: 1000, available: 9000, usagePercent: 10 },
  }),
}));
vi.mock('@/features/solicitacoes', () => ({
  useSolicitacoes: () => ({ costCenters: [], loadingCostCenters: false }),
}));
vi.mock('@/features/layout/components/ModuleErrorBoundary', () => ({
  ModuleErrorBoundary: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

describe('Orcamentos - exclusao com confirmacao', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('nao apaga no clique da lixeira e pede confirmacao', async () => {
    render(<MemoryRouter><Orcamentos /></MemoryRouter>);
    const lixeira = screen.getAllByRole('button').find((b) => !b.textContent?.trim());
    expect(lixeira).toBeTruthy();
    fireEvent.click(lixeira as HTMLElement);

    expect(del.mutate).not.toHaveBeenCalled();
    const dialogo = await screen.findByRole('alertdialog');
    expect(dialogo.textContent).toContain('Marketing');
  });

  it('apaga quando o usuario confirma', async () => {
    render(<MemoryRouter><Orcamentos /></MemoryRouter>);
    const lixeira = screen.getAllByRole('button').find((b) => !b.textContent?.trim());
    fireEvent.click(lixeira as HTMLElement);

    const confirmar = await screen.findByRole('button', { name: /^excluir$/i });
    fireEvent.click(confirmar);

    await waitFor(() => expect(del.mutate).toHaveBeenCalledWith('b1'));
  });
});
