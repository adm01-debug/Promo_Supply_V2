import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

let papel = 'buyer';
vi.mock('@/features/auth', () => ({
  useAuth: () => ({ hasRole: (papeis: string[]) => papeis.includes(papel) }),
}));

const getCredentialStatus = vi.fn(async () => ({
  pessoa_id: 1, is_active: true, permissions: { WebPedidoEnviar: true },
}));
vi.mock('@/hooks/useXbzIntegration', () => {
  const api = {
    loading: false,
    getCredentialStatus: () => getCredentialStatus(),
    testConnection: vi.fn(),
    getDashboard: vi.fn(),
  };
  return { useXbzIntegration: () => api };
});
vi.mock('../XbzCarrinhoTab', () => ({
  XbzCarrinhoTab: (p: { canGenerateOrders: boolean }) => <p>gerar={String(p.canGenerateOrders)}</p>,
}));
vi.mock('../XbzCatalogoTab', () => ({ XbzCatalogoTab: () => null }));
vi.mock('../XbzNetworkPanel', () => ({ XbzNetworkPanel: () => null }));
vi.mock('../XbzCredenciaisDialog', () => ({ XbzCredenciaisDialog: () => null }));

import CatalogoXbz from '../CatalogoXbz';

describe('CatalogoXbz: quem pode gerar pedido', () => {
  it.each([
    ['buyer', 'gerar=false'],
    ['admin', 'gerar=true'],
    ['coordinator', 'gerar=true'],
  ])('%s → %s (mesmos papéis da edge)', async (quem, esperado) => {
    papel = quem;
    const user = userEvent.setup();
    render(<CatalogoXbz />);
    await user.click(await screen.findByRole('tab', { name: 'Carrinho' }));
    expect(screen.getByText(esperado)).toBeInTheDocument();
  });
});
