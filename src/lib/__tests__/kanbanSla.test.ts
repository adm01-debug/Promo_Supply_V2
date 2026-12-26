import { describe, it, expect } from "vitest";
import { statusSlaKanban } from "../kanbanSla";

const agora = new Date("2026-12-06T12:00:00Z");
const horasAtras = (h: number) => new Date(agora.getTime() - h * 3_600_000).toISOString();
/**
 * `data_necessidade` e uma coluna DATE. Passar um instante ISO com hora faz a
 * regra de "ate o fim do dia" somar 24h e empurrar a janela: "amanha ao meio-dia"
 * vira 36h + 24h = 60h, cai no aviso, nao no critico. Prazo no formato real.
 */
const diaLocal = (d: number) => {
  const t = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + d);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
};

describe("statusSlaKanban", () => {
  it("usa data_necessidade em vez da idade do card", () => {
    // card recente, mas prazo venceu
    expect(statusSlaKanban({ status: "pendente", createdAt: horasAtras(1), dataNecessidade: diaLocal(-1), agora })).toBe("critical");
    // card antigo, mas prazo ainda longe: antes ficava vermelho so pela idade
    expect(statusSlaKanban({ status: "pendente", createdAt: horasAtras(96), dataNecessidade: diaLocal(10), agora })).toBe("ok");
  });

  it("critico quando o prazo e' hoje ou amanha", () => {
    // `agora` e 06/12 as 09h em Brasilia (12h UTC). A regra soma 24h sobre o
    // prazo de fim de dia: "hoje" = 39h, "amanha" = 63h -- fora da janela de
    // 48h que o E050 fixou (e o #1453 so' confirmou). O comentario antigo dizia
    // "amanha e' o fim de amanha" e travava um comportamento que nao existe.
    expect(statusSlaKanban({ status: "em_cotacao", createdAt: horasAtras(1), dataNecessidade: diaLocal(0), agora })).toBe("critical");
    expect(statusSlaKanban({ status: "pendente", createdAt: horasAtras(1), dataNecessidade: diaLocal(1), agora })).toBe("warning");
  });

  it("atencao quando o prazo esta entre 3 e 10 dias", () => {
    expect(statusSlaKanban({ status: "pendente", createdAt: horasAtras(1), dataNecessidade: diaLocal(3), agora })).toBe("warning");
    expect(statusSlaKanban({ status: "pendente", createdAt: horasAtras(1), dataNecessidade: diaLocal(8), agora })).toBe("warning");
  });

  it("normal quando o prazo passa de 10 dias", () => {
    expect(statusSlaKanban({ status: "pendente", createdAt: horasAtras(1), dataNecessidade: diaLocal(10), agora })).toBe("ok");
  });

  it("sem data_necessidade cai na idade do card", () => {
    expect(statusSlaKanban({ status: "pendente", createdAt: horasAtras(60), agora })).toBe("warning");
    expect(statusSlaKanban({ status: "pendente", createdAt: horasAtras(80), agora })).toBe("critical");
    expect(statusSlaKanban({ status: "pendente", createdAt: horasAtras(10), agora })).toBe("ok");
  });

  it("ignora status encerrados e data invalida", () => {
    expect(statusSlaKanban({ status: "concluida", createdAt: horasAtras(500), dataNecessidade: diaLocal(-5), agora })).toBe("ok");
    expect(statusSlaKanban({ status: "cancelada", createdAt: horasAtras(500), agora })).toBe("ok");
    expect(statusSlaKanban({ status: "pendente", createdAt: horasAtras(80), dataNecessidade: "data-ruim", agora })).toBe("critical");
  });
});
