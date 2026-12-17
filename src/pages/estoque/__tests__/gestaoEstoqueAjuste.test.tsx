import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import GestaoEstoque from "@/pages/estoque/GestaoEstoque";

const { movimentarMock, erroMock } = vi.hoisted(() => ({
  movimentarMock: vi.fn(),
  erroMock: vi.fn(),
}));

const estoque = [
  {
    id: "e1",
    produto_id: "p1",
    localizacao: "Almoxarifado Central",
    quantidade_atual: 12,
    estoque_minimo: 2,
    estoque_maximo: null,
    ponto_pedido: null,
    ultimo_inventario: null,
    created_at: "2026-01-01T10:00:00.000Z",
    updated_at: "2026-01-01T10:00:00.000Z",
    produto_nome: "Camiseta Polo",
    produto_codigo: "CAM-001",
  },
];

vi.mock("@/hooks/useEstoque", () => ({
  useEstoque: () => ({
    estoque,
    isLoading: false,
    movimentar: { mutateAsync: movimentarMock, isPending: false },
    criarItemEstoque: { mutateAsync: vi.fn(), isPending: false },
  }),
  useMovimentacoesEstoque: () => ({ data: [], isLoading: false, isError: false }),
}));

vi.mock("@/hooks/useProdutos", () => ({ useProdutos: () => ({ produtos: [] }) }));

vi.mock("@/lib/feedbackToast", () => ({
  toast: { success: vi.fn(), error: erroMock, info: vi.fn() },
}));

const abrirMovimentacao = () => {
  render(
    <MemoryRouter>
      <GestaoEstoque />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByTitle("Movimentação manual"));
  return screen.getByRole("dialog");
};

const preencher = (dialogo: HTMLElement, quantidade: string, motivo: string) => {
  fireEvent.change(within(dialogo).getByLabelText(/Quantidade/i), { target: { value: quantidade } });
  if (motivo) {
    fireEvent.change(within(dialogo).getByLabelText(/Motivo/i), { target: { value: motivo } });
  }
};

describe("GestaoEstoque - acerto de inventario pela tela (tipo 'ajuste')", () => {
  beforeEach(() => {
    movimentarMock.mockReset();
    movimentarMock.mockResolvedValue({});
    erroMock.mockReset();
  });

  it("o formulario oferece Ajuste junto de Entrada e Saida", () => {
    const dialogo = abrirMovimentacao();

    expect(within(dialogo).getByRole("button", { name: /Entrada/ })).toBeInTheDocument();
    expect(within(dialogo).getByRole("button", { name: /Saída/ })).toBeInTheDocument();
    expect(within(dialogo).getByRole("button", { name: /Ajuste/ })).toBeInTheDocument();
  });

  it("ajuste de falta grava quantidade negativa com tipo 'ajuste'", async () => {
    const dialogo = abrirMovimentacao();
    fireEvent.click(within(dialogo).getByRole("button", { name: /Ajuste/ }));
    preencher(dialogo, "-4", "Contagem fisica de dezembro");

    fireEvent.click(within(dialogo).getByRole("button", { name: /Registrar Movimenta/i }));
    await screen.findByRole("dialog");

    expect(movimentarMock).toHaveBeenCalledTimes(1);
    expect(movimentarMock).toHaveBeenCalledWith({
      estoque_id: "e1",
      tipo: "ajuste",
      quantidade: -4,
      motivo: "Contagem fisica de dezembro",
      referencia_tipo: "ajuste_inventario",
      referencia_id: null,
    });
  });

  it("mostra para onde o saldo vai antes de gravar o ajuste", () => {
    const dialogo = abrirMovimentacao();
    fireEvent.click(within(dialogo).getByRole("button", { name: /Ajuste/ }));
    preencher(dialogo, "-4", "Contagem");

    expect(within(dialogo).getByTestId("previa-do-ajuste")).toHaveTextContent(
      "Ajuste de falta: o saldo vai de 12 para 8.",
    );
  });

  it("ajuste sem motivo nao grava nada", () => {
    const dialogo = abrirMovimentacao();
    fireEvent.click(within(dialogo).getByRole("button", { name: /Ajuste/ }));
    preencher(dialogo, "-4", "");

    fireEvent.click(within(dialogo).getByRole("button", { name: /Registrar Movimenta/i }));

    expect(movimentarMock).not.toHaveBeenCalled();
    expect(erroMock).toHaveBeenCalledWith(expect.stringMatching(/motivo do ajuste/i));
  });

  it("entrada continua gravando como movimentacao manual, nao como ajuste", async () => {
    const dialogo = abrirMovimentacao();
    preencher(dialogo, "7", "Reposicao");

    fireEvent.click(within(dialogo).getByRole("button", { name: /Registrar Movimenta/i }));
    await screen.findByRole("dialog");

    expect(movimentarMock).toHaveBeenCalledWith(
      expect.objectContaining({ tipo: "entrada", quantidade: 7, referencia_tipo: "movimentacao_manual" }),
    );
  });

  it("saida com quantidade zerada continua barrada", () => {
    const dialogo = abrirMovimentacao();
    fireEvent.click(within(dialogo).getByRole("button", { name: /Saída/ }));
    preencher(dialogo, "0", "");

    fireEvent.click(within(dialogo).getByRole("button", { name: /Registrar Movimenta/i }));

    expect(movimentarMock).not.toHaveBeenCalled();
    expect(erroMock).toHaveBeenCalledWith("Quantidade deve ser maior que zero");
  });
});
