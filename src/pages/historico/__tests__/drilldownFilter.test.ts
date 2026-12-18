import { describe, it, expect } from "vitest";
import { filterDrilldownByMonth, mesDoCliqueNoGrafico } from "../drilldownFilter";
import type { PurchaseRecord } from "@/hooks/usePurchaseHistory";

const registro = (over: Partial<PurchaseRecord>): PurchaseRecord =>
  ({
    id: "r",
    pedidoId: "p",
    orderNumber: "OC-1",
    productId: "prod-1",
    productName: "Caneca",
    productCategory: "Casa",
    supplierId: "forn-1",
    supplierName: "XBZ",
    purchaseDate: "2026-03-14",
    quantity: 10,
    unitPrice: 5,
    totalPrice: 50,
    discount: 0,
    status: "delivered",
    ...over,
  }) as PurchaseRecord;

describe("filterDrilldownByMonth", () => {
  const registros = [
    registro({ id: "a", purchaseDate: "2026-03-14" }),
    registro({ id: "b", purchaseDate: "2026-03-02" }),
    registro({ id: "c", purchaseDate: "2026-04-01" }),
    registro({ id: "d", purchaseDate: "2026-03-20", productId: "prod-2" }),
    registro({ id: "e", purchaseDate: "2026-03-21", supplierId: "forn-2" }),
  ];

  it("traz so as compras do mes clicado do produto selecionado", () => {
    expect(filterDrilldownByMonth(registros, "2026-03", "productId", "prod-1").map((r) => r.id)).toEqual(["a", "b", "e"]);
  });

  it("traz so as compras do mes clicado do fornecedor selecionado", () => {
    expect(filterDrilldownByMonth(registros, "2026-03", "supplierId", "forn-1").map((r) => r.id)).toEqual(["a", "b", "d"]);
  });

  it("mes sem compra devolve lista vazia", () => {
    expect(filterDrilldownByMonth(registros, "2026-01", "productId", "prod-1")).toEqual([]);
  });
});

// A #819 apagou o campo `monthKey` que a #790 criou, e o religamento do
// drill-down passou a ler `activeLabel`, que no grafico do fornecedor e o
// rotulo do eixo ("mar."): o filtro compara com "2026-03", nunca casava, e o
// detalhamento do fornecedor abria VAZIO em todo mes.
describe("mesDoCliqueNoGrafico", () => {
  it("rotulo do eixo do fornecedor ('mar.') nao serve de chave de mes", () => {
    expect(mesDoCliqueNoGrafico({ activeLabel: "mar." })).toBeNull();
  });

  it("e o filtro confirma: 'mar.' nao casa com nenhuma compra", () => {
    const deMarco = [registro({ id: "a", purchaseDate: "2026-03-14" })];
    expect(filterDrilldownByMonth(deMarco, "2026-03", "supplierId", "forn-1")).toHaveLength(1);
    expect(filterDrilldownByMonth(deMarco, "mar.", "supplierId", "forn-1")).toHaveLength(0);
  });

  it("le a chave AAAA-MM do ponto clicado no grafico do fornecedor", () => {
    const mes = mesDoCliqueNoGrafico({
      activeLabel: "mar.",
      activePayload: [{ payload: { month: "mar.", monthKey: "2026-03", value: 10 } }],
    });
    expect(mes).toBe("2026-03");
  });

  it("no grafico do produto a chave vem de `date`, que ja e AAAA-MM", () => {
    expect(
      mesDoCliqueNoGrafico({ activeLabel: "2026-03", activePayload: [{ payload: { date: "2026-03" } }] }),
    ).toBe("2026-03");
  });

  it("clique fora de qualquer ponto devolve null em vez de filtrar errado", () => {
    expect(mesDoCliqueNoGrafico(null)).toBeNull();
    expect(mesDoCliqueNoGrafico({})).toBeNull();
    expect(mesDoCliqueNoGrafico({ activePayload: [] })).toBeNull();
    expect(mesDoCliqueNoGrafico({ activePayload: [{ payload: {} }] })).toBeNull();
  });
});
