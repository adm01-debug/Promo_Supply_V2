/**
 * L02 (anexo-L01-L02-05): a lixeira do orcamento apagava no clique, sem confirmacao.
 * Agora abre um dialogo e so chama o delete quando o usuario confirma.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Orcamentos from '../Orcamentos';

const del = vi.hoisted(() => ({ mutate: vi.fn() }));
const upd = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false }));
const orcamento = vi.hoisted(() => ({ valorTotal: 10000 }));

vi.mock('@/hooks/useBudgetManagement', () => ({
  useBudgetManagement: () => ({
    budgets: [{
      id: 'b1', cost_center_id: 'cc1', centro_custo: 'Marketing', departamento: 'Marketing',
      ano: 2026, mes: null, valor_total: orcamento.valorTotal, valor_utilizado: 1000,
    }],
    loading: false,
    createBudget: { mutate: vi.fn(), isPending: false },
    updateBudget: upd,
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
  beforeEach(() => { vi.clearAllMocks(); orcamento.valorTotal = 10000; });

  it('nao apaga no clique da lixeira e pede confirmacao', async () => {
    render(<MemoryRouter><Orcamentos /></MemoryRouter>);
    const lixeira = screen.getByRole('button', { name: /excluir orçamento/i });
    expect(lixeira).toBeTruthy();
    fireEvent.click(lixeira as HTMLElement);

    expect(del.mutate).not.toHaveBeenCalled();
    const dialogo = await screen.findByRole('alertdialog');
    expect(dialogo.textContent).toContain('Marketing');
  });

  it('apaga quando o usuario confirma', async () => {
    render(<MemoryRouter><Orcamentos /></MemoryRouter>);
    const lixeira = screen.getByRole('button', { name: /excluir orçamento/i });
    fireEvent.click(lixeira as HTMLElement);

    const confirmar = await screen.findByRole('button', { name: /^excluir$/i });
    fireEvent.click(confirmar);

    await waitFor(() => expect(del.mutate).toHaveBeenCalledWith('b1'));
  });

  it('abre a edicao com os valores atuais e salva o novo valor', async () => {
    render(<MemoryRouter><Orcamentos /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /editar orçamento/i }));

    const titulo = await screen.findByText(/editar orçamento/i);
    const dialogo = titulo.closest('[role="dialog"]') as HTMLElement;
    const campoValor = dialogo.querySelectorAll('input')[2] as HTMLInputElement;
    expect(campoValor.value).toBe('10000');
    fireEvent.change(campoValor, { target: { value: '25000' } });
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));

    await waitFor(() => expect(upd.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'b1', valor_total: 25000, departamento: 'Marketing', ano: 2026, mes: null }),
      expect.anything(),
    ));
  });

  it.each([[1234.56, '1234,56'], [1500.5, '1500,5']])('salvar sem mexer no valor mantem os centavos de %s', async (valor, noCampo) => {
    orcamento.valorTotal = valor;
    render(<MemoryRouter><Orcamentos /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /editar orçamento/i }));

    const titulo = await screen.findByText(/editar orçamento/i);
    const dialogo = titulo.closest('[role="dialog"]') as HTMLElement;
    expect((dialogo.querySelectorAll('input')[2] as HTMLInputElement).value).toBe(noCampo);
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));

    await waitFor(() => expect(upd.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'b1', valor_total: valor }),
      expect.anything(),
    ));
  });
});
