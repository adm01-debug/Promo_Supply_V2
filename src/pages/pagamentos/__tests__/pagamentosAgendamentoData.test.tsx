import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Pagamentos from "../Pagamentos";

// Etapa 247 (UI-12): a linha agendada mostra a data gravada.
// RB-008: agendar e do Finance; o Supply so mostra a data que o Finance gravou.
const { pagamentos, bulkUpdateStatus } = vi.hoisted(() => ({
  bulkUpdateStatus: vi.fn(async () => true),
  pagamentos: [
    {
      id: "pag-aprovado",
      numero: "PAG-APROVADO",
      status: "aprovado",
      valor: 500,
      data_vencimento: new Date(Date.now() + 10 * 24 * 3600 * 1000).toISOString(),
      numero_nf: "NF-50",
      fornecedor: { id: "f1", razao_social: "Fornecedor Aprovado" },
    },
    {
      id: "pag-agendado",
      numero: "PAG-AGENDADO",
      status: "agendado",
      valor: 700,
      data_vencimento: new Date(Date.now() + 20 * 24 * 3600 * 1000).toISOString(),
      data_agendamento: "2026-12-15",
      numero_nf: "NF-70",
      fornecedor: { id: "f2", razao_social: "Fornecedor Agendado" },
    },
  ],
}));

vi.mock("@/hooks/usePagamentos", () => ({
  usePagamentos: () => ({
    pagamentos,
    totalCount: pagamentos.length,
    loading: false,
    error: null,
    refetch: vi.fn(),
    bulkUpdateStatus,
  }),
  usePagamentosKPIs: () => ({
    kpis: { total: 2, pendentes: 2, atrasados: 0, pagos: 0, valorPendente: 1200, valorPago: 0 },
    isLoading: false,
  }),
}));

vi.mock("@/features/empresas/hooks/useEmpresaFilter", () => ({
  useEmpresaFilter: () => ({ empresaIds: [] }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
// A aba de auditoria depende do papel real; aqui a tela e exercitada sem ela.
vi.mock("@/features/auth", () => ({ useAuth: () => ({ hasRole: () => false }) }));
vi.mock("@/components/pagamentos/PagamentoDetailModal", () => ({ PagamentoDetailModal: () => null }));
vi.mock("@/components/pagamentos/PagamentoAdvancedKPIs", () => ({ PagamentoAdvancedKPIs: () => null }));
vi.mock("@/components/pagamentos/PagamentoFinancialDashboard", () => ({ PagamentoFinancialDashboard: () => null }));
vi.mock("@/components/pagamentos/PagamentoNotificationsWidget", () => ({ PagamentoNotificationsWidget: () => null }));
vi.mock("@/components/pagamentos/PagamentoExportPanel", () => ({ PagamentoExportPanel: () => null }));
vi.mock("@/components/pagamentos/PagamentoMobileCard", () => ({ PagamentoMobileCard: () => null }));

const renderPagina = () =>
  render(
    <MemoryRouter>
      <Pagamentos />
    </MemoryRouter>,
  );

describe("Pagamentos - agendamento e do Financeiro (UI-12, RB-008)", () => {
  beforeEach(() => {
    bulkUpdateStatus.mockClear();
  });

  it("o Supply nao agenda: selecionar um aprovado nao oferece AGENDAR nem grava status", () => {
    renderPagina();

    // indices: [0] = selecionar todos, [1] = PAG-APROVADO, [2] = PAG-AGENDADO
    fireEvent.click(screen.getAllByRole("checkbox")[1]);
    expect(screen.queryByRole("button", { name: /AGENDAR/i })).toBeNull();
    expect(bulkUpdateStatus).not.toHaveBeenCalled();
  });

  it("a linha do pagamento agendado mostra a data gravada, nao so o rotulo", () => {
    renderPagina();

    expect(screen.getByText(/AGENDADO: 15\/12\/2026/)).toBeInTheDocument();
  });
});