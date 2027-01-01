/**
 * E052 (B1-294, B3-370, B3-452): o painel de filtro avancado coletava empresas,
 * prioridades, periodo e valor, mas "Aplicar" chamava `onApply={() => {}}` e nada
 * era aplicado; vendedor e fornecedor existiam no contrato sem campo na interface.
 *
 * Este teste monta a pagina com duas solicitacoes de vendedores diferentes,
 * marca um vendedor no painel e cobra que a lista mude. Cobre a LIGACAO.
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
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
  it('marcar um vendedor no painel remove da lista a solicitacao de outro vendedor', async () => {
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

  it.each([
    ['2026-12-29', '2026-12-29', ['Prazo dia 29', 'Criada dia 29 as 22h']],
    ['2026-12-28', '2026-12-28', ['Prazo dia 28']],
    ['2026-12-29', '', ['Prazo dia 29', 'Criada dia 29 as 22h', 'Prazo dia 30']],
    ['', '2026-12-29', ['Prazo dia 28', 'Prazo dia 29', 'Criada dia 29 as 22h']],
  ])('periodo de "%s" a "%s" inclui os dois dias', async (de, ate, esperados) => {
    const com = (id: string, titulo: string, data_necessidade: string | null, created_at: string) => ({ ...comGestor(id, titulo, 'u-ana'), data_necessidade, created_at });
    estado.solicitacoes = [
      com('p28', 'Prazo dia 28', '2026-12-28', '2026-12-01T10:00:00Z'),
      com('p29', 'Prazo dia 29', '2026-12-29', '2026-12-01T10:00:00Z'),
      com('p30', 'Prazo dia 30', '2026-12-30', '2026-12-01T10:00:00Z'),
      // 22h do dia 29 em Sao Paulo ja e dia 30 em Londres.
      com('c29', 'Criada dia 29 as 22h', null, '2026-12-30T01:00:00Z'),
    ];
    const user = userEvent.setup();
    renderPagina();
    await user.click(screen.getByRole('button', { name: 'Filtros Avançados' }));
    await screen.findByText('Gestor/Aprovador');
    if (!document.querySelector('input[type="date"]')) await user.click(screen.getByText(/per[ií]odo|data/i, { selector: 'button *, button' }));
    await waitFor(() => expect(document.querySelectorAll('input[type="date"]')).toHaveLength(2));
    const [campoDe, campoAte] = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="date"]'));
    if (de) fireEvent.change(campoDe, { target: { value: de } });
    if (ate) fireEvent.change(campoAte, { target: { value: ate } });
    await user.click(screen.getByRole('button', { name: /Apply Filters/i }));

    await waitFor(() => expect(screen.queryAllByText(/dia \d\d/).map((e) => e.textContent).sort()).toEqual([...esperados].sort()));
  });
});
