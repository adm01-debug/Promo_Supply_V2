import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * QA J8-28: a consulta de creditos filtra so `status = 'ativo' and saldo > 0`.
 * Nenhum job do banco marca `expirado`, entao um credito com `data_validade`
 * no passado continuava sendo oferecido para abater pagamento normalmente.
 */
const fonte = readFileSync(
  resolve(process.cwd(), "src/components/pagamentos/PagamentoDetailModal.tsx"),
  "utf-8",
);

describe("QA J8-28 — credito vencido nao e oferecido para abate", () => {
  it("a lista de creditos passa pela separacao por validade", () => {
    expect(fonte).toContain("separarCreditosPorValidade(creditos, hoje)");
  });

  it("os cartoes que tem botao Aplicar sao apenas os utilizaveis", () => {
    const i = fonte.indexOf("creditosUtilizaveis.map(");
    const j = fonte.indexOf("creditosVencidos.map(");
    expect(i).toBeGreaterThan(0);
    expect(j).toBeGreaterThan(i);
    // O botao Aplicar so aparece no bloco dos utilizaveis.
    const blocoUtilizaveis = fonte.slice(i, j);
    expect(blocoUtilizaveis).toContain("handleApplyCredit");
    const blocoVencidos = fonte.slice(j, fonte.indexOf("</TabsContent>", j));
    expect(blocoVencidos).not.toContain("handleApplyCredit");
    expect(blocoVencidos).toContain("Vencido");
  });

  it("o total oferecido ignora o vencido e o vencido tem aviso proprio", () => {
    expect(fonte).toContain("creditosUtilizaveis.reduce(");
    expect(fonte).toContain("creditosVencidos.reduce(");
    expect(fonte).toContain("não podem ser aplicados");
  });

  it("a aba aparece mesmo quando so ha credito vencido", () => {
    const gatilho = "{!isPago && (totalCreditos > 0 || totalCreditosVencidos > 0) && <TabsTrigger";
    expect(fonte).toContain(gatilho);
  });
});
