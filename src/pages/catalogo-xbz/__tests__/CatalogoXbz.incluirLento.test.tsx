import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

// Inclusão com a compra ligada; a pausa tem teste próprio.
vi.mock('../pausaCompraXbz', () => ({ COMPRA_XBZ_PAUSADA: null }));

let responderXbz: () => void = () => {};
const adicionarItem = vi.fn(() => new Promise((resolve) => { responderXbz = () => resolve({}); }));
vi.mock('@/features/auth', () => ({ useAuth: () => ({ hasRole: () => false }) }));
// Inclusão com a compra ligada; a pausa tem teste próprio.
vi.mock('../pausaCompraXbz', () => ({ COMPRA_XBZ_PAUSADA: null }));
vi.mock('@/hooks/useXbzIntegration', () => {
  const api = {
    loading: false,
    getCredentialStatus: async () => ({ pessoa_id: 1, is_active: true, permissions: {} }),
    testConnection: vi.fn(),
    getDashboard: vi.fn(),
    adicionarItem: () => adicionarItem(),
  };
  return { useXbzIntegration: () => api };
});
vi.mock('@/hooks/useCatalogoPim', () => ({
  invokeBridgeSelect: vi.fn(async () => [{
    supplier_external_id: '23059', supplier_reference: '09182-CRE', name: 'Caneta', min_quantity: 50,
  }]),
}));
vi.mock('../XbzPedidosTab', () => ({ XbzPedidosTab: () => <p>aba de pedidos</p> }));
vi.mock('../XbzNetworkPanel', () => ({ XbzNetworkPanel: () => null }));
vi.mock('../XbzCredenciaisDialog', () => ({ XbzCredenciaisDialog: () => null }));

import CatalogoXbz from '../CatalogoXbz';

describe('CatalogoXbz: inclusão no carrinho com a XBZ lenta', () => {
  it('quando a XBZ responde, o usuário continua na aba para onde foi', async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <CatalogoXbz />
      </QueryClientProvider>,
    );
    await user.type(await screen.findByLabelText('Buscar produtos na XBZ'), 'caneta{Enter}');
    const incluir = await screen.findByRole('button', { name: 'Adicionar Caneta ao carrinho XBZ' });
    await user.click(screen.getByRole('tab', { name: 'Pedidos' }));

    // A inclusão parte de dentro da lista do catálogo, enquanto a XBZ ainda não
    // respondeu: ao voltar a resposta, a tela não puxa o usuário de volta.
    await user.click(incluir);
    expect(adicionarItem).toHaveBeenCalled();
    await act(async () => { responderXbz(); });

    expect(screen.getByRole('tab', { name: 'Pedidos' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('aba de pedidos')).toBeInTheDocument();
  });
});
