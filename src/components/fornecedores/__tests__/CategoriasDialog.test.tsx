import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { CategoriasDialog } from "../CategoriasDialog";

const criarCategoria = vi.fn().mockResolvedValue(true);
const atualizarCategoria = vi.fn().mockResolvedValue(true);
const alternarAtivo = vi.fn().mockResolvedValue(true);
const excluirCategoria = vi.fn().mockResolvedValue(true);
let estado: { categorias: unknown[]; loading: boolean; error: unknown } = {
  categorias: [],
  loading: false,
  error: null,
};

vi.mock("@/hooks/useCategorias", () => ({
  useCategorias: () => ({
    ...estado,
    criarCategoria,
    atualizarCategoria,
    alternarAtivo,
    excluirCategoria,
  }),
}));

describe("CategoriasDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    estado = {
      categorias: [
        { id: "c1", nome: "Squeezes", descricao: null, ativo: true },
        { id: "c2", nome: "Mochilas", descricao: null, ativo: false },
      ],
      loading: false,
      error: null,
    };
  });

  it("cria categoria pelo formulario e limpa o campo", async () => {
    render(<CategoriasDialog open onOpenChange={vi.fn()} />);
    const campo = screen.getByLabelText("Nome da nova categoria");
    fireEvent.change(campo, { target: { value: "Canetas" } });
    fireEvent.click(screen.getByRole("button", { name: /Criar/ }));

    await waitFor(() => expect(criarCategoria).toHaveBeenCalledWith("Canetas"));
    await waitFor(() => expect(campo).toHaveValue(""));
  });

  it("renomeia pela linha (Enter grava)", async () => {
    render(<CategoriasDialog open onOpenChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Renomear Squeezes" }));
    const campo = screen.getByLabelText("Novo nome de Squeezes");
    fireEvent.change(campo, { target: { value: "Garrafas" } });
    fireEvent.keyDown(campo, { key: "Enter" });

    await waitFor(() =>
      expect(atualizarCategoria).toHaveBeenCalledWith("c1", { nome: "Garrafas" }, "Categoria renomeada!"),
    );
  });

  it("arquivada aparece marcada e o botao oferece reativar; ativa oferece arquivar", async () => {
    render(<CategoriasDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText("Arquivada")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reativar Mochilas" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Arquivar Squeezes" }));
    await waitFor(() => expect(alternarAtivo).toHaveBeenCalledWith(expect.objectContaining({ id: "c1" })));
  });

  it("excluir pede confirmacao e so chama o hook depois dela", async () => {
    render(<CategoriasDialog open onOpenChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Excluir Squeezes" }));
    expect(excluirCategoria).not.toHaveBeenCalled();

    fireEvent.click(await screen.findByRole("button", { name: "Excluir" }));
    await waitFor(() => expect(excluirCategoria).toHaveBeenCalledWith("c1"));
  });

  it("mostra estado vazio e estado de erro", () => {
    estado = { categorias: [], loading: false, error: null };
    const { unmount } = render(<CategoriasDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText(/Nenhuma categoria cadastrada/)).toBeInTheDocument();
    unmount();

    estado = { categorias: [], loading: false, error: new Error("x") };
    render(<CategoriasDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/Não foi possível carregar/);
  });
});
