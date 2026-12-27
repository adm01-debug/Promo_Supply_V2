/**
 * `sourcing_response_items` era gravado ao registrar a proposta e nunca lido: o
 * comparativo so mostrava o total. Aqui cobramos preco e prazo por lote na tela.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const banco = {
  itens: [] as Array<Record<string, unknown>>,
  erro: null as Error | null,
  filtro: [] as unknown[],
};

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => ({
      select: () => ({
        in: (coluna: string, ids: string[]) => {
          banco.filtro = [tabela, coluna, ids];
          return Promise.resolve({ data: banco.erro ? null : banco.itens, error: banco.erro });
        },
      }),
    }),
  },
}));
vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, tenantId: 't1', organizationId: 't1' }),
}));

const evento = {
  id: 'e1',
  numero: 'SRC-000001',
  title: 'Cotacao de canetas',
  description: 'desc',
  status: 'evaluation',
  type: 'rfq',
  currency: 'BRL',
  budget_estimate: 1000,
  created_at: '2026-12-01T09:00:00Z',
  closes_at: '2026-12-10T09:00:00Z',
  award_deadline: null,
  criteria: [],
  lots: [
    { id: 'l1', nome: 'Caneta azul', quantidade: 100, unidade: 'UN' },
    { id: 'l2', nome: 'Caneta preta', quantidade: 50, unidade: 'UN' },
  ],
  invitations: [],
  responses: [
    { id: 'r1', fornecedor_id: 'f1', total_preco: 900, total_score: null, created_at: '2026-12-02T09:00:00Z', fornecedor: { razao_social: 'Alfa' } },
    { id: 'r2', fornecedor_id: 'f2', total_preco: 1200, total_score: null, created_at: '2026-12-02T10:00:00Z', fornecedor: { razao_social: 'Beta' } },
  ],
};

vi.mock('@/hooks/useLicitacoes', () => ({
  useSourcingEventDetails: () => ({ event: evento, loadingEvent: false }),
}));
vi.mock('@/hooks/useSourcingWorkflow', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/hooks/useSourcingWorkflow')>();
  const parada = { mutate: vi.fn(), isPending: false };
  return {
    ...real,
    useSourcingWorkflow: () => ({
      alterarStatus: parada,
      adjudicar: parada,
      registrarProposta: parada,
      removerConvite: parada,
      reabrirConvite: parada,
      convidarFornecedor: parada,
    }),
    useFornecedoresParaConvite: () => ({ data: [] }),
  };
});

// O acesso ao portal tem teste proprio (AcessoPortalCard.test.tsx) e precisa de AuthProvider.
vi.mock('../AcessoPortalCard', () => ({ AcessoPortalCard: () => null }));

import RFxDetails from '../RFxDetails';

const abrirComparativo = () => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/sourcing/e1']}>
        <Routes>
          <Route path="/sourcing/:id" element={<RFxDetails />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByText('Ver Comparativo de Propostas'));
};

const item = (response_id: string, lot_id: string, preco_unitario: number, preco_total: number, prazo_dias: number | null) => ({
  id: `${response_id}-${lot_id}`,
  response_id,
  lot_id,
  preco_unitario,
  preco_total,
  prazo_dias,
});

beforeEach(() => {
  banco.erro = null;
  banco.filtro = [];
  banco.itens = [item('r1', 'l1', 5, 500, 20), item('r2', 'l1', 7, 700, 10), item('r2', 'l2', 10, 500, null)];
});

describe('RFxDetails — comparativo por lote', () => {
  it('mostra preco, total e prazo de cada proposta em cada lote', async () => {
    abrirComparativo();

    const azul = within((await screen.findByRole('rowheader', { name: /Caneta azul/ })).closest('tr') as HTMLElement);
    const [alfa, beta] = azul.getAllByRole('cell');
    expect(alfa).toHaveTextContent(/5,00.*Total do lote:.*500,00.*Prazo: 20 dias.*Menor preço/);
    expect(alfa).not.toHaveTextContent('Menor prazo');
    expect(beta).toHaveTextContent(/7,00.*Prazo: 10 dias.*Menor prazo/);
    expect(beta).not.toHaveTextContent('Menor preço');

    const preta = within(screen.getByRole('rowheader', { name: /Caneta preta/ }).closest('tr') as HTMLElement);
    const [alfaPreta, betaPreta] = preta.getAllByRole('cell');
    expect(alfaPreta).toHaveTextContent('Sem preço neste lote');
    expect(betaPreta).toHaveTextContent('Prazo não informado');
    // Uma oferta so no lote: nada a destacar.
    expect(betaPreta).not.toHaveTextContent('Menor preço');

    expect(banco.filtro).toEqual(['sourcing_response_items', 'response_id', ['r1', 'r2']]);
  });

  it('falha de leitura aparece como erro, nao como proposta sem preco', async () => {
    banco.erro = new Error('permissão negada');
    abrirComparativo();

    expect(await screen.findByText(/Não foi possível carregar os preços por lote: permissão negada/)).toBeInTheDocument();
    expect(screen.queryByText('Sem preço neste lote')).toBeNull();
  });

  it('proposta sem item gravado mostra estado vazio', async () => {
    banco.itens = [];
    abrirComparativo();

    expect(await screen.findByText('As propostas deste evento não têm preço por lote registrado.')).toBeInTheDocument();
  });
});
