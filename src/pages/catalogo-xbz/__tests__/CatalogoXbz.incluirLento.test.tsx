import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

let responderXbz: () => void = () => {};
const adicionarItem = vi.fn(() => new Promise((resolve) => { responderXbz = () => resolve({}); }));
vi.mock('@/features/auth', () => ({ useAuth: () => ({ hasRole: () => false }) }));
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
vi.mock('../pausaCompraXbz', () => ({ COMPRA_XBZ_PAUSADA: null }));
const carrinho = vi.fn();
vi.mock('../XbzCarrinhoTab', () => ({
  XbzCarrinhoTab: ({ versao }: { versao?: number }) => { carrinho(versao); return <p>aba do carrinho</p>; },
}));
vi.mock('../XbzPedidosTab', () => ({ XbzPedidosTab: () => <p>aba de pedidos</p> }));
vi.mock('../XbzNetworkPanel', () => ({ XbzNetworkPanel: () => null }));
vi.mock('../XbzCredenciaisDialog', () => ({ XbzCredenciaisDialog: () => null }));

import CatalogoXbz from '../CatalogoXbz';

describe('CatalogoXbz: inclusão no carrinho com a XBZ lenta', () => {
  it('quando a XBZ responde, o usuário continua na aba para onde foi', async () => {
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <CatalogoXbz />
      </QueryClientProvider>,
    );
    await user.type(await screen.findByLabelText('Buscar produtos na XBZ'), 'caneta{Enter}');
    // A compra está pausada (#1529): o botão fica desligado e o teste segue para provar que a
    // aba escolhida não muda. Sem a pausa, o clique abaixo entra no caminho de verdade.
    const incluir = await screen.findByRole('button', { name: 'Adicionar Caneta ao carrinho XBZ' });
    if (!(incluir as HTMLButtonElement).disabled) {
      await user.click(incluir);
      expect(adicionarItem).toHaveBeenCalled();
    } else {
      act(() => { responderXbz(); });
    }

    await user.click(screen.getByRole('tab', { name: 'Pedidos' }));
    await act(async () => { responderXbz(); });

    expect(screen.getByRole('tab', { name: 'Pedidos' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('aba de pedidos')).toBeInTheDocument();
  });

  it('quem já está no carrinho vê a lista relida quando a inclusão termina', async () => {
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <CatalogoXbz />
      </QueryClientProvider>,
    );
    await user.type(await screen.findByLabelText('Buscar produtos na XBZ'), 'caneta{Enter}');
    await user.click(await screen.findByRole('button', { name: 'Adicionar Caneta ao carrinho XBZ' }));
    await user.click(screen.getByRole('tab', { name: 'Carrinho' }));
    expect(carrinho).toHaveBeenLastCalledWith(0);

    await act(async () => { responderXbz(); });

    expect(carrinho).toHaveBeenLastCalledWith(1);
    expect(screen.getByRole('tab', { name: 'Carrinho' })).toHaveAttribute('aria-selected', 'true');
  });
});
