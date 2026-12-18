/**
 * O catalogo de compras e uma copia local do PIM (Promo Gifts V4), mantida por
 * um cron diario. `produtos.gifts_sincronizado_em` e `produtos.origem` existem
 * desde 06/12/2026 e NENHUMA tela as lia: se o cron parasse, o comprador seguia
 * cotando sobre custo velho sem aviso. Aqui provamos o aviso.
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CatalogoProdutos from "../CatalogoProdutos";

const h = vi.hoisted(() => ({
  resumo: null as Record<string, unknown> | null,
  origemDoProduto: "gifts" as string | null,
  sincronizadoEm: null as string | null,
}));

vi.mock("@/hooks/useProdutos", () => ({
  useProdutos: () => ({
    produtos: [
      {
        id: "p-1",
        codigo: "COD-1",
        nome: "Caneca térmica",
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
        origem: h.origemDoProduto,
        gifts_sincronizado_em: h.sincronizadoEm,
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-01T00:00:00Z",
      },
    ],
    isLoading: false,
    isFetching: false,
    categorias: [],
    totalFiltrado: 1,
    resumo: h.resumo,
    carregandoResumo: false,
  }),
}));

vi.mock("@/components/compras/ProductSupplierManager", () => ({ ProductSupplierManager: () => null }));
vi.mock("@/components/compras/ProdutoPersonalizacoes", () => ({ ProdutoPersonalizacoes: () => null }));
vi.mock("@/components/atoms/EliteImage", () => ({ EliteImage: () => null }));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (chave: string) => chave }) }));

const montar = () => render(<CatalogoProdutos />, { wrapper: MemoryRouter });
const horasAtras = (n: number) => new Date(Date.now() - n * 3600000).toISOString();

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date("2026-12-17T12:00:00.000Z"));
  h.origemDoProduto = "gifts";
  h.sincronizadoEm = horasAtras(6);
  h.resumo = {
    total: 8100,
    ativos: 7800,
    com_referencia: 6400,
    preco_medio: 155,
    do_gifts: 7900,
    espelho_mais_recente: horasAtras(6),
    espelho_mais_antigo: horasAtras(6),
  };
});

afterEach(() => {
  vi.useRealTimers();
});

describe("catalogo mostra a idade da copia do Promo Gifts V4", () => {
  it("espelho em dia: diz ha quanto tempo a copia foi atualizada", () => {
    montar();
    const aviso = screen.getByTestId("espelho-do-gifts");
    expect(aviso.textContent).toContain("há 6 h");
    expect(aviso.textContent).toContain("7.900 produtos do PIM");
    // Em dia nao e alarme: sem a moldura ambar.
    expect(aviso.className).not.toContain("amber");
  });

  it("cron parado: avisa em destaque que custo e estoque podem estar velhos", () => {
    h.resumo = { ...h.resumo, espelho_mais_recente: horasAtras(50), espelho_mais_antigo: horasAtras(50) };
    montar();
    const aviso = screen.getByTestId("espelho-do-gifts");
    expect(aviso.textContent).toContain("não rodou");
    expect(aviso.textContent).toContain("velhos");
    expect(aviso.className).toContain("amber");
  });

  it("produto esquecido para tras aparece como segunda linha", () => {
    h.resumo = { ...h.resumo, espelho_mais_recente: horasAtras(4), espelho_mais_antigo: horasAtras(240) };
    montar();
    expect(screen.getByTestId("espelho-do-gifts").textContent)
      .toContain("Produto mais atrasado da cópia: há 10 dias.");
  });

  it("catalogo sem produto do PIM nao ganha aviso nenhum", () => {
    h.resumo = { ...h.resumo, do_gifts: 0, espelho_mais_recente: null, espelho_mais_antigo: null };
    montar();
    expect(screen.queryByTestId("espelho-do-gifts")).toBeNull();
  });

  it("resumo ainda nao carregado nao inventa aviso", () => {
    h.resumo = null;
    montar();
    expect(screen.queryByTestId("espelho-do-gifts")).toBeNull();
  });

  it("o detalhe do produto diz a origem e quando a copia dele foi atualizada", () => {
    h.sincronizadoEm = horasAtras(30);
    montar();
    fireEvent.click(screen.getByLabelText("Detalhes de Caneca térmica"));
    expect(screen.getByText("Promo Gifts V4")).toBeTruthy();
    expect(screen.getByTestId("produto-sincronizado-em").textContent).toBe("há 1 dia");
  });

  it("produto de cadastro local nao finge ter copia do PIM", () => {
    h.origemDoProduto = "manual";
    h.sincronizadoEm = null;
    montar();
    fireEvent.click(screen.getByLabelText("Detalhes de Caneca térmica"));
    expect(screen.getByText("Cadastro local")).toBeTruthy();
    expect(screen.getByTestId("produto-sincronizado-em").textContent).toBe("—");
  });
});
