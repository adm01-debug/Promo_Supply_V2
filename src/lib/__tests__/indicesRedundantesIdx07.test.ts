import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * IDX-07: a migration só derruba índice que é prefixo de outro e o rollback
 * recria exatamente o mesmo conjunto. O comportamento no Postgres foi provado
 * fora do vitest (ver PR); aqui fica preso o que o git consegue provar: a
 * lista de DROP e a de CREATE não divergem e nenhum índice de constraint entra.
 */
const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf-8");
const MIG = ler("supabase/migrations/20261207370000_indices_redundantes.sql");
const RB = ler("supabase/rollbacks/20261207370000_revert_indices_redundantes.sql");

const drops = [...MIG.matchAll(/^DROP INDEX IF EXISTS public\.(\w+);$/gm)].map((m) => m[1]);
const creates = [...RB.matchAll(/^CREATE INDEX IF NOT EXISTS (\w+) ON public\.(\w+) USING btree/gm)].map(
  (m) => m[1],
);

describe("IDX-07 — índices redundantes", () => {
  it("derruba 20 índices distintos", () => {
    expect(drops).toHaveLength(20);
    expect(new Set(drops).size).toBe(20);
  });

  it("o rollback recria exatamente os mesmos índices", () => {
    expect([...creates].sort()).toEqual([...drops].sort());
  });

  it("nunca derruba PK, UNIQUE nem índice de unicidade (uq_*)", () => {
    for (const nome of drops) {
      expect(nome).not.toMatch(/_pkey$|_key$|^uq_|^unique_/);
    }
  });

  it("a migration valida a cobertura antes do DROP e prova no fim", () => {
    expect(MIG.indexOf("$guarda$")).toBeGreaterThan(-1);
    expect(MIG.indexOf("$guarda$")).toBeLessThan(MIG.indexOf("DROP INDEX IF EXISTS"));
    expect(MIG).toMatch(/\$prova\$[\s\S]*RAISE EXCEPTION/);
    expect(RB).toMatch(/\$prova\$[\s\S]*RAISE EXCEPTION/);
  });
});
