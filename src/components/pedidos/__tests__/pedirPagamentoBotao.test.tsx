import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const h = vi.hoisted(() => ({ papeis: [] as string[], solicitar: vi.fn(async (_input: unknown) => null) }));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ hasRole: (r: string[]) => r.some((x) => h.papeis.includes(x)) }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: vi.fn(),
    from: (tabela: string) => ({
      select: () => ({
        eq: () =>
          tabela === 'pedidos'
            ? { maybeSingle: () => Promise.resolve({ data: { solicitacoes: { cost_center_id: 'cc1' } }, error: null }) }
            : { eq: () => ({ order: () => Promise.resolve({ data: [{ id: 'cc1', name: 'Marketing', code: null }], error: null }) }) },
      }),
    }),
  },
}));
vi.mock('@/hooks/useSolicitarPagamento', () => ({
  useSolicitarPagamento: () => ({ solicitar: h.solicitar, enviando: false }),
}));
vi.mock('@/lib/feedbackToast', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

import { PedirPagamentoBotao } from '../SolicitarPagamentoDialog';

const pedido = { id: 'ped1', numero: 'PED-1', valor_total: 1000.01, tenant_id: 't1', status: 'aprovado' };
const montar = (p = pedido) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PedirPagamentoBotao pedido={p} />
    </QueryClientProvider>,
  );

describe('RB-008 · botao PEDIR PAGAMENTO', () => {
  it('comprador ve o botao e o dialogo abre com o padrao fabricado 50/50', () => {
    h.papeis = ['buyer'];
    montar();
    fireEvent.click(screen.getByRole('button', { name: 'PEDIR PAGAMENTO' }));
    expect(screen.getAllByTestId('parcela-linha')).toHaveLength(2);
    expect(screen.getByText(/500,01/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Pedir pagamento$/ })).toBeEnabled();
  });

  it('ja vem com o centro de custo da solicitacao do pedido', async () => {
    h.papeis = ['buyer'];
    montar();
    fireEvent.click(screen.getByRole('button', { name: 'PEDIR PAGAMENTO' }));
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Centro de custo' })).toHaveTextContent('Marketing'),
    );
    fireEvent.click(screen.getByRole('button', { name: /Pedir pagamento$/ }));
    expect(h.solicitar).toHaveBeenCalledWith(expect.objectContaining({ costCenterId: 'cc1' }));
  });

  it('financeiro e leitor nao pedem pagamento (quem paga nao pede)', () => {
    h.papeis = ['finance', 'viewer'];
    montar();
    expect(screen.queryByRole('button', { name: 'PEDIR PAGAMENTO' })).toBeNull();
  });

  it('OC cancelada nao oferece o botao', () => {
    h.papeis = ['buyer'];
    montar({ ...pedido, status: 'cancelado' });
    expect(screen.queryByRole('button', { name: 'PEDIR PAGAMENTO' })).toBeNull();
  });
});
