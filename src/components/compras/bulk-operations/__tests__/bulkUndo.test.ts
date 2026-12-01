import { describe, expect, it } from "vitest";

import { montarSnapshotDeStatus } from "../bulkUndo";

const itens = [
  { id: "a", status: "pendente" },
  { id: "b", status: "aprovado" },
  { id: "c", status: "pendente" },
];

describe("montarSnapshotDeStatus", () => {
  it("change-status com destino escolhido guarda o status anterior", () => {
    const snap = montarSnapshotDeStatus({ id: "change-status" }, "entregue", itens);
    expect(snap).toEqual({ a: "pendente", b: "aprovado", c: "pendente" });
  });

  it("change-status sem destino nao gera snapshot (nada mudou)", () => {
    expect(montarSnapshotDeStatus({ id: "change-status" }, undefined, itens)).toBeNull();
    expect(montarSnapshotDeStatus({ id: "change-status" }, "", itens)).toBeNull();
  });

  it("as cinco acoes de atalho tambem passam a ter desfazer", () => {
    const casos: Array<[string, string]> = [
      ["mark-paid", "pago"],
      ["mark-shipped", "enviado"],
      ["mark-delivered", "entregue"],
      ["approve", "aprovado"],
      ["deactivate", "inativo"],
    ];
    for (const [id, targetStatus] of casos) {
      const snap = montarSnapshotDeStatus({ id, targetStatus }, undefined, itens);
      expect(snap, `${id} deveria ter snapshot`).not.toBeNull();
      expect(Object.keys(snap ?? {}).length, id).toBeGreaterThan(0);
    }
  });

  it("item que ja estava no destino fica fora do snapshot", () => {
    // `approve` leva para 'aprovado'; o item b ja esta la.
    const snap = montarSnapshotDeStatus({ id: "approve", targetStatus: "aprovado" }, undefined, itens);
    expect(snap).toEqual({ a: "pendente", c: "pendente" });
    expect(snap).not.toHaveProperty("b");
  });

  it("exclusao nunca tem desfazer", () => {
    expect(montarSnapshotDeStatus({ id: "delete" }, "qualquer", itens)).toBeNull();
    expect(montarSnapshotDeStatus({ id: "delete", targetStatus: "x" }, undefined, itens)).toBeNull();
  });

  it("acao sem destino nenhum nao promete desfazer", () => {
    expect(montarSnapshotDeStatus({ id: "export-csv" }, undefined, itens)).toBeNull();
  });

  it("todos os itens no destino => snapshot nulo, nao objeto vazio", () => {
    const todos = [{ id: "a", status: "pago" }, { id: "b", status: "pago" }];
    expect(montarSnapshotDeStatus({ id: "mark-paid", targetStatus: "pago" }, undefined, todos)).toBeNull();
  });

  it("item sem status nao entra no snapshot (voltaria para vazio)", () => {
    const comVazio = [{ id: "a", status: "" }, { id: "b", status: "pendente" }];
    expect(montarSnapshotDeStatus({ id: "approve", targetStatus: "aprovado" }, undefined, comVazio)).toEqual({
      b: "pendente",
    });
  });
});
