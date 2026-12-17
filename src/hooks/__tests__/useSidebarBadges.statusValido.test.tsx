import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

// O badge de cotacoes filtrava ['pendente','aberta','em_analise'], mas o CHECK de
// public.cotacoes e ARRAY['pendente','analisando','aprovada','rejeitada','expirada'].
// 'aberta' e 'em_analise' nunca existiram: o menu contava so 'pendente' e a cotacao
// em analise nao aparecia como pendencia.

const CHECK_COTACOES = ["pendente", "analisando", "aprovada", "rejeitada", "expirada"];

const chamadas = vi.hoisted(() => ({ in: [] as Array<{ coluna: string; valores: unknown[] }> }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const q: Record<string, unknown> = {};
      q.select = () => q;
      q.eq = () => q;
      q.in = (coluna: string, valores: unknown[]) => {
        chamadas.in.push({ coluna, valores });
        return q;
      };
      q.then = (resolve: (v: unknown) => unknown) =>
        Promise.resolve({ count: 0, error: null }).then(resolve);
      return q;
    },
  },
}));

vi.mock("@/features/auth", () => ({ useAuth: () => ({ organizationId: "org-1" }) }));
vi.mock("@/features/empresas/hooks/useEmpresaFilter", () => ({
  useEmpresaFilter: () => ({ empresaIds: null, queryKeyPart: "todas" }),
}));

import { useSidebarBadges, STATUS_COTACAO_PENDENTE } from "@/hooks/useSidebarBadges";

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

describe("useSidebarBadges - status de cotacao que existem no banco", () => {
  beforeEach(() => {
    chamadas.in = [];
  });

  it("so filtra status aceitos pelo CHECK da tabela", async () => {
    const { result } = renderHook(() => useSidebarBadges(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const filtroStatus = chamadas.in.filter((c) => c.coluna === "status");
    expect(filtroStatus).toHaveLength(1);
    for (const valor of filtroStatus[0].valores) {
      expect(CHECK_COTACOES).toContain(valor);
    }
  });

  it("conta a cotacao em analise, nao so a pendente", async () => {
    const { result } = renderHook(() => useSidebarBadges(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const filtroStatus = chamadas.in.find((c) => c.coluna === "status");
    expect(filtroStatus?.valores).toEqual(["pendente", "analisando"]);
  });

  it("a constante exportada nao escapa do CHECK", () => {
    expect([...STATUS_COTACAO_PENDENTE].every((s) => CHECK_COTACOES.includes(s))).toBe(true);
    expect(STATUS_COTACAO_PENDENTE).toContain("analisando");
  });
});
