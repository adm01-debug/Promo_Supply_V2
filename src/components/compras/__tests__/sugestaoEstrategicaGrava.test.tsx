import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { StrategicQuoteTable } from "@/components/compras/StrategicQuoteTable";

// QA J2-15: clicar num dos tres cards de sugestao da IA mostrava
// 'Estrategia "X" selecionada / Iniciando processo de solicitacao de compra' e
// nao gravava nada: nenhuma cotacao ficava marcada como vencedora e a compra
// nao andava. A gravacao existia ao lado, no handleSelecionar de Cotacao.tsx,
// ligada so ao comparador.

const { toastSpy } = vi.hoisted(() => ({
  toastSpy: { success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));
vi.mock("@/lib/feedbackToast", () => ({ toast: toastSpy }));

const cotacoes = [
  { id: "cot-barata", fornecedor: "Fornecedor Barato", total: 1000, lead_time: 20, rating: 3 },
  { id: "cot-rapida", fornecedor: "Fornecedor Rapido", total: 1800, lead_time: 2, rating: 4 },
  { id: "cot-premium", fornecedor: "Fornecedor Premium", total: 2400, lead_time: 7, rating: 5 },
];

describe("StrategicQuoteTable - sugestao da IA grava a escolha (QA J2-15)", () => {
  it("manda o id da cotacao mais economica para quem persiste", () => {
    const onSelecionar = vi.fn();
    render(<StrategicQuoteTable cotacoes={cotacoes} quantidade={10} onSelecionar={onSelecionar} />);

    fireEvent.click(screen.getByText("Opção Mais Econômica"));

    expect(onSelecionar).toHaveBeenCalledTimes(1);
    expect(onSelecionar.mock.calls[0][0]).toBe("cot-barata");
    expect(toastSpy.success).not.toHaveBeenCalled();
  });

  it("manda o id da entrega mais rapida, nao o da mais barata", () => {
    const onSelecionar = vi.fn();
    render(<StrategicQuoteTable cotacoes={cotacoes} quantidade={10} onSelecionar={onSelecionar} />);

    fireEvent.click(screen.getByText("Entrega Mais Rápida"));

    expect(onSelecionar.mock.calls[0][0]).toBe("cot-rapida");
  });

  it("manda o id do premium de qualidade", () => {
    const onSelecionar = vi.fn();
    render(<StrategicQuoteTable cotacoes={cotacoes} quantidade={10} onSelecionar={onSelecionar} />);

    fireEvent.click(screen.getByText("Premium de Qualidade"));

    expect(onSelecionar.mock.calls[0][0]).toBe("cot-premium");
  });

  it("sem quem persista, clicar no card nao confirma nada", () => {
    render(<StrategicQuoteTable cotacoes={cotacoes} quantidade={10} />);

    fireEvent.click(screen.getByText("Opção Mais Econômica"));

    expect(toastSpy.success).not.toHaveBeenCalled();
    expect(toastSpy.info).not.toHaveBeenCalled();
  });
});
