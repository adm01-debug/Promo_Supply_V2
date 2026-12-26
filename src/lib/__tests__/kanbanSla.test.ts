import { describe, it, expect } from "vitest";
import { statusSlaKanban } from "../kanbanSla";

const agora = new Date("2026-12-06T12:00:00Z");
const emDias = (d: number) => new Date(agora.getTime() + d * 86_400_000).toISOString();
const horasAtras = (h: number) => new Date(agora.getTime() - h * 3_600_000).toISOString();

describe("statusSlaKanban", () => {
  it("usa data_necessidade em vez da idade do card", () => {
    // card recente, mas prazo venceu
    expect(statusSlaKanban({ status: "pendente", createdAt: horasAtras(1), dataNecessidade: emDias(-1), agora })).toBe("critical");
    // card antigo, mas prazo ainda longe: antes ficava vermelho so pela idade
    expect(statusSlaKanban({ status: "pendente", createdAt: horasAtras(96), dataNecessidade: emDias(10), agora })).toBe("ok");
  });

  it("critico quando o prazo e' hoje ou amanha", () => {
    expect(statusSlaKanban({ status: "em_cotacao", createdAt: horasAtras(1), dataNecessidade: emDias(1), agora })).toBe("critical");
    // data sem hora conta ate' o fim do dia: "amanha" e' o fim de amanha.
    expect(statusSlaKanban({ status: "pendente", createdAt: horasAtras(1), dataNecessidade: "2026-12-07", agora })).toBe("critical");
  });

  it("atencao quando o prazo esta entre 3 e 10 dias", () => {
    expect(statusSlaKanban({ status: "pendente", createdAt: horasAtras(1), dataNecessidade: emDias(3), agora })).toBe("warning");
    expect(statusSlaKanban({ status: "pendente", createdAt: horasAtras(1), dataNecessidade: emDias(8), agora })).toBe("warning");
  });

  it("normal quando o prazo passa de 10 dias", () => {
    expect(statusSlaKanban({ status: "pendente", createdAt: horasAtras(1), dataNecessidade: emDias(10), agora })).toBe("ok");
  });

  it("sem data_necessidade cai na idade do card", () => {
    expect(statusSlaKanban({ status: "pendente", createdAt: horasAtras(60), agora })).toBe("warning");
    expect(statusSlaKanban({ status: "pendente", createdAt: horasAtras(80), agora })).toBe("critical");
    expect(statusSlaKanban({ status: "pendente", createdAt: horasAtras(10), agora })).toBe("ok");
  });

  it("ignora status encerrados e data invalida", () => {
    expect(statusSlaKanban({ status: "concluida", createdAt: horasAtras(500), dataNecessidade: emDias(-5), agora })).toBe("ok");
    expect(statusSlaKanban({ status: "cancelada", createdAt: horasAtras(500), agora })).toBe("ok");
    expect(statusSlaKanban({ status: "pendente", createdAt: horasAtras(80), dataNecessidade: "data-ruim", agora })).toBe("critical");
  });
});
