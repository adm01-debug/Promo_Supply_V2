import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Guarda: a coluna "Confianca 70/80/90%" era so a contagem de compras
// (50 + n * 10) vestida de porcentagem. Agora a tela mostra a contagem real
// e o intervalo medio, sem rotular como confianca.

const { insertSpy, SUGESTAO, PEDIDO_ITENS } = vi.hoisted(() => {
  const dia = (n: number) => new Date(Date.now() - n * 86400000).toISOString().split("T")[0];
  return {
    insertSpy: vi.fn(),
    SUGESTAO: {
      id: "s1", pim_product_id: null, descricao: "Caneta", fornecedor_id: null,
      quantidade_sugerida: 10, preco_estimado: 100, frequencia_dias: 30,
      proxima_compra_estimada: "2030-01-01", confianca_score: 4, status: "sugerido",
    },
    // 3 compras do mesmo item, a cada 30 dias, a ultima ha 30 dias: proxima = hoje
    PEDIDO_ITENS: [60, 30, 0].map((d, i) => ({
      pim_product_id: "p1", descricao: "Caneta", quantidade: 10, valor_unitario: 1, id: `i${i}`,
      pedido: { fornecedor_id: null, data_emissao: dia(d + 30), status: "aprovado" },
    })),
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      const dados = tabela === "pedido_itens" ? PEDIDO_ITENS : tabela === "repurchase_suggestions" ? [SUGESTAO] : [];
      const q: Record<string, unknown> = {};
      for (const m of ["select", "order", "limit", "eq", "in", "is", "not"]) q[m] = () => q;
      q.insert = (v: unknown) => { insertSpy(v); return Promise.resolve({ error: null }); };
      q.delete = () => q;
      q.then = (resolve: (v: unknown) => unknown) => Promise.resolve({ data: dados, error: null }).then(resolve);
      return q;
    },
  },
}));
vi.mock("@/features/auth", () => ({
  useAuth: () => ({ tenantId: "t1", organizationId: "t1" }),
}));
vi.mock("@/hooks/useCatalogoPim", () => ({
  useCatalogoPim: () => ({ buscarProdutoPorId: async () => null }),
}));
vi.mock("@/lib/feedbackToast", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import RecompraInteligente from "@/pages/recompra/RecompraInteligente";

const renderizar = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={qc}><RecompraInteligente /></QueryClientProvider>);
};

describe("RecompraInteligente - contagem real em vez de falsa confianca", () => {
  beforeEach(() => insertSpy.mockReset());

  it("mostra 'N compras' e o intervalo medio, sem coluna Confianca nem %", async () => {
    renderizar();
    expect(await screen.findByText("4 compras")).toBeTruthy();
    expect(screen.getByText("Compras no histórico")).toBeTruthy();
    expect(screen.getByText("Intervalo médio")).toBeTruthy();
    expect(screen.getByText("30 dias")).toBeTruthy();
    expect(screen.queryByText(/Confiança/)).toBeNull();
    expect(screen.queryByText(/\d%$/)).toBeNull();
  });

  it("gerador grava a contagem real de compras (3), nao 50 + n*10", async () => {
    renderizar();
    fireEvent.click(await screen.findByText("Gerar Sugestões"));
    await waitFor(() => expect(insertSpy).toHaveBeenCalled());
    const gravado = insertSpy.mock.calls[0][0] as Array<{ confianca_score: number }>;
    expect(gravado[0].confianca_score).toBe(3);
  });
});
