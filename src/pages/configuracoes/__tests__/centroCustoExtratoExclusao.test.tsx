import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';

// GD-02: budget_transactions (razao que alimenta o orcamento do centro) nao
// aparecia em nenhuma tela. IDX-06: excluir centro em uso mostrava o texto cru
// do Postgres (FK NO ACTION).

const h = vi.hoisted(() => ({
  lancamentos: [] as Array<Record<string, unknown>>,
  erroExtrato: null as unknown,
  erroDelete: null as unknown,
  filtros: [] as Array<[string, unknown]>,
}));

vi.mock('@/features/layout/transitions', () => ({
  PageTransition: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/features/solicitacoes', () => ({
  useSolicitacoes: () => ({
    costCenters: [{ id: 'cc-1', name: 'Marketing', code: 'CC-001', is_active: true }],
    loadingCostCenters: false,
  }),
}));

vi.mock('@/lib/feedbackToast', () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ tenantId: 'tenant-1', organizationId: 'org-1' }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: () => Promise.resolve({ data: null, error: null }),
    from: (tabela: string) => ({
      select: () => ({
        order: () => Promise.resolve({ data: [], error: null }),
        eq: (coluna: string, valor: unknown) => {
          h.filtros.push([`${tabela}.${coluna}`, valor]);
          return {
            order: () => ({
              limit: () => Promise.resolve({ data: h.erroExtrato ? null : h.lancamentos, error: h.erroExtrato }),
            }),
          };
        },
      }),
      delete: () => ({ eq: () => Promise.resolve({ data: null, error: h.erroDelete }) }),
    }),
  },
}));

import { toast } from '@/lib/feedbackToast';
import ConfiguracoesCentroCusto from '../ConfiguracoesCentroCusto';

function montar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ConfiguracoesCentroCusto />
    </QueryClientProvider>,
  );
}

describe('ConfiguracoesCentroCusto · extrato e exclusao', () => {
  beforeEach(() => {
    h.lancamentos = [];
    h.erroExtrato = null;
    h.erroDelete = null;
    h.filtros.length = 0;
    vi.mocked(toast.error).mockClear();
    vi.mocked(toast.success).mockClear();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('extrato sem lancamentos mostra estado vazio honesto', async () => {
    montar();
    fireEvent.click(screen.getByRole('button', { name: /Extrato do orçamento/i }));

    expect(await screen.findByText(/Nenhum lançamento de orçamento/i)).toBeTruthy();
    expect(h.filtros).toContainEqual(['budget_transactions.cost_center_id', 'cc-1']);
  });

  it('extrato lista os lancamentos reais do centro', async () => {
    h.lancamentos = [
      { id: 't1', type: 'commitment', amount: 1500, description: 'Pedido 42', reference_type: 'pedido', created_at: '2026-12-01T10:00:00Z' },
    ];
    montar();
    fireEvent.click(screen.getByRole('button', { name: /Extrato do orçamento/i }));

    expect(await screen.findByText('Pedido 42')).toBeTruthy();
    expect(screen.getByText('Reserva')).toBeTruthy();
  });

  it('extrato mostra liberacao com sinal negativo e pagamento em portugues', async () => {
    h.lancamentos = [
      { id: 't2', type: 'release', amount: 200, description: 'Liberação SOL-1', reference_type: 'solicitacao', created_at: '2026-12-02T10:00:00Z' },
      { id: 't3', type: 'actual', amount: 300, description: 'Pagamento SOL-1', reference_type: 'solicitacao', created_at: '2026-12-03T10:00:00Z' },
    ];
    montar();
    fireEvent.click(screen.getByRole('button', { name: /Extrato do orçamento/i }));

    expect(await screen.findByText(/^-R\$\s200,00$/)).toBeTruthy();
    expect(screen.getByText(/^\+R\$\s300,00$/)).toBeTruthy();
    expect(screen.getByText('Liberação')).toBeTruthy();
    expect(screen.getByText('Pagamento')).toBeTruthy();
  });

  it('extrato mostra erro quando a consulta falha', async () => {
    h.erroExtrato = { code: '42501', message: 'permission denied' };
    montar();
    fireEvent.click(screen.getByRole('button', { name: /Extrato do orçamento/i }));

    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('excluir centro em uso mostra orientacao e nao o texto do Postgres', async () => {
    h.erroDelete = {
      code: '23503',
      message: 'update or delete on table "cost_centers" violates foreign key constraint "solicitacoes_cost_center_id_fkey" on table "solicitacoes"',
      details: 'Key (id)=(cc-1) is still referenced from table "solicitacoes".',
    };
    const { container } = montar();
    fireEvent.click(container.querySelector('button.text-destructive') as HTMLElement);

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    const mensagem = vi.mocked(toast.error).mock.calls[0][0] as string;
    expect(mensagem).toContain('solicitações');
    expect(mensagem).toMatch(/Desative/);
    expect(mensagem).not.toContain('violates foreign key');
  });

  it('excluir centro livre confirma sucesso', async () => {
    const { container } = montar();
    fireEvent.click(container.querySelector('button.text-destructive') as HTMLElement);

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Centro de custo excluído'));
  });
});
