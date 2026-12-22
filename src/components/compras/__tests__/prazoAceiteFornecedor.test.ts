import { describe, it, expect } from "vitest";
import {
  AMOSTRAS_MINIMAS,
  fornecedoresPorPrazo,
  horasLegiveis,
  nivelPorHoras,
  resumoPrazos,
  type LinhaPrazoAceite,
} from "../prazoAceiteFornecedor";

const linha = (o: Partial<LinhaPrazoAceite>): LinhaPrazoAceite => ({
  fornecedor_id: "f1",
  fornecedor_nome: "Brindes Alfa",
  amostras: 10,
  aceite_medio_horas: 8,
  aceite_mediano_horas: 6,
  aceite_minimo_horas: 1,
  aceite_maximo_horas: 40,
  primeiro_aceite_em: "2026-10-01T00:00:00Z",
  ultimo_aceite_em: "2026-12-10T00:00:00Z",
  ...o,
});

describe("horasLegiveis", () => {
  it("fala em minutos, horas e dias conforme o tamanho", () => {
    expect(horasLegiveis(0.3)).toBe("18 min");
    expect(horasLegiveis(3)).toBe("3 h");
    expect(horasLegiveis(6.5)).toBe("6.5 h");
    expect(horasLegiveis(48)).toBe("2 d");
    expect(horasLegiveis(52)).toBe("2 d 4 h");
  });

  it("sem medida mostra travessao, nao zero", () => {
    expect(horasLegiveis(null)).toBe("—");
  });
});

describe("nivelPorHoras", () => {
  it("24 h e atencao, 72 h e critico", () => {
    expect(nivelPorHoras(5)).toBe("ok");
    expect(nivelPorHoras(24)).toBe("atencao");
    expect(nivelPorHoras(72)).toBe("critico");
    expect(nivelPorHoras(null)).toBe("ok");
  });
});

describe("fornecedoresPorPrazo", () => {
  it("ordena do mais lento para o mais rapido pela MEDIANA, nao pela media", () => {
    // Alfa tem media maior (outlier), Beta tem mediana maior: Beta e o problema real.
    const r = fornecedoresPorPrazo([
      linha({ fornecedor_id: "a", fornecedor_nome: "Alfa", aceite_medio_horas: 90, aceite_mediano_horas: 4 }),
      linha({ fornecedor_id: "b", fornecedor_nome: "Beta", aceite_medio_horas: 30, aceite_mediano_horas: 30 }),
    ]);
    expect(r.map((f) => f.nome)).toEqual(["Beta", "Alfa"]);
    expect(r[0].nivel).toBe("atencao");
    expect(r[1].nivel).toBe("ok");
  });

  it("fornecedor sem mediana vai para o fim: nao da para cobrar quem nao tem medida", () => {
    const r = fornecedoresPorPrazo([
      linha({ fornecedor_id: "sem", aceite_mediano_horas: null }),
      linha({ fornecedor_id: "com", aceite_mediano_horas: 2 }),
    ]);
    expect(r.map((f) => f.id)).toEqual(["com", "sem"]);
    expect(r[1].medianaHoras).toBeNull();
  });

  it("marca amostra pequena demais para virar cobranca", () => {
    const r = fornecedoresPorPrazo([
      linha({ fornecedor_id: "poucos", amostras: AMOSTRAS_MINIMAS - 1 }),
      linha({ fornecedor_id: "muitos", amostras: AMOSTRAS_MINIMAS }),
    ]);
    expect(r.find((f) => f.id === "poucos")?.poucasAmostras).toBe(true);
    expect(r.find((f) => f.id === "muitos")?.poucasAmostras).toBe(false);
  });

  it("linha sem fornecedor_id e descartada (sem chave nao ha quem apontar)", () => {
    expect(fornecedoresPorPrazo([linha({ fornecedor_id: null })])).toEqual([]);
  });

  it("fornecedor sem nome cadastrado nao vira linha em branco", () => {
    expect(fornecedoresPorPrazo([linha({ fornecedor_nome: "   " })])[0].nome).toBe(
      "Fornecedor sem nome cadastrado",
    );
  });

  it("lista vazia ou ausente devolve vazio", () => {
    expect(fornecedoresPorPrazo([])).toEqual([]);
    expect(fornecedoresPorPrazo(null)).toEqual([]);
  });
});

describe("resumoPrazos", () => {
  it("a mediana geral ignora quem tem amostra pequena demais", () => {
    const lista = fornecedoresPorPrazo([
      linha({ fornecedor_id: "a", amostras: 10, aceite_mediano_horas: 4 }),
      linha({ fornecedor_id: "b", amostras: 10, aceite_mediano_horas: 8 }),
      // 200 h, mas com 1 amostra so: nao pode mexer na mediana geral.
      linha({ fornecedor_id: "c", amostras: 1, aceite_mediano_horas: 200 }),
    ]);
    const r = resumoPrazos(lista);
    expect(r.fornecedores).toBe(3);
    expect(r.confiaveis).toBe(2);
    expect(r.medianaGeralHoras).toBe(6);
    expect(r.aceites).toBe(21);
    expect(r.acimaDoLimite).toBe(0);
  });

  it("conta quantos confiaveis passam do limite de atencao", () => {
    const r = resumoPrazos(
      fornecedoresPorPrazo([
        linha({ fornecedor_id: "a", amostras: 9, aceite_mediano_horas: 30 }),
        linha({ fornecedor_id: "b", amostras: 9, aceite_mediano_horas: 2 }),
      ]),
    );
    expect(r.acimaDoLimite).toBe(1);
    expect(r.medianaGeralHoras).toBe(16);
  });

  it("sem ninguem confiavel, a mediana geral e nula em vez de zero", () => {
    const r = resumoPrazos(fornecedoresPorPrazo([linha({ amostras: 1 })]));
    expect(r.medianaGeralHoras).toBeNull();
    expect(r.confiaveis).toBe(0);
  });
});
