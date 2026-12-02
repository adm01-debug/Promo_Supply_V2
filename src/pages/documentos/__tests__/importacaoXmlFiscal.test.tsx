import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import DocumentosFiscais from "@/pages/documentos/DocumentosFiscais";
import { lerNotaFiscalXml } from "@/pages/documentos/leituraXmlFiscal";
import { salvarDocumentoFiscal } from "@/pages/documentos/persistenciaFiscal";
import { toast } from "@/lib/feedbackToast";

vi.mock("@/integrations/supabase/client", () => {
  const criar = () => {
    const b: Record<string, unknown> = {};
    for (const m of ["select", "eq", "in", "order", "limit"]) b[m] = () => b;
    b.then = (ok: (v: unknown) => unknown, err?: (e: unknown) => unknown) =>
      Promise.resolve({ data: [], error: null, count: 0 }).then(ok, err);
    return b;
  };
  return {
    supabase: {
      from: () => criar(),
      auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
    },
  };
});

vi.mock("@/pages/documentos/persistenciaFiscal", () => ({
  salvarDocumentoFiscal: vi.fn(async () => ({ id: "doc1", situacao: "criado" })),
}));

vi.mock("@/lib/feedbackToast", () => ({
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

const CHAVE = "3".repeat(44);

const xmlCompleto = `<?xml version="1.0"?><nfeProc><NFe><infNFe Id="NFe${CHAVE}"><ide><nNF>12345</nNF><serie>1</serie><dhEmi>2026-01-15T10:00:00-03:00</dhEmi></ide><emit><CNPJ>12345678000190</CNPJ></emit><total><ICMSTot><vNF>1500.50</vNF><vProd>1400.00</vProd></ICMSTot></total></infNFe></NFe></nfeProc>`;

const arquivoXml = (conteudo: string, nome = "nota.xml") =>
  ({ name: nome, text: async () => conteudo }) as unknown as File;

const renderizar = () => {
  const tela = render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <DocumentosFiscais />
      </QueryClientProvider>
    </MemoryRouter>,
  );
  const input = tela.container.querySelector('input[accept=".xml"]');
  if (!input) throw new Error("input de XML nao encontrado");
  return input as HTMLInputElement;
};

const importar = async (conteudo: string, nome?: string) => {
  const input = renderizar();
  fireEvent.change(input, { target: { files: [arquivoXml(conteudo, nome)] } });
  await waitFor(() => {
    expect(
      vi.mocked(salvarDocumentoFiscal).mock.calls.length + vi.mocked(toast.error).mock.calls.length,
    ).toBeGreaterThan(0);
  });
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("import de XML fiscal recusa arquivo que nao e NF-e (QA J7-26)", () => {
  it("XML sem nNF nao grava nada e explica o que faltou", async () => {
    const semNumero = xmlCompleto.replace("<nNF>12345</nNF>", "");

    await importar(semNumero);

    expect(salvarDocumentoFiscal).not.toHaveBeenCalled();
    expect(vi.mocked(toast.error).mock.calls[0][0]).toMatch(/numero da nota \(nNF\)/);
  });

  it("arquivo qualquer renomeado para .xml nao entra no acervo", async () => {
    await importar("%PDF-1.7 isto nao e um XML", "boleto.xml");

    expect(salvarDocumentoFiscal).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("XML sem chave de 44 digitos e sem valor total nao entra como validada", async () => {
    const semChaveNemValor = xmlCompleto
      .replace(`Id="NFe${CHAVE}"`, 'Id="NFe123"')
      .replace("<vNF>1500.50</vNF>", "<vNF>0</vNF>");

    await importar(semChaveNemValor);

    expect(salvarDocumentoFiscal).not.toHaveBeenCalled();
    expect(vi.mocked(toast.error).mock.calls[0][0]).toMatch(/chave de acesso de 44 digitos/);
  });

  it("NF-e completa continua sendo importada com os dados do XML", async () => {
    await importar(xmlCompleto);

    expect(salvarDocumentoFiscal).toHaveBeenCalledTimes(1);
    const payload = vi.mocked(salvarDocumentoFiscal).mock.calls[0][0];
    expect(payload.numero_nf).toBe("12345");
    expect(payload.chave_acesso).toBe(CHAVE);
    expect(payload.valor_total).toBe(1500.5);
    expect(payload.status).toBe("validada");
    expect(payload.data_emissao).toBe("2026-01-15");
  });
});

describe("lerNotaFiscalXml", () => {
  it("lista todos os campos ausentes de uma vez", () => {
    const resultado = lerNotaFiscalXml("<nfeProc><NFe></NFe></nfeProc>");
    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.camposAusentes).toEqual([
      "numero da nota (nNF)",
      "chave de acesso de 44 digitos",
      "valor total (vNF)",
    ]);
  });

  it("aceita chNFe no lugar do atributo Id e ignora dhEmi invalida", () => {
    const resultado = lerNotaFiscalXml(
      `<nfeProc><protNFe><infProt><chNFe>${CHAVE}</chNFe></infProt></protNFe><NFe><ide><nNF>7</nNF><dhEmi>nao-e-data</dhEmi></ide><total><ICMSTot><vNF>10</vNF></ICMSTot></total></NFe></nfeProc>`,
    );
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.nota.chave_acesso).toBe(CHAVE);
    expect(resultado.nota.data_emissao).toBeNull();
    expect(resultado.nota.valor_frete).toBe(0);
  });
});
