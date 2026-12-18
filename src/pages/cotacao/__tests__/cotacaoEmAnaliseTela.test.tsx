/**
 * 'analisando' e valor do CHECK `cotacoes_status_check` e destino valido de
 * 'pendente' em `validate_cotacao_status_transition`, mas nenhuma tela o
 * gravava. Aqui provamos a confirmacao e a gravacao a partir da tela: o
 * `RankingCotacoes` entra como dublê que so expoe o `onAnalisar`, porque o
 * botao em si ja esta provado em rankingCotacoesAnalise.test.tsx.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const estado = vi.hoisted(() => ({
  cotacoes: [] as Record<string, unknown>[],
  marcarEmAnalise: vi.fn((_id: string) => Promise.resolve(true)),
  erro: vi.fn(),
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
vi.mock('@/lib/feedbackToast', () => ({
  toast: { error: (m: string) => estado.erro(m), success: vi.fn(), info: vi.fn() },
}));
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
    marcarEmAnalise: estado.marcarEmAnalise,
  }),
}));
vi.mock('@/features/auth', () => ({ useAuth: () => ({ organizationId: 'org-1', hasRole: () => true }) }));

// Filhos que nao participam do aviso de moeda.
vi.mock('@/components/compras/BuscaAutomatica', () => ({ BuscaAutomatica: () => null }));
// Dublê: so expoe o gatilho e o bloqueio que a tela passa, sem o visual.
vi.mock('@/components/compras/RankingCotacoes', () => ({
  RankingCotacoes: ({ cotacoes, acoes }: any) => (
    <div>
      {cotacoes.map((c: any) => (
        <button
          key={c.id}
          type="button"
          data-testid={`analisar-${c.id}`}
          disabled={Boolean(acoes?.motivoBloqueioAnalise?.(c.id))}
          title={acoes?.motivoBloqueioAnalise?.(c.id) ?? ''}
          onClick={() => acoes?.onAnalisar?.(c.id)}
        >
          analisar {c.fornecedor}
        </button>
      ))}
    </div>
  ),
}));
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

const linha = (id: string, status: string) => ({
  id,
  numero: `COT-${id}`,
  status,
  fornecedor_id: 'forn-1',
  fornecedor: { nome_fantasia: 'Alfa', razao_social: 'Alfa LTDA' },
  valor_unitario: 10,
  quantidade: 200,
  prazo_entrega: 7,
  valor_frete: 0,
  condicao_pagamento: 'À vista',
  valor_total: 2000,
  currency: 'BRL',
  selecionada: false,
  score_preco: 0, score_prazo: 0, score_qualidade: 0, score_total: 0,
});

beforeEach(() => {
  estado.cotacoes = [linha('a', 'pendente')];
  estado.marcarEmAnalise.mockClear();
  estado.marcarEmAnalise.mockResolvedValue(true);
  estado.erro.mockClear();
});

describe('marcar cotacao em analise pela tela', () => {
  it('nao grava antes de confirmar', async () => {
    render(<Cotacao />);
    fireEvent.click(await screen.findByTestId('analisar-a'));
    expect(await screen.findByTestId('confirmacao-analise-cotacao')).toBeInTheDocument();
    expect(estado.marcarEmAnalise).not.toHaveBeenCalled();
  });

  it('a confirmacao diz que nao volta para pendente', async () => {
    render(<Cotacao />);
    fireEvent.click(await screen.findByTestId('analisar-a'));
    const dialogo = await screen.findByTestId('confirmacao-analise-cotacao');
    expect(dialogo).toHaveTextContent('Alfa');
    expect(dialogo).toHaveTextContent('não volta a "Pendente"');
  });

  it('confirmar grava com o id da cotacao e fecha', async () => {
    render(<Cotacao />);
    fireEvent.click(await screen.findByTestId('analisar-a'));
    fireEvent.click(await screen.findByTestId('confirmar-analise-cotacao'));
    await waitFor(() => expect(estado.marcarEmAnalise).toHaveBeenCalledWith('a'));
    await waitFor(() => expect(screen.queryByTestId('confirmacao-analise-cotacao')).toBeNull());
  });

  it('se o banco recusar, a confirmacao fica aberta', async () => {
    estado.marcarEmAnalise.mockResolvedValue(false);
    render(<Cotacao />);
    fireEvent.click(await screen.findByTestId('analisar-a'));
    fireEvent.click(await screen.findByTestId('confirmar-analise-cotacao'));
    await waitFor(() => expect(estado.marcarEmAnalise).toHaveBeenCalled());
    expect(screen.getByTestId('confirmacao-analise-cotacao')).toBeInTheDocument();
  });

  it('cotacao ja em analise tem o gatilho bloqueado, sem chamar o banco', async () => {
    estado.cotacoes = [linha('a', 'analisando')];
    render(<Cotacao />);
    const gatilho = await screen.findByTestId('analisar-a');
    expect(gatilho).toBeDisabled();
    expect(gatilho).toHaveAttribute('title', 'Esta proposta já está em análise.');
    expect(estado.marcarEmAnalise).not.toHaveBeenCalled();
  });

  it('cotacao aprovada explica que o banco so admite entrar em analise de pendente', async () => {
    estado.cotacoes = [linha('a', 'aprovada')];
    render(<Cotacao />);
    expect(await screen.findByTestId('analisar-a')).toHaveAttribute(
      'title',
      expect.stringContaining('a partir de pendente'),
    );
  });
});
