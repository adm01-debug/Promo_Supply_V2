/**
 * Paridade com o gatilho `auto_aprovar_solicitacao_abaixo_da_alcada`
 * (migration 20261128200000). Se a tela calcular um limite diferente do banco,
 * ela volta a prometer aprovacao automatica que nao acontece (B3-478).
 */
import { describe, expect, it } from "vitest";

import { LIMITE_LEGADO, calcularLimiteAlcada } from "@/hooks/useLimiteAlcada";

describe("calcularLimiteAlcada", () => {
  it("sem Matriz e sem centro de custo, vale o legado de mil", () => {
    const r = calcularLimiteAlcada({ pisoDaMatriz: null, limiteDoCentroDeCusto: null });
    expect(r.limite).toBe(LIMITE_LEGADO);
    expect(r.origem).toBe("legado");
  });

  it("Matriz de Alcada abaixo de mil vence o legado", () => {
    const r = calcularLimiteAlcada({ pisoDaMatriz: 500, limiteDoCentroDeCusto: null });
    expect(r.limite).toBe(500);
    expect(r.origem).toBe("matriz");
  });

  it("centro de custo mais restritivo que a Matriz vence", () => {
    const r = calcularLimiteAlcada({ pisoDaMatriz: 800, limiteDoCentroDeCusto: 250 });
    expect(r.limite).toBe(250);
    expect(r.origem).toBe("centro-de-custo");
  });

  it("Matriz mais restritiva que o centro de custo vence", () => {
    const r = calcularLimiteAlcada({ pisoDaMatriz: 120, limiteDoCentroDeCusto: 900 });
    expect(r.limite).toBe(120);
    expect(r.origem).toBe("matriz");
  });

  it("aproval_threshold zerado ou negativo conta como nao configurado", () => {
    const r = calcularLimiteAlcada({ pisoDaMatriz: null, limiteDoCentroDeCusto: 0 });
    expect(r.limite).toBe(LIMITE_LEGADO);
    expect(r.limiteDoCentroDeCusto).toBeNull();
  });

  it("com a Matriz acima de mil, o legado nao entra na conta, como no gatilho", () => {
    const r = calcularLimiteAlcada({ pisoDaMatriz: 2500.01, limiteDoCentroDeCusto: null });
    expect(r.limite).toBe(2500.01);
    expect(r.origem).toBe("matriz");
    expect(calcularLimiteAlcada({ pisoDaMatriz: 40_000, limiteDoCentroDeCusto: 25_000 }).limite).toBe(25_000);
  });

  it("mantem as fontes originais no resultado para a tela explicar de onde veio", () => {
    const r = calcularLimiteAlcada({ pisoDaMatriz: 600, limiteDoCentroDeCusto: 400 });
    expect(r.pisoDaMatriz).toBe(600);
    expect(r.limiteDoCentroDeCusto).toBe(400);
    expect(r.limite).toBe(400);
  });
});
