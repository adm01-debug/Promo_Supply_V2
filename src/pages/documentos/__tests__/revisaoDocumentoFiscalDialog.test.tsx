import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Database } from "@/integrations/supabase/types";
import { RevisaoDocumentoFiscalDialog } from "@/pages/documentos/RevisaoDocumentoFiscalDialog";
import { toast } from "@/lib/feedbackToast";

const update = vi.fn();
const retornoUpdate = { data: [{ id: "doc1" }] as Array<{ id: string }> | null, error: null as unknown };

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const b: Record<string, unknown> = {};
      for (const m of ["update", "eq", "select"]) {
        b[m] = (...args: unknown[]) => {
          if (m === "update") update(...args);
          return m === "select" ? Promise.resolve(retornoUpdate) : b;
        };
      }
      return b;
    },
  },
}));

vi.mock("@/lib/feedbackToast", () => ({
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock("@/lib/storageFiles", () => ({
  resolveStoredFileUrl: vi.fn(async () => "https://exemplo/arquivo.pdf"),
}));

type Doc = Database["public"]["Tables"]["fiscal_documents"]["Row"];

const nota = (over: Partial<Doc> = {}): Doc => ({
  id: "doc1",
  numero_nf: "12345",
  serie: "1",
  chave_acesso: null,
  created_at: "2026-12-01T00:00:00Z",
  data_emissao: "2026-11-20",
  file_path: "uploads/u1/nota.pdf",
  fornecedor_id: null,
  organization_id: null,
  pdf_url: null,
  pedido_id: null,
  processing_id: null,
  reconciliation_notes: null,
  reconciliation_status: "pending",
  sefaz_protocol: null,
  sefaz_status: null,
  source_type: "pdf",
  status: "pendente",
  tenant_id: "t1",
  updated_at: "2026-12-01T00:00:00Z",
  uploaded_by: "u1",
  valor_desconto: null,
  valor_frete: null,
  valor_impostos: null,
  valor_produtos: null,
  valor_total: 1500.5,
  xml_content: null,
  xml_url: null,
  ...over,
});

const renderizar = (onOpenChange = vi.fn(), doc: Doc | null = nota()) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RevisaoDocumentoFiscalDialog documento={doc} open={!!doc} onOpenChange={onOpenChange} />
    </QueryClientProvider>,
  );

describe("RevisaoDocumentoFiscalDialog (QA J7-28)", () => {
  beforeEach(() => {
    update.mockClear();
    vi.mocked(toast.success).mockClear();
    vi.mocked(toast.error).mockClear();
  });

  it("abre com os campos lidos pela IA", async () => {
    renderizar();
    expect(screen.getByLabelText("Número da NF-e")).toHaveProperty("value", "12345");
    expect(screen.getByLabelText("Série")).toHaveProperty("value", "1");
    expect(screen.getByLabelText("Data de emissão")).toHaveProperty("value", "2026-11-20");
    expect(screen.getByLabelText("Valor total")).toHaveProperty("value", "1500.5");
    expect(await screen.findByText("Abrir arquivo enviado")).toBeTruthy();
  });

  it("validar grava os campos corrigidos com status validada", async () => {
    const onOpenChange = vi.fn();
    renderizar(onOpenChange);
    fireEvent.change(screen.getByLabelText("Número da NF-e"), { target: { value: "54321" } });
    fireEvent.change(screen.getByLabelText("Valor total"), { target: { value: "1.234,56" } });
    fireEvent.click(screen.getByRole("button", { name: "Validar nota" }));

    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    expect(update.mock.calls[0][0]).toEqual({
      numero_nf: "54321",
      serie: "1",
      data_emissao: "2026-11-20",
      valor_total: 1234.56,
      status: "validada",
    });
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(toast.success).toHaveBeenCalledWith(expect.stringContaining("validada"));
  });

  it("valor invalido nao grava nada e mostra o motivo", async () => {
    renderizar();
    fireEvent.change(screen.getByLabelText("Valor total"), { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Validar nota" }));
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "Valor total invalido: informe um valor maior que zero.",
    );
    expect(update).not.toHaveBeenCalled();
  });

  it("rejeitar exige motivo e grava status rejeitada com o motivo", async () => {
    const onOpenChange = vi.fn();
    renderizar(onOpenChange);
    fireEvent.click(screen.getByRole("button", { name: "Rejeitar" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Descreva o motivo");
    expect(update).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Motivo da rejeição (só se for rejeitar)"), {
      target: { value: "Nota de outro fornecedor" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Rejeitar" }));

    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    expect(update.mock.calls[0][0]).toEqual({
      status: "rejeitada",
      reconciliation_notes: "Rejeitada na revisão: Nota de outro fornecedor",
    });
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it("RLS barrando (0 linhas, sem erro) nao fecha como se tivesse gravado", async () => {
    const onOpenChange = vi.fn();
    const original = retornoUpdate.data;
    retornoUpdate.data = [];
    renderizar(onOpenChange);
    fireEvent.click(screen.getByRole("button", { name: "Validar nota" }));

    expect((await screen.findByRole("alert")).textContent).toContain("sem permissão");
    expect(onOpenChange).not.toHaveBeenCalled();
    retornoUpdate.data = original;
  });
});
