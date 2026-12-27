import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const { resposta } = vi.hoisted(() => ({
  resposta: { sessoes: [] as unknown[], erro: null as null | { message: string } },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      const dados = tabela === "punchout_sessions" ? resposta.sessoes : [{ user_id: "u1", full_name: "Ana Compradora", email: "a@x.com" }];
      const erro = tabela === "punchout_sessions" ? resposta.erro : null;
      const q: Record<string, unknown> = {};
      for (const m of ["select", "order", "limit", "eq", "in", "maybeSingle"]) q[m] = () => q;
      q.then = (res: (v: unknown) => unknown) =>
        Promise.resolve({ data: erro ? null : dados, error: erro }).then(res);
      return q;
    },
  },
}));

import PunchOutSessionsPanel from "@/pages/admin/PunchOutSessionsPanel";

const renderizar = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter><PunchOutSessionsPanel /></MemoryRouter>
    </QueryClientProvider>,
  );
};

describe("PunchOutSessionsPanel", () => {
  beforeEach(() => { resposta.sessoes = []; resposta.erro = null; });

  it("sem sessoes mostra estado vazio honesto", async () => {
    renderizar();
    expect(await screen.findByText(/Nenhuma sessão PunchOut registrada/)).toBeInTheDocument();
    expect(screen.getByText(/Cada XML de setup gerado abre uma sessão/)).toBeInTheDocument();
  });

  it("lista sessao concluida com fornecedor, usuario e link da solicitacao criada", async () => {
    resposta.sessoes = [{
      id: "s1", status: "completed", created_at: "2026-12-01T10:00:00Z", closed_at: "2026-12-01T10:05:00Z",
      user_id: "u1", created_solicitacao_id: "sol-9",
      punchout_catalogs: { fornecedores: { razao_social: "Stricker SA" } },
      solicitacoes: { numero: "SOL-0009", titulo: "Canetas" },
    }];
    renderizar();
    expect(await screen.findByText("Stricker SA")).toBeInTheDocument();
    expect(screen.getByText("Ana Compradora")).toBeInTheDocument();
    expect(screen.getByText("Concluída")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "SOL-0009" });
    expect(link).toHaveAttribute("href", "/cotacao/sol-9");
    expect(screen.getByTestId("punchout-resumo")).toHaveTextContent("1 concluída(s)");
  });

  it("erro de leitura aparece, sem virar lista vazia", async () => {
    resposta.erro = { message: "permission denied" };
    renderizar();
    await waitFor(() => expect(screen.getByText("Não foi possível ler as sessões")).toBeInTheDocument());
    expect(screen.getByText("permission denied")).toBeInTheDocument();
  });
});
