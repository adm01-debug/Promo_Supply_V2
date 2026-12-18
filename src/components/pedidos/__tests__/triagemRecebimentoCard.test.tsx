import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { TriagemRecebimentoCard } from "../TriagemRecebimentoCard";

/**
 * Item 5 do CORRIGIR da #1216: a recusa da triagem existia so no log do Postgres. Compras precisa
 * ver na OC se o saldo foi liberado, se ficou retido (parcial) ou se ha divergencia.
 */
describe("TriagemRecebimentoCard", () => {
  it("nao renderiza nada quando o fabricante ainda nao triou", () => {
    const { container } = render(<TriagemRecebimentoCard triagemOkEm={null} resumo={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("triagem total aparece como saldo liberado", () => {
    render(
      <TriagemRecebimentoCard
        triagemOkEm="2026-12-15T10:00:00Z"
        resumo={{ liberacao: "total", quantidade_aprovada: 100, quantidade_recebida: 100, lote: "L-9" }}
      />,
    );
    expect(screen.getByText("LIBERADO")).toBeInTheDocument();
    expect(screen.getByText(/saldo liberado/i)).toBeInTheDocument();
    expect(screen.getByText("L-9")).toBeInTheDocument();
  });

  it("triagem parcial mostra saldo retido e as quantidades", () => {
    render(
      <TriagemRecebimentoCard
        triagemOkEm="2026-12-15T10:00:00Z"
        resumo={{ liberacao: "parcial", quantidade_aprovada: 100, quantidade_recebida: "40" }}
      />,
    );
    expect(screen.getByText("SALDO RETIDO")).toBeInTheDocument();
    expect(screen.getByText(/aprovado 100 .* recebido 40/)).toBeInTheDocument();
  });

  it("peca reprovada vence o rotulo de liberado", () => {
    render(
      <TriagemRecebimentoCard
        triagemOkEm="2026-12-15T10:00:00Z"
        resumo={{ liberacao: "total", quantidade_aprovada: 100, quantidade_reprovada: 3 }}
      />,
    );
    expect(screen.getByText("DIVERGENTE")).toBeInTheDocument();
    expect(screen.queryByText("LIBERADO")).not.toBeInTheDocument();
  });

  it("resultado divergente do Estoki tambem bloqueia o rotulo de liberado", () => {
    render(
      <TriagemRecebimentoCard
        triagemOkEm="2026-12-15T10:00:00Z"
        resumo={{ liberacao: "total", resultado: "aprovado_com_divergencia" }}
      />,
    );
    expect(screen.getByText("DIVERGENTE")).toBeInTheDocument();
  });
});