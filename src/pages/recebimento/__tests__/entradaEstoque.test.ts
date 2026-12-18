import { describe, it, expect, vi, beforeEach } from "vitest";

const estado = vi.hoisted(() => ({
  pedidoItens: [] as Array<{ id: string; produto_id: string | null }>,
  lancadas: [] as Array<{ referencia_id: string }>,
  estoque: [] as Array<{ id: string; produto_id: string; localizacao: string; organization_id: string | null }>,
  inserts: [] as Array<Record<string, unknown>[]>,
  falharInsert: false,
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    const ctx = { acao: "select" as "select" | "insert" | "update", payload: null as unknown };

    const resolver = async () => {
      if (table === "pedido_itens" && ctx.acao === "select") return { data: estado.pedidoItens, error: null };
      if (table === "pedido_itens" && ctx.acao === "update") return { data: [{ id: "x" }], error: null };
      if (table === "estoque_movimentacoes" && ctx.acao === "select") return { data: estado.lancadas, error: null };
      if (table === "estoque_movimentacoes" && ctx.acao === "insert") {
        if (estado.falharInsert) return { data: null, error: { message: "inserção recusada" } };
        estado.inserts.push(ctx.payload as Array<Record<string, unknown>>);
        return { data: null, error: null };
      }
      if (table === "estoque") return { data: estado.estoque, error: null };
      return { data: [], error: null };
    };

    const api: Record<string, unknown> = {};
    Object.assign(api, {
      select: () => api,
      insert: (payload: unknown) => {
        ctx.acao = "insert";
        ctx.payload = payload;
        return api;
      },
      update: (payload: unknown) => {
        ctx.acao = "update";
        ctx.payload = payload;
        return api;
      },
      eq: () => api,
      is: () => api,
      in: () => api,
      order: () => resolver(),
      limit: () => api,
      then: (ok: (v: unknown) => unknown, falha: (e: unknown) => unknown) => resolver().then(ok, falha),
    });
    return api;
  };
  return { supabase: { from } };
});

const { itensElegiveis, somarPorProduto, lancarEntradaEstoque, vincularProdutosAosItens } = await import("../entradaEstoque");

beforeEach(() => {
  estado.pedidoItens = [];
  estado.lancadas = [];
  estado.estoque = [];
  estado.inserts = [];
  estado.falharInsert = false;
});

describe("itensElegiveis", () => {
  it("deixa de fora item sem produto e item com quantidade zero", () => {
    const elegiveis = itensElegiveis([
      { item_id: "a", quantidade: 3, produto_id: "p1" },
      { item_id: "b", quantidade: 2, produto_id: null },
      { item_id: "c", quantidade: 0, produto_id: "p1" },
    ]);
    expect(elegiveis.map((i) => i.item_id)).toEqual(["a"]);
  });

  it("usa o produto escolhido na tela quando o item do pedido nao tem vinculo", () => {
    const elegiveis = itensElegiveis([{ item_id: "b", quantidade: 2, produto_id: null }], { b: "p2" });
    expect(elegiveis).toEqual([{ item_id: "b", quantidade: 2, produto_id: "p2" }]);
  });
});

describe("somarPorProduto", () => {
  it("soma dois itens do mesmo produto", () => {
    expect(somarPorProduto([
      { produto_id: "p1", quantidade: 2 },
      { produto_id: "p1", quantidade: 5 },
      { produto_id: "p2", quantidade: 1 },
    ])).toEqual([
      { produto_id: "p1", quantidade: 7 },
      { produto_id: "p2", quantidade: 1 },
    ]);
  });
});

describe("lancarEntradaEstoque", () => {
  const base = {
    pedidoId: "ped-1",
    pedidoNumero: "OC-100",
    localizacao: "CD-Principal",
    usuarioId: "u-1",
  };

  it("nao lanca nada sem CD escolhido", async () => {
    const resultado = await lancarEntradaEstoque({ ...base, localizacao: "", itens: [{ item_id: "i1", quantidade: 2, produto_id: "p1" }] });
    expect(resultado.lancados).toBe(0);
    expect(estado.inserts).toHaveLength(0);
  });

  it("lanca a entrada apontando para o item do pedido e para a organization do estoque", async () => {
    estado.estoque = [{ id: "e-1", produto_id: "p1", localizacao: "CD-Principal", organization_id: "org-1" }];

    const resultado = await lancarEntradaEstoque({ ...base, itens: [{ item_id: "i1", quantidade: 3, produto_id: "p1" }] });

    expect(resultado).toMatchObject({ lancados: 1, jaLancados: 0, semLinhaDeEstoque: 0, semProduto: 0 });
    expect(estado.inserts[0]).toEqual([{
      estoque_id: "e-1",
      organization_id: "org-1",
      tipo: "entrada",
      quantidade: 3,
      motivo: "Recebimento do pedido OC-100",
      referencia_tipo: "recebimento",
      referencia_id: "i1",
      usuario_id: "u-1",
    }]);
  });

  it("nao soma duas vezes o que ja foi lancado", async () => {
    estado.estoque = [{ id: "e-1", produto_id: "p1", localizacao: "CD-Principal", organization_id: "org-1" }];
    estado.lancadas = [{ referencia_id: "i1" }];

    const resultado = await lancarEntradaEstoque({ ...base, itens: [{ item_id: "i1", quantidade: 3, produto_id: "p1" }] });

    expect(resultado.jaLancados).toBe(1);
    expect(resultado.lancados).toBe(0);
    expect(estado.inserts).toHaveLength(0);
  });

  it("conta o item que nao tem linha de estoque no CD escolhido em vez de chutar outro CD", async () => {
    estado.estoque = [{ id: "e-1", produto_id: "p1", localizacao: "CD-Principal", organization_id: "org-1" }];

    const resultado = await lancarEntradaEstoque({
      ...base,
      itens: [
        { item_id: "i1", quantidade: 3, produto_id: "p1" },
        { item_id: "i2", quantidade: 2, produto_id: "p9" },
      ],
    });

    expect(resultado).toMatchObject({ lancados: 1, semLinhaDeEstoque: 1 });
    expect(estado.inserts[0]).toHaveLength(1);
  });

  it("resolve o produto pelo vinculo gravado no item do pedido", async () => {
    estado.pedidoItens = [{ id: "i1", produto_id: "p1" }];
    estado.estoque = [{ id: "e-1", produto_id: "p1", localizacao: "CD-Principal", organization_id: "org-1" }];

    const resultado = await lancarEntradaEstoque({ ...base, itens: [{ item_id: "i1", quantidade: 4, produto_id: null }] });

    expect(resultado.lancados).toBe(1);
    expect(resultado.semProduto).toBe(0);
  });

  it("devolve o erro da gravacao em vez de anunciar entrada", async () => {
    estado.estoque = [{ id: "e-1", produto_id: "p1", localizacao: "CD-Principal", organization_id: "org-1" }];
    estado.falharInsert = true;

    const resultado = await lancarEntradaEstoque({ ...base, itens: [{ item_id: "i1", quantidade: 1, produto_id: "p1" }] });

    expect(resultado.lancados).toBe(0);
    expect(resultado.erro).toContain("inserção recusada");
  });
});

describe("vincularProdutosAosItens", () => {
  it("nao chama o banco quando nao ha vinculo escolhido", async () => {
    const resultado = await vincularProdutosAosItens({ i1: "" });
    expect(resultado).toEqual({ vinculados: 0 });
  });
});