import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Guarda da PR #664: a tela chamava `testConnection()` num useEffect de mount, e a
// acao `login` do spot-proxy depende dos secrets SPOT_USERNAME/SPOT_PASSWORD, que
// nao existem no projeto. O hook mostrava toast.error('Erro SPOT: ...') a CADA
// carregamento da tela. A PR tirou a chamada, mas subiu sem guarda: se alguem
// recolocar o efeito, o toast volta em silencio.

const { spot } = vi.hoisted(() => ({
  spot: {
    loading: false,
    testConnection: vi.fn(async () => ({ success: true })),
    getCart: vi.fn(async () => null),
    getOrders: vi.fn(async () => null),
    getFinancialDocs: vi.fn(async () => null),
    addToCart: vi.fn(),
    removeFromCart: vi.fn(),
    updateCartQuantity: vi.fn(),
    getCheckoutInfo: vi.fn(async () => null),
  },
}));

vi.mock("@/hooks/useSpotIntegration", () => ({ useSpotIntegration: () => spot }));
vi.mock("@/lib/feedbackToast", () => ({
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

// A tela importa o client do Supabase na cadeia de imports e ele exige env no import.
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "order", "limit", "eq", "in", "or", "contains", "not", "is"]) q[m] = () => q;
      q.then = (resolve: (v: unknown) => unknown) =>
        Promise.resolve({ data: [], error: null, count: 0 }).then(resolve);
      return q;
    },
    functions: { invoke: vi.fn(async () => ({ data: null, error: null })) },
    auth: { getSession: vi.fn(async () => ({ data: { session: null }, error: null })) },
  },
}));

import CatalogoSpot from "@/pages/catalogo-spot/CatalogoSpot";

describe("CatalogoSpot - nao tenta login da SPOT ao abrir (PR #664)", () => {
  it("nao chama testConnection no mount", () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <CatalogoSpot />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(spot.testConnection).not.toHaveBeenCalled();
  });
});
