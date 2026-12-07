import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const { resposta } = vi.hoisted(() => ({
  resposta: { pedidos: [] as unknown[], erro: null as null | { message: string } },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "order", "limit"]) q[m] = () => q;
      q.then = (res: (v: unknown) => unknown) =>
        Promise.resolve({ data: resposta.erro ? null : resposta.pedidos, error: resposta.erro }).then(res);
      return q;
    },
  },
}));

import { SpotPedidosEspelhoPanel } from "../SpotPedidosEspelhoPanel";

const renderizar = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><SpotPedidosEspelhoPanel /></QueryClientProvider>);
};

describe("SpotPedidosEspelhoPanel", () => {
  beforeEach(() => { resposta.pedidos = []; resposta.erro = null; });

  it("espelho vazio mostra 'sem pedidos', sem numero inventado", async () => {
    renderizar();
    expect(await screen.findByText(/Sem pedidos no espelho/)).toBeInTheDocument();
    expect(screen.queryByTestId("spot-espelho-resumo")).toBeNull();
  });

  it("mostra rastreio, transportadora e previsao de envio vindos de spot_pedidos", async () => {
    resposta.pedidos = [{
      id: "p1", spot_order_id: "SP-1001", status: "Expedida", data_pedido: "2026-12-01T10:00:00Z",
      valor_total: 1500, transportadora: "Jadlog", codigo_rastreamento: "BR999",
      estimated_ship_date: "2026-12-05", detalhes_url: null, last_synced_at: "2026-12-06T12:00:00Z",
    }];
    renderizar();
    expect(await screen.findByText("SP-1001")).toBeInTheDocument();
    expect(screen.getByText("Jadlog")).toBeInTheDocument();
    expect(screen.getByText("BR999")).toBeInTheDocument();
    expect(screen.getByText("05/12/2026")).toBeInTheDocument();
    expect(screen.getByTestId("spot-espelho-resumo")).toHaveTextContent("1 pedido(s), 1 com código de rastreio");
  });

  it("erro de leitura aparece, sem virar lista vazia", async () => {
    resposta.erro = { message: "permission denied for table spot_pedidos" };
    renderizar();
    await waitFor(() => expect(screen.getByText("Não foi possível ler o espelho")).toBeInTheDocument());
    expect(screen.queryByText(/Sem pedidos no espelho/)).toBeNull();
  });
});
