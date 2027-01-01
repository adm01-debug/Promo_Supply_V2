import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Solicitacoes from "@/pages/solicitacoes/Solicitacoes";

const estado = vi.hoisted(() => ({
  solicitacoes: [] as Array<Record<string, unknown>>,
  totalCount: 0,
  loading: false,
  error: null as string | null,
  refetch: vi.fn(),
  ultimaChamada: undefined as Record<string, unknown> | undefined,
}));

interface OpcoesCapturadas {
  scope: string;
  screenLabel?: string;
  describeActiveFilters: () => Array<{ key: string; label: string; value: unknown }>;
  takeSnapshot: () => { searchTerm: string; statusFilter: string; tipoFilter: string; advancedFilters: Record<string, unknown> };
  applySnapshot: (s: { searchTerm: string; statusFilter: string; tipoFilter: string; advancedFilters: Record<string, unknown> }) => void;
  performClear: () => string[];
}

const captured = vi.hoisted(() => ({
  opts: null as null | OpcoesCapturadas,
  requestClear: vi.fn(),
}));

const empresaIdsVazio: string[] = [];

vi.mock("@/integrations/supabase/client", () => {
  const consulta: Record<string, unknown> = {};
  for (const metodo of ["select", "eq", "in", "not", "order", "range", "limit", "update", "insert", "delete", "single", "maybeSingle"]) {
    consulta[metodo] = () => consulta;
  }
  consulta.then = (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
    Promise.resolve({ data: [], error: null, count: 0 }).then(resolve, reject);
  return { supabase: { from: () => consulta, channel: () => ({ on: () => ({ subscribe: () => undefined }) }), removeChannel: () => undefined } };
});

vi.mock("@/components/compras/NovaSolicitacaoModal", () => ({
  NovaSolicitacaoModal: () => null,
}));

vi.mock("@/components/compras/IAAdvisor", () => ({
  IAAdvisor: () => null,
}));

// O Planning Console faz a consulta propria dele (lotes aguardando cotacao) com
// useQuery; aqui nao ha QueryClientProvider e o que se mede e a chamada DA PAGINA.
vi.mock("@/components/compras/BulkPlanningConsole", () => ({
  BulkPlanningConsole: () => null,
}));

// O menu de filtros salvos le `saved_filters` com useQuery: mesma razao do mock
// acima -- aqui nao ha QueryClientProvider.
vi.mock("@/components/filtros/SavedFiltersMenu", () => ({
  SavedFiltersMenu: () => null,
}));

// `initialFilters` precisa ser o real: `temFiltroAtivo` compara valorMin/valorMax
// com ele. So o componente e trocado por um no-op.
vi.mock("@/components/compras/FiltrosAvancados", async (original) => ({
  ...(await original<typeof import("@/components/compras/FiltrosAvancados")>()),
  FiltrosAvancados: () => null,
}));

vi.mock("@/lib/feedbackToast", () => ({
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn() },
}));

vi.mock("@/hooks/useAccountFilters", () => ({
  useAccountFilters: (_k: string, defaults: Record<string, unknown>) => ({
    loading: false,
    filters: defaults,
    patchFilters: vi.fn(),
  }),
}));

vi.mock("@/hooks/useClearFiltersFlow", () => ({
  useClearFiltersFlow: (opts: Record<string, (...a: never[]) => unknown>) => {
    captured.opts = opts as unknown as typeof captured.opts;
    return { requestClear: captured.requestClear, ConfirmDialog: <div data-testid="confirm-limpar" /> };
  },
}));

vi.mock("@/hooks/useRealtimeSubscription", () => ({
  useRealtimeSubscription: () => undefined,
}));

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ user: { id: "user-1" } }),
}));

vi.mock("@/features/empresas/hooks/useEmpresaFilter", () => ({
  useEmpresaFilter: () => ({ empresaIds: empresaIdsVazio }),
}));

