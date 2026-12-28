import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

// Estes casos valem para a compra ligada; a pausa tem teste próprio.
vi.mock('../pausaCompraXbz', () => ({ COMPRA_XBZ_PAUSADA: null }));
const adicionarItem = vi.fn(async () => ({}));
vi.mock('@/hooks/useXbzIntegration', () => ({
  useXbzIntegration: () => ({ loading: false, adicionarItem }),
}));
vi.mock('@/hooks/useCatalogoPim', () => ({
  invokeBridgeSelect: vi.fn(async () => [{
    supplier_external_id: '23059', supplier_reference: '09182-CRE', name: 'Caneta', min_quantity: 50,
  }]),
}));

import { invokeBridgeSelect } from '@/hooks/useCatalogoPim';
import { XbzCatalogoTab } from '../XbzCatalogoTab';

describe('XbzCatalogoTab: quantidade', () => {
  it('começa no mínimo, bloqueia abaixo dele com o motivo e envia a quantidade digitada', async () => {
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <XbzCatalogoTab canAddToCart showPrices />
      </QueryClientProvider>,
    );
    await user.type(screen.getByLabelText('Buscar produtos na XBZ'), 'caneta{Enter}');

    const quantidade = await screen.findByLabelText('Quantidade de Caneta');
    expect(quantidade).toHaveValue(50);
    const botao = screen.getByRole('button', { name: 'Adicionar Caneta ao carrinho XBZ' });

    await user.clear(quantidade);
    await user.type(quantidade, '10');
    expect(screen.getByText('A quantidade mínima é 50.')).toBeInTheDocument();
    expect(botao).toBeDisabled();

    await user.clear(quantidade);
    await user.type(quantidade, '120');
    await user.click(botao);

    await waitFor(() => expect(adicionarItem).toHaveBeenCalledWith(23059, 120));
  });
});

describe('XbzCatalogoTab: busca', () => {
  it('só consulta o PIM com o termo digitado, e Buscar de novo relê o mesmo termo', async () => {
    const consulta = vi.mocked(invokeBridgeSelect);
    consulta.mockClear();
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <XbzCatalogoTab canAddToCart showPrices />
      </QueryClientProvider>,
    );
    await user.type(screen.getByLabelText('Buscar produtos na XBZ'), 'caneta{Enter}');
    await screen.findByLabelText('Quantidade de Caneta');

    // Duas leituras por busca (nome e código); nenhuma sem filtro de termo.
    const filtros = () => consulta.mock.calls.map(([, opcoes]) => Object.keys(opcoes?.filters ?? {}));
    expect(filtros()).toEqual([['supplier_code', 'name'], ['supplier_code', 'supplier_reference']]);

    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    await waitFor(() => expect(consulta).toHaveBeenCalledTimes(4));
  });
});
