import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * QA-084/124: aplicar crédito de devolução fazia dois UPDATE sem `.select('id')`.
 * A RLS barra a linha em silêncio (0 linhas, nenhum erro), então:
 *
 * - UPDATE do crédito barrado → o pagamento era abatido e o crédito continuava
 *   inteiro na conta do fornecedor;
 * - UPDATE do pagamento barrado → o crédito saía da conta e o pagamento ficava
 *   intacto, sem disparar o estorno que o bloco de erro já fazia.
 *
 * Nos dois casos a tela mostrava "Crédito aplicado!". Um teste de comportamento
 * exigiria subir o modal com Supabase e RLS reais; o que precisa ficar preso é a
 * conferência de linhas afetadas nos dois UPDATE e o estorno no caminho de 0
 * linhas.
 */

const fonte = readFileSync(
  resolve(process.cwd(), "src/components/pagamentos/PagamentoDetailModal.tsx"),
  "utf-8",
);

describe("QA-084/124 — abatimento por crédito confere linhas afetadas", () => {
  it("o UPDATE do credito pede .select('id') e recusa 0 linhas", () => {
    expect(fonte).toContain(".from('creditos_fornecedor')");
    expect(fonte).toContain("const { data: creditoAfetado, error: creditError }");
    expect(fonte).toContain("if (!creditoAfetado || creditoAfetado.length === 0)");
    expect(fonte).toContain("Nada foi gravado no crédito");
  });

  it("o UPDATE do pagamento pede .select('id') e trata 0 linhas como erro", () => {
    expect(fonte).toContain("const { data: pagamentoAfetado, error: pagamentoErrorBruto }");
    expect(fonte).toContain(".eq('id', pagamento.id).select('id')");
    expect(fonte).toContain("!pagamentoAfetado || pagamentoAfetado.length === 0");
    expect(fonte).toContain("Nada foi gravado no pagamento");
  });

  it("0 linhas no pagamento cai no MESMO caminho de estorno do credito", () => {
    // `pagamentoError` reune erro e 0-linhas; o bloco de estorno e' o mesmo.
    const i0 = fonte.indexOf("const pagamentoError = pagamentoErrorBruto ??");
    const i1 = fonte.indexOf("if (pagamentoError) {", i0);
    const i2 = fonte.indexOf("valor_utilizado: valorUtilizadoAtual", i1);
    expect(i0).toBeGreaterThan(0);
    expect(i1).toBeGreaterThan(i0);
    expect(i2).toBeGreaterThan(i1);
  });

  it("aplicar 0 reais nao grava nem 'utilizado' nem historico", () => {
    const i = fonte.indexOf("if (!(aplicar > 0))");
    expect(i).toBeGreaterThan(0);
    expect(fonte.slice(i, i + 250)).toContain("return;");
  });

  it("estorno barrado pela RLS (0 linhas) e' tratado como falha", () => {
    expect(fonte).toContain("const { data: estornado, error: estornoError }");
    expect(fonte).toContain("!estornado || estornado.length === 0");
  });

  it("nao sobrou UPDATE de pagamento/credito sem select no arquivo", () => {
    // Qualquer `.update(` nestes dois alvos tem de ser seguido por `.select(`
    // antes do fim da expressao.
    for (const tabela of ["'pagamentos'", "'creditos_fornecedor'"]) {
      let busca = 0;
      while (true) {
        const i = fonte.indexOf(`.from(${tabela}).update(`, busca);
        const j = fonte.indexOf(`.from(${tabela})\n        .update(`, busca);
        const pos = i === -1 ? j : i === -1 || j === -1 ? Math.max(i, j) : Math.min(i, j);
        if (pos === -1) break;
        const trecho = fonte.slice(pos, pos + 700);
        // O estorno e' a excecao documentada: ele roda no caminho de falha e um
        // segundo erro ali so pode ser reportado, nao corrigido.
        const ehEstorno = trecho.includes("status: 'ativo'") && trecho.includes("utilizado_em_pagamento_id: null");
        if (!ehEstorno) {
          expect(trecho, `UPDATE em ${tabela} sem .select()`).toContain(".select(");
        }
        busca = pos + 1;
      }
    }
  });
});
