/**
 * O card de "Compliance de Fornecedores" mostrava 98% fixo. Agora sai de
 * supplier_documents: fornecedor ativo com documento pendente, rejeitado ou
 * vencido nao conta como em dia.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const navigateMock = vi.fn();
vi.mock('react-router-dom', () => ({ useNavigate: () => navigateMock }));

vi.mock('@/features/auth', () => ({ useAuth: () => ({ organizationId: 'org-1' }) }));

const docs = vi.hoisted(() => ({ docs: [] as { fornecedor_id: string; status: string }[] }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      if (tabela === 'v_fornecedores_ativos') {
        return { select: async () => ({ data: [{ id: 'f1' }, { id: 'f2' }, { id: 'f3' }, { id: 'f4' }], error: null }) };
      }
      return { select: async () => ({ data: docs.docs, error: null }) };
    },
  },
}));

vi.mock('@/hooks/useDashboardKPIs', () => ({
  useDashboardKPIs: () => ({
    loading: false,
    kpis: {
      economiaPercentual: 4,
      volumeMes: 100000,
      comparisons: { volume: { trend: 0 } },
    },
  }),
}));

import { DashboardInsights } from '@/components/compras/DashboardInsights';

const renderPage = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><DashboardInsights /></QueryClientProvider>);
};

beforeEach(() => {
  navigateMock.mockReset();
  docs.docs = [
    { fornecedor_id: 'f1', status: 'approved' },
    { fornecedor_id: 'f2', status: 'expired' },
    { fornecedor_id: 'f3', status: 'pending' },
    { fornecedor_id: 'f4', status: 'approved' },
  ];
});

describe('DashboardInsights', () => {
  it('troca o 98% fixo pelo percentual calculado dos documentos', async () => {
    renderPage();

    await waitFor(() => expect(screen.getByText(/50% dos fornecedores ativos/)).toBeTruthy());
    expect(screen.getByText(/\(2 de 4\)/)).toBeTruthy();
    expect(screen.queryByText(/98%/)).toBeNull();
  });

  it('calcula o potencial de economia pela meta interna e pela economia atual', () => {
    renderPage();

    // 100.000 x (15% - 4%) = 11.000
    expect(screen.getByText(/R\$\s?11\.000/)).toBeTruthy();
    expect(screen.queryByText(/benchmark de 18%/)).toBeNull();
  });
});