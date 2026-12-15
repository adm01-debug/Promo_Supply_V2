import { describe, it, expect } from "vitest";
import { documentosDaTimeline } from "@/features/pedidos/documentosDaTimeline";

/**
 * Backlog herdado (docs/pendencias/backlog-herdado-triagem.md): a timeline do pedido listava
 * "Documentos" que nunca abriam nada porque a origem era `url: '#'`. Agora o documento e o
 * comprovante de pagamento de verdade, com o endereco assinado do arquivo no Storage.
 */

const comprovante = (over: Partial<Parameters<typeof documentosDaTimeline>[0][number]> = {}) => ({
  parcela: 1,
  total_parcelas: 2,
  data_pagamento: "2026-12-18T00:00:00.000Z",
  arquivo_caminho: "comprovantes/OC-1/parcela-1.pdf",
  ...over,
});

describe("documentosDaTimeline", () => {
  it("ignora comprovante sem arquivo (Finance ainda vai reenviar)", () => {
    const docs = documentosDaTimeline(
      [comprovante({ arquivo_caminho: null })],
      { "comprovantes/OC-1/parcela-1.pdf": "https://assinada/parcela-1.pdf" },
    );
    expect(docs).toEqual([]);
  });

  it("ignora comprovante cujo endereco nao foi resolvido", () => {
    const docs = documentosDaTimeline([comprovante()], {});
    expect(docs).toEqual([]);
  });

  it("monta o documento com a parcela e a data de pagamento", () => {
    const docs = documentosDaTimeline([comprovante()], {
      "comprovantes/OC-1/parcela-1.pdf": "https://assinada/parcela-1.pdf",
    });
    expect(docs).toHaveLength(1);
    expect(docs[0].url).toBe("https://assinada/parcela-1.pdf");
    expect(docs[0].nome).toContain("parcela 1/2");
    expect(docs[0].nome).toContain("18/12/2026");
  });

  it("mantem o documento quando a data de pagamento esta invalida", () => {
    const docs = documentosDaTimeline([comprovante({ data_pagamento: "" })], {
      "comprovantes/OC-1/parcela-1.pdf": "https://assinada/parcela-1.pdf",
    });
    expect(docs).toHaveLength(1);
    expect(docs[0].nome).toBe("Comprovante parcela 1/2");
  });
});