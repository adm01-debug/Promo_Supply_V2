import { describe, expect, it } from "vitest";
import { compararThreeWayMatch, type ValorDocumento } from "@/components/pagamentos/threeWayMatch";

/**
 * QA J7-30: o three-way match existia so na aba "Detalhes" e quem aprova le a
 * aba "Status". A regra virou funcao pura para as duas abas dizerem a mesma
 * coisa -- e para o aviso de divergencia nao depender de render.
 */

const doc = (label: string, valor: number | null, encontrado = true): ValorDocumento => ({
  label,
  encontrado,
  valor,
  numero: encontrado ? label : null,
});

const tres = (po: number | null, nf: number | null, pag: number | null) =>
  compararThreeWayMatch([doc("PO", po), doc("NF", nf), doc("Pagamento", pag)], "f1", "f1");

describe("compararThreeWayMatch", () => {
  it("valores iguais e mesmo fornecedor reconciliam", () => {
    const r = tres(1000, 1000, 1000);
    expect(r.reconciliado).toBe(true);
    expect(r.valoresDivergentes).toBe(false);
    expect(r.documentosVinculados).toBe(3);
  });

  it("diferenca de 1 centavo ja e divergencia", () => {
    const r = tres(1000, 1000.01, 1000);
    expect(r.valoresDivergentes).toBe(true);
    expect(r.reconciliado).toBe(false);
  });

  it("diferenca abaixo de 1 centavo nao e divergencia (arredondamento)", () => {
    expect(tres(1000, 1000.004, 1000).valoresDivergentes).toBe(false);
  });

  it("nota de outro fornecedor nao reconcilia mesmo com valor identico", () => {
    const r = compararThreeWayMatch(
      [doc("PO", 500), doc("NF", 500), doc("Pagamento", 500)],
      "f1",
      "f2",
    );
    expect(r.fornecedorDivergente).toBe(true);
    expect(r.reconciliado).toBe(false);
  });

  it("reporta a maior diferenca entre os documentos", () => {
    const r = compararThreeWayMatch([doc("PO", 1000), doc("NF", 1150), doc("Pagamento", 900)], "f1", "f1");
    expect(r.diferencaMaxima).toBe(250);
  });

  it("valor 0 nao entra na comparacao (dado faltando, nao divergencia)", () => {
    const r = compararThreeWayMatch([doc("PO", null, false), doc("NF", 0), doc("Pagamento", 300)], null, "f1");
    expect(r.valoresDivergentes).toBe(false);
    expect(r.documentosVinculados).toBe(2);
    expect(r.reconciliado).toBe(false);
  });

  it("sem nota vinculada nao ha divergencia de valor, mas nao e reconciliado", () => {
    const r = compararThreeWayMatch([doc("PO", 200), doc("NF", null, false), doc("Pagamento", 200)], "f1", undefined);
    expect(r.valoresDivergentes).toBe(false);
    expect(r.fornecedorDivergente).toBe(false);
    expect(r.reconciliado).toBe(false);
  });

  it("pagamento parcial aparece como divergencia para ser conferido", () => {
    const r = tres(1000, 1000, 400);
    expect(r.valoresDivergentes).toBe(true);
    expect(r.diferencaMaxima).toBe(600);
  });
});
