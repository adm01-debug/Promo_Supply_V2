import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ open, children }: any) => (open ? <div>{children}</div> : null),
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock("@/components/ui/select", () => {
  const Ctx = React.createContext<{ valor: string; aoTrocar?: (v: string) => void }>({ valor: "" });
  const Select = ({ value, onValueChange, children }: any) => (
    <Ctx.Provider value={{ valor: value ?? "", aoTrocar: onValueChange }}>{children}</Ctx.Provider>
  );
  const SelectTrigger = ({ children }: any) => <>{children}</>;
  const SelectValue = () => null;
  const SelectContent = ({ children }: any) => <>{children}</>;
  const SelectItem = ({ value, children }: any) => {
    const ctx = React.useContext(Ctx);
    return (
      <button type="button" onClick={() => ctx.aoTrocar?.(value)}>
        {children}
      </button>
    );
  };
  return { Select, SelectTrigger, SelectValue, SelectContent, SelectItem };
});

import { TransmissaoCotacaoDialog } from "../TransmissaoCotacaoDialog";

const demanda = {
  numeroSolicitacao: "SOL-1",
  produto: "Caneca 300ml",
  quantidade: 500,
  unidade: "un",
};

const fornecedores = [
  { id: "a", nome: "Alfa Brindes", telefone: "11999998888", cidade: "São Paulo", estado: "SP", segmento: "Brindes" },
  { id: "b", nome: "Beta Sem Fone", telefone: null, cidade: "Curitiba", estado: "PR", segmento: "Brindes" },
];

describe("TransmissaoCotacaoDialog (RB-073)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("lista fornecedores e desabilita quem nao tem telefone", () => {
    render(
      <TransmissaoCotacaoDialog open onOpenChange={() => {}} fornecedores={fornecedores} demanda={demanda} />,
    );
    expect(screen.getByText("Alfa Brindes")).toBeTruthy();
    expect(screen.getByText("Beta Sem Fone")).toBeTruthy();
    const botoes = screen.getAllByRole("button", { name: /Abrir no Zapp/i });
    expect(botoes).toHaveLength(2);
    expect((botoes[0] as HTMLButtonElement).disabled).toBe(false);
    expect((botoes[1] as HTMLButtonElement).disabled).toBe(true);
  });

  it("abre o Zapp com o texto da solicitacao no fornecedor escolhido", () => {
    const abrir = vi.spyOn(window, "open").mockImplementation(() => null);
    render(
      <TransmissaoCotacaoDialog open onOpenChange={() => {}} fornecedores={fornecedores} demanda={demanda} />,
    );
    fireEvent.click(screen.getAllByRole("button", { name: /Abrir no Zapp/i })[0]);
    expect(abrir).toHaveBeenCalledTimes(1);
    const url = String(abrir.mock.calls[0][0]);
    expect(url).toContain("app.zappweb.app.br");
    expect(decodeURIComponent(url)).toContain("SOL-1");
    // URLSearchParams codifica espaco como "+", entao troca antes de decodificar.
    expect(decodeURIComponent(url.replace(/\+/g, " "))).toContain("Caneca 300ml");
    expect(url).toContain("origem=supply");
  });

  it("filtra por UF e avisa quando a lista fica vazia", () => {
    render(
      <TransmissaoCotacaoDialog open onOpenChange={() => {}} fornecedores={fornecedores} demanda={demanda} />,
    );
    fireEvent.change(screen.getByLabelText("UF"), { target: { value: "PR" } });
    expect(screen.queryByText("Alfa Brindes")).toBeNull();
    expect(screen.getByText("Beta Sem Fone")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("UF"), { target: { value: "RJ" } });
    expect(screen.getByText(/Nenhum fornecedor ativo com esses filtros/)).toBeTruthy();
  });

  it("marca quem ja cotou", () => {
    render(
      <TransmissaoCotacaoDialog
        open
        onOpenChange={() => {}}
        fornecedores={fornecedores}
        demanda={demanda}
        jaCotaram={new Set(["a"])}
      />,
    );
    expect(screen.getByText("já cotou")).toBeTruthy();
  });
});