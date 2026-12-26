import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("@/features/auth", () => ({ useAuth: () => ({ organizationId: "org-1" }) }));

import { DetailsModal } from "@/components/compras/pending-approvals/ApprovalModals";
import type { PendingApprovalItem } from "@/components/compras/pending-approvals/pendingApprovalsData";

const item: PendingApprovalItem = {
  id: "ap-1",
  workflow_id: "wf-1",
  solicitacao_id: "sol-1",
  solicitacao_numero: "SC-0001",
  descricao: "50 camisetas brancas",
  solicitante: "Fulano",
  valor: 2500,
  categoria: "Vestuario",
  data_solicitacao: "2026-11-20T10:00:00Z",
  prazo_limite: "2026-11-25T10:00:00Z",
  etapa_atual: 1,
  total_etapas: 2,
  aprovadores_anteriores: ["Gestor A"],
  urgente: false,
  alcadaDD135Label: "Faixa 2",
  prioridade: "media",
  escalado: false,
};

describe("DetailsModal - selo de IA", () => {
  it("nao afirma IA ativa no rodape da aprovacao: nenhuma decisao automatica acontece ali", () => {
    render(
      <DetailsModal open onOpenChange={() => {}} approval={item} approveComment="" onApproveCommentChange={() => {}} />,
    );

    expect(screen.queryByText(/IA Decision Support/i)).toBeNull();
    // O campo de comentario continua existindo: a remocao foi so do selo.
    expect(screen.getByLabelText(/Comentários da Aprovação/i)).toBeTruthy();
  });
});