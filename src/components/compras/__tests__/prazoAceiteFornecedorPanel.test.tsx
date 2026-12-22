import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * A view `public.prazo_aceite_por_fornecedor` existe em producao com
 * security_invoker = true e nenhum arquivo de src/ ou supabase/functions/ a lia.
 */

const h = vi.hoisted(() => ({
  linhas: [] as Record<string, unknown>[],
  erro: null as { message: string } | null,
  relacoes: [] as string[],
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (relacao: string) => {
      h.relacoes.push(relacao);
      const encadeia = {
        select: () => encadeia,
        order: () => encadeia,
        limit: () => Promise.resolve({ data: h.linhas, error: h.erro }),
      };
      return encadeia;
    },
  },
}));

import { PrazoAceiteFornecedorPanel } from "../PrazoAceiteFornecedorPanel";

const montar = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PrazoAceiteFornecedorPanel />
    </QueryClientProvider>,
  );

describe("PrazoAceiteFornecedorPanel", () => {
  beforeEach(() => {
    h.linhas = [];
    h.erro = null;
    h.relacoes = [];
  });

  it("le a view de prazo de aceite", async () => {
    montar();
    expect(await screen.findByTestId("prazo-aceite-fornecedor")).toBeInTheDocument();
    expect(h.relacoes).toContain("prazo_aceite_por_fornecedor");
  });

  it("mostra o mais lento primeiro e marca quem tem amostra pequena demais", async () => {
    h.linhas = [
      {
        fornecedor_id: "a",
        fornecedor_nome: "Brindes Alfa",
        amostras: 12,
        aceite_medio_horas: 5,
        aceite_mediano_horas: 4,
        aceite_minimo_horas: 1,
        aceite_maximo_horas: 20,
        primeiro_aceite_em: "2026-10-01T00:00:00Z",
        ultimo_aceite_em: "2026-12-10T00:00:00Z",
      },
      {
        fornecedor_id: "b",
        fornecedor_nome: "Beta Promocionais",
        amostras: 2,
        aceite_medio_horas: 100,
        aceite_mediano_horas: 96,
        aceite_minimo_horas: 90,
        aceite_maximo_horas: 110,
        primeiro_aceite_em: "2026-11-01T00:00:00Z",
        ultimo_aceite_em: "2026-12-01T00:00:00Z",
      },
    ];
    montar();

    const linhas = await screen.findAllByRole("row");
    // linhas[0] e o cabecalho; a primeira de dados tem de ser a mais lenta.
    expect(linhas[1].textContent).toContain("Beta Promocionais");
    expect(screen.getByText("poucas amostras")).toBeInTheDocument();
    expect(screen.getByText("4 d")).toBeInTheDocument();

    // A mediana geral so conta quem tem amostra suficiente: so o Alfa, 4 h.
    const cartao = screen.getByText("Mediana geral").closest("div");
    expect(cartao?.textContent).toContain("4 h");
    expect(cartao?.textContent).toContain("1 fornecedor(es) com amostra suficiente");
  });

  it("sem aceite registrado explica por que nao ha medida", async () => {
    montar();
    expect(
      await screen.findByText(/Nenhum pedido com aceite registrado pelo fornecedor ainda/),
    ).toBeInTheDocument();
  });

  it("erro de leitura aparece como erro", async () => {
    h.erro = { message: "permission denied" };
    montar();
    expect(await screen.findByText("Não foi possível ler os prazos de aceite")).toBeInTheDocument();
  });
});
