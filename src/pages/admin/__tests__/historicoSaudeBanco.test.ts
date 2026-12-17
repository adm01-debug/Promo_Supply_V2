import { describe, it, expect } from "vitest";
import {
  bytesLegiveis,
  crescimentoPorTabela,
  nivelDeadlocks,
  nivelSpill,
  piorSpillMbPorHora,
  serieDeDeltas,
  somaDaSerie,
  type LinhaDeadlock,
  type LinhaTamanho,
  type LinhaTemp,
} from "../historicoSaudeBanco";

const tam = (o: Partial<LinhaTamanho>): LinhaTamanho => ({
  schema_name: "public",
  table_name: "pedidos",
  total_bytes: 1024,
  table_bytes: 512,
  index_bytes: 512,
  row_estimate: 10,
  captured_at: "2026-12-01T00:00:00Z",
  ...o,
});

const temp = (o: Partial<LinhaTemp>): LinhaTemp => ({
  captured_at: "2026-12-01T00:00:00Z",
  datname: "postgres",
  temp_files: 0,
  temp_bytes: 0,
  stats_reset: "2026-08-30T00:00:00Z",
  ...o,
});

const dead = (o: Partial<LinhaDeadlock>): LinhaDeadlock => ({
  captured_at: "2026-12-01T00:00:00Z",
  datname: "postgres",
  deadlocks: 0,
  conflicts: 0,
  stats_reset: "2026-08-30T00:00:00Z",
  ...o,
});

describe("bytesLegiveis", () => {
  it("escolhe a unidade e mantem o sinal da queda", () => {
    expect(bytesLegiveis(900)).toBe("900 B");
    expect(bytesLegiveis(1536)).toBe("1.5 KB");
    expect(bytesLegiveis(17.2 * 1024 * 1024)).toBe("17.2 MB");
    expect(bytesLegiveis(-2 * 1024 * 1024)).toBe("-2.0 MB");
  });
});

describe("crescimentoPorTabela", () => {
  it("compara a coleta mais antiga com a mais nova e ordena pelo maior crescimento", () => {
    const r = crescimentoPorTabela([
      tam({ table_name: "pedidos", total_bytes: 1000, captured_at: "2026-12-01T00:00:00Z" }),
      tam({ table_name: "pedidos", total_bytes: 3000, row_estimate: 90, captured_at: "2026-12-10T00:00:00Z" }),
      tam({ table_name: "cotacoes", total_bytes: 500, captured_at: "2026-12-01T00:00:00Z" }),
      tam({ table_name: "cotacoes", total_bytes: 600, captured_at: "2026-12-10T00:00:00Z" }),
    ]);
    expect(r.map((c) => c.tabela)).toEqual(["pedidos", "cotacoes"]);
    expect(r[0].deltaBytes).toBe(2000);
    expect(r[0].percentual).toBe(200);
    expect(r[0].linhasAgora).toBe(90);
    expect(r[0].de).toBe("2026-12-01T00:00:00Z");
  });

  it("tabela com uma unica coleta nao vira linha (nao ha crescimento a afirmar)", () => {
    expect(crescimentoPorTabela([tam({ table_name: "so_uma" })])).toEqual([]);
  });

  it("nao divide por zero quando a tabela nasceu vazia na janela", () => {
    const r = crescimentoPorTabela([
      tam({ total_bytes: 0, captured_at: "2026-12-01T00:00:00Z" }),
      tam({ total_bytes: 8192, captured_at: "2026-12-02T00:00:00Z" }),
    ]);
    expect(r[0].deltaBytes).toBe(8192);
    expect(r[0].percentual).toBeNull();
  });

  it("respeita o limite pedido", () => {
    const linhas: LinhaTamanho[] = [];
    for (let i = 0; i < 15; i += 1) {
      linhas.push(tam({ table_name: `t${i}`, total_bytes: 100, captured_at: "2026-12-01T00:00:00Z" }));
      linhas.push(tam({ table_name: `t${i}`, total_bytes: 100 + i, captured_at: "2026-12-02T00:00:00Z" }));
    }
    expect(crescimentoPorTabela(linhas, 3)).toHaveLength(3);
  });

  it("lista vazia ou ausente devolve vazio", () => {
    expect(crescimentoPorTabela([])).toEqual([]);
    expect(crescimentoPorTabela(null)).toEqual([]);
  });
});

