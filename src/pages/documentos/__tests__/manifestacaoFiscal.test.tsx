import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { toast } from "@/lib/feedbackToast";
import DocumentosFiscais from "@/pages/documentos/DocumentosFiscais";

const DOC = {
  id: "doc1",
  numero_nf: "123",
  serie: "1",
  chave_acesso: "35261212345678000190550010000001231000000012",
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
  documentos: [] as Record<string, unknown>[],
  eventos: [] as { id: string; document_id: string; status: string }[],
  erroEventos: null as { message: string } | null,
  invoke: vi.fn(),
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
      const resposta =
        tabela === "fiscal_documents" ? { data: estado.documentos, error: null }
        : tabela === "fiscal_events" ? { data: estado.erroEventos ? null : [...estado.eventos], error: estado.erroEventos }
        : { data: [], error: null };
      return Promise.resolve(resposta).then(ok, err);
    };
    return b;
  };
  return { supabase: { from: criar, functions: { invoke: estado.invoke } } };
});

const renderizar = () =>
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <DocumentosFiscais />
      </QueryClientProvider>
    </MemoryRouter>,
  );

const botaoHabilitado = async () => {
  await waitFor(() => expect(screen.getByRole("button", { name: /Manifestar/i })).toBeEnabled());
  return screen.getByRole("button", { name: /Manifestar/i });
};

const chaveDaChamada = (i: number) => estado.invoke.mock.calls[i][1].headers["x-idempotency-key"];

beforeEach(() => {
  estado.hasRole = true;
  estado.documentos = [DOC];
  estado.eventos = [];
  estado.erroEventos = null;
  estado.invoke.mockReset();
  estado.invoke.mockResolvedValue({ data: { success: true }, error: null });
});

describe("DocumentosFiscais - manifestacao do destinatario (fiscal-orchestrator)", () => {
  it("chama a edge com action manifest, a chave da nota e chave de idempotencia", async () => {
    renderizar();
    fireEvent.click(await botaoHabilitado());

    await waitFor(() => expect(estado.invoke).toHaveBeenCalledWith("fiscal-orchestrator", {
      headers: { "x-idempotency-key": `manifest-${DOC.id}-0` },
      body: {
        action: "manifest",
        type: "NFE",
        document_id: DOC.id,
        payload: { chave_acesso: DOC.chave_acesso, evento: "ciencia" },
      },
    }));
  });

  it("nao mostra o botao para quem nao tem o papel exigido", async () => {
    estado.hasRole = false;
    renderizar();
    await screen.findByText(DOC.numero_nf);
    expect(screen.queryByRole("button", { name: /Manifestar/i })).not.toBeInTheDocument();
  });

  it.each([
    ["sem chave de acesso", { chave_acesso: null }],
    ["rejeitada", { status: "rejeitada" }],
  ])("nota %s nao pode ser manifestada", async (_caso, campos) => {
    estado.documentos = [{ ...DOC, ...campos }];
    renderizar();
    await screen.findByText(DOC.numero_nf);
    expect(screen.queryByRole("button", { name: /Manifestar/i })).not.toBeInTheDocument();
  });

  it.each([
    ["digito verificador errado", "35261212345678000190550010000001231000000013"],
    ["modelo 65 (NFC-e)", "35261212345678000190650010000001231000000015"],
  ])("chave com %s aparece como invalida, sem botao de envio", async (_caso, chave_acesso) => {
    estado.documentos = [{ ...DOC, chave_acesso }];
    renderizar();

    expect(await screen.findByText("Chave inválida")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Manifestar/i })).not.toBeInTheDocument();
  });

  it("depois de uma falha o reenvio usa chave nova, para chegar a SEFAZ", async () => {
    estado.invoke.mockImplementation(async () => {
      estado.eventos = [{ id: "ev1", document_id: DOC.id, status: "failed" }];
      return { data: { success: false, message: "nao despachado" }, error: null };
    });
    renderizar();

    fireEvent.click(await botaoHabilitado());
    await waitFor(() => expect(estado.invoke).toHaveBeenCalledTimes(1));
    fireEvent.click(await botaoHabilitado());
    await waitFor(() => expect(estado.invoke).toHaveBeenCalledTimes(2));

    expect(chaveDaChamada(1)).toBe(`manifest-${DOC.id}-ev1`);
  });

  it("depois do sucesso o botao some, sem janela para reenviar", async () => {
    estado.invoke.mockImplementation(async () => {
      estado.eventos = [{ id: "ev1", document_id: DOC.id, status: "sent" }];
      return { data: { success: true }, error: null };
    });
    renderizar();

    fireEvent.click(await botaoHabilitado());

    expect(await screen.findByText("Manifestada")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Manifestar/i })).not.toBeInTheDocument();
  });

  it("um envio aceito continua valendo mesmo com uma falha mais recente", async () => {
    estado.eventos = [
      { id: "ev2", document_id: DOC.id, status: "failed" },
      { id: "ev1", document_id: DOC.id, status: "sent" },
    ];
    renderizar();

    expect(await screen.findByText("Manifestada")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Manifestar/i })).not.toBeInTheDocument();
  });

  it("sem conseguir ler o historico o botao fica desabilitado", async () => {
    estado.erroEventos = { message: "permission denied" };
    renderizar();

    expect(await screen.findByRole("button", { name: /Manifestar/i })).toBeDisabled();
  });

  it("com um envio em andamento, nenhuma outra nota pode ser enviada", async () => {
    estado.documentos = [DOC, { ...DOC, id: "doc2", numero_nf: "456" }];
    estado.invoke.mockReturnValue(new Promise(() => {}));
    renderizar();

    await waitFor(() => expect(screen.getAllByRole("button", { name: /Manifestar/i })[0]).toBeEnabled());
    fireEvent.click(screen.getAllByRole("button", { name: /Manifestar/i })[0]);

    await waitFor(() =>
      screen.getAllByRole("button", { name: /Manifestar/i }).forEach((botao) => expect(botao).toBeDisabled()),
    );
  });

  it("quando a edge recusa, mostra o motivo que veio no corpo da resposta", async () => {
    const motivo = "Esta manifestação já foi enviada à SEFAZ ou está em andamento.";
    estado.invoke.mockResolvedValue({
      data: null,
      error: {
        name: "FunctionsHttpError",
        message: "Edge Function returned a non-2xx status code",
        context: { json: async () => ({ error: motivo }) },
      },
    });
    renderizar();

    fireEvent.click(await botaoHabilitado());

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(`Erro ao manifestar: ${motivo}`));
  });
});
