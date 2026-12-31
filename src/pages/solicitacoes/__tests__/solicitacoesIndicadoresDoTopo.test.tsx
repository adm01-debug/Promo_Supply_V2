/**
 * E051: os cartoes do topo somavam so a pagina carregada. A #1440 corrigiu e a #1449
 * apagou a ligacao sem que nenhum teste reclamasse: os testes simulavam
 * `useSolicitacoesKPIs`, mas nada cobrava que a tela o usasse. Este cobra.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Solicitacoes from '../Solicitacoes';

const VAZIO = { total: 0, pendentes: 0, emCotacao: 0, aprovadas: 0, concluidas: 0, valorTotal: 0 };
const banco = { kpis: VAZIO, loading: false };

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

vi.mock("@/components/compras/executive/ExecutiveMetricCard", () => ({
  ExecutiveMetricCard: ({ title, value, subtitle }: { title: string; value: number; subtitle?: string }) => (
    <p>{`${title}: ${value}${subtitle ? ` (${subtitle})` : ''}`}</p>
  ),
}));
vi.mock("@/components/compras/NovaSolicitacaoModal", () => ({ NovaSolicitacaoModal: () => null }));
vi.mock("@/components/compras/IAAdvisor", () => ({
  IAAdvisor: ({ stats }: { stats: { pending: number } }) => <p>conselheiro: {stats.pending}</p>,
}));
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
    kpis: banco.kpis,
    loading: banco.loading,
  }),
}));
vi.mock("@/features/solicitacoes/hooks/useFluxosAprovacao", () => ({
  useFluxosAprovacao: () => ({ fluxos: {}, historicos: {}, loading: false }),
}));
// O nome do vendedor vem do mapa id -> nome do perfil do gestor.
const nomes = new Map<string, string>([['u-ana', 'Ana'], ['u-bruno', 'Bruno']]);
vi.mock("@/features/solicitacoes/hooks/useNomesDeGestor", () => ({
  useNomesDeGestor: () => nomes,
}));

// `aprovador_id` e' o nome da coluna no banco e e' o que o filtro Gestor/Aprovador
// da #1491 compara.
const comGestor = (id: string, titulo: string, aprovador: string) => ({
  id, numero: id.toUpperCase(), titulo, quantidade: 10, tipo: 'produto', status: 'pendente',
  departamento: 'Marketing', observacoes: null, data_necessidade: null, valor_estimado: 1000,
  tenant_id: 't1', aprovador_id: aprovador, solicitante_id: 'user-1', fornecedor: null,
  created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-01T10:00:00Z',
});

beforeEach(() => {
  estado.solicitacoes = [
    comGestor('sol-a', 'Canecas do fornecedor A', 'u-ana'),
    comGestor('sol-b', 'Camisetas do fornecedor B', 'u-bruno'),
  ];
  estado.totalCount = 296;
  banco.loading = false;
  estado.loading = false;
  estado.error = null;
});

const renderPagina = () =>
  render(
    <MemoryRouter>
      <Solicitacoes />
    </MemoryRouter>,
  );

describe('Solicitacoes - indicadores do topo com o total do banco (E051)', () => {
  it('mostra os totais do banco, nao os da pagina', () => {
    banco.kpis = { ...VAZIO, total: 296, pendentes: 120, emCotacao: 30, valorTotal: 987654 };
    renderPagina();

    expect(screen.getByText('Total de Solicitações: 296')).toBeInTheDocument();
    expect(screen.getByText('Aguardando Cotação: 150')).toBeInTheDocument();
    expect(screen.getByText('Volume Estimado: 987654')).toBeInTheDocument();
    expect(screen.getByText('conselheiro: 150')).toBeInTheDocument();
  });

  it.each([
    ['carregando', { ...VAZIO, total: 296, pendentes: 120 }, true],
    ['leitura falhou', VAZIO, false],
  ])('%s: fica o numero da pagina, dito como da pagina', (_caso, kpis, loading) => {
    banco.kpis = kpis;
    banco.loading = loading;
    renderPagina();

    expect(screen.getByText(/^Aguardando Cotação: 2 \(Somente estas 2 desta página, de 296\)$/)).toBeInTheDocument();
    expect(screen.getByText(/^Volume Estimado: 2000 \(Somente estas 2/)).toBeInTheDocument();
  });
});
