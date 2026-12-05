import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { PendingApprovalsList } from "@/components/compras/PendingApprovalsList";

// QA J3-18/J3-19: a lista casava a etapa pendente contra `workflows`, que o hook
// filtra por status='pending'. O workflow que subiu por escalonamento ficava de
// fora e o card caia nos fallbacks: valor R$ 0,00, numero de solicitacao
// inventado a partir do id do workflow, solicitante "Sistema" e categoria
// "Geral" -- o chefe aprovava sem saber quanto estava liberando nem quem pediu.

const passo = {
  id: "s1",
  workflow_id: "wf-escalado",
  etapa: 2,
  prazo_limite: "2026-03-10T12:00:00.000Z",
  created_at: "2026-03-01T12:00:00.000Z",
  delegacao_id: null,
};

const workflowEscalado = {
  id: "wf-escalado",
  solicitacao_id: "sol-77",
  status: "escalated",
  valor: 48250,
  created_at: "2026-03-01T10:00:00.000Z",
  prazo_limite: "2026-03-10T12:00:00.000Z",
  total_etapas: 3,
  solicitacoes: {
    numero: "SOL-0077",
    titulo: "Reposicao de mochilas",
    prioridade: "normal",
    solicitante_id: "u-9",
    solicitante: { full_name: "Carla Dias" },
  },
  categorias: { nome: "Mochilas" },
};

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
    reprocessarSemAprovador: vi.fn(async () => 0),
  }),
}));

vi.mock("@/hooks/useApprovalWorkflow", () => ({
  useApprovalWorkflow: () => ({
    pendingSteps: [passo],
    // Exatamente o estado real: o escalado NAO esta em `workflows`.
    workflows: [],
    allWorkflows: [workflowEscalado],
    allHistory: [],
    approveStep: vi.fn(),
    rejectStep: vi.fn(),
    loading: false,
    error: null,
    fetchPendingSteps: vi.fn(),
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

describe("PendingApprovalsList - etapa de workflow escalado (QA J3-18/J3-19)", () => {
  it("mostra o valor real, nao R$ 0,00", () => {
    render(<PendingApprovalsList />);

    expect(screen.getByText(/48\.250,00/)).toBeInTheDocument();
    expect(screen.queryByText(/R\$\s*0,00/)).not.toBeInTheDocument();
  });

  it("mostra o numero da solicitacao, nao um pedaco do id do workflow", () => {
    render(<PendingApprovalsList />);

    expect(screen.getByText(/SOL-0077/)).toBeInTheDocument();
    expect(screen.queryByText(/wf-escal/)).not.toBeInTheDocument();
  });

  it("mostra quem pediu e a categoria, em vez de \"Sistema\" e \"Geral\"", () => {
    render(<PendingApprovalsList />);

    expect(screen.getByText(/Carla Dias/)).toBeInTheDocument();
    expect(screen.getByText(/Mochilas/)).toBeInTheDocument();
    expect(screen.queryByText(/^Sistema$/)).not.toBeInTheDocument();
  });
});
