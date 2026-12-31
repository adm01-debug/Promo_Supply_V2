import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import PunchOutCatalogs from "../PunchOutCatalogs";

const mocks = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
  invoke: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () =>
        Promise.resolve({
          data: [
            {
              id: "cat-1",
              fornecedor_id: "f1",
              protocol: "cxml",
              setup_url: "https://fornecedor.exemplo.com/setup",
              identity: "ID",
              is_active: true,
              fornecedores: { razao_social: "Fornecedor Exemplo" },
            },
          ],
          error: null,
        }),
    }),
    functions: { invoke: mocks.invoke },
  },
}));

vi.mock("@/features/auth", () => ({ useAuth: () => ({ tenantId: "tenant-1" }) }));
vi.mock("@/hooks/useFornecedores", () => ({ useFornecedores: () => ({ fornecedores: [] }) }));
vi.mock("@/lib/feedbackToast", () => ({ toast: mocks.toast }));
vi.mock("../PunchOutSessionsPanel", () => ({ default: () => null }));

describe("PunchOutCatalogs só gera o XML de setup", () => {
  it("diz que nada é enviado ao fornecedor, na tela e depois de gerar o XML, com acentos corretos", async () => {
    mocks.invoke.mockResolvedValue({ data: { setup_xml: "<cXML/>" }, error: null });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <PunchOutCatalogs />
      </QueryClientProvider>,
    );

    expect(screen.getByText(/Esta tela só gera o XML de setup/)).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: /Gerar XML de setup/ }));

    await waitFor(() =>
      expect(mocks.toast.success).toHaveBeenCalledWith("XML de setup gerado — nada foi enviado ao fornecedor"),
    );
    const dialogo = screen.getByRole("dialog");
    expect(dialogo.textContent).toContain("XML de setup PunchOut — Fornecedor Exemplo");
    expect(dialogo.textContent).toContain("não foi enviado");
    expect(dialogo.textContent).not.toContain("?");
  });
});
