import { describe, expect, it } from "vitest";
import { valorMonetarioDigitado, validarRevisaoFiscal } from "@/pages/documentos/revisaoFiscal";

/**
 * QA J7-28: a nota lida pela IA fica `pendente` e precisa de revisao antes de
 * entrar no acervo. O que separa "revisada" de "gravada pela metade" e' esta
 * validacao: numero so com digitos, serie opcional, data real e valor > 0.
 */

const base = { numero_nf: "12345", serie: "1", data_emissao: "2026-03-10", valor_total: "1500,50" };

describe("valorMonetarioDigitado", () => {
  it.each([
    ["1500,50", 1500.5],
    ["1.500,50", 1500.5],
    ["1500.50", 1500.5],
    ["1.234,56", 1234.56],
    ["R$ 10", 10],
    ["10,5", 10.5],
  ])("aceita %s", (entrada, esperado) => {
    expect(valorMonetarioDigitado(entrada)).toBe(esperado);
  });

  it.each(["", "0", "-5", "abc", "10,555", "1.2.3"])("recusa %s", (entrada) => {
    expect(valorMonetarioDigitado(entrada)).toBeNull();
  });
});

describe("validarRevisaoFiscal", () => {
  it("aceita a nota com os campos corrigidos", () => {
    const r = validarRevisaoFiscal(base);
    expect(r).toEqual({
      ok: true,
      campos: { numero_nf: "12345", serie: "1", data_emissao: "2026-03-10", valor_total: 1500.5 },
    });
  });

  it("normaliza numero e serie para digitos", () => {
    const r = validarRevisaoFiscal({ ...base, numero_nf: "NF 12.345", serie: "s1" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.campos.numero_nf).toBe("12345");
      expect(r.campos.serie).toBe("1");
    }
  });

  it("serie vazia vira null e e' aceita", () => {
    const r = validarRevisaoFiscal({ ...base, serie: "  " });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.campos.serie).toBeNull();
  });

  it("recusa nota sem numero", () => {
    expect(validarRevisaoFiscal({ ...base, numero_nf: "abc" })).toEqual({
      ok: false,
      motivo: "Informe o numero da nota (so digitos).",
    });
  });

  it("recusa valor zero ou nao numerico", () => {
    for (const valor_total of ["0", "", "abc"]) {
      const r = validarRevisaoFiscal({ ...base, valor_total });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.motivo).toContain("Valor total invalido");
    }
  });

  it("recusa data vazia, fora do formato ou inexistente", () => {
    for (const data_emissao of ["", "10/03/2026", "2026-13-01", "2026-02-31"]) {
      const r = validarRevisaoFiscal({ ...base, data_emissao }, "2026-12-13");
      expect(r.ok, data_emissao).toBe(false);
    }
  });

  it("recusa nota com data de emissao no futuro", () => {
    const r = validarRevisaoFiscal({ ...base, data_emissao: "2026-12-20" }, "2026-12-13");
    expect(r).toEqual({ ok: false, motivo: "Data de emissao no futuro: confira a data da nota." });
  });

  it("aceita a nota emitida hoje", () => {
    expect(validarRevisaoFiscal({ ...base, data_emissao: "2026-12-13" }, "2026-12-13").ok).toBe(true);
  });
});
