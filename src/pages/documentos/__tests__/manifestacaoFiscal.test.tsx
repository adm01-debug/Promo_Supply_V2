import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import DocumentosFiscais from "@/pages/documentos/DocumentosFiscais";

const DOC = {
  id: "doc1",
  numero_nf: "123",
  serie: "1",
  chave_acesso: "4".repeat(44),
  data_emissao: "2026-12-01",
  valor_total: 100,
  valor_produtos: 100,
  valor_frete: 0,
  valor_desconto: 0,
  source_type: "xml",
  status: "validada",
  reconciliation_status: "matched",
  fornecedor_id: null,
  file_path: null,
  uploaded_by: "u1",
  tenant_id: "t1",
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  xml_url: null,
  pdf_url: null,
  xml_content: null,
  pedido_id: null,
  reconciliation_notes: null,
  sefaz_protocol: null,
  sefaz_status: null,
  processing_id: null,
  organization_id: null,
};

const estado = vi.hoisted(() => ({
  hasRole: true,
  eventoStatus: undefined as string | undefined,
  invokeResultado: { data: { success: true, message: "ok" }, error: null as unknown },
}));

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ hasRole: () => estado.hasRole }),
}));

vi.mock("@/lib/feedbackToast", () => ({
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock("@/integrations/supabase/client", () => {
  const criar = (tabela: string) => {
    const b: Record<string, unknown> = {};
    for (const m of ["select", "eq", "in", "order", "limit"]) b[m] = () => b;
    b.then = (ok: (v: unknown) => unknown, err?: (e: unknown) => unknown) => {
      if (tabela === "fiscal_documents") return Promise.resolve({ data: [DOC], error: null }).then(ok, err);
      if (tabela === "fiscal_events") {
        const linha = estado.eventoStatus ? [{ document_id: DOC.id, status: estado.eventoStatus, created_at: "2026-12-02" }] : [];
        return Promise.resolve({ data: linha, error: null }).then(ok, err);
      }
      return Promise.resolve({ data: [], error: null }).then(ok, err);
    };
    return b;
  };
  return {
    supabase: {
      from: vi.fn((tabela: string) => criar(tabela)),
      functions: { invoke: vi.fn(async () => estado.invokeResultado) },
    },
  };
});

const renderizar = () =>
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <DocumentosFiscais />
      </QueryClientProvider>
    </MemoryRouter>,
  );

beforeEach(() => {
  estado.hasRole = true;
  estado.eventoStatus = undefined;
  estado.invokeResultado = { data: { success: true, message: "ok" }, error: null };
});

describe("DocumentosFiscais - manifestacao do destinatario (fiscal-orchestrator)", () => {
  it("mostra 'Manifestar' para quem tem papel admin/finance/buyer quando a nota tem chave de acesso", async () => {
    renderizar();
    expect(await screen.findByRole("button", { name: /Manifestar/i })).toBeInTheDocument();
  });

  it("nao mostra 'Manifestar' para quem nao tem o papel exigido", async () => {
    estado.hasRole = false;
    renderizar();
    await screen.findByText(DOC.numero_nf);
    expect(screen.queryByRole("button", { name: /Manifestar/i })).not.toBeInTheDocument();
  });

  it("clicar em 'Manifestar' chama fiscal-orchestrator com action manifest e a chave da nota", async () => {
    const { supabase } = await import("@/integrations/supabase/client");
    renderizar();

    const botao = await screen.findByRole("button", { name: /Manifestar/i });
    fireEvent.click(botao);

    await waitFor(() => {
      expect(supabase.functions.invoke).toHaveBeenCalledWith("fiscal-orchestrator", {
        body: expect.objectContaining({
          action: "manifest",
          type: "NFE",
          document_id: DOC.id,
          payload: expect.objectContaining({ chave_acesso: DOC.chave_acesso }),
        }),
      });
    });
  });

  it("documento ja manifestado (status sent) mostra badge e nao o botao", async () => {
    estado.eventoStatus = "sent";
    renderizar();

    await screen.findByText(DOC.numero_nf);
    expect(screen.queryByRole("button", { name: /Manifestar/i })).not.toBeInTheDocument();
    expect(screen.getByText("Manifestada")).toBeInTheDocument();
  });

  it("nota sem chave de acesso nao mostra o botao mesmo com o papel certo", async () => {
    const semChave = { ...DOC, id: "doc2", chave_acesso: null };
    const { supabase } = await import("@/integrations/supabase/client");
    vi.mocked(supabase.from).mockImplementation((tabela: string) => {
      const b: Record<string, unknown> = {};
      for (const m of ["select", "eq", "in", "order", "limit"]) b[m] = () => b;
      b.then = (ok: (v: unknown) => unknown, err?: (e: unknown) => unknown) => {
        if (tabela === "fiscal_documents") return Promise.resolve({ data: [semChave], error: null }).then(ok, err);
        return Promise.resolve({ data: [], error: null }).then(ok, err);
      };
      return b as never;
    });

    renderizar();
    await screen.findByText(semChave.numero_nf);
    expect(screen.queryByRole("button", { name: /Manifestar/i })).not.toBeInTheDocument();
  });
});