describe("serieDeDeltas (contador acumulado vira diferenca)", () => {
  it("devolve a diferenca entre coletas consecutivas, da mais nova para a mais antiga", () => {
    const s = serieDeDeltas(
      [
        temp({ temp_bytes: 100, temp_files: 1, captured_at: "2026-12-01T00:00:00Z" }),
        temp({ temp_bytes: 400, temp_files: 4, captured_at: "2026-12-01T01:00:00Z" }),
        temp({ temp_bytes: 500, temp_files: 5, captured_at: "2026-12-01T02:00:00Z" }),
      ],
      "temp_bytes",
      "temp_files",
    );
    expect(s.map((p) => p.valor)).toEqual([100, 300]);
    expect(s.map((p) => p.secundario)).toEqual([1, 3]);
    expect(s[0].em).toBe("2026-12-01T02:00:00Z");
    expect(s[0].horas).toBe(1);
  });

  it("stats_reset diferente marca a janela como reinicio, sem numero inventado", () => {
    const s = serieDeDeltas(
      [
        temp({ temp_bytes: 900, captured_at: "2026-12-01T00:00:00Z", stats_reset: "2026-08-30T00:00:00Z" }),
        temp({ temp_bytes: 10, captured_at: "2026-12-01T01:00:00Z", stats_reset: "2026-12-01T00:30:00Z" }),
      ],
      "temp_bytes",
      "temp_files",
    );
    expect(s[0].reiniciou).toBe(true);
    expect(s[0].valor).toBeNull();
    expect(s[0].secundario).toBeNull();
  });

  it("delta negativo sem troca de stats_reset tambem conta como reinicio", () => {
    const s = serieDeDeltas(
      [
        dead({ deadlocks: 5, captured_at: "2026-12-01T00:00:00Z" }),
        dead({ deadlocks: 1, captured_at: "2026-12-01T01:00:00Z" }),
      ],
      "deadlocks",
      "conflicts",
    );
    expect(s[0].reiniciou).toBe(true);
    expect(s[0].valor).toBeNull();
  });

  it("uma coleta so nao gera nenhum par", () => {
    expect(serieDeDeltas([temp({})], "temp_bytes", "temp_files")).toEqual([]);
    expect(serieDeDeltas<LinhaTemp>(null, "temp_bytes", "temp_files")).toEqual([]);
  });
});

describe("somaDaSerie", () => {
  it("soma so os pares confiaveis e conta os reinicios a parte", () => {
    const s = serieDeDeltas(
      [
        dead({ deadlocks: 0, conflicts: 0, captured_at: "2026-12-01T00:00:00Z" }),
        dead({ deadlocks: 2, conflicts: 1, captured_at: "2026-12-01T01:00:00Z" }),
        dead({ deadlocks: 0, conflicts: 0, captured_at: "2026-12-01T02:00:00Z", stats_reset: "2026-12-01T01:30:00Z" }),
        dead({ deadlocks: 3, conflicts: 0, captured_at: "2026-12-01T03:00:00Z", stats_reset: "2026-12-01T01:30:00Z" }),
      ],
      "deadlocks",
      "conflicts",
    );
    const t = somaDaSerie(s);
    expect(t.total).toBe(5);
    expect(t.secundario).toBe(1);
    expect(t.pares).toBe(2);
    expect(t.reinicios).toBe(1);
  });
});

describe("limiares", () => {
  it("pior janela de derrame vira MB por hora", () => {
    const s = serieDeDeltas(
      [
        temp({ temp_bytes: 0, captured_at: "2026-12-01T00:00:00Z" }),
        temp({ temp_bytes: 200 * 1024 * 1024, captured_at: "2026-12-01T02:00:00Z" }),
      ],
      "temp_bytes",
      "temp_files",
    );
    expect(Math.round(piorSpillMbPorHora(s))).toBe(100);
  });

  it("niveis batem com o runbook de scan_temp_files_spill", () => {
    expect(nivelSpill(0)).toBe("ok");
    expect(nivelSpill(99)).toBe("ok");
    expect(nivelSpill(100)).toBe("atencao");
    expect(nivelSpill(1024)).toBe("critico");
  });

  it("deadlock nunca e normal", () => {
    expect(nivelDeadlocks(0)).toBe("ok");
    expect(nivelDeadlocks(1)).toBe("atencao");
    expect(nivelDeadlocks(5)).toBe("critico");
  });
});
