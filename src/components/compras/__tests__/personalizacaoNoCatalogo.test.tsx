import React from "react";
import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Step2Specifications } from "../solicitacao/SolicitacaoFormSteps";

/**
 * Personalizacao vem do PIM (Promo Gifts V4) por `v_compras_precos_faixa` via
 * external-db-bridge. Nada de copia local: aqui provamos que escolher o produto
 * do catalogo mostra as opcoes e o preco por faixa de quantidade.
 */

const PRODUTO_PIM = {
  pim_product_id: "g-1",
  pim_variant_id: "g-1-v1",
  sku: "CAN-001",
  sku_promo: null,
  name: "Caneca Porcelana",
  supplier_id: "s1",
  supplier_code: "SUP-1",
  supplier_name: "Stricker",
  supplier_reference: null,
  cost_price: 8,
  sale_price: 12.5,
  suggested_price: null,
  ipi_rate: null,
  ncm_code: null,
  min_quantity: 1,
  min_order_quantity: null,
  min_order_value: null,
  stock_quantity: 100,
  is_stockout: false,
  last_stock_update_at: null,
  color_id: null,
  color_name: "Branco",
  color_code: null,
  color_hex: null,
  size_code: null,
  image_url: null,
  lead_time_days: null,
  price_updated_at: null,
  updated_at: null,
};

const FAIXAS = [
  {
    pim_product_id: "g-1",
    qty_min: 1,
    qty_max: 49,
    unit_cost: 3.5,
    service_code: "LASER",
    component: null,
    location: null,
    handling_cost: 20,
    table_max_area_cm2: 100,
    max_stitches: null,
    hotspot: null,
    currency: "BRL",
  },
  {
    pim_product_id: "g-1",
    qty_min: 50,
    qty_max: null,
    unit_cost: 2.1,
    service_code: "LASER",
    component: null,
    location: null,
    handling_cost: 20,
    table_max_area_cm2: 100,
    max_stitches: null,
    hotspot: null,
    currency: "BRL",
  },
  {
    pim_product_id: "g-1",
    qty_min: 1,
    qty_max: null,
    unit_cost: 1.2,
    service_code: "UV",
    component: "Tinta",
    location: null,
    handling_cost: null,
    table_max_area_cm2: null,
    max_stitches: null,
    hotspot: null,
    currency: "BRL",
  },
];

vi.mock("@/hooks/useProdutos", () => ({
  useProdutos: () => ({ produtos: [], categorias: [] }),
}));
vi.mock("@/hooks/useCatalogoPim", () => {
  // Referencias estaveis entre renders, como o hook real (useCallback) faz.
  // Sem isso o useEffect de SolicitacaoFormSteps.tsx reexecuta a cada render
  // (dependencia muda de identidade), travando o teste num loop de microtasks.
  const buscarProdutos = async () => [PRODUTO_PIM];
  const buscarProdutoPorId = async () => PRODUTO_PIM;
  const buscarFaixasPreco = async () => FAIXAS;
  return {
    useCatalogoPim: () => ({
      loading: false,
      error: null,
      buscarProdutos,
      buscarProdutoPorId,
      buscarFaixasPreco,
    }),
  };
});
vi.mock("@/hooks/usePersonalizacoesDoProduto", () => ({
  rotuloPersonalizacao: (p: {
    service_code: string | null;
    component: string | null;
    location: string | null;
  }) =>
    [p.service_code, p.component, p.location].filter(Boolean).join(" · ") ||
    "Personalização",
  usePersonalizacoesDoProduto: (id: string | null) => ({
    personalizacoes: id
      ? [
          {
            id: "LASER||",
            service_code: "LASER",
            component: null,
            location: null,
            faixas: [
              { qty_min: 1, qty_max: 49, unit_cost: 3.5 },
              { qty_min: 50, qty_max: null, unit_cost: 2.1 },
            ],
            handling_cost: 20,
            table_max_area_cm2: 100,
            max_stitches: null,
            hotspot: null,
            currency: "BRL",
          },
          {
            id: "UV|Tinta|",
            service_code: "UV",
            component: "Tinta",
            location: null,
            faixas: [{ qty_min: 1, qty_max: null, unit_cost: 1.2 }],
            handling_cost: null,
            table_max_area_cm2: null,
            max_stitches: null,
            hotspot: null,
            currency: "BRL",
          },
        ]
      : [],
    isLoading: false,
  }),
}));
vi.mock("@/features/solicitacoes", () => ({
  useSolicitacoes: () => ({ costCenters: [], loadingCostCenters: false }),
}));

