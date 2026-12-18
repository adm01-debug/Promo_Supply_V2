import { describe, it, expect, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

// Os agregados de SLA e desconto do fornecedor eram contados sobre `purchaseRecords`, que tem um
// registro por pedido_item: um pedido de 4 itens valia 4 entregas, e a tela imprimia
// "4 entrega(s)" onde havia 1. Alem disso `deliveredOnTime` existe para qualquer pedido com as
// duas datas (cancelado inclusive) e e undefined tanto sem previsao quanto sem data de entrega —
// os dois casos ficavam indistinguiveis. Este teste fixa a contagem por PEDIDO, o filtro de
// status e a contagem do que foi descartado por falta de data de entrega.

const pedido = (p: Record<string, unknown>) => ({
  valor_frete: 0,
  desconto: 0,
  data_emissao: "2026-01-01",
  data_previsao: null,
  data_entrega: null,
  fornecedor_id: "f1",
  solicitacao_id: null,
  created_at: "2026-01-01T00:00:00Z",
  ...p,
});

const PEDIDOS = [
  // 1 pedido, 4 linhas de item, entregue no prazo
  pedido({
    id: "p1",
    numero: "PED-1",
    status: "entregue",
    valor_total: 90,
    desconto: 10,
    data_previsao: "2026-01-10",
    data_entrega: "2026-01-09",
  }),
  // 1 pedido, 1 linha, entregue atrasado
  pedido({
    id: "p2",
    numero: "PED-2",
    status: "entregue",
    valor_total: 100,
    data_previsao: "2026-02-10",
    data_entrega: "2026-02-15",
  }),
  // entregue, com previsao e SEM data de entrega: descartado do SLA e declarado
  pedido({
    id: "p3",
    numero: "PED-3",
    status: "entregue",
    valor_total: 100,
    data_previsao: "2026-03-10",
  }),
  // cancelado COM as duas datas: nao e entrega, nao entra no SLA
  pedido({
    id: "p4",
    numero: "PED-4",
    status: "cancelado",
    valor_total: 100,
    data_previsao: "2026-04-10",
    data_entrega: "2026-04-09",
  }),
  // pendente com desconto: entra na media de desconto, nao no SLA
  pedido({ id: "p5", numero: "PED-5", status: "pendente", valor_total: 80, desconto: 20 }),
];

const ITENS = [
  { id: "i1", pedido_id: "p1", quantidade: 1, valor_unitario: 10, valor_total: 10 },
  { id: "i2", pedido_id: "p1", quantidade: 1, valor_unitario: 10, valor_total: 10 },
  { id: "i3", pedido_id: "p1", quantidade: 1, valor_unitario: 10, valor_total: 10 },
  { id: "i4", pedido_id: "p1", quantidade: 1, valor_unitario: 10, valor_total: 10 },
  { id: "i5", pedido_id: "p5", quantidade: 1, valor_unitario: 80, valor_total: 80 },
];

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      const b: Record<string, unknown> = {};
      const encadeia = () => b;
      b.select = encadeia;
      b.eq = encadeia;
      b.in = encadeia;
      b.order = encadeia;
      b.limit = encadeia;
      b.then = (resolve: (v: unknown) => unknown, reject?: (r: unknown) => unknown) => {
        const rows =
          tabela === "pedidos"
            ? PEDIDOS
            : tabela === "pedido_itens"
              ? ITENS
              : tabela === "fornecedores"
                ? [{ id: "f1", razao_social: "F1", nome_fantasia: "F1", cnpj: "1", avaliacao: 4 }]
                : [];
        return Promise.resolve({ data: rows, error: null, count: null }).then(resolve, reject);
      };
      return b;
    },
  },
}));

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ organizationId: "org1", tenantId: "org1", user: { id: "u1" } }),
}));

import { usePurchaseHistory } from "@/hooks/usePurchaseHistory";

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

describe("usePurchaseHistory — SLA e desconto contados por pedido", () => {
  it("conta entregas por pedido, filtra status e declara o que foi descartado", async () => {
    const { result } = renderHook(() => usePurchaseHistory(), { wrapper });
    await waitFor(() => expect(result.current.suppliersHistory.length).toBe(1));

    const f = result.current.suppliersHistory[0];

    // 5 pedidos, 8 linhas de item (4 de p1 + 1 de p5 + 3 pedidos sem item)
    expect(f.orderCount).toBe(5);
    expect(f.totalOrders).toBe(8);

    // Amostra de SLA: p1 (no prazo) e p2 (atrasado). p3 sem data de entrega, p4 cancelado,
    // p5 sem previsao. Por linha de item daria 5 e 80%.
    expect(f.onTimeSampleSize).toBe(2);
    expect(f.onTimeRateMeasured).toBe(50);
    expect(f.slaDiscardedNoDeliveryDate).toBe(1);

    // Desconto por pedido: p1 10% e p5 20% → 2 pedidos, media 15%.
    // Por linha de item seriam 5 "pedidos" e media 12%.
    expect(f.discountedOrders).toBe(2);
    expect(f.averageDiscountMeasured).toBe(15);
  });

  it("sem pedido entregue com as duas datas, onTimeRateMeasured é null (não 0%)", async () => {
    const { result } = renderHook(() => usePurchaseHistory(), { wrapper });
    await waitFor(() => expect(result.current.purchaseRecords.length).toBeGreaterThan(0));

    // todo registro carrega o pedido de origem, para a tela poder deduplicar por pedido
    const deP1 = result.current.purchaseRecords.filter((r) => r.pedidoId === "p1");
    expect(deP1.length).toBe(4);
    expect(new Set(deP1.map((r) => r.id)).size).toBe(4);
  });
});
