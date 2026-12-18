import { describe, expect, it } from "vitest";
import { resumirManutencao } from "../manutencaoParticoes";
import { getRunbook } from "../alertRunbooks";

describe("resumirManutencao", () => {
  it("separa executada, ignorada (nao particionada) e erro", () => {
    const linhas = resumirManutencao({
      results: [
        { table: "audit_logs", result: { created: 3, dropped: 1 } },
        { table: "telemetry_logs", result: null, skipped: 'relation "telemetry_logs" is not partitioned' },
        { table: "x", result: null, error: "boom" },
      ],
    });
    expect(linhas.map((l) => [l.tabela, l.situacao])).toEqual([
      ["audit_logs", "ok"],
      ["telemetry_logs", "ignorada"],
      ["x", "erro"],
    ]);
    expect(linhas[0].detalhe).toBe('{"created":3,"dropped":1}');
    expect(linhas[2].detalhe).toBe("boom");
  });

  it("corpo fora do formato vira lista vazia", () => {
    expect(resumirManutencao(null)).toEqual([]);
    expect(resumirManutencao({ results: "x" })).toEqual([]);
    expect(resumirManutencao({ results: [{ foo: 1 }, null] })).toEqual([]);
  });
});

describe("runbook stale_alerts", () => {
  it("nao diz mais que o botao Resolver esta quebrado", () => {
    const rb = getRunbook("stale_alerts");
    expect(rb?.steps.join(" ")).not.toMatch(/Resolver nao funciona|audit_logs/);
  });
});
