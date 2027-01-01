import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Pedidos from "@/pages/pedidos/Pedidos";

const estado = vi.hoisted(() => ({
  pedidos: [] as Array<Record<string, unknown>>,
  totalCount: 0,
  loading: false,
  error: null as string | null,
  refetch: vi.fn(),
  ultimaChamada: undefined as Record<string, unknown> | undefined,
}));

vi.mock("@/components/onboarding/OnboardingTour", () => ({
  OnboardingTour: () => null,
  useOnboardingTour: () => ({
    isOpen: false,
    setIsOpen: vi.fn(),
    complete: vi.fn(),
    skip: vi.fn(),
    restart: vi.fn(),
    isLoading: false,
    preference: null,
    isCompleted: false,
    isSkipped: false,
  }),
  pedidosTourSteps: [],
}));

vi.mock("@/lib/feedbackToast", () => ({
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn() },
}));

// array estavel: no app o hook real memoiza `empresaIds`, e uma identidade nova
// a cada render faria o efeito de reset de pagina disparar sempre.
const empresaIdsVazio: string[] = [];

vi.mock("@/features/empresas/hooks/useEmpresaFilter", () => ({
  useEmpresaFilter: () => ({ empresaIds: empresaIdsVazio }),
}));

vi.mock("@/hooks/useFornecedores", () => ({
  useFornecedores: () => ({ fornecedores: [] }),
}));

vi.mock("@/features/pedidos", () => ({
  usePedidos: (filtros: Record<string, unknown>) => {
    estado.ultimaChamada = filtros;
    return {
      pedidos: estado.pedidos,
      totalCount: estado.totalCount,
      loading: estado.loading,
      error: estado.error,
      refetch: estado.refetch,
      bulkUpdateStatus: vi.fn(),
    };
  },
  usePedidosKPIs: () => ({ kpis: {} }),
}));

vi.mock("@/components/compras/EnhancedBulkActionsBar", () => ({
  EnhancedBulkActionsBar: () => null,
  defaultBulkActions: [],
}));

vi.mock("@/pages/pedidos/PedidoDetailsDialog", () => ({
  PedidoDetailsDialog: () => null,
}));

const pedido = {
  id: "P-1",
  numero: "PO-0001",
  status: "aprovado",
  data_emissao: "2026-01-05T10:00:00.000Z",
  data_previsao: "2026-02-05T10:00:00.000Z",
  valor_total: 1500.5,
  fornecedor: { razao_social: "Fornecedor Beta" },
};

const renderPedidos = () =>
  render(
    <MemoryRouter>
      <Pedidos />
    </MemoryRouter>,
  );

beforeEach(() => {
  estado.pedidos = [];
  estado.totalCount = 0;
  estado.loading = false;
  estado.error = null;
  estado.refetch = vi.fn();
  estado.ultimaChamada = undefined;
});

// A tela importava `IllustratedEmptyState` (Pedidos.tsx:19) e nunca o montava: com
// `filteredPedidos` vazio o corpo da tabela saia sem nenhuma linha e sem texto, e o
// usuario nao sabia se o recorte nao casou ou se nao ha pedido nenhum.
describe("Pedidos - estado vazio", () => {
  it("sem pedido e sem filtro aponta o caminho da cotacao", () => {
    renderPedidos();

    expect(screen.getByTestId("pedidos-vazio")).toBeInTheDocument();
    expect(screen.getByText("Nenhum pedido em andamento")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Ver cotacoes/i })).toBeInTheDocument();
  });

  it("com filtro ativo o texto muda e oferece limpar os filtros", () => {
    estado.pedidos = [pedido];
    estado.totalCount = 1;
    renderPedidos();

    // a lista tem 1 pedido; a busca por um termo que nao casa zera o recorte
    fireEvent.change(screen.getByPlaceholderText(/Buscar por ID ou fornecedor/i), {
      target: { value: "nao-existe-zzz" },
    });

    expect(screen.getByText("Nenhum pedido neste recorte")).toBeInTheDocument();
    expect(screen.queryByText("Nenhum pedido em andamento")).not.toBeInTheDocument();
  });

  it("limpar filtros devolve a lista completa", () => {
    estado.pedidos = [pedido];
    estado.totalCount = 1;
    renderPedidos();

    const busca = screen.getByPlaceholderText(/Buscar por ID ou fornecedor/i);
    fireEvent.change(busca, { target: { value: "nao-existe-zzz" } });
    expect(screen.queryByText("#PO-0001")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Limpar filtros/i }));

    expect(screen.getByText("#PO-0001")).toBeInTheDocument();
    expect(screen.queryByTestId("pedidos-vazio")).not.toBeInTheDocument();
  });

  it("falha de carga nao mostra o estado vazio", () => {
    estado.error = "permission denied for table pedidos";
    renderPedidos();

    expect(screen.queryByTestId("pedidos-vazio")).not.toBeInTheDocument();
    expect(screen.getByText(/carregar os pedidos/i)).toBeInTheDocument();
  });
});
