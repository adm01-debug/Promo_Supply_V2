import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

// Guarda da PR #654: a edge `erp-sync` e stub. Ela responde 501 com
// `status: 'pending'` e, num reenvio identico, o replay de idempotencia devolve
// 200 com o MESMO payload (_shared/idempotency.ts:54). O `functions-js` so trata
// nao-2xx como erro, entao o 2o clique em "Sync Forn." virava toast verde de
// "Sincronizacao iniciada com sucesso" sem nenhuma sincronizacao ter acontecido:
// o administrador acreditava que os fornecedores do ERP tinham entrado.

const { toastSpy, invokeSpy } = vi.hoisted(() => ({
  toastSpy: { success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn() },
  invokeSpy: vi.fn(),
}));

const CONEXAO = {
  id: "conn-1",
  name: "TOTVS Protheus",
  erp_type: "totvs",
  base_url: "https://erp.exemplo.com",
  is_active: true,
  created_at: "2026-01-01T00:00:00.000Z",
  auth_type: "basic",
  sync_entities: ["fornecedor"],
};

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      const dados = tabela === "erp_connections" ? [CONEXAO] : [];
      const q: Record<string, unknown> = {};
      for (const m of ["select", "order", "limit", "eq", "in", "is", "not"]) q[m] = () => q;
      q.then = (resolve: (v: unknown) => unknown) =>
        Promise.resolve({ data: dados, error: null, count: dados.length }).then(resolve);
      return q;
    },
    functions: { invoke: invokeSpy },
  },
}));

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ user: { id: "u1" }, organizationId: "org-1", tenantId: "org-1", loading: false }),
}));

vi.mock("@/lib/feedbackToast", () => ({ toast: toastSpy }));

import ERPConnections from "@/pages/admin/ERPConnections";

const envolver = (filho: ReactNode) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={qc}>{filho}</QueryClientProvider>;
};

describe("ERPConnections - stub do erp-sync nao vira sucesso (PR #654)", () => {
  beforeEach(() => {
    toastSpy.success.mockReset();
    toastSpy.error.mockReset();
    invokeSpy.mockReset();
  });

  it("resposta 2xx com status 'pending' nao pode dizer que sincronizou", async () => {
    // O replay de idempotencia: HTTP 200, sem `error`, carregando o status do stub.
    invokeSpy.mockResolvedValue({
      data: { status: "pending", message: "ERP sync nao implementado" },
      error: null,
    });

    render(envolver(<ERPConnections />));

    const botao = await screen.findByRole("button", { name: /Sync Forn/i });
    fireEvent.click(botao);

    await vi.waitFor(() => expect(toastSpy.error).toHaveBeenCalled());
    expect(toastSpy.success).not.toHaveBeenCalled();
    expect(String(toastSpy.error.mock.calls[0][0])).toMatch(/n[aã]o implementado|n[aã]o executada/i);
  });

  it("sucesso diz quantos foram lidos e que nada foi importado", async () => {
    invokeSpy.mockResolvedValue({ data: { status: "success", imported: 3 }, error: null });

    render(envolver(<ERPConnections />));

    fireEvent.click(await screen.findByRole("button", { name: /Sync Forn/i }));

    await vi.waitFor(() =>
      expect(toastSpy.success).toHaveBeenCalledWith("Leitura concluída: 3 registro(s) lidos do ERP, não importados"),
    );
    expect(screen.getByText(/os\s+registros são lidos, não importados/)).toBeInTheDocument();
  });

  it("status de sucesso de verdade continua passando", async () => {
    invokeSpy.mockResolvedValue({ data: { status: "success" }, error: null });

    render(envolver(<ERPConnections />));

    fireEvent.click(await screen.findByRole("button", { name: /Sync Forn/i }));

    await vi.waitFor(() => expect(toastSpy.success).toHaveBeenCalled());
    expect(toastSpy.error).not.toHaveBeenCalled();
  });
});
