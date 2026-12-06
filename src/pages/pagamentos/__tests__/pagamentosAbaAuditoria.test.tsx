import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Pagamentos from "../Pagamentos";

/**
 * A trilha de auditoria financeira so e legivel por admin/coordinator (policy
 * "Admins can view all audit logs" em public.financial_audit_logs). A aba tem de
 * aparecer para esses papeis e nao aparecer para os outros.
 */

const { papel } = vi.hoisted(() => ({ papel: { admin: true } }));

vi.mock("@/hooks/usePagamentos", () => ({
  usePagamentos: () => ({
    pagamentos: [],
    totalCount: 0,
    loading: false,
    error: null,
    refetch: vi.fn(),
    markAsPaid: vi.fn(),
    approvePagamento: vi.fn(),
    bulkUpdateStatus: vi.fn(),
  }),
  usePagamentosKPIs: () => ({ kpis: null, isLoading: false }),
}));
vi.mock("@/features/empresas/hooks/useEmpresaFilter", () => ({
  useEmpresaFilter: () => ({ empresaIds: [] }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/features/auth", () => ({ useAuth: () => ({ hasRole: () => papel.admin }) }));
vi.mock("../TrilhaFinanceiraPanel", () => ({
  __esModule: true,
  default: () => <div>trilha-financeira-carregada</div>,
  TrilhaFinanceiraPanel: () => <div>trilha-financeira-carregada</div>,
}));
vi.mock("@/components/pagamentos/PagamentoDetailModal", () => ({ PagamentoDetailModal: () => null }));
vi.mock("@/components/pagamentos/PagamentoAdvancedKPIs", () => ({ PagamentoAdvancedKPIs: () => null }));
vi.mock("@/components/pagamentos/PagamentoFinancialDashboard", () => ({ PagamentoFinancialDashboard: () => null }));
vi.mock("@/components/pagamentos/PagamentoScheduleModal", () => ({ PagamentoScheduleModal: () => null }));
vi.mock("@/components/pagamentos/PagamentoNotificationsWidget", () => ({ PagamentoNotificationsWidget: () => null }));
vi.mock("@/components/pagamentos/PagamentoExportPanel", () => ({ PagamentoExportPanel: () => null }));
vi.mock("@/components/pagamentos/PagamentoMobileCard", () => ({ PagamentoMobileCard: () => null }));

const renderPagina = () =>
  render(
    <MemoryRouter>
      <Pagamentos />
    </MemoryRouter>,
  );

describe("Pagamentos - aba da trilha de auditoria financeira", () => {
  it("admin ve a aba e o painel carrega ao clicar", async () => {
    papel.admin = true;
    renderPagina();
    const aba = screen.getByRole("tab", { name: /AUDITORIA/i });
    // Radix Tabs ativa a aba no mouseDown/foco, nao no click sintetico.
    fireEvent.mouseDown(aba);
    expect(await screen.findByText("trilha-financeira-carregada")).toBeInTheDocument();
  });

  it("quem nao tem o papel nao ve a aba", () => {
    papel.admin = false;
    renderPagina();
    expect(screen.queryByRole("tab", { name: /AUDITORIA/i })).toBeNull();
  });
});
