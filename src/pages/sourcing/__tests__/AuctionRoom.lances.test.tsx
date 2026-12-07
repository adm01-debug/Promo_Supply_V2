/**
 * J11-12 / J11-14: a sala lia `licitacao_lances` por `licitacao_id` usando um
 * `sourcing_events.id` (FK de outra tabela), entao a lista ficava eternamente vazia
 * enquanto a tela anunciava "AO VIVO" e mostrava o budget do evento como "Melhor Lance".
 * O card de anti-sniping prometia prorrogacao automatica que nao existe no sistema.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type React from 'react';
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
  registrarLance: { mutate: vi.fn(), isPending: false },
};

const useAuctionBidsMock = vi.fn((_eventId: string | null) => estadoBids);

vi.mock('@/hooks/useLicitacoes', () => ({
  useSourcingEventDetails: () => estadoEvento,
}));

vi.mock('@/hooks/useSourcingWorkflow', () => ({
  useAuctionBids: (eventId: string | null) => useAuctionBidsMock(eventId),
}));

// Radix Select nao abre no jsdom; um <select> nativo exercita o mesmo contrato (value/onValueChange).
vi.mock('@/components/ui/select', () => ({
  Select: ({ value, onValueChange, children }: { value: string; onValueChange: (v: string) => void; children: React.ReactNode }) => (
    <select value={value} onChange={(e) => onValueChange(e.target.value)}>
      <option value="">(nenhum)</option>
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectItem: ({ value, children }: { value: string; children: React.ReactNode }) => (
    <option value={value}>{children}</option>
  ),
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
  invitations: [
    { id: 'inv1', fornecedor_id: 'forn1', status: 'viewed', fornecedor: { razao_social: 'Fornecedor Alfa' } },
    { id: 'inv2', fornecedor_id: 'forn2', status: 'declined', fornecedor: { razao_social: 'Fornecedor Beta' } },
  ],
  lots: [],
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
  estadoBids.registrarLance.mutate.mockClear();
  estadoBids.registrarLance.isPending = false;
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

    expect(screen.getByText('Fornecedor Alfa', { selector: 'span' })).toBeInTheDocument();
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

describe('AuctionRoom — registrar lance (CRUD-03)', () => {
  it('evento ao vivo mostra o formulario com botao desabilitado ate escolher fornecedor e valor', () => {
    tela();
    expect(screen.getByRole('heading', { name: 'Registrar lance' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Registrar lance' })).toBeDisabled();
  });

  it('digitar o valor sem escolher fornecedor continua sem permitir o envio', () => {
    tela();
    fireEvent.change(screen.getByLabelText('Valor do lance'), { target: { value: '7.500,50' } });
    expect(screen.getByRole('button', { name: 'Registrar lance' })).toBeDisabled();
    expect(estadoBids.registrarLance.mutate).not.toHaveBeenCalled();
  });

  it('envia o lance do convidado escolhido, com o valor em pt-BR convertido para numero', () => {
    tela();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'inv1' } });
    fireEvent.change(screen.getByLabelText('Valor do lance'), { target: { value: '7.500,50' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar lance' }));

    expect(estadoBids.registrarLance.mutate).toHaveBeenCalledTimes(1);
    expect(estadoBids.registrarLance.mutate.mock.calls[0][0]).toEqual({
      invitationId: 'inv1',
      fornecedorId: 'forn1',
      amount: 7500.5,
      lotId: null,
    });
  });

  it('convidado que recusou nao aparece como opcao de lance', () => {
    tela();
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['(nenhum)', 'Fornecedor Alfa']);
  });

  it('evento fora de in_progress nao oferece formulario', () => {
    estadoEvento.event = evento({ status: 'evaluation' });
    tela();
    expect(screen.queryByRole('button', { name: 'Registrar lance' })).toBeNull();
    expect(screen.getByText(/Lances só podem ser registrados enquanto o leilão está ao vivo/)).toBeInTheDocument();
  });
});
