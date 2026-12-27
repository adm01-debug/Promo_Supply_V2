import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const cenario = vi.hoisted(() => ({
  signInWithOtp: vi.fn(),
  convites: { data: [] as unknown[] | undefined, isLoading: false, isError: false, refetch: vi.fn() },
  fornecedorLista: [
    { id: "f1", razao_social: "ACME", cnpj: "123", status: "ativo", avaliacao: 4.5, segmento: "Geral" },
  ],
}));

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signInWithOtp: cenario.signInWithOtp } },
}));

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const real = await importOriginal<Record<string, unknown>>();
  return {
    ...real,
    useQuery: ({ queryKey }: { queryKey: string[] }) =>
      queryKey[0] === "portal-fornecedor-convites"
        ? cenario.convites
        : { data: cenario.fornecedorLista, isLoading: false },
  };
});

vi.mock("../portalFornecedorData", () => ({
  usePortalFornecedorData: () => ({
    fornecedor: { id: "f1", razao_social: "ACME", email: "compras@acme.test" },
    pedidos: [],
    cotacoes: [],
    contratos: [],
    qualScore: 0,
    isLoading: false,
  }),
  statusPedido: () => "pendente",
  statusCotacao: () => "pendente",
}));

import PortalFornecedor from "../PortalFornecedor";

function abrirSourcing() {
  render(
    <MemoryRouter>
      <PortalFornecedor />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByText("ACME"));
  const aba = screen.getByRole("tab", { name: /sourcing/i });
  fireEvent.mouseDown(aba);
  fireEvent.click(aba);
}

afterEach(() => {
  cleanup();
  cenario.convites = { data: [], isLoading: false, isError: false, refetch: vi.fn() };
});

describe("PortalFornecedor: aba Sourcing", () => {
  it("lista os convites com link para o processo, onde o acesso é gerado", () => {
    cenario.convites.data = [
      {
        id: "c1",
        status: "viewed",
        invited_at: "2027-01-05T10:00:00Z",
        email_contato: "compras@acme.test",
        evento: { id: "ev1", numero: "SRC-000001", title: "Canetas" },
      },
    ];
    abrirSourcing();
    expect(screen.getByText(/SRC-000001 · Canetas/)).toBeTruthy();
    expect(screen.getByText("Visualizado")).toBeTruthy();
    expect(screen.getByRole("link", { name: /abrir processo/i }).getAttribute("href")).toBe("/sourcing/ev1");
  });

  it("não tem mais o magic link, que criaria usuário interno no GoTrue (SEC-06)", () => {
    abrirSourcing();
    expect(screen.queryByRole("button", { name: /magic link/i })).toBeNull();
    expect(cenario.signInWithOtp).not.toHaveBeenCalled();
  });

  it("mostra estado vazio e erro com nova tentativa", () => {
    abrirSourcing();
    expect(screen.getByText(/não foi convidado para nenhum processo/i)).toBeTruthy();
    cleanup();

    const refetch = vi.fn();
    cenario.convites = { data: undefined, isLoading: false, isError: true, refetch };
    abrirSourcing();
    fireEvent.click(screen.getByRole("button", { name: /tentar de novo/i }));
    expect(refetch).toHaveBeenCalled();
  });

  it("mantém as quatro abas do painel", () => {
    abrirSourcing();
    for (const nome of [/pedidos/i, /cota/i, /contratos/i, /sourcing/i]) {
      expect(screen.getByRole("tab", { name: nome })).toBeTruthy();
    }
    expect(screen.getAllByRole("tab")).toHaveLength(4);
  });
});
