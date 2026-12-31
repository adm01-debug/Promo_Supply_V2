import { describe, it, expect } from "vitest";
import { pedidoSemSolicitacao } from "@/pages/gerar-ordem/gerarOrdemHelpers";

// Mural 9997: gerar ordem sem solicitacao tem de ser RECUSADO. `pedidos.solicitacao_id`
// e NOT NULL e o orcamento, a alcada e o consumo do centro sao lidos a partir dela.
describe("pedidoSemSolicitacao", () => {
  it("recusa quando o endereco nao traz a solicitacao", () => {
    expect(pedidoSemSolicitacao(null)).toBe(true);
    expect(pedidoSemSolicitacao(undefined)).toBe(true);
    expect(pedidoSemSolicitacao("")).toBe(true);
    expect(pedidoSemSolicitacao("   ")).toBe(true);
  });

  it("aceita quando ha solicitacao de origem", () => {
    expect(pedidoSemSolicitacao("40000000-0000-0000-0000-000000000001")).toBe(false);
  });
});
