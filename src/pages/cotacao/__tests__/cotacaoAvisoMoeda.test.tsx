/**
 * `cotacoes.currency` e `cotacoes.moeda` existem em producao desde 20260507204452
 * e nenhuma tela as lia: o comparativo soma e ordena os valores com
 * `formatCurrency` (BRL fixo). Aqui provamos o aviso que aparece antes do
 * comparativo quando ha proposta em outra moeda.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const estado = vi.hoisted(() => ({
  cotacoes: [] as Record<string, unknown>[],
}));

vi.mock('react-router-dom', () => ({
  useSearchParams: () => [new URLSearchParams('id=sol-1'), vi.fn()],
  useParams: () => ({}),
  useNavigate: () => vi.fn(),
  useLocation: () => ({ pathname: '/cotacao', search: '?id=sol-1' }),
}));
vi.mock('react-markdown', () => ({ default: ({ children }: any) => <div>{children}</div> }));
vi.mock('framer-motion', () => ({
  motion: { div: ({ children, ...p }: any) => <div {...p}>{children}</div> },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}));

// `fetchRegisteredQuotes` consulta o banco: aqui nao ha linha registrada, entao a
// unica fonte de cotacao do teste e o `useCotacoes` mockado abaixo.
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({ eq: () => ({ not: () => Promise.resolve({ data: [], error: null }) }) }),
      }),
    }),
  },
}));
vi.mock('@/lib/feedbackToast', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));
vi.mock('@/features/solicitacoes', () => ({
  useSolicitacoes: () => ({
    solicitacoes: [{
      id: 'sol-1', numero: 'SOL-1', titulo: 'Caneca', tipo: 'brinde',
      quantidade: 200, unidade: 'un', valor_estimado: 5000, prioridade: 'normal',
      departamento: 'MKT', produto_id: null,
    }],
    loading: false,
  }),
}));
vi.mock('@/hooks/useFornecedores', () => ({
  useFornecedores: () => ({ fornecedores: [{ id: 'forn-1', razao_social: 'Alfa LTDA', nome_fantasia: 'Alfa' }] }),
}));
vi.mock('@/features/cotacoes', () => ({
  useCotacoesComPedido: () => ({ pedidosPorCotacao: {}, verificando: false, erroVerificacao: null }),
  useCotacoes: () => ({
    cotacoes: estado.cotacoes,
    createCotacao: vi.fn(),
    selectCotacao: vi.fn(),
  }),
}));
vi.mock('@/features/auth', () => ({ useAuth: () => ({ organizationId: 'org-1', hasRole: () => true }) }));

// Filhos que nao participam do aviso de moeda.
vi.mock('@/components/compras/BuscaAutomatica', () => ({ BuscaAutomatica: () => null }));
vi.mock('@/components/compras/RankingCotacoes', () => ({ RankingCotacoes: () => null }));
vi.mock('@/components/compras/AISupplierSuggestion', () => ({ AISupplierSuggestion: () => null }));
vi.mock('@/components/compras/ComparadorCotacoes', () => ({ ComparadorCotacoes: () => null }));
vi.mock('@/components/compras/VisualComparadorCotacoes', () => ({ VisualComparadorCotacoes: () => null }));
vi.mock('@/components/compras/PriceHistoryModal', () => ({ PriceHistoryModal: () => null }));
vi.mock('@/components/compras/StrategicQuoteTable', () => ({ StrategicQuoteTable: () => null }));
vi.mock('@/components/compras/NeuralFollowUpMonitor', () => ({ NeuralFollowUpMonitor: () => null }));
vi.mock('@/components/compras/SupplierEcosystemSection', () => ({ SupplierEcosystemSection: () => null }));
vi.mock('@/components/ui/illustrated-empty-state', () => ({ IllustratedEmptyState: () => null }));
vi.mock('@/features/layout/components/ModuleErrorBoundary', () => ({
  ModuleErrorBoundary: ({ children }: any) => <>{children}</>,
}));
vi.mock('@/components/organisms/ElitePageWrapper', () => ({
  ElitePageWrapper: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/atoms/EliteButton', () => ({
  EliteButton: ({ children, loading: _loading, ...p }: any) => <button type="button" {...p}>{children}</button>,
}));

import Cotacao from '../Cotacao';

const linha = (id: string, currency: string | null, moeda?: string | null) => ({
  id,
  numero: `COT-${id}`,
  status: 'pendente',
  fornecedor_id: 'forn-1',
  fornecedor: { nome_fantasia: 'Alfa', razao_social: 'Alfa LTDA' },
  valor_unitario: 10,
  quantidade: 200,
  prazo_entrega: 7,
  valor_frete: 0,
  condicao_pagamento: 'À vista',
  valor_total: 2000,
  currency,
  moeda,
  selecionada: false,
  score_preco: 0, score_prazo: 0, score_qualidade: 0, score_total: 0,
});

beforeEach(() => {
  estado.cotacoes = [];
});

describe('aviso de moeda na tela de cotacao', () => {
  it('tudo em real nao mostra aviso', async () => {
    estado.cotacoes = [linha('a', 'BRL'), linha('b', 'BRL')];
    render(<Cotacao />);
    expect(await screen.findByText(/Quotation Benchmarking/)).toBeInTheDocument();
    expect(screen.queryByTestId('aviso-moeda-cotacoes')).toBeNull();
  });

  it('proposta em dolar junto com real avisa que o comparativo nao converte', async () => {
    estado.cotacoes = [linha('a', 'BRL'), linha('b', 'USD')];
    render(<Cotacao />);
    const aviso = await screen.findByTestId('aviso-moeda-cotacoes');
    expect(aviso).toHaveTextContent('Há proposta em USD junto com proposta em BRL');
    expect(aviso).toHaveTextContent('converta antes de decidir');
  });

  it('todas em euro avisam sem falar em mistura', async () => {
    estado.cotacoes = [linha('a', 'EUR'), linha('b', 'EUR')];
    render(<Cotacao />);
    expect(await screen.findByTestId('aviso-moeda-cotacoes')).toHaveTextContent(
      'Todas as propostas estão em EUR, não em BRL',
    );
  });

  it('currency vazia cai na coluna legada moeda', async () => {
    estado.cotacoes = [linha('a', null, 'JPY')];
    render(<Cotacao />);
    expect(await screen.findByTestId('aviso-moeda-cotacoes')).toHaveTextContent('Todas as propostas estão em JPY');
  });
});
