import { describe, expect, it } from "vitest";
import {
  FILTROS_TRANSMISSAO_VAZIOS,
  TEXTO_MAX_TRANSMISSAO,
  filtrarFornecedoresParaTransmissao,
  limitarTexto,
  modelosDisponiveis,
  montarMensagemCotacao,
  ordenarParaTransmissao,
  rankingMaisRapido,
  type DemandaParaCotacao,
  type FornecedorTransmissao,
} from "../transmissaoFornecedor";

const demanda: DemandaParaCotacao = {
  numeroSolicitacao: "SOL-002311",
  produto: "Caneca de porcelana 300ml",
  quantidade: 1200,
  unidade: "un",
  prazoDesejado: "15/01/2027",
};

const fornecedor = (overrides: Partial<FornecedorTransmissao> = {}): FornecedorTransmissao => ({
  id: "f1",
  nome: "Brindes Silva",
  telefone: "11999998888",
  cidade: "São Paulo",
  estado: "SP",
  segmento: "Brindes",
  ...overrides,
});

describe("montarMensagemCotacao", () => {
  it("identifica a solicitacao, o item e a quantidade", () => {
    const texto = montarMensagemCotacao("disponibilidade", demanda, {}, "Brindes Silva");
    expect(texto).toContain("SOL-002311");
    expect(texto).toContain("Caneca de porcelana 300ml");
    expect(texto).toContain("1.200 un");
    expect(texto).toContain("15/01/2027");
    expect(texto).toMatch(/Brindes Silva/);
  });

  it("cada um dos 6 modelos gera texto distinto", () => {
    const modelos = ["disponibilidade", "preco_quantidade", "estoque_cores", "proposta_rapida", "lote_sequencia", "condicoes_pagamento"] as const;
    const textos = new Set(modelos.map((m) => montarMensagemCotacao(m, demanda)));
    expect(textos.size).toBe(6);
  });

  it("nao pede chave PIX em nenhum texto (A10)", () => {
    for (const modelo of ["disponibilidade", "condicoes_pagamento", "lote_sequencia"] as const) {
      expect(montarMensagemCotacao(modelo, demanda).toLowerCase()).not.toContain("pix");
    }
  });

  it("condicoes de pagamento avisa que o frete e por nossa conta (RN-n8n-15)", () => {
    expect(montarMensagemCotacao("condicoes_pagamento", demanda)).toContain("frete por nossa conta");
  });

  it("usa a ficha de gravacao quando existe e forca o modelo de gravacao", () => {
    const comGravacao: DemandaParaCotacao = {
      ...demanda,
      gravacao: { tecnica: "Hot Stamping", local: "Frente", cores: "2", tamanho: "5x5 cm" },
    };
    const texto = montarMensagemCotacao("disponibilidade", comGravacao);
    expect(texto).toContain("SERVICO DE GRAVACAO");
    expect(texto).toContain("Hot Stamping");
    expect(texto).toContain("5x5 cm");
  });

  it("nao passa do limite do Zapp", () => {
    const enorme = montarMensagemCotacao("disponibilidade", {
      ...demanda,
      observacoes: "x".repeat(5000),
    });
    expect(enorme.length).toBeLessThanOrEqual(TEXTO_MAX_TRANSMISSAO);
    expect(enorme.endsWith("…")).toBe(true);
  });
});

describe("limitarTexto", () => {
  it("devolve o texto intacto abaixo do limite", () => {
    expect(limitarTexto("curto", 2000)).toBe("curto");
  });

  it("corta na ultima linha antes do limite", () => {
    const texto = `${"a".repeat(80)}\n${"b".repeat(80)}\n${"c".repeat(80)}`;
    expect(limitarTexto(texto, 200)).toBe(`${"a".repeat(80)}\n${"b".repeat(80)}…`);
  });
});

describe("modelosDisponiveis", () => {
  it("esconde gravacao quando a solicitacao nao tem ficha", () => {
    expect(modelosDisponiveis(demanda).some((m) => m.valor === "gravacao")).toBe(false);
  });

  it("mostra gravacao quando ha tecnica", () => {
    const modelos = modelosDisponiveis({ ...demanda, gravacao: { tecnica: "Laser" } });
    expect(modelos.some((m) => m.valor === "gravacao")).toBe(true);
  });
});

describe("filtrarFornecedoresParaTransmissao", () => {
  const lista = [
    fornecedor({ id: "a", nome: "A", cidade: "São Paulo", estado: "SP", segmento: "Brindes" }),
    fornecedor({ id: "b", nome: "B", cidade: "São Bernardo", estado: "SP", segmento: "Têxtil" }),
    fornecedor({ id: "c", nome: "C", cidade: "Curitiba", estado: "PR", segmento: "Brindes" }),
  ];

  it("sem filtro devolve todos", () => {
    expect(filtrarFornecedoresParaTransmissao(lista, FILTROS_TRANSMISSAO_VAZIOS)).toHaveLength(3);
  });

  it("filtra por cidade sem acento/caixa", () => {
    const r = filtrarFornecedoresParaTransmissao(lista, { ...FILTROS_TRANSMISSAO_VAZIOS, cidade: "sao paulo" });
    expect(r.map((f) => f.id)).toEqual(["a"]);
  });

  it("filtra por UF exata", () => {
    const r = filtrarFornecedoresParaTransmissao(lista, { ...FILTROS_TRANSMISSAO_VAZIOS, uf: "pr" });
    expect(r.map((f) => f.id)).toEqual(["c"]);
  });

  it("filtra por segmento e por quem ja cotou", () => {
    const r = filtrarFornecedoresParaTransmissao(
      lista,
      { ...FILTROS_TRANSMISSAO_VAZIOS, segmento: "brinde", apenasJaCotaram: true },
      { jaCotaram: new Set(["c"]) },
    );
    expect(r.map((f) => f.id)).toEqual(["c"]);
  });
});

describe("ordenarParaTransmissao", () => {
  it("quem ja cotou vem primeiro, depois ordem alfabetica", () => {
    const lista = [fornecedor({ id: "a", nome: "Zeta" }), fornecedor({ id: "b", nome: "Alfa" }), fornecedor({ id: "c", nome: "Beta" })];
    const r = ordenarParaTransmissao(lista, { jaCotaram: new Set(["a"]) });
    expect(r.map((f) => f.id)).toEqual(["a", "b", "c"]);
  });
});

describe("rankingMaisRapido", () => {
  it("ordena por prazo e desempata pelo preco", () => {
    const r = rankingMaisRapido([
      { fornecedorId: "lento", prazoDias: 15, precoUnitario: 1 },
      { fornecedorId: "caro", prazoDias: 7, precoUnitario: 9 },
      { fornecedorId: "barato", prazoDias: 7, precoUnitario: 5 },
    ]);
    expect(r.map((l) => l.fornecedorId)).toEqual(["barato", "caro", "lento"]);
    expect(r[0].maisRapido).toBe(true);
    expect(r[0].posicao).toBe(1);
  });

  it("quem nao respondeu fica no fim sem posicao", () => {
    const r = rankingMaisRapido([{ fornecedorId: "sem", prazoDias: null }, { fornecedorId: "ok", prazoDias: 3 }]);
    expect(r[1]).toMatchObject({ fornecedorId: "sem", posicao: null, maisRapido: false });
  });
});