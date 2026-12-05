import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PendingApprovalsList } from "@/components/compras/PendingApprovalsList";

// Critico #2: quando nenhuma regra de alcada atende a compra, o workflow entra
// como pending com zero etapas e ninguem consegue aprovar. O aviso e o botao
// "Reprocessar" so existem para o admin sair desse estado sem depender do
// navegador de quem criou a solicitacao.

const reprocessarSemAprovador = vi.fn(async () => 2);

const workflowSemAlcada = {
  id: "wf-sem-alcada",
  solicitacao_id: "sol-90",
  status: "pending",
  valor: 12500,
  created_at: "2026-03-01T10:00:00.000Z",
  prazo_limite: "2026-03-10T12:00:00.000Z",
  total_etapas: 0,
  rule_id: "regra-inexistente",
  solicitacoes: {
    numero: "SOL-0090",
    titulo: "Cabos HDMI",
    prioridade: "normal",
    solicitante_id: "u-9",
    solicitante: { full_name: "Carla Dias" },
  },
  categorias: { nome: "Eletronicos" },
};

const fetchPendingWorkflows = vi.fn();

vi.mock("@/features/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/auth")>()),
  useAuth: () => ({
    user: { id: "user-1", email: "dev@promo.test" },
    organizationId: "org-1",
    tenantId: "org-1",
    isLoading: false,
    isAdmin: true,
    isBuyer: false,
    hasRole: () => true,
    signOut: vi.fn(),
  }),
}));

vi.mock("@/hooks/useAlcadaSemRegra", () => ({
  useCallbackSemAlcada: () => ({
    registrarSemAlcada: vi.fn(async () => undefined),
    reprocessarSemAprovador,
  }),
}));

vi.mock("@/hooks/useApprovalWorkflow", () => ({
  useApprovalWorkflow: () => ({
    pendingSteps: [],
    workflows: [],
    allWorkflows: [workflowSemAlcada],
    allHistory: [],
    approveStep: vi.fn(),
    rejectStep: vi.fn(),
    loading: false,
    error: null,
    fetchPendingSteps: vi.fn(),
    fetchPendingWorkflows,
    fetchAllHistory: vi.fn(),
  }),
}));

vi.mock("@/hooks/useApprovalNotifications", () => ({
  useApprovalNotifications: () => ({
    notifications: [],
    unreadCount: 0,
    permissionGranted: false,
    checkApprovalDeadlines: vi.fn(),
    startMonitoring: () => () => undefined,
  }),
}));

vi.mock("@/lib/feedbackToast", () => ({
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

describe("PendingApprovalsList - workflow sem aprovador (critico #2)", () => {
  it("avisa e oferece reprocessar quando a solicitacao ficou sem etapa", () => {
    render(<PendingApprovalsList />);

    expect(screen.getByTestId("aprovacao-sem-aprovador")).toBeInTheDocument();
    expect(screen.getByText(/1 solicita/)).toBeInTheDocument();
  });

  it("reprocessar grava as etapas e recarrega a fila", async () => {
    render(<PendingApprovalsList />);

    fireEvent.click(screen.getByRole("button", { name: /Reprocessar/i }));

    await waitFor(() => expect(reprocessarSemAprovador).toHaveBeenCalledWith("org-1", "org-1"));
    await waitFor(() => expect(fetchPendingWorkflows).toHaveBeenCalled());
  });
});
