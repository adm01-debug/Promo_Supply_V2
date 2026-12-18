import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { IAAdvisor } from "@/components/compras/IAAdvisor";

describe("IAAdvisor - botoes com acao real", () => {
  it("'Ver pendentes' chama o filtro da lista quando ha solicitacoes aguardando cotacao", () => {
    const onVerPendentes = vi.fn();
    render(<IAAdvisor stats={{ pending: 3, value: 1000, total: 5 }} onVerPendentes={onVerPendentes} />);

    fireEvent.click(screen.getByRole("button", { name: "Ver pendentes" }));

    expect(onVerPendentes).toHaveBeenCalledTimes(1);
  });

  it("sem pendentes nao exibe botao nenhum", () => {
    render(<IAAdvisor stats={{ pending: 0, value: 0, total: 0 }} onVerPendentes={vi.fn()} />);

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("nao tem mais os botoes mortos 'Ver Insights' e 'Acao Rapida'", () => {
    render(<IAAdvisor stats={{ pending: 2, value: 10, total: 2 }} onVerPendentes={vi.fn()} />);

    expect(screen.queryByRole("button", { name: /Ver Insights/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Ação Rápida/i })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });
});
