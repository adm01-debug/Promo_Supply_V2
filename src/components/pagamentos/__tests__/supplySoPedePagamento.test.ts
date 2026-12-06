import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * RB-008: a tela de pagamento do Supply virou leitura do status do Finance.
 * Os caminhos de escrita (aprovar, confirmar pagamento, anexar comprovante,
 * agendar) nao podem voltar por engano; a trava do banco e o teste de
 * comportamento cobrem o resto (usePagamentos.bulkStatus.test.tsx).
 */
const ler = (caminho: string) => readFileSync(resolve(process.cwd(), caminho), "utf-8");

describe("RB-008 — o Supply nao paga", () => {
  it("o modal de pagamento nao aprova, nao confirma e nao sobe comprovante", () => {
    const modal = ler("src/components/pagamentos/PagamentoDetailModal.tsx");
    expect(modal).not.toContain("Aprovar Pagamento");
    expect(modal).not.toContain("Confirmar Pagamento");
    expect(modal).not.toContain("onConfirmarPagamento");
    expect(modal).not.toContain(".from('comprovantes')");
    expect(modal).toContain("descreverStatusNoFinanceiro");
  });

  it("a pagina de pagamentos nao chama markAsPaid, approvePagamento nem agenda", () => {
    const pagina = ler("src/pages/pagamentos/Pagamentos.tsx");
    expect(pagina).not.toMatch(/markAsPaid|approvePagamento|PagamentoScheduleModal|'agendado', date/);
  });

  it("a migration trava sessao de usuario e emite pagamento.solicitado idempotente", () => {
    const sql = ler("supabase/migrations/20261207010000_supply_pede_pagamento_ao_finance.sql");
    expect(sql).toContain("CREATE TRIGGER a0_guard_pagamento_supply_so_pede");
    expect(sql).toMatch(/NEW\.status IN \('aprovado', 'agendado', 'pago', 'parcial'\)/);
    expect(sql).toContain("'tipo', 'pagamento.solicitado'");
    expect(sql).toContain("'pagamento.solicitado:' || v_ped.id::text");
    expect(sql).toContain("uq_pagamentos_pedido_parcela");
    // favorecido por referencia ao cadastro, nunca dados bancarios digitados
    expect(sql).not.toMatch(/'dados_bancarios'|chave_pix/);
  });
});
