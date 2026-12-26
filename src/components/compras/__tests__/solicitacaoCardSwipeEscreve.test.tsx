import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SolicitacaoCard } from "@/components/compras/SolicitacaoCard";
// O cartao passou a mostrar os anexos da solicitacao (SolicitacaoAnexos, que usa
// TanStack Query). Esta suite renderiza o cartao de proposito sem
// QueryClientProvider: o painel entra mudo para o teste seguir medindo so o que
// mede. Mesma convencao de src/pages/solicitacoes/__tests__/solicitacoesLimparFiltros.test.tsx.
vi.mock("@/components/compras/SolicitacaoAnexos", () => ({ SolicitacaoAnexos: () => null }));
import type { Solicitacao } from "@/types/legacyTypes";

// QA J1-29: no celular, deslizar o card mostrava "Request #X approved" em verde
// e nada era gravado -- `Solicitacoes.tsx` renderizava o card sem
// onApprove/onReject/onArchive e o componente caia num toast de mentira.

const { toastSpy } = vi.hoisted(() => ({
  toastSpy: { success: vi.fn(), info: vi.fn(), error: vi.fn() },
}));

vi.mock("@/lib/feedbackToast", () => ({ toast: toastSpy }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));

const solicitacao = {
  id: "SOL-1",
  empresa: "Empresa Alfa",
  status: "AGUARDANDO_COTACAO",
  tipo: "COMPRA",
  prazoEntrega: new Date(Date.now() + 10 * 86400000).toISOString(),
} as unknown as Solicitacao;

const renderCard = (props: Partial<React.ComponentProps<typeof SolicitacaoCard>> = {}) =>
  render(
    <MemoryRouter>
      <SolicitacaoCard solicitacao={solicitacao} {...props} />
    </MemoryRouter>,
  );

describe("SolicitacaoCard - acoes do swipe (QA J1-29)", () => {
  it("nao oferece Aprovar, Rejeitar ou Arquivar quando nao ha handler que grave", () => {
    renderCard();

    expect(screen.queryByRole("button", { name: /Aprovar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Rejeitar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Arquivar/i })).not.toBeInTheDocument();
    expect(toastSpy.success).not.toHaveBeenCalled();
    expect(toastSpy.info).not.toHaveBeenCalled();
    expect(toastSpy.error).not.toHaveBeenCalled();
  });

  it("chama o handler real de aprovacao, sem confirmar nada por conta propria", () => {
    const onApprove = vi.fn();
    renderCard({ onApprove });

    fireEvent.click(screen.getByRole("button", { name: /Aprovar/i }));

    expect(onApprove).toHaveBeenCalledTimes(1);
    expect(toastSpy.success).not.toHaveBeenCalled();
  });

  it("chama o handler real de rejeicao", () => {
    const onReject = vi.fn();
    renderCard({ onReject });

    fireEvent.click(screen.getByRole("button", { name: /Rejeitar/i }));

    expect(onReject).toHaveBeenCalledTimes(1);
    expect(toastSpy.error).not.toHaveBeenCalled();
  });
});

// E053 / B3-463: solicitacao com fluxo de aprovacao em andamento nao se decide
// por gesto -- quem decide e a etapa em Aprovacoes. Antes o swipe de Aprovar
// aparecia e o servidor recusava (`fluxo_aberto`) depois do usuario ja' ter
// visto o gesto confirmado.
describe("SolicitacaoCard - gesto nao decide com fluxo aberto (E053)", () => {
  const fluxoAberto = {
    workflowId: "WF-1",
    status: "em_andamento",
    etapaAtual: 1,
    totalEtapas: 2,
    etapas: [],
  };

  it("esconde Aprovar e Rejeitar quando ha fluxo em andamento", () => {
    renderCard({ onApprove: vi.fn(), onReject: vi.fn(), fluxo: fluxoAberto as never });

    expect(screen.queryByRole("button", { name: /Aprovar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Rejeitar/i })).not.toBeInTheDocument();
  });

  it("esconde Aprovar quando a leitura do fluxo falhou (pode haver fluxo aberto)", () => {
    renderCard({
      onApprove: vi.fn(),
      onReject: vi.fn(),
      fluxoErro: new Error("RLS"),
    });

    expect(screen.queryByRole("button", { name: /Aprovar/i })).not.toBeInTheDocument();
  });

  it("mantem o gesto quando o fluxo ja' foi encerrado", () => {
    renderCard({
      onApprove: vi.fn(),
      fluxo: { ...fluxoAberto, status: "approved" } as never,
    });

    expect(screen.getByRole("button", { name: /Aprovar/i })).toBeInTheDocument();
  });
});