vi.mock("@/features/solicitacoes", () => ({
  useSolicitacoes: (filtros: Record<string, unknown>) => {
    estado.ultimaChamada = filtros;
    return {
      solicitacoes: estado.solicitacoes,
      totalCount: estado.totalCount,
      loading: estado.loading,
      error: estado.error,
      updateStatus: vi.fn(),
      bulkUpdateStatus: vi.fn(),
      refetch: estado.refetch,
    };
  },
  // E051: os cartoes do topo leem o total do banco por esta RPC.
  useSolicitacoesKPIs: () => ({
    kpis: { total: 0, pendentes: 0, emCotacao: 0, aprovadas: 0, concluidas: 0, valorTotal: 0 },
    loading: false,
  }),
}));

vi.mock("@/features/solicitacoes/hooks/useFluxosAprovacao", () => ({
  useFluxosAprovacao: () => ({ fluxos: {}, historicos: {}, loading: false }),
}));

// A pagina resolve o nome do gestor com useQuery; este teste nao monta
// QueryClientProvider e nao esta medindo esse dado - o mapa fica vazio.
const semNomes = new Map<string, string>();
vi.mock("@/features/solicitacoes/hooks/useNomesDeGestor", () => ({
  useNomesDeGestor: () => semNomes,
}));

const renderSolicitacoes = () =>
  render(
    <MemoryRouter>
      <Solicitacoes />
    </MemoryRouter>,
  );

beforeEach(() => {
  estado.solicitacoes = [];
  estado.totalCount = 0;
  estado.loading = false;
  estado.error = null;
  estado.refetch = vi.fn();
  estado.ultimaChamada = undefined;
  captured.opts = null;
  captured.requestClear = vi.fn();
});

const opcoes = () => {
  expect(captured.opts).not.toBeNull();
  return captured.opts!;
};

// A tela importava `useClearFiltersFlow` (Solicitacoes.tsx:3) e nunca o montava: nao
// havia como limpar os filtros de uma vez e o atalho global (evento
// `request-clear-filters`, que so o hook escuta) nao fazia nada aqui.
describe("Solicitacoes - limpar filtros", () => {
  it("monta o hook com o escopo da tela e renderiza o dialogo de confirmacao", () => {
    renderSolicitacoes();

    expect(opcoes().scope).toBe("solicitacoes");
    expect(screen.getByTestId("confirm-limpar")).toBeInTheDocument();
  });

  it("sem filtro ativo o botao nao aparece", () => {
    renderSolicitacoes();

    expect(screen.queryByTestId("solicitacoes-limpar-filtros")).not.toBeInTheDocument();
  });

  it("com status filtrado o botao aparece e chama requestClear sem zerar nada", () => {
    renderSolicitacoes();

    fireEvent.click(screen.getByRole("button", { name: /Meus Itens/i }));
    const botao = screen.getByTestId("solicitacoes-limpar-filtros");

    fireEvent.click(botao);

    expect(captured.requestClear).toHaveBeenCalledTimes(1);
    expect(opcoes().takeSnapshot().statusFilter).toBe("OWN");
  });

  it("performClear zera os filtros e applySnapshot os devolve", () => {
    renderSolicitacoes();

    fireEvent.click(screen.getByRole("button", { name: /Meus Itens/i }));
    const anterior = opcoes().takeSnapshot();
    expect(anterior.statusFilter).toBe("OWN");

    act(() => { opcoes().performClear(); });
    expect(opcoes().takeSnapshot()).toMatchObject({ searchTerm: "", statusFilter: "todas", tipoFilter: "todos" });
    expect(screen.queryByTestId("solicitacoes-limpar-filtros")).not.toBeInTheDocument();

    act(() => { opcoes().applySnapshot(anterior); });
    expect(opcoes().takeSnapshot().statusFilter).toBe("OWN");
    expect(screen.getByTestId("solicitacoes-limpar-filtros")).toBeInTheDocument();
  });

  it("descreve os quatro grupos de filtro para o relatorio da limpeza", () => {
    renderSolicitacoes();

    expect(opcoes().describeActiveFilters().map((c) => c.key)).toEqual([
      "searchTerm",
      "statusFilter",
      "tipoFilter",
      "advancedFilters",
    ]);
  });
});
