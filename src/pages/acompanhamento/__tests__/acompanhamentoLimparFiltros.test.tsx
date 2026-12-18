import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import Acompanhamento from "@/pages/acompanhamento/Acompanhamento";

const estado = vi.hoisted(() => ({
  erroPorTabela: {} as Record<string, { message: string } | null>,
  buscas: [] as string[],
}));

interface OpcoesCapturadas {
  scope: string;
  screenLabel?: string;
  describeActiveFilters: () => Array<{ key: string; label: string; value: unknown; format?: (v: unknown) => string }>;
  takeSnapshot: () => { searchTerm: string; filtroStatus: string; filtroSLA: string };
  applySnapshot: (s: { searchTerm: string; filtroStatus: string; filtroSLA: string }) => void;
  performClear: () => string[];
}

const captured = vi.hoisted(() => ({
  opts: null as null | OpcoesCapturadas,
  requestClear: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => {
  const criar = (tabela: string) => {
    const b: Record<string, unknown> = {};
    for (const m of ["select", "eq", "in", "not", "order", "limit", "range", "update", "insert", "delete"]) b[m] = () => b;
    b.then = (ok: (v: unknown) => unknown, err?: (e: unknown) => unknown) => {
      estado.buscas.push(tabela);
      return Promise.resolve({ data: [], error: estado.erroPorTabela[tabela] ?? null, count: 0 }).then(ok, err);
    };
    return b;
  };
  return { supabase: { from: (tabela: string) => criar(tabela) } };
});

vi.mock("@/lib/feedbackToast", () => ({
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock("@/hooks/useAccountFilters", () => ({
  useAccountFilters: () => ({
    filters: { searchTerm: "", filtroSLA: "todos" },
    loading: false,
    isAuthenticated: false,
    setFilters: vi.fn(),
    patchFilters: vi.fn(),
    clearFilters: vi.fn(async () => []),
    restoreFilters: vi.fn(),
    legacyStorageKey: "filters_acompanhamento",
  }),
}));

vi.mock("@/hooks/useClearFiltersFlow", () => ({
  useClearFiltersFlow: (opts: Record<string, (...args: never[]) => unknown>) => {
    captured.opts = opts as unknown as typeof captured.opts;
    return { requestClear: captured.requestClear, ConfirmDialog: <div data-testid="confirm-limpar" /> };
  },
}));

vi.mock("@/hooks/useRealtimeSubscription", () => ({
  useRealtimeSubscription: () => undefined,
}));

// O menu de filtros salvos le `saved_filters` com useQuery; aqui nao ha
// QueryClientProvider (mesma razao dos mocks acima) e o que se mede e o fluxo de
// limpar filtros DA PAGINA.
vi.mock("@/components/filtros/SavedFiltersMenu", () => ({ SavedFiltersMenu: () => null }));
vi.mock("@/components/compras/KanbanBoard", () => ({ KanbanBoard: () => null }));
vi.mock("@/components/compras/PedidoTimeline", () => ({ PedidoTimeline: () => null }));

const renderizar = () =>
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <Acompanhamento />
      </QueryClientProvider>
    </MemoryRouter>,
  );

beforeEach(() => {
  estado.erroPorTabela = {};
  estado.buscas = [];
  captured.opts = null;
  captured.requestClear = vi.fn();
});

const esperarTela = async () => await screen.findByPlaceholderText(/Pesquisar pedidos por ID/i);

const opcoes = () => {
  expect(captured.opts).not.toBeNull();
  return captured.opts!;
};

const abrirFiltros = async () => {
  fireEvent.click(screen.getByRole("button", { name: /FILTROS AVAN/i }));
  return await screen.findByText(/Status do Pedido/i);
};

// A tela importava `useClearFiltersFlow` (Acompanhamento.tsx:4) e nunca o montava:
// LIMPAR FILTROS zerava os campos direto, sem confirmacao, sem relatorio e sem
// desfazer, e o atalho global (evento `request-clear-filters`, que so o hook escuta)
// nao fazia nada aqui.
describe("Acompanhamento - limpar filtros passa pelo fluxo com confirmacao", () => {
  it("monta o hook com o escopo da tela e expoe o dialogo de confirmacao", async () => {
    renderizar();
    await esperarTela();

    expect(opcoes().scope).toBe("acompanhamento");
    expect(screen.getByTestId("confirm-limpar")).toBeInTheDocument();
  });

  it("descreve busca, status e SLA — o hook nao responde mais 'Nenhum filtro ativo'", async () => {
    renderizar();
    await esperarTela();

    fireEvent.change(screen.getByPlaceholderText(/Pesquisar pedidos por ID/i), { target: { value: "PO-77" } });
    await abrirFiltros();
    fireEvent.click(screen.getByRole("button", { name: /^Atrasados$/i }));

    const campos = opcoes().describeActiveFilters();
    expect(campos.find((c) => c.key === "searchTerm")?.value).toBe("PO-77");
    expect(campos.find((c) => c.key === "filtroSLA")?.value).toBe("atrasados");
    expect(campos.map((c) => c.key)).toContain("filtroStatus");
  });

  it("o botao LIMPAR FILTROS chama requestClear em vez de zerar direto", async () => {
    renderizar();
    await esperarTela();

    fireEvent.change(screen.getByPlaceholderText(/Pesquisar pedidos por ID/i), { target: { value: "PO-77" } });
    await abrirFiltros();

    // antes o botao so aparecia com status/SLA ativos; busca sozinha nao o mostrava
    fireEvent.click(screen.getByRole("button", { name: /LIMPAR FILTROS/i }));

    expect(captured.requestClear).toHaveBeenCalledTimes(1);
    // nada foi limpo ainda: quem limpa e o performClear, depois da confirmacao
    expect(opcoes().describeActiveFilters().find((c) => c.key === "searchTerm")?.value).toBe("PO-77");
  });

  it("performClear zera os tres filtros e applySnapshot os devolve", async () => {
    renderizar();
    await esperarTela();

    fireEvent.change(screen.getByPlaceholderText(/Pesquisar pedidos por ID/i), { target: { value: "PO-77" } });
    await abrirFiltros();
    fireEvent.click(screen.getByRole("button", { name: /^Atrasados$/i }));

    const anterior = opcoes().takeSnapshot();
    expect(anterior).toMatchObject({ searchTerm: "PO-77", filtroSLA: "atrasados" });

    await act(async () => { opcoes().performClear(); });
    expect(opcoes().takeSnapshot()).toMatchObject({ searchTerm: "", filtroStatus: "todos", filtroSLA: "todos" });

    await act(async () => { opcoes().applySnapshot(anterior); });
    expect(opcoes().takeSnapshot()).toMatchObject({ searchTerm: "PO-77", filtroSLA: "atrasados" });
  });
});
