/**
 * A tela de catalogo lia `produtos` sem `.range()` contra um PostgREST com
 * `max_rows = 1000`, e `public.produtos` tem ~8.1k linhas: a grade mostrava 1000
 * produtos e o card dizia que 1000 era o total. Estas funcoes sustentam a
 * paginacao no servidor que corrigiu isso.
 */
import { describe, it, expect } from "vitest";
import {
  POR_PAGINA_PADRAO,
  TETO_POSTGREST,
  intervaloDaPagina,
  numeroOuTraco,
  paginaValida,
  precoMedioLegivel,
  termoDeBusca,
  textoDaPagina,
  totalDePaginas,
} from "../catalogoPaginacao";

describe("termoDeBusca", () => {
  it("tira o que quebra a sintaxe do filtro `or` do PostgREST", () => {
    // Virgula separa condicoes e parentese agrupa: passar isso cru montaria
    // outra consulta.
    expect(termoDeBusca("caneta,azul")).toBe("caneta azul");
    expect(termoDeBusca("caneta(azul)")).toBe("caneta azul");
    expect(termoDeBusca("nome.ilike.x")).toBe("nome ilike x");
    expect(termoDeBusca("100%")).toBe("100");
    expect(termoDeBusca("a*b")).toBe("a b");
    expect(termoDeBusca("barra\\invertida")).toBe("barra invertida");
  });

  it("normaliza espaco e aceita vazio", () => {
    expect(termoDeBusca("  caneta   azul  ")).toBe("caneta azul");
    expect(termoDeBusca("")).toBe("");
    expect(termoDeBusca(null)).toBe("");
    expect(termoDeBusca(undefined)).toBe("");
    expect(termoDeBusca(",,,")).toBe("");
  });

  it("limita o tamanho do termo", () => {
    expect(termoDeBusca("x".repeat(200))).toHaveLength(80);
  });
});

describe("totalDePaginas", () => {
  it("conta as paginas do catalogo real", () => {
    expect(totalDePaginas(8100, POR_PAGINA_PADRAO)).toBe(169);
    expect(totalDePaginas(48, 48)).toBe(1);
    expect(totalDePaginas(49, 48)).toBe(2);
  });

  it("catalogo vazio ainda e uma pagina", () => {
    expect(totalDePaginas(0, 48)).toBe(1);
    expect(totalDePaginas(-5, 48)).toBe(1);
  });

  it("porPagina invalido nao divide por zero", () => {
    expect(totalDePaginas(100, 0)).toBe(1);
  });
});

describe("paginaValida", () => {
  it("prende a pagina dentro do que existe", () => {
    expect(paginaValida(1, 8100, 48)).toBe(1);
    expect(paginaValida(999, 8100, 48)).toBe(169);
    expect(paginaValida(0, 8100, 48)).toBe(1);
    expect(paginaValida(-3, 8100, 48)).toBe(1);
    expect(paginaValida(Number.NaN, 8100, 48)).toBe(1);
  });
});

describe("intervaloDaPagina", () => {
  it("devolve o recorte base 0 inclusivo que o PostgREST espera", () => {
    expect(intervaloDaPagina(1, 48)).toEqual([0, 47]);
    expect(intervaloDaPagina(2, 48)).toEqual([48, 95]);
    expect(intervaloDaPagina(169, 48)).toEqual([8064, 8111]);
  });

  it("nunca pede mais do que o max_rows do PostgREST", () => {
    expect(intervaloDaPagina(1, 5000)).toEqual([0, TETO_POSTGREST - 1]);
  });

  it("aguenta argumento zoado", () => {
    expect(intervaloDaPagina(0, 0)).toEqual([0, POR_PAGINA_PADRAO - 1]);
  });
});

describe("textoDaPagina", () => {
  it("diz onde a pessoa esta dentro do total de verdade", () => {
    expect(textoDaPagina(1, 48, 8100, 48)).toBe("Mostrando 1–48 de 8100");
    expect(textoDaPagina(2, 48, 8100, 48)).toBe("Mostrando 49–96 de 8100");
  });

  it("ultima pagina incompleta nao inventa linha", () => {
    expect(textoDaPagina(169, 48, 8100, 36)).toBe("Mostrando 8065–8100 de 8100");
  });

  it("sem resultado diz sem resultado", () => {
    expect(textoDaPagina(1, 48, 0, 0)).toBe("Nenhum produto encontrado");
    expect(textoDaPagina(1, 48, 10, 0)).toBe("Nenhum produto encontrado");
  });
});

describe("numeroOuTraco e precoMedioLegivel", () => {
  it("ausencia de dado vira travessao, nunca zero", () => {
    expect(numeroOuTraco(null)).toBe("—");
    expect(numeroOuTraco(undefined)).toBe("—");
    expect(numeroOuTraco(Number.NaN)).toBe("—");
    expect(precoMedioLegivel(null)).toBe("—");
    expect(precoMedioLegivel(undefined)).toBe("—");
  });

  it("zero de verdade aparece como zero", () => {
    expect(numeroOuTraco(0)).toBe("0");
  });

  it("formata em pt-BR", () => {
    expect(numeroOuTraco(8100)).toBe("8.100");
    expect(precoMedioLegivel(155).replace(/\u00a0/g, " ")).toBe("R$ 155,00");
  });
});
