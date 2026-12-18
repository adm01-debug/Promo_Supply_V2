import { describe, expect, it } from "vitest";
import { validarGrafoParaAtivar } from "../workflowEtapas";

const inicio = { id: "s", type: "start" as const };
const aprov = { id: "a", type: "approval" as const };
const fim = { id: "e", type: "end" as const };

describe("validarGrafoParaAtivar", () => {
  it("aceita Início com uma saída e um Fim", () => {
    const arestas = [
      { source_node_id: "s", target_node_id: "a" },
      { source_node_id: "a", target_node_id: "e" },
    ];
    expect(validarGrafoParaAtivar([inicio, aprov, fim], arestas)).toEqual([]);
  });

  it("recusa template sem etapas (motor aborta com Start node not found)", () => {
    const problemas = validarGrafoParaAtivar([], []);
    expect(problemas).toHaveLength(2);
    expect(problemas[0]).toMatch(/Início/);
  });

  it("recusa dois inícios", () => {
    const problemas = validarGrafoParaAtivar([inicio, { id: "s2", type: "start" }, fim], []);
    expect(problemas.some((p) => /mais de uma etapa de Início/.test(p))).toBe(true);
  });

  it("recusa Início sem saída e Início com duas saídas", () => {
    expect(validarGrafoParaAtivar([inicio, fim], []).some((p) => /sem conexão|não tem conexão/.test(p))).toBe(true);
    const duas = [
      { source_node_id: "s", target_node_id: "a" },
      { source_node_id: "s", target_node_id: "e" },
    ];
    expect(validarGrafoParaAtivar([inicio, aprov, fim], duas).some((p) => /mais de uma conexão/.test(p))).toBe(true);
  });

  it("recusa grafo sem Fim", () => {
    const problemas = validarGrafoParaAtivar([inicio, aprov], [{ source_node_id: "s", target_node_id: "a" }]);
    expect(problemas).toEqual(["Falta uma etapa de Fim."]);
  });
});
