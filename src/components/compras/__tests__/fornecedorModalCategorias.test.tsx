import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { FornecedorModal } from "@/components/compras/FornecedorModal";
import type { Fornecedor } from "@/types/legacyTypes";

/**
 * `fornecedor_categorias` nao tinha nenhuma escrita na UI: o RFx caia em "todos os
 * fornecedores" porque ninguem conseguia vincular categoria. O modal agora mostra as
 * categorias ativas e entrega a selecao como 2o argumento de `onSave`.
 */

const categorias = [
  { id: "c1", nome: "Squeezes" },
  { id: "c2", nome: "Mochilas" },
];

const fornecedor = {
  id: "f1",
  razao_social: "ACME Ltda",
  nome_fantasia: "ACME",
  cnpj: "11.222.333/0001-81",
  tipo: "FABRICANTE",
  ramos: [],
  vendeProduto: "AMBOS",
  email: "a@acme.com",
  telefone: "",
  whatsapp: "(11) 99999-9999",
} as unknown as Fornecedor;

describe("FornecedorModal — categorias atendidas", () => {
  it("sem a prop `categorias` o bloco nao aparece e onSave nao recebe selecao", async () => {
    const onSave = vi.fn();
    render(<FornecedorModal open onOpenChange={vi.fn()} fornecedor={fornecedor} onSave={onSave} />);
    expect(screen.queryByText("Categorias atendidas")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Salvar Alterações" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][1]).toBeUndefined();
  });

  it("mostra as categorias ja vinculadas marcadas e entrega a selecao editada ao salvar", async () => {
    const onSave = vi.fn();
    render(
      <FornecedorModal
        open
        onOpenChange={vi.fn()}
        fornecedor={fornecedor}
        onSave={onSave}
        categorias={categorias}
        categoriaIdsIniciais={["c1"]}
      />,
    );

    const squeezes = screen.getByRole("button", { name: "Squeezes" });
    const mochilas = screen.getByRole("button", { name: "Mochilas" });
    expect(squeezes).toHaveAttribute("aria-pressed", "true");
    expect(mochilas).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(mochilas);
    fireEvent.click(squeezes);
    expect(mochilas).toHaveAttribute("aria-pressed", "true");
    expect(squeezes).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(screen.getByRole("button", { name: "Salvar Alterações" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][1]).toEqual(["c2"]);
  });

  it("enquanto os vinculos carregam, as categorias ficam desabilitadas", () => {
    render(
      <FornecedorModal
        open
        onOpenChange={vi.fn()}
        fornecedor={fornecedor}
        onSave={vi.fn()}
        categorias={categorias}
        categoriasCarregando
      />,
    );
    expect(screen.getByRole("button", { name: "Squeezes" })).toBeDisabled();
  });

  it("sem categoria ativa cadastrada, explica onde criar", () => {
    render(<FornecedorModal open onOpenChange={vi.fn()} fornecedor={null} onSave={vi.fn()} categorias={[]} />);
    expect(screen.getByText(/Nenhuma categoria ativa cadastrada/)).toBeInTheDocument();
  });
});
