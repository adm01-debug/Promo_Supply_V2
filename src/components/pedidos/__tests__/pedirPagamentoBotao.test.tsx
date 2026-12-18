import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const h = vi.hoisted(() => ({ papeis: [] as string[] }));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ hasRole: (r: string[]) => r.some((x) => h.papeis.includes(x)) }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: vi.fn(),
    from: () => ({
      select: () => ({ eq: () => ({ eq: () => ({ order: () => Promise.resolve({ data: [], error: null }) }) }) }),
    }),
  },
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
