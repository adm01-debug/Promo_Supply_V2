/**
 * Antes desta correcao a tela lia `produtos` sem `.range()` contra um PostgREST
 * com `max_rows = 1000`, e `public.produtos` tem ~8.1k linhas: a grade mostrava
 * 1000 produtos, a busca so achava produto do primeiro milhar (filtro era no
 * cliente) e o card "Total" exibia 1000 como se fosse o catalogo inteiro.
 *
 * Aqui provamos as tres coisas que mudaram: o card mostra o total do BANCO, o
 * rodape diz o recorte, e a navegacao pede outra pagina ao servidor.
 */
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CatalogoProdutos from "../CatalogoProdutos";

// PageHeader usa useNavigate: a tela precisa de um Router no teste.
const montar = () => render(<CatalogoProdutos />, { wrapper: MemoryRouter });

const TOTAL_NO_BANCO = 8100;
const POR_PAGINA = 48;

const chamadas: Array<{ pagina: number; busca: string; categoriaId: string }> = [];

const paginaDe = (pagina: number, quantos: number) =>
  Array.from({ length: quantos }, (_, i) => {
    const n = (pagina - 1) * POR_PAGINA + i + 1;
    return {
      id: `p-${n}`,
      codigo: `COD-${n}`,
      nome: `Produto ${n}`,
      descricao: null,
      unidade: "UN",
      categoria_id: null,
      preco_medio: 10,
      preco_referencia: 12,
      ultimo_preco: 12,
      estoque_minimo: null,
      codigo_unspsc: null,
      codigo_cnae: null,
      codigo_ncm: null,
      ativo: true,
      imagem_url: null,
      tags: null,
      fornecedor_preferencial_id: null,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
    };
  });

vi.mock("@/hooks/useProdutos", () => ({
  useProdutos: (opcoes: { pagina?: number; busca?: string; categoriaId?: string } = {}) => {
    const pagina = opcoes.pagina ?? 1;
    chamadas.push({
      pagina,
      busca: opcoes.busca ?? "",
      categoriaId: opcoes.categoriaId ?? "all",
    });
    const naUltima = pagina === 169;
    return {
      produtos: paginaDe(pagina, naUltima ? 36 : POR_PAGINA),
      isLoading: false,
      isFetching: false,
      categorias: [{ id: "cat-1", nome: "Papelaria" }],
      totalFiltrado: TOTAL_NO_BANCO,
      pagina,
      porPagina: POR_PAGINA,
      // Vem de public.catalogo_produtos_resumo: vale o catalogo inteiro.
      resumo: { total: TOTAL_NO_BANCO, ativos: 7800, com_referencia: 6400, preco_medio: 155 },
      carregandoResumo: false,
    };
  },
}));

vi.mock("@/components/compras/ProductSupplierManager", () => ({
  ProductSupplierManager: () => null,
}));
vi.mock("@/components/compras/ProdutoPersonalizacoes", () => ({
  ProdutoPersonalizacoes: () => null,
}));
vi.mock("@/components/atoms/EliteImage", () => ({
  EliteImage: () => null,
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (chave: string) => chave }),
}));

/** `Array.prototype.at` nao esta no lib do tsconfig deste projeto. */
const ultimaChamada = () => chamadas[chamadas.length - 1];

beforeEach(() => {
  chamadas.length = 0;
});

describe("catalogo de produtos pagina no servidor", () => {
  it("o card Total mostra o numero do banco, nao o tamanho da pagina", () => {
    montar();
    // 8.100 e o total real; 48 é o que esta na tela. O bug exibia o segundo.
    expect(screen.getByText("8.100")).toBeTruthy();
    expect(screen.queryByText("48")).toBeNull();
  });

  it("os outros tres cards tambem vem do resumo do banco", () => {
    montar();
    expect(screen.getByText("7.800")).toBeTruthy();
    expect(screen.getByText("6.400")).toBeTruthy();
    expect(screen.getByText(/R\$\s*155,00/)).toBeTruthy();
  });

  it("o rodape diz o recorte dentro do total", () => {
    montar();
    expect(screen.getByTestId("catalogo-paginacao").textContent)
      .toContain("Mostrando 1–48 de 8100");
    expect(screen.getByText("1 / 169")).toBeTruthy();
  });

  it("avancar de pagina pede a pagina seguinte ao servidor", () => {
    montar();
    expect(ultimaChamada().pagina).toBe(1);

    fireEvent.click(screen.getByLabelText("Próxima página"));

    expect(ultimaChamada().pagina).toBe(2);
    expect(screen.getByTestId("catalogo-paginacao").textContent)
      .toContain("Mostrando 49–96 de 8100");
  });

  it("na primeira pagina o botao de voltar fica desabilitado", () => {
    montar();
    expect(screen.getByLabelText("Página anterior").hasAttribute("disabled")).toBe(true);
    expect(screen.getByLabelText("Próxima página").hasAttribute("disabled")).toBe(false);
  });

  it("a busca vai como argumento para o servidor, nao filtra no cliente", async () => {
    vi.useFakeTimers();
    try {
      montar();
      fireEvent.change(screen.getByLabelText("Buscar produtos"), {
        target: { value: "caneca" },
      });
      // A tela espera a pessoa parar de digitar antes de consultar.
      expect(ultimaChamada().busca).toBe("");
      await vi.advanceTimersByTimeAsync(350);
      expect(ultimaChamada().busca).toBe("caneca");
    } finally {
      vi.useRealTimers();
    }
  });
});
