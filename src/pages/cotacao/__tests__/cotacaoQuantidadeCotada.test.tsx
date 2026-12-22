import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

/**
 * Etapa F2 (J2-02) - o modal de cotacao manual coletava a quantidade ofertada
 * pelo fornecedor e `Cotacao.tsx` a descartava: gravava
 * `quantidade: solicitacao.quantidade`. Com oferta parcial (saldo/lote minimo)
 * o `valor_total` da cotacao saia inflado (valor_unitario x quantidade pedida),
 * o comparativo escolhia o fornecedor errado e a OC saia com um valor que o
 * fornecedor nunca ofertou.
 */

const estado = vi.hoisted(() => ({
  criadas: [] as Record<string, unknown>[],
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

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({}) } }));
vi.mock('@/lib/feedbackToast', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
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
    cotacoes: [],
    createCotacao: vi.fn(async (input: Record<string, unknown>) => {
      estado.criadas.push(input);
      return { id: 'cot-1' };
    }),
    selectCotacao: vi.fn(),
  }),
}));
vi.mock('@/features/auth', () => ({ useAuth: () => ({ organizationId: 'org-1', hasRole: () => true }) }));

// Filhos que nao participam do caminho da cotacao manual.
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

// O modal real continua montado: o teste digita nele.
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: any) => (open ? <div>{children}</div> : null),
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/select', () => {
  const Ctx = React.createContext<{ valor: string; aoTrocar?: (v: string) => void }>({ valor: '' });
  const Select = ({ value, onValueChange, children }: any) => (
    <Ctx.Provider value={{ valor: value ?? '', aoTrocar: onValueChange }}>{children}</Ctx.Provider>
  );
  const SelectTrigger = () => null;
  const SelectValue = () => null;
  const SelectContent = ({ children }: any) => {
    const { valor, aoTrocar } = React.useContext(Ctx);
    return (
      <select data-testid="opcoes" value={valor} onChange={(e) => aoTrocar?.(e.target.value)}>
        {children}
      </select>
    );
  };
  const SelectItem = ({ value, children }: any) => <option value={value}>{children}</option>;
  return { Select, SelectContent, SelectItem, SelectTrigger, SelectValue };
});

import Cotacao from '../Cotacao';

const abrirModal = () => {
  render(<Cotacao />);
  fireEvent.click(screen.getByText(/ADD QUOTE/i));
};

beforeEach(() => {
  estado.criadas = [];
});

describe('Cotacao manual grava a quantidade ofertada pelo fornecedor', () => {
  it('oferta parcial (60 de 200) vai ao banco como 60, nao como a quantidade da solicitacao', async () => {
    abrirModal();

    const zeros = screen.getAllByPlaceholderText('0');
    fireEvent.change(screen.getByPlaceholderText('0,00'), { target: { value: '12.5' } });
    fireEvent.change(zeros[0], { target: { value: '60' } });
    fireEvent.change(zeros[1], { target: { value: '7' } });
    fireEvent.change(screen.getAllByTestId('opcoes')[0], { target: { value: 'forn-1' } });
    fireEvent.submit(document.querySelector('form') as HTMLFormElement);

    await waitFor(() => expect(estado.criadas).toHaveLength(1));
    expect(estado.criadas[0]).toMatchObject({
      solicitacao_id: 'sol-1',
      fornecedor_id: 'forn-1',
      valor_unitario: 12.5,
      quantidade: 60,
    });
    // A marca do defeito: 200 e a quantidade da solicitacao.
    expect(estado.criadas[0].quantidade).not.toBe(200);
  });

  it('a linha do formulario diz que a oferta e parcial e sobre quanto o total sera calculado', () => {
    abrirModal();
    fireEvent.change(screen.getAllByPlaceholderText('0')[0], { target: { value: '60' } });

    const aviso = screen.getByText(/Oferta parcial/i);
    expect(aviso.textContent).toContain('60 de 200');
    expect(aviso.textContent).toContain('faltam 140');
  });
});
