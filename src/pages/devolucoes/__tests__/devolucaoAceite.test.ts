import { describe, expect, it } from "vitest";
import {
  estadoSugerido,
  podeRegistrarAceite,
  quantidadeAceitaDoItem,
  resumoAceite,
  validarAceiteItem,
  valorCreditoDevolucao,
  type ItemAceite,
} from "@/lib/devolucaoAceite";

function item(over: Partial<ItemAceite> = {}): ItemAceite {
  return {
    id: "i1",
    descricao: "Caneca",
    quantidade: 2,
    valor_unitario: 500,
    quantidade_aceita: null,
    estado_item: null,
    ...over,
  };
}

describe("triagem do aceite da devolução (J8-25)", () => {
  it("sem triagem, o crédito é o valor pedido", () => {
    expect(valorCreditoDevolucao([item()], 1000)).toBe(1000);
  });

  it("aceite parcial de 1 de 2 peças derruba o crédito pela metade", () => {
    const itens = [item({ quantidade_aceita: 1, estado_item: "parcial" })];
    expect(valorCreditoDevolucao(itens, 1000)).toBe(500);
  });

  it("item recusado zera a parte dele", () => {
    const itens = [
      item({ id: "a", quantidade_aceita: 0, estado_item: "recusado" }),
      item({ id: "b", quantidade: 1, valor_unitario: 200, quantidade_aceita: 1, estado_item: "aceito" }),
    ];
    expect(valorCreditoDevolucao(itens, 1200)).toBe(200);
  });

  it("quantidade aceita maior que a devolvida é capada", () => {
    expect(quantidadeAceitaDoItem(item({ quantidade_aceita: 9 }))).toBe(2);
  });

  it("estado recusado vence a quantidade aceita informada", () => {
    expect(quantidadeAceitaDoItem(item({ quantidade_aceita: 2, estado_item: "recusado" }))).toBe(0);
  });

  it("avaria conta como aceita (o fornecedor aceitou a peça)", () => {
    expect(quantidadeAceitaDoItem(item({ quantidade_aceita: 2, estado_item: "avariado" }))).toBe(2);
  });

  it("centavos não somam errado", () => {
    const itens = [
      item({ id: "a", quantidade: 3, valor_unitario: 33.33, quantidade_aceita: 3, estado_item: "aceito" }),
      item({ id: "b", quantidade: 1, valor_unitario: 0.01, quantidade_aceita: 1, estado_item: "aceito" }),
    ];
    expect(valorCreditoDevolucao(itens, 100.0)).toBe(100);
  });

  it("resumo separa itens conferidos e com perda", () => {
    const itens = [
      item({ id: "a", quantidade_aceita: 1, estado_item: "parcial" }),
      item({ id: "b", quantidade: 1, valor_unitario: 100 }),
    ];
    const r = resumoAceite(itens);
    expect(r.triados).toBe(1);
    expect(r.totalItens).toBe(2);
    expect(r.itensComPerda).toBe(1);
    expect(r.valorAceito).toBe(600);
  });

  it("devolução sem itens cai no valor pedido", () => {
    expect(valorCreditoDevolucao([], 481.25)).toBe(481.25);
  });

  it("aceite só é editável quando a mercadoria chegou ao fornecedor", () => {
    expect(podeRegistrarAceite("recebida_fornecedor")).toBe(true);
    expect(podeRegistrarAceite("em_transito")).toBe(false);
    expect(podeRegistrarAceite("credito_emitido")).toBe(false);
  });

  it("recusa quantidade negativa, fracionária ou acima das devolvidas", () => {
    expect(validarAceiteItem(2, -1, "aceito")).toContain("negativa");
    expect(validarAceiteItem(2, 1.5, "parcial")).toContain("inteiro");
    expect(validarAceiteItem(2, 3, "aceito")).toContain("2 devolvidas");
    expect(validarAceiteItem(2, 2, "aceito")).toBeNull();
    expect(validarAceiteItem(2, 0, "recusado")).toBeNull();
  });

  it("sugere o estado pela quantidade informada", () => {
    expect(estadoSugerido(2, 2)).toBe("aceito");
    expect(estadoSugerido(2, 1)).toBe("parcial");
    expect(estadoSugerido(2, 0)).toBe("recusado");
  });
});
