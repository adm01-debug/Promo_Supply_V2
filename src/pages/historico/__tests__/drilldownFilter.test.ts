import { describe, it, expect } from "vitest";
import { filterDrilldownByMonth } from "../drilldownFilter";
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
