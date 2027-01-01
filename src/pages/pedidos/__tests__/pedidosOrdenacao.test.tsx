import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Pedidos from "@/pages/pedidos/Pedidos";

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

vi.mock("@/features/empresas/hooks/useEmpresaFilter", () => ({
  useEmpresaFilter: () => ({ empresaIds: [] }),
}));

vi.mock("@/hooks/useFornecedores", () => ({
  useFornecedores: () => ({ fornecedores: [] }),
}));

vi.mock("@/features/pedidos", () => ({
  usePedidos: () => ({
    pedidos: [
      {
        id: "P-novo-barato",
        numero: "PO-0002",
        status: "aprovado",
        data_emissao: "2026-02-10T10:00:00.000Z",
        data_previsao: "2026-03-10T10:00:00.000Z",
        valor_total: 100,
        fornecedor: { razao_social: "Alfa" },
      },
      {
        id: "P-antigo-caro",
        numero: "PO-0001",
        status: "aprovado",
        data_emissao: "2026-01-05T10:00:00.000Z",
        data_previsao: "2026-02-05T10:00:00.000Z",
        valor_total: 900,
        fornecedor: { razao_social: "Beta" },
      },
    ],
    loading: false,
    refetch: vi.fn(),
    bulkUpdateStatus: vi.fn(),
  }),
  usePedidosKPIs: () => ({ kpis: {} }),
}));

vi.mock("@/components/compras/EnhancedBulkActionsBar", () => ({
  EnhancedBulkActionsBar: () => null,
  defaultBulkActions: [],
}));

vi.mock("@/pages/pedidos/PedidoDetailsDialog", () => ({
  PedidoDetailsDialog: () => null,
}));

const renderPedidos = () =>
  render(
    <MemoryRouter>
      <Pedidos />
    </MemoryRouter>,
  );

// Ordem em que os pedidos aparecem na tabela: as linhas sao <motion.tr>, que nao
// expoe role="row" no jsdom, entao a ordem e lida pelo texto do numero.
const ordemNaTabela = () => screen.getAllByText(/^#PO-/).map((celula) => celula.textContent);

describe("Pedidos - cabecalho ordenavel", () => {
  it("comeca pela data de emissao decrescente", () => {
    renderPedidos();

    expect(ordemNaTabela()).toEqual(["#PO-0002", "#PO-0001"]);
  });

  it("ordena por volume total ao clicar no cabecalho e inverte no segundo clique", () => {
    renderPedidos();

    const cabecalhoVolume = screen.getByRole("button", { name: /volume total/i });
    fireEvent.click(cabecalhoVolume);
    expect(ordemNaTabela()).toEqual(["#PO-0001", "#PO-0002"]);

    fireEvent.click(cabecalhoVolume);
    expect(ordemNaTabela()).toEqual(["#PO-0002", "#PO-0001"]);
  });

  it("anuncia a direcao da ordenacao no cabecalho da coluna", () => {
    renderPedidos();

    const cabecalhoReferencia = screen.getByRole("columnheader", { name: /refer/i });
    expect(cabecalhoReferencia).toHaveAttribute("aria-sort", "descending");

    fireEvent.click(screen.getByRole("button", { name: /refer/i }));
    expect(cabecalhoReferencia).toHaveAttribute("aria-sort", "ascending");
  });
});
