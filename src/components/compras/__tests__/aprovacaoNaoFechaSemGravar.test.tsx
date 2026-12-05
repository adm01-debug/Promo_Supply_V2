import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PendingApprovalsList } from "@/components/compras/PendingApprovalsList";

// QA J3-12: approveStep/rejectStep nunca lancam -- capturam tudo, empurram para
// o DLQ e devolvem false. O catch do confirmApprove era codigo morto e o modal
// fechava e limpava o comentario mesmo com a gravacao recusada: o aprovador
// achava que havia decidido e a solicitacao ficava parada.

const estado = vi.hoisted(() => ({ gravou: false }));

const passo = {
  id: "s1",
  workflow_id: "wf-1",
  etapa: 1,
  prazo_limite: "2026-03-10T12:00:00.000Z",
  created_at: "2026-03-01T12:00:00.000Z",
  delegacao_id: null,
};

const workflow = {
  id: "wf-1",
  solicitacao_id: "sol-1",
  valor: 1500,
  created_at: "2026-03-01T10:00:00.000Z",
  prazo_limite: "2026-03-10T12:00:00.000Z",
  total_etapas: 1,
  solicitacoes: { numero: "SOL-1", titulo: "Compra de uniformes", prioridade: "normal" },
  categorias: { nome: "Uniformes" },
};

const { approveSpy } = vi.hoisted(() => ({ approveSpy: vi.fn() }));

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
    workflows: [workflow],
    allWorkflows: [workflow],
    allHistory: [],
    approveStep: approveSpy,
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

// O botao "Aprovar" do card so abre o modal; quem grava e o "Aprovar
// Solicitacao" do rodape do DetailsModal.
const abrirModalDeAprovacao = () => {
  fireEvent.click(screen.getByRole("button", { name: "Aprovar" }));
};
const botaoQueGrava = () => screen.findByRole("button", { name: /Aprovar Solicita/i });

describe("PendingApprovalsList - gravacao recusada (QA J3-12)", () => {
  beforeEach(() => {
    approveSpy.mockReset();
    estado.gravou = false;
  });

  it("mantem o modal aberto quando a aprovacao nao foi gravada", async () => {
    approveSpy.mockResolvedValue(false);
    render(<PendingApprovalsList />);
    abrirModalDeAprovacao();

    fireEvent.click(await botaoQueGrava());

    await vi.waitFor(() => expect(approveSpy).toHaveBeenCalledTimes(1));
    // A decisao nao foi registrada: o modal nao pode se fechar como se tivesse sido.
    expect(await botaoQueGrava()).toBeInTheDocument();
  });

  it("fecha o modal quando a aprovacao foi gravada", async () => {
    approveSpy.mockResolvedValue(true);
    render(<PendingApprovalsList />);
    abrirModalDeAprovacao();

    fireEvent.click(await botaoQueGrava());

    await vi.waitFor(() =>
      expect(screen.queryByRole("button", { name: /Aprovar Solicita/i })).not.toBeInTheDocument(),
    );
  });
});