const formBase = {
  empresa: "Alfa",
  vendedor: "",
  prioridade: "normal",
  categoriaId: "",
  produto: "",
  quantidade: 0,
  tipo: "PE_LISO",
  prazoEntrega: "",
  observacoes: "",
  valorEstimado: 0,
  centroCusto: "",
  costCenterId: "",
  anexos: [],
} as never;

describe("Step2Specifications - personalizacao vem do PIM", () => {
  beforeEach(() => vi.clearAllMocks());

  beforeAll(() => {
    // cmdk (Popover de produto) observa tamanho e rola a lista; jsdom nao tem.
    if (!("ResizeObserver" in globalThis)) {
      (globalThis as never as Record<string, unknown>).ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
    if (!Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = function () {};
    }
  });

  it("sem produto escolhido nao lista personalizacao", () => {
    render(
      <Step2Specifications
        formData={formBase}
        errors={{}}
        updateField={vi.fn()}
      />,
    );
    expect(screen.queryByText(/Personalizações disponíveis/)).toBeNull();
  });

  it("escolher o produto do PIM mostra as opcoes com preco por faixa", async () => {
    const updateField = vi.fn();
    render(
      <Step2Specifications
        formData={formBase}
        errors={{}}
        updateField={updateField}
      />,
    );

    fireEvent.click(document.getElementById("produto")!);
    const item = await screen.findByText("Caneca Porcelana");
    fireEvent.click(item);

    expect(updateField).toHaveBeenCalledWith("produto", "Caneca Porcelana");
    expect(updateField).toHaveBeenCalledWith("valorEstimado", 12.5);
    expect(updateField).toHaveBeenCalledWith("pimProductId", "g-1");
    expect(updateField).toHaveBeenCalledWith("pimVariantId", "g-1-v1");
    expect(screen.getByText(/Personalizações disponíveis/)).toBeTruthy();
    expect(screen.getByText("LASER")).toBeTruthy();
    expect(screen.getByText("UV · Tinta")).toBeTruthy();
    // faixa aberta e faixa fechada do laser
    expect(screen.getByText("50+ un.")).toBeTruthy();
    expect(screen.getByText("1–49 un.")).toBeTruthy();
  });

  it("editar o nome manualmente depois de escolher no catalogo limpa o vinculo PIM", async () => {
    const updateField = vi.fn();
    render(
      <Step2Specifications
        formData={formBase}
        errors={{}}
        updateField={updateField}
      />,
    );

    fireEvent.click(document.getElementById("produto")!);
    const item = await screen.findByText("Caneca Porcelana");
    fireEvent.click(item);
    updateField.mockClear();

    fireEvent.change(document.getElementById("produto-manual")!, {
      target: { value: "Caneca Porcelana (gravação especial)" },
    });

    expect(updateField).toHaveBeenCalledWith(
      "produto",
      "Caneca Porcelana (gravação especial)",
    );
    expect(updateField).toHaveBeenCalledWith("pimProductId", "");
    expect(updateField).toHaveBeenCalledWith("pimVariantId", null);
  });

  it("digitar texto livre sem nunca ter escolhido produto do catalogo nao limpa nada", () => {
    const updateField = vi.fn();
    render(
      <Step2Specifications
        formData={formBase}
        errors={{}}
        updateField={updateField}
      />,
    );

    fireEvent.change(document.getElementById("produto-manual")!, {
      target: { value: "Brinde qualquer" },
    });

    expect(updateField).toHaveBeenCalledWith("produto", "Brinde qualquer");
    expect(updateField).not.toHaveBeenCalledWith("pimProductId", expect.anything());
    expect(updateField).not.toHaveBeenCalledWith("pimVariantId", expect.anything());
  });
});
