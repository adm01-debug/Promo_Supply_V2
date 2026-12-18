import { describe, expect, it } from "vitest";
import { formatarData, mensagemErroCotacao, parseTaxa, validarCotacao } from "@/pages/admin/cambio";

const ok = { base: "USD", quote: "BRL", taxa: "5,40", data: "2026-12-07" };

describe("cambio - regras da cotacao", () => {
  it("aceita virgula e ponto como separador decimal", () => {
    expect(parseTaxa("5,4321")).toBe(5.4321);
    expect(parseTaxa("5.4321")).toBe(5.4321);
    expect(parseTaxa("1.234,5")).toBe(1234.5);
    expect(parseTaxa("")).toBeNaN();
    expect(parseTaxa("abc")).toBeNaN();
    expect(parseTaxa("-1")).toBeNaN();
  });

  it("form valido passa", () => {
    expect(validarCotacao(ok)).toBeNull();
  });

  it("recusa par igual, taxa zero, taxa acima de numeric(18,8) e data impossivel", () => {
    expect(validarCotacao({ ...ok, quote: "usd" })).toMatch(/diferentes/);
    expect(validarCotacao({ ...ok, taxa: "0" })).toMatch(/maior que zero/);
    expect(validarCotacao({ ...ok, taxa: "10000000000" })).toMatch(/limite/);
    expect(validarCotacao({ ...ok, data: "2026-02-30" })).toMatch(/data/i);
    expect(validarCotacao({ ...ok, base: "" })).toMatch(/Escolha/);
  });

  it("traduz erros do banco", () => {
    expect(mensagemErroCotacao({ code: "23505" })).toMatch(/Ja existe/);
    expect(mensagemErroCotacao({ code: "42501" })).toMatch(/administradores/);
    expect(mensagemErroCotacao({ message: "x" })).toBe("x");
  });

  it("formata data ISO em dd/mm/aaaa", () => {
    expect(formatarData("2026-12-07")).toBe("07/12/2026");
  });
});
