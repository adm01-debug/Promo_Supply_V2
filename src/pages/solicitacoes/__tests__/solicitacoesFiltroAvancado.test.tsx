/**
 * E052 (B1-294, B3-370, B3-452): o painel de filtro avancado coletava empresas,
 * prioridades, periodo e valor, mas "Aplicar" chamava `onApply={() => {}}` e nada
 * era aplicado; vendedor e fornecedor existiam no contrato sem campo na interface.
 *
 * Este teste monta a pagina com duas solicitacoes de gestores diferentes,
 * marca um gestor no painel e cobra que a lista mude. Cobre a LIGACAO.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

// O painel usa Radix (Sheet/Accordion), que mede elementos para abrir o painel.
if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Solicitacoes from '../Solicitacoes';

const estado = {
  solicitacoes: [] as Array<Record<string, unknown>>,
  totalCount: 0,
  loading: false,
  error: null as Error | null,
  refetch: vi.fn(),
};

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
    rpc: async () => ({ data: null, error: null }),
    channel: () => ({ on: () => ({ subscribe: () => ({ unsubscribe: () => undefined }) }) }),
    removeChannel: () => undefined,
  },
}));

vi.mock("@/components/compras/NovaSolicitacaoModal", () => ({ NovaSolicitacaoModal: () => null }));
vi.mock("@/components/compras/IAAdvisor", () => ({ IAAdvisor: () => null }));
// Le anexos pelo react-query; o card da lista nao precisa deles aqui.
vi.mock("@/components/compras/SolicitacaoAnexos", () => ({ SolicitacaoAnexos: () => null }));
vi.mock("@/components/compras/BulkPlanningConsole", () => ({ BulkPlanningConsole: () => null }));
vi.mock("@/components/filtros/SavedFiltersMenu", () => ({ SavedFiltersMenu: () => null }));
vi.mock("@/lib/feedbackToast", () => ({
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));
vi.mock("@/hooks/useAccountFilters", () => ({
  useAccountFilters: (_k: string, defaults: Record<string, unknown>) => ({
    loading: false,
    filters: defaults,
    patchFilters: vi.fn(),
  }),
}));
vi.mock("@/hooks/useClearFiltersFlow", () => ({
  useClearFiltersFlow: () => ({ requestClear: vi.fn(), ConfirmDialog: () => null }),
}));
vi.mock("@/hooks/useRealtimeSubscription", () => ({ useRealtimeSubscription: () => undefined }));
vi.mock("@/features/auth", () => ({
  useAuth: () => ({ user: { id: "user-1" }, availableEmpresas: [] }),
}));
vi.mock("@/features/empresas/hooks/useEmpresaFilter", () => ({
  useEmpresaFilter: () => ({ empresaIds: [] }),
}));
vi.mock("@/features/solicitacoes", () => ({
  useSolicitacoes: () => ({
    solicitacoes: estado.solicitacoes,
    totalCount: estado.totalCount,
    loading: estado.loading,
    error: estado.error,
    updateStatus: vi.fn(),
    bulkDelete: vi.fn(),
    bulkUpdateStatus: vi.fn(),
    refetch: estado.refetch,
  }),
  useSolicitacoesKPIs: () => ({
    kpis: { total: 2, pendentes: 0, emCotacao: 0, aprovadas: 0, concluidas: 0, valorTotal: 0 },
    loading: false,
  }),
}));
vi.mock("@/features/solicitacoes/hooks/useFluxosAprovacao", () => ({
  useFluxosAprovacao: () => ({ fluxos: {}, historicos: {}, loading: false }),
}));
// O nome do gestor vem do mapa id -> nome do perfil.
const nomes = new Map<string, string>([['u-ana', 'Ana'], ['u-bruno', 'Bruno']]);
vi.mock("@/features/solicitacoes/hooks/useNomesDeGestor", () => ({
  useNomesDeGestor: () => nomes,
}));

const base = (id: string, titulo: string, aprovador: string | null) => ({
  id,
  numero: id.toUpperCase(),
  titulo,
  quantidade: 10,
  tipo: 'produto',
  status: 'pendente',
  departamento: 'Marketing',
  observacoes: null,
  data_necessidade: null,
  valor_estimado: 1000,
  tenant_id: 't1',
  aprovador_id: aprovador,
  solicitante_id: 'user-1',
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-01T10:00:00Z',
  fornecedor: null,
});

beforeEach(() => {
  estado.solicitacoes = [
    base('sol-a', 'Canecas do fornecedor A', 'u-ana'),
    base('sol-b', 'Camisetas do fornecedor B', 'u-bruno'),
  ];
  estado.totalCount = 2;
  estado.loading = false;
  estado.error = null;
});

const renderPagina = () =>
  render(
    <MemoryRouter>
      <Solicitacoes />
    </MemoryRouter>,
  );

describe('Solicitacoes - filtro avancado aplica de verdade (E052)', () => {
  it('marcar um gestor no painel remove da lista a solicitacao de outro gestor', async () => {
    const user = userEvent.setup();
    renderPagina();

    expect(screen.getByText('Canecas do fornecedor A')).toBeInTheDocument();
    expect(screen.getByText('Camisetas do fornecedor B')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Filtros Avançados' }));
    await user.click(await screen.findByText('Gestor/Aprovador'));
    await user.click(await screen.findByLabelText("Bruno"));
    await user.click(screen.getByRole("button", { name: /Apply Filters/i }));

    await waitFor(() => {
      expect(screen.getByText('Camisetas do fornecedor B')).toBeInTheDocument();
    });
    expect(screen.queryByText('Canecas do fornecedor A')).not.toBeInTheDocument();
  });

  it('reabrir o painel mostra o filtro que foi aplicado, e nao o estado da primeira abertura', async () => {
    const user = userEvent.setup();
    renderPagina();

    await user.click(screen.getByRole('button', { name: 'Filtros Avançados' }));
    await user.click(await screen.findByText('Gestor/Aprovador'));
    await user.click(await screen.findByLabelText('Bruno'));
    await user.click(screen.getByRole('button', { name: /Apply Filters/i }));

    await waitFor(() => {
      expect(screen.queryByText('Canecas do fornecedor A')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Filtros Avançados' }));
    await user.click(await screen.findByText('Gestor/Aprovador'));
    expect(await screen.findByLabelText('Bruno')).toBeChecked();
    expect(screen.getByLabelText('Ana')).not.toBeChecked();
  });
});

describe('Solicitacoes - vendedor da venda nao e o gestor aprovador', () => {
  const comVendedores = () => {
    estado.solicitacoes = [
      { ...base('sol-a', 'Canecas do fornecedor A', 'u-ana'), vendedor_nome: 'Carla Dias', vendedor_email: 'carla@promo.com' },
      // Sem nome no payload: o e-mail e' o rotulo.
      { ...base('sol-b', 'Camisetas do fornecedor B', 'u-ana'), vendedor_nome: null, vendedor_email: 'davi@promo.com' },
    ];
  };

  it('filtra pelo vendedor do Champions, mesmo com o mesmo gestor nas duas', async () => {
    comVendedores();
    const user = userEvent.setup();
    renderPagina();

    await user.click(screen.getByRole('button', { name: 'Filtros Avançados' }));
    await user.click(await screen.findByText('Vendedor'));
    expect(await screen.findByLabelText('Carla Dias')).toBeInTheDocument();
    await user.click(screen.getByLabelText('davi@promo.com'));
    await user.click(screen.getByRole('button', { name: /Apply Filters/i }));

    await waitFor(() => {
      expect(screen.queryByText('Canecas do fornecedor A')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Camisetas do fornecedor B')).toBeInTheDocument();
  });

  it('mostra o vendedor no kanban e, na lista, separado do gestor', async () => {
    comVendedores();
    const user = userEvent.setup();
    renderPagina();

    expect(screen.getByText('Vendedor: Carla Dias')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /LIST/ }));
    expect(await screen.findByTestId('solicitacao-vendedor-sol-a')).toHaveTextContent('Vendedor: Carla Dias');
    expect(screen.getAllByText('Gestor: Ana')).toHaveLength(2);
  });

  it('sem vendedor gravado o painel diz que nao ha e o card nao inventa um', async () => {
    const user = userEvent.setup();
    renderPagina();

    expect(screen.queryByText(/^Vendedor:/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Filtros Avançados' }));
    await user.click(await screen.findByText('Vendedor'));
    expect(await screen.findByText('Nenhum vendedor nas solicitações carregadas.')).toBeInTheDocument();
  });
});
