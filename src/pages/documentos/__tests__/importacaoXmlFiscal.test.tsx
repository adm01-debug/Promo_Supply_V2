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

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ hasRole: () => false }),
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
    // J7-28: nota entra pendente e so vira "validada" na revisao (numero, serie,
    // data e valor conferidos por uma pessoa).
    expect(payload.status).toBe("pendente");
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

/**
 * Revisao adversarial: os totais vinham de `getTag`, que devolve a PRIMEIRA
 * ocorrencia da tag no documento. Numa NF-e real a primeira `<vProd>` esta em
 * `det/prod`, no nivel do item -- entao o acervo gravava o valor do primeiro item
 * como total dos produtos, e a conferencia da contabilidade acusava divergencia em
 * toda nota com mais de um item. O fixture acima nao tem `<det>`, por isso nenhum
 * teste pegava.
 */
describe("lerNotaFiscalXml — totais da nota, nao do primeiro item", () => {
  const comDoisItens = `<?xml version="1.0"?><nfeProc><NFe><infNFe Id="NFe${CHAVE}">`
    + `<ide><nNF>99</nNF><serie>1</serie><dhEmi>2026-03-10T09:00:00-03:00</dhEmi></ide>`
    + `<emit><CNPJ>12345678000190</CNPJ></emit>`
    + `<det nItem="1"><prod><vProd>100.00</vProd><vFrete>7.00</vFrete><vDesc>1.00</vDesc></prod></det>`
    + `<det nItem="2"><prod><vProd>900.00</vProd><vFrete>13.00</vFrete><vDesc>4.00</vDesc></prod></det>`
    + `<total><ICMSTot><vProd>1000.00</vProd><vFrete>20.00</vFrete><vDesc>5.00</vDesc><vNF>1015.00</vNF></ICMSTot></total>`
    + `</infNFe></NFe></nfeProc>`;

  it("le produtos, frete e desconto de dentro de ICMSTot", () => {
    const resultado = lerNotaFiscalXml(comDoisItens);

    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.nota.valor_total).toBe(1015);
    expect(resultado.nota.valor_produtos).toBe(1000);
    expect(resultado.nota.valor_frete).toBe(20);
    expect(resultado.nota.valor_desconto).toBe(5);
  });

  // `new Date(dhEmi).toISOString()` converte para UTC antes de cortar: nota emitida
  // as 21h30 em Brasilia caia no dia seguinte, no acervo e nos relatorios por
  // competencia.
  it("mantem a data de emissao no fuso da nota", () => {
    const noite = comDoisItens.replace("2026-03-10T09:00:00-03:00", "2026-03-10T21:30:00-03:00");

    const resultado = lerNotaFiscalXml(noite);

    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.nota.data_emissao).toBe("2026-03-10");
  });

  it("nota sem total nenhum continua recusada, nao cai no item", () => {
    const semTotal = comDoisItens.replace(
      /<total>[\s\S]*<\/total>/,
      "",
    );

    const resultado = lerNotaFiscalXml(semTotal);

    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.camposAusentes).toContain("valor total (vNF)");
  });
});

/**
 * O XML e arquivo escolhido pelo usuario e o conteudo e livre. Campo fiscal com
 * conteudo que nao e fiscal e dado sujo no acervo que a contabilidade confere -- e e
 * tambem o caminho que o CodeQL aponta no `parseFromString` (alerta 34 da #683).
 * O documento e parseado como `text/xml` e nunca entra no DOM da pagina, entao nao ha
 * execucao de script; a trava util e normalizar o que vai para o banco.
 */
describe("lerNotaFiscalXml — campo fiscal so aceita conteudo fiscal", () => {
  const comSujeira = `<?xml version="1.0"?><nfeProc><NFe><infNFe Id="NFe${CHAVE}">`
    + `<ide><nNF>12345&lt;script&gt;alert(1)&lt;/script&gt;</nNF><serie>1-A/B</serie>`
    + `<dhEmi>2026-03-10T09:00:00-03:00</dhEmi></ide>`
    + `<emit><CNPJ>12.345.678/0001-90</CNPJ></emit>`
    + `<total><ICMSTot><vNF>10.00</vNF><vProd>10.00</vProd></ICMSTot></total>`
    + `</infNFe></NFe></nfeProc>`;

  it("numero da nota fica so com digitos", () => {
    const r = lerNotaFiscalXml(comSujeira);

    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.nota.numero_nf).toBe("123451");
    expect(r.nota.numero_nf).not.toMatch(/[<>]/);
  });

  it("serie e CNPJ do emitente ficam so com digitos", () => {
    const r = lerNotaFiscalXml(comSujeira);

    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.nota.serie).toBe("1");
    expect(r.nota.cnpj_emitente).toBe("12345678000190");
  });

  it("nota sem numero nenhum continua recusada", () => {
    const semNumero = comSujeira.replace(/<nNF>[\s\S]*?<\/nNF>/, "<nNF>abc</nNF>");

    const r = lerNotaFiscalXml(semNumero);

    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.camposAusentes).toContain("numero da nota (nNF)");
  });
});
