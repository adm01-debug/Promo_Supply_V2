import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * QA J7-19/J7-20: aplicar crédito de devolução calculava o novo `valor_pago` a
 * partir das props e gravava `saldo`/`valor_utilizado` sem condição. Com duas
 * abas no mesmo pagamento — ou dois cliques em sequência — os dois cálculos
 * partiam do mesmo valor velho e o segundo sobrescrevia o primeiro:
 * R$ 600 abatidos viravam R$ 300 no pagamento, enquanto o crédito já tinha saído
 * duas vezes da conta do fornecedor.
 *
 * O que precisa ficar preso aqui:
 * - reler pagamento e crédito do banco antes de calcular (nada de prop velha);
 * - UPDATE condicional no valor lido (compare-and-swap) nos dois lados;
 * - 0 linhas no CAS cai no mesmo estorno que 0 linhas por RLS.
 */

const fonte = readFileSync(
  resolve(process.cwd(), "src/components/pagamentos/PagamentoDetailModal.tsx"),
  "utf-8",
);

describe("QA J7-19/J7-20 — abatimento de crédito concorrente", () => {
  it("relê pagamento e crédito antes de calcular o abatimento", () => {
    expect(fonte).toContain("supabase.from('pagamentos').select('valor, valor_pago, status')");
    expect(fonte).toContain("supabase.from('creditos_fornecedor').select('saldo, valor_utilizado')");
    expect(fonte).toContain("if (!pagamentoLido.data) throw new Error");
    expect(fonte).toContain("if (!creditoLido.data) throw new Error");
  });

  it("o novo valor pago sai do valor lido, não da prop", () => {
    expect(fonte).toContain("const novoValorPago = valorPagoLido + aplicar;");
    expect(fonte).not.toContain("(pagamento.valor_pago || 0) + aplicar");
    expect(fonte).toContain("statusAbatimentoAlcancavel(statusLido, novoValorPago, valorTotal)");
  });

  it("o UPDATE do crédito só passa se o saldo continuar o mesmo", () => {
    const i = fonte.indexOf("const { data: creditoAfetado, error: creditError }");
    const bloco = fonte.slice(i, i + 600);
    expect(bloco).toContain(".eq('saldo', creditSaldo)");
    expect(bloco).toContain(".eq('id', credito.id).select('id')");
  });

  it("o UPDATE do pagamento só passa se status e valor_pago continuarem os mesmos", () => {
    expect(fonte).toContain(".eq('status', statusLido)");
    expect(fonte).toContain("updatePagamento.eq('valor_pago', valorPagoLido)");
    // valor_pago nulo (pagamento nunca abatido) só casa por IS NULL.
    expect(fonte).toContain("updatePagamento.is('valor_pago', null)");
  });

  it("o estorno devolve exatamente o que foi lido antes do CAS", () => {
    const i = fonte.indexOf("if (pagamentoError) {");
    const bloco = fonte.slice(i, i + 700);
    expect(bloco).toContain("valor_utilizado: valorUtilizadoAtual");
    expect(bloco).toContain("saldo: creditSaldo");
  });
});
