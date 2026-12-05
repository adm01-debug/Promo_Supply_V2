import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";


const estado = vi.hoisted(() => ({
  cotacoes: [
    { id: "c1", solicitacao_id: "s1", valor_total: 900, prazo_entrega: 5, created_at: "2026-12-01T10:00:00Z", fornecedor: { razao_social: "Alfa", nome_fantasia: "Alfa" } },
    { id: "c2", solicitacao_id: "s1", valor_total: 1200, prazo_entrega: 2, created_at: "2026-12-02T10:00:00Z", fornecedor: { razao_social: "Beta", nome_fantasia: "Beta" } },
  ],
}));

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const real = await importOriginal<typeof import("@tanstack/react-query")>();
  return { ...real, useQuery: (opcoes: { queryKey: readonly unknown[]; enabled?: boolean }) => {
    const consulta = real.useQuery({ ...opcoes, enabled: opcoes.enabled ?? true });
    // O painel so abre com uma solicitacao escolhida; o teste ja "escolheu".
    const chave = String(opcoes.queryKey[0]);
    if (chave === "cotacoes-for-negotiation") {
      return { ...consulta, data: estado.cotacoes.length ? estado.cotacoes : consulta.data };
    }
    return consulta;
  } };
});

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ user: { id: "u1" }, organizationId: "o1" }),
}));

vi.mock("@/components/compras/StrategicQuoteTable", () => ({
  StrategicQuoteTable: (props: { onSelecionar?: (id: string, justificativa?: string) => void }) => (
    <button type="button" onClick={() => props.onSelecionar?.("c1", "Sugestao estrategica: Mais Economica")}>
      Mais Economica
    </button>
  ),
}));

vi.mock("@/features/cotacoes", () => ({
  useCotacoes: () => ({ selectCotacao }),
}));

vi.mock("@/integrations/supabase/client", () => {
  const cotacoes = [
    { id: "c1", solicitacao_id: "s1", valor_total: 900, prazo_entrega: 5, created_at: "2026-12-01T10:00:00Z", fornecedor: { razao_social: "Alfa", nome_fantasia: "Alfa" } },
    { id: "c2", solicitacao_id: "s1", valor_total: 1200, prazo_entrega: 2, created_at: "2026-12-02T10:00:00Z", fornecedor: { razao_social: "Beta", nome_fantasia: "Beta" } },
  ];
  const solicitacoes = [{ id: "s1", numero: "SOL-1", titulo: "Caneca", valor_estimado: 1000, status: "em_cotacao", quantidade: 10, created_at: "2026-12-01T09:00:00Z" }];
  const montar = (tabela: string) => {
    const retorno: Record<string, unknown> = {};
    const chain = () => retorno;
    Object.assign(retorno, {
      select: chain, in: chain, eq: chain, order: chain,
      limit: () => Promise.resolve({ data: tabela === "solicitacoes" ? solicitacoes : cotacoes, error: null }),
      then: (ok: (v: unknown) => void) => Promise.resolve({ data: tabela === "cotacoes" ? cotacoes : [], error: null }).then(ok),
    });
    return retorno;
  };
  return {
    supabase: {
      from: (tabela: string) => montar(tabela),
      functions: { invoke: vi.fn() },
    },
  };
});

import NegociacaoIA from "../NegociacaoIA";

const selectCotacao = vi.fn(async () => true);


describe("NegociacaoIA - sugestao estrategica grava a vencedora (QA J2-15)", () => {
  beforeEach(() => selectCotacao.mockClear());

  it("chama selectCotacao com a cotacao do card escolhido", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <NegociacaoIA />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(screen.getAllByText(/Mais Econ/i).length).toBeGreaterThan(0));

    fireEvent.click(screen.getAllByText(/Mais Econ/i)[0]);

    await waitFor(() => expect(selectCotacao).toHaveBeenCalledTimes(1));
    expect(selectCotacao).toHaveBeenCalledWith("c1", expect.stringContaining("Econ"));
  });
});
