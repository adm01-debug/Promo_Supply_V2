import { describe, expect, it } from "vitest";
import { calcularSlaMedioHoras, formatarHoras } from "@/lib/workflowSla";

// O card "SLA de Aprovacao" mostrava "--" fixo. O calculo precisa ignorar
// instancias sem conclusao e nao inventar numero quando ainda nao ha historico.
describe("calcularSlaMedioHoras", () => {
  it("sem instancias concluidas devolve null (card mostra 'sem historico')", () => {
    expect(calcularSlaMedioHoras([])).toBeNull();
    expect(calcularSlaMedioHoras([{ started_at: "2026-01-01T00:00:00Z", completed_at: null }])).toBeNull();
  });

  it("media entre abertura e conclusao em horas", () => {
    const media = calcularSlaMedioHoras([
      { started_at: "2026-01-01T00:00:00Z", completed_at: "2026-01-01T02:00:00Z" },
      { started_at: "2026-01-01T00:00:00Z", completed_at: "2026-01-01T06:00:00Z" },
    ]);
    expect(media).toBe(4);
  });

  it("descarta data invertida ou invalida em vez de distorcer a media", () => {
    const media = calcularSlaMedioHoras([
      { started_at: "2026-01-02T00:00:00Z", completed_at: "2026-01-01T00:00:00Z" },
      { started_at: "nao e data", completed_at: "2026-01-01T00:00:00Z" },
      { started_at: "2026-01-01T00:00:00Z", completed_at: "2026-01-01T03:00:00Z" },
    ]);
    expect(media).toBe(3);
  });
});

describe("formatarHoras", () => {
  it("usa horas abaixo de um dia e dias acima", () => {
    expect(formatarHoras(5.4)).toBe("5,4h");
    expect(formatarHoras(48)).toBe("2,0 dias");
  });
});
