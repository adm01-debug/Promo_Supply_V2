import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import DocumentosFiscais from "@/pages/documentos/DocumentosFiscais";

vi.mock("@/integrations/supabase/client", () => {
  const criar = () => {
    const b: Record<string, unknown> = {};
    for (const m of ["select", "eq", "in", "order", "limit", "range", "update", "insert"]) b[m] = () => b;
    b.then = (ok: (v: unknown) => unknown, err?: (e: unknown) => unknown) =>
      Promise.resolve({ data: [], error: null, count: 0 }).then(ok, err);
    return b;
  };
  return { supabase: { from: () => criar() } };
});

vi.mock("@/lib/feedbackToast", () => ({
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ hasRole: () => false }),
}));

describe("DocumentosFiscais - 'Importar PDF (IA)' abre o seletor de arquivo", () => {
  it("o texto do botao fica dentro do <label> do input, sem <button> interativo no meio", () => {
    render(
      <MemoryRouter>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <DocumentosFiscais />
        </QueryClientProvider>
      </MemoryRouter>,
    );

    // Dentro de <label>, um <button> descendente captura o clique e o input nao abre.
    expect(screen.queryByRole("button", { name: /Importar PDF/i })).not.toBeInTheDocument();

    const rotulo = screen.getByText(/Importar PDF \(IA\)/i).closest("label");
    expect(rotulo).not.toBeNull();
    const input = rotulo!.querySelector('input[type="file"]');
    expect(input).not.toBeNull();
    expect(input).toHaveAttribute("accept", ".pdf,image/*");
    expect(rotulo!.querySelector("button")).toBeNull();
  });
});
