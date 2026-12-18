import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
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

const renderCard = (status: string) =>
  render(
    <MemoryRouter>
      <SolicitacaoCard
        solicitacao={
          {
            id: "SOL-9",
            empresa: "Empresa Alfa",
            status,
            tipo: "COMPRA",
            prazoEntrega: new Date(Date.now() + 10 * 86400000).toISOString(),
          } as unknown as Solicitacao
        }
      />
    </MemoryRouter>,
  );

describe("SolicitacaoCard - todo botao de acao leva a um destino", () => {
  it("ENTREGUE: View Details e um link para /pedidos com a solicitacao", () => {
    renderCard("ENTREGUE");
    expect(screen.getByRole("link", { name: /View Details/ })).toHaveAttribute("href", "/pedidos?id=SOL-9");
  });

  it("FORNECEDOR_SELECIONADO: View abre a cotacao da solicitacao", () => {
    renderCard("FORNECEDOR_SELECIONADO");
    expect(screen.getByRole("link", { name: /View$/ })).toHaveAttribute("href", "/cotacao?id=SOL-9");
    expect(screen.getByRole("link", { name: /Generate PO/ })).toHaveAttribute("href", "/gerar-ordem?solicitacao=SOL-9");
  });

  it("AGUARDANDO_PAGAMENTO: View abre a cotacao da solicitacao", () => {
    renderCard("AGUARDANDO_PAGAMENTO");
    expect(screen.getByRole("link", { name: /View$/ })).toHaveAttribute("href", "/cotacao?id=SOL-9");
  });

  it.each(["AGUARDANDO_COTACAO", "EM_COTACAO"])("%s: nao renderiza botao secundario sem destino", (status) => {
    renderCard(status);
    expect(screen.queryByRole("button", { name: /^(View|Select)$/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /^(View|Select)$/ })).toBeNull();
  });

  it.each([
    "AGUARDANDO_COTACAO",
    "EM_COTACAO",
    "FORNECEDOR_SELECIONADO",
    "AGUARDANDO_PAGAMENTO",
    "PAGO",
    "EM_TRANSITO",
    "PEDIDO_GERADO",
    "ENTREGUE",
  ])("%s: nenhum botao de acao do status fica sem handler", (status) => {
    renderCard(status);
    for (const nome of [/View Details/, /View Quotes/, /Quote Now/, /Generate PO/, /Pay Now/, /Track/, /View Order/, /^View$/, /^Select$/]) {
      expect(screen.queryByRole("button", { name: nome })).toBeNull();
    }
  });
});
