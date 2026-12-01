import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { higienizarNomeArquivoFiscal, montarChaveNotaFiscal } from "../nomeArquivoFiscal";

const USER = "11111111-1111-1111-1111-111111111111";

/** Mesma allowlist da edge (`NOME_ARQUIVO` em filePath.ts). */
const NOME_PERMITIDO = /^[A-Za-z0-9._-]+$/;

describe("higienizarNomeArquivoFiscal", () => {
  it("troca tudo que a edge recusaria por underscore", () => {
    expect(higienizarNomeArquivoFiscal("NF 123 (via única).pdf")).toBe("NF_123_via_unica.pdf");
    expect(higienizarNomeArquivoFiscal("ação fiscal.PDF")).toBe("acao_fiscal.PDF");
    expect(higienizarNomeArquivoFiscal("nota%2e%2e.pdf")).toBe("nota_2e_2e.pdf");
  });

  it("nao deixa travessia sobreviver ao nome", () => {
    expect(higienizarNomeArquivoFiscal("../../etc/passwd")).toBe("etc_passwd");
    expect(higienizarNomeArquivoFiscal("..%2f..%2fnf.pdf")).not.toContain("/");
  });

  it("nunca devolve nome vazio nem iniciado por ponto", () => {
    for (const entrada of ["", "...", ".....", "___"]) {
      const nome = higienizarNomeArquivoFiscal(entrada);
      expect(nome.length).toBeGreaterThan(0);
      expect(nome.startsWith(".")).toBe(false);
      expect(NOME_PERMITIDO.test(nome)).toBe(true);
    }
  });

  it("qualquer entrada produz nome que a allowlist da edge aceita", () => {
    const entradas = [
      "nf.pdf",
      "NF 1/2 \\ 3.pdf",
      "relatório – cópia (2).PDF",
      "\u0000nf\n.pdf",
      "a".repeat(400) + ".pdf",
      "日本語.pdf",
    ];
    for (const entrada of entradas) {
      const nome = higienizarNomeArquivoFiscal(entrada);
      expect(NOME_PERMITIDO.test(nome), `nome gerado de ${JSON.stringify(entrada)}: ${nome}`).toBe(true);
      expect(nome.length).toBeLessThanOrEqual(200);
    }
  });
});

describe("montarChaveNotaFiscal", () => {
  it("monta exatamente os 3 segmentos que a edge exige", () => {
    const chave = montarChaveNotaFiscal(USER, "NF 9 (via).pdf", 1764600000000);
    expect(chave).toBe(`uploads/${USER}/1764600000000-NF_9_via.pdf`);
    expect(chave.split("/")).toHaveLength(3);
    expect(chave).not.toContain("%");
  });
});

describe("paridade com a edge", () => {
  it("a edge usa a mesma allowlist de nome que este modulo", () => {
    const fonteEdge = readFileSync(
      resolve(process.cwd(), "supabase/functions/process-invoice-idp/filePath.ts"),
      "utf-8",
    );
    // Se a regra da edge mudar, este teste quebra e obriga a atualizar o front.
    expect(fonteEdge).toContain("const NOME_ARQUIVO = /^[A-Za-z0-9._-]+$/;");
    expect(fonteEdge).toContain('filePath.includes("%")');
    expect(fonteEdge).toContain("segmentos.length !== 3");
  });
});
