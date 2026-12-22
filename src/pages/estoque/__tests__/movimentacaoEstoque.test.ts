import { describe, expect, it } from "vitest";
import {
  TIPOS_MANUAIS,
  erroDaMovimentacao,
  previaDoAjuste,
  referenciaDoTipo,
  saldoDepoisDaMovimentacao,
} from "@/pages/estoque/movimentacaoEstoque";

describe("movimentacaoEstoque - acerto de inventario (tipo 'ajuste')", () => {
  it("os tipos manuais cabem no CHECK da tabela", () => {
    const doCheck = ["entrada", "saida", "ajuste", "transferencia", "reserva"];
    expect(TIPOS_MANUAIS.every(tipo => doCheck.includes(tipo))).toBe(true);
    expect(TIPOS_MANUAIS).toContain("ajuste");
  });

  it("separa ajuste de inventario de entrada/saida na referencia", () => {
    expect(referenciaDoTipo("ajuste")).toBe("ajuste_inventario");
    expect(referenciaDoTipo("entrada")).toBe("movimentacao_manual");
    expect(referenciaDoTipo("saida")).toBe("movimentacao_manual");
  });

  it("entrada e saida continuam exigindo quantidade positiva", () => {
    expect(erroDaMovimentacao({ tipo: "entrada", quantidade: 0, motivo: "" })).toMatch(/maior que zero/);
    expect(erroDaMovimentacao({ tipo: "saida", quantidade: -3, motivo: "" })).toMatch(/maior que zero/);
    expect(erroDaMovimentacao({ tipo: "entrada", quantidade: 3, motivo: "" })).toBeNull();
  });

  it("ajuste aceita quantidade negativa, que e como se registra falta", () => {
    expect(erroDaMovimentacao({ tipo: "ajuste", quantidade: -4, motivo: "contagem" })).toBeNull();
    expect(erroDaMovimentacao({ tipo: "ajuste", quantidade: 4, motivo: "contagem" })).toBeNull();
  });

  it("ajuste recusa quantidade zero e ajuste sem motivo", () => {
    expect(erroDaMovimentacao({ tipo: "ajuste", quantidade: 0, motivo: "contagem" })).toMatch(/não pode ser zero/);
    expect(erroDaMovimentacao({ tipo: "ajuste", quantidade: -4, motivo: "   " })).toMatch(/motivo do ajuste/i);
  });

  it("recusa quantidade que nao e numero", () => {
    expect(erroDaMovimentacao({ tipo: "ajuste", quantidade: Number.NaN, motivo: "x" })).toBe("Informe a quantidade.");
  });

  it("o saldo previsto segue o mesmo calculo do gatilho update_estoque_saldo", () => {
    expect(saldoDepoisDaMovimentacao(10, "entrada", 5)).toBe(15);
    expect(saldoDepoisDaMovimentacao(10, "saida", 5)).toBe(5);
    // no gatilho, 'ajuste' soma NEW.quantidade com o sinal que veio
    expect(saldoDepoisDaMovimentacao(10, "ajuste", 5)).toBe(15);
    expect(saldoDepoisDaMovimentacao(10, "ajuste", -5)).toBe(5);
  });

  it("a previa so aparece no ajuste e diz para onde o saldo vai", () => {
    expect(previaDoAjuste(10, "entrada", 5)).toBeNull();
    expect(previaDoAjuste(10, "ajuste", 0)).toBeNull();
    expect(previaDoAjuste(10, "ajuste", -4)).toBe("Ajuste de falta: o saldo vai de 10 para 6.");
    expect(previaDoAjuste(10, "ajuste", 4)).toBe("Ajuste de sobra: o saldo vai de 10 para 14.");
  });
});
