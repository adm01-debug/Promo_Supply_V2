import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SolicitacaoCard } from "@/components/compras/SolicitacaoCard";
// O cartao passou a mostrar os anexos da solicitacao (SolicitacaoAnexos, que usa
// TanStack Query). Esta suite renderiza o cartao de proposito sem
// QueryClientProvider: o painel entra mudo para o teste seguir medindo so o que
// mede. Mesma convencao de src/pages/solicitacoes/__tests__/solicitacoesLimparFiltros.test.tsx.
vi.mock("@/components/compras/SolicitacaoAnexos", () => ({ SolicitacaoAnexos: () => null }));
import type { Solicitacao } from "@/types/legacyTypes";

vi.mock("@/lib/feedbackToast", () => ({
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn() },
}));

const solicitacao = {
  id: "11111111-1111-4111-8111-111111111111",
  itemNumber: "SOL-000001",
  empresa: "Acme",
  produto: "Caneca",
  quantidade: 10,
  quantidadeReal: 10,
  tipo: "PE_LISO",
  status: "AGUARDANDO_COTACAO",
  vendedor: "Compras",
  prazoEntrega: new Date(Date.now() + 10 * 86400000).toISOString(),
  createdAt: new Date().toISOString(),
} as unknown as Solicitacao;

describe("SolicitacaoCard - triagem de pedido sem valor", () => {
  it("pedido sem valor avisa e oferece a correcao", () => {
    const onInformarValor = vi.fn();
    render(
      <MemoryRouter>
        <SolicitacaoCard
          solicitacao={solicitacao}
          valorEstimadoAusente
          onInformarValor={onInformarValor}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText(/sem valor estimado/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Informar valor estimado da solicitação SOL-000001/i }));
    expect(onInformarValor).toHaveBeenCalledTimes(1);
  });

  it("solicitacao normal nao mostra o aviso", () => {
    render(
      <MemoryRouter>
        <SolicitacaoCard solicitacao={solicitacao} />
      </MemoryRouter>,
    );
    expect(screen.queryByText(/sem valor estimado/i)).toBeNull();
  });
});