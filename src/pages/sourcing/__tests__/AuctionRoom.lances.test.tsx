/**
 * J11-12 / J11-14: a sala lia `licitacao_lances` por `licitacao_id` usando um
 * `sourcing_events.id` (FK de outra tabela), entao a lista ficava eternamente vazia
 * enquanto a tela anunciava "AO VIVO" e mostrava o budget do evento como "Melhor Lance".
 * O card de anti-sniping prometia prorrogacao automatica que nao existe no sistema.
 */
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// O ResponsiveContainer do recharts mede o container com ResizeObserver; o jsdom do repo nao traz a API.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (!('ResizeObserver' in globalThis)) {
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = ResizeObserverStub;
}

const estadoEvento = {
  event: null as Record<string, unknown> | null,
  loadingEvent: false,
};

const estadoBids = {
  bids: [] as Array<Record<string, unknown>>,
  isLoading: false,
  error: null as Error | null,
  subscribeToBids: vi.fn(() => () => {}),
};

const useAuctionBidsMock = vi.fn((_eventId: string | null) => estadoBids);

vi.mock('@/hooks/useLicitacoes', () => ({
  useSourcingEventDetails: () => estadoEvento,
}));

vi.mock('@/hooks/useSourcingWorkflow', () => ({
  useAuctionBids: (eventId: string | null) => useAuctionBidsMock(eventId),
}));

import AuctionRoom from '../AuctionRoom';

const evento = (over: Record<string, unknown> = {}) => ({
  id: 'e1',
  numero: 'SRC-000001',
  title: 'Leilao de canetas',
  status: 'in_progress',
  type: 'auction',
  currency: 'BRL',
  budget_estimate: 10000,
  closes_at: '2026-12-31T23:59:00Z',
  invitations: [{ id: 'inv1' }, { id: 'inv2' }],
  ...over,
});

const tela = () =>
  render(
    <MemoryRouter initialEntries={['/sourcing/e1/auction']}>
      <Routes>
        <Route path="/sourcing/:id/auction" element={<AuctionRoom />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  useAuctionBidsMock.mockClear();
  estadoEvento.event = evento();
  estadoEvento.loadingEvent = false;
  estadoBids.bids = [];
  estadoBids.isLoading = false;
  estadoBids.error = null;
});

describe('AuctionRoom — lances vem de auction_bids (J11-12)', () => {
  it('pede os lances pelo id do evento de sourcing', () => {
    tela();
    expect(useAuctionBidsMock).toHaveBeenCalledWith('e1');
  });

  it('mostra os lances de auction_bids (amount/bid_time), nao campos de licitacao', () => {
    estadoBids.bids = [
      {
        id: 'b1',
        event_id: 'e1',
        fornecedor_id: 'forn1',
        amount: 8500,
        bid_time: '2026-12-01T10:30:00Z',
        status: 'valid',
        fornecedor: { razao_social: 'Fornecedor Alfa' },
      },
    ];
    tela();

    expect(screen.getByText('Fornecedor Alfa')).toBeInTheDocument();
    expect(screen.getAllByText(/8\.500,00/).length).toBeGreaterThan(0);
    expect(screen.getByText('Lances Válidos')).toBeInTheDocument();
  });

  it('sem lance nenhum, Melhor Lance fica vazio em vez de exibir o budget', () => {
    tela();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.getByText('Nenhum lance registrado')).toBeInTheDocument();
    expect(screen.queryByText(/10\.000,00/)).toBeNull();
  });

  it('erro de leitura aparece como alerta, nao como leilao vazio', () => {
    estadoBids.error = new Error('permission denied for table auction_bids');
    tela();
    const alerta = screen.getByRole('alert');
    expect(alerta).toHaveTextContent(/Não foi possível ler os lances/i);
    expect(alerta).toHaveTextContent(/permission denied/);
  });

  it('enquanto carrega nao afirma que nao houve lance', () => {
    estadoBids.isLoading = true;
    tela();
    expect(screen.queryByText(/Aguardando o primeiro lance/i)).toBeNull();
    expect(screen.queryByText(/Nenhum lance registrado neste evento/i)).toBeNull();
  });
});

describe('AuctionRoom — "AO VIVO" so quando esta ao vivo (J11-12)', () => {
  it('evento em andamento mostra AO VIVO', () => {
    tela();
    expect(screen.getByText('AO VIVO')).toBeInTheDocument();
  });

  it('evento em avaliacao nao anuncia AO VIVO', () => {
    estadoEvento.event = evento({ status: 'evaluation' });
    tela();
    expect(screen.queryByText('AO VIVO')).toBeNull();
    expect(screen.getByText('ENCERRADO — EM AVALIAÇÃO')).toBeInTheDocument();
    expect(screen.getByText(/Nenhum lance registrado neste evento/i)).toBeInTheDocument();
  });

  it('evento cancelado aparece como cancelado', () => {
    estadoEvento.event = evento({ status: 'cancelled' });
    tela();
    expect(screen.getByText('CANCELADO')).toBeInTheDocument();
  });
});

describe('AuctionRoom — anti-sniping nao e prometido (J11-14)', () => {
  it('a tela nao promete prorrogacao automatica', () => {
    tela();
    expect(screen.queryByText(/Anti-Sniping/i)).toBeNull();
    expect(screen.queryByText(/estenderão o leilão/i)).toBeNull();
    expect(screen.getByText(/Não há prorrogação automática/i)).toBeInTheDocument();
  });
});
