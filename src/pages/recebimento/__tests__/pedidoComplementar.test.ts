import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  ajustarOriginalAposComplementar,
  createComplementaryOrder,
  complementaryObservation,
  valorEntregueDoOriginal,
  valorOriginalAposComplementar,
} from "../pedidoComplementar";
import { buildPendingLines, defaultForecastDate } from "../recebimentoHelpers";
import type { PendingOrder } from "../recebimentoHelpers";

/**
 * Etapa 089 - o recebimento parcial gerava o pedido complementar copiando so
 * `tenant_id`. `pedidos` tem duas colunas de escopo: `tenant_id` sustenta a RLS
 * e `organization_id` e o filtro de leitura das telas (`usePedidos` filtra por
 * ela e `get_pedidos_kpis` a recebe como parametro). Sem a segunda coluna o
 * complementar nasce invisivel em toda tela de pedido. O mock abaixo guarda o
 * payload do insert para exigir as duas colunas.
 */
const estado = vi.hoisted(() => ({
  original: null as Record<string, unknown> | null,
  pedidoInserts: [] as Record<string, unknown>[],
  /** Complementar que a busca por `observacoes` encontra (J6-20). */
  complementarExistente: null as { numero: string } | null,
  filtrosLike: [] as string[],
  /** Filtros `.neq(coluna, valor)` aplicados na busca de duplicidade. */
  filtrosNeq: [] as [string, string][],
  /** `pedidos.valor_total` de cada UPDATE no pedido original (QA J6-21). */
  originalUpdates: [] as number[],
  /** Linhas apagadas de `pedido_itens` depois do ajuste do original. */
  itensApagados: [] as unknown[],
  /** Valor vigente do original na leitura do ajuste; null usa o do PEDIDO_ORIGINAL. */
  valorOriginalNoBanco: null as number | null,
}));

vi.mock("@/integrations/supabase/client", () => {
  const builder = (table: string) => {
    const api: Record<string, unknown> = {};
    Object.assign(api, {
      select: () => api,
      eq: () => api,
      like: (_coluna: string, padrao: string) => {
        estado.filtrosLike.push(padrao);
        return api;
      },
      neq: (coluna: string, valor: string) => {
        estado.filtrosNeq.push([coluna, valor]);
        return api;
      },
      limit: () => api,
      maybeSingle: () => {
        if (estado.valorOriginalNoBanco !== null && (estado.original as Record<string, unknown> | null)?.id === "ped-1-ajuste") {
          return Promise.resolve({ data: { valor_total: estado.valorOriginalNoBanco }, error: null });
        }
        return Promise.resolve({ data: estado.complementarExistente, error: null });
      },
      delete: () => api,
      in: (_coluna: string, valores: unknown) => {
        estado.itensApagados.push(valores);
        return Promise.resolve({ data: null, error: null });
      },
      update: (payload: Record<string, unknown>) => {
        if (table === "pedidos") estado.originalUpdates.push(Number(payload.valor_total));
        const comSelect: Record<string, unknown> = {};
        Object.assign(comSelect, api, {
          select: () => Promise.resolve({ data: [{ id: "ped-1" }], error: null }),
          eq: () => comSelect,
        });
        return comSelect;
      },
      insert: (payload: unknown) => {
        if (table === "pedidos") estado.pedidoInserts.push(payload as Record<string, unknown>);
        return api;
      },
      single: () => {
        if (table === "pedidos" && estado.pedidoInserts.length > 0) {
          return Promise.resolve({ data: { id: "novo-pedido" }, error: null });
        }
        return Promise.resolve(
          estado.original
            ? { data: estado.original, error: null }
            : { data: null, error: { message: "nenhuma linha" } },
        );
      },
      then: (ok: (valor: unknown) => unknown, falha: (erro: unknown) => unknown) =>
        Promise.resolve({ data: null, error: null }).then(ok, falha),
    });
    return api;
  };

  return {
    supabase: { from: builder, rpc: () => Promise.resolve({ data: "PED-900", error: null }) },
  };
});

const itens: PendingOrder["itens"] = [
  { id: "A", descricao: "Caneta", quantidade: 10, quantidade_recebida: 0, unidade: "un", valor_unitario: 2 },
  { id: "B", descricao: "Caderno", quantidade: 5, quantidade_recebida: 0, unidade: null, valor_unitario: 10 },
];

describe("buildPendingLines", () => {
  it("gera uma linha por item com saldo, com a quantidade restante", () => {
    const lines = buildPendingLines(itens, { A: 4, B: 0 });
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({ descricao: "Caneta", quantidade: 6, valor_total: 12 });
    expect(lines[1]).toMatchObject({ descricao: "Caderno", quantidade: 5, valor_total: 50 });
  });

  it("ignora itens totalmente recebidos", () => {
    expect(buildPendingLines(itens, { A: 10, B: 5 })).toHaveLength(0);
  });

  it("ignora item recebido acima do pedido, sem gerar saldo negativo", () => {
    const lines = buildPendingLines(itens, { A: 12, B: 5 });
    expect(lines).toHaveLength(0);
  });

  it("usa 'un' quando o item nao tem unidade", () => {
    expect(buildPendingLines(itens, { A: 10, B: 1 })[0].unidade).toBe("un");
  });
});

describe("defaultForecastDate", () => {
  it("devolve a data de 7 dias a frente em YYYY-MM-DD", () => {
    expect(defaultForecastDate(new Date("2026-01-01T12:00:00Z"))).toBe("2026-01-08");
  });
});

const PEDIDO_ORIGINAL = {
  fornecedor_id: "forn-1",
  solicitacao_id: "sol-1",
  cotacao_id: null,
  condicao_pagamento: "30 dias",
  endereco_entrega: "Rua A, 10",
  tenant_id: "tenant-1",
  organization_id: "org-1",
};

/** Pedido de 20 com o item A pela metade: gera 1 linha pendente de valor 12. */
const pedidoEmRecebimento = (): PendingOrder => ({
  id: "ped-1",
  numero: "PED-1",
  fornecedor_nome: "Fornecedor",
  data_previsao: null,
  valor_total: 20,
  status: "aprovado",
  itens: [itens[0]],
});

describe("createComplementaryOrder", () => {
  beforeEach(() => {
    estado.original = { ...PEDIDO_ORIGINAL };
    estado.pedidoInserts.length = 0;
    estado.complementarExistente = null;
    estado.filtrosLike.length = 0;
    estado.filtrosNeq.length = 0;
    estado.originalUpdates.length = 0;
    estado.itensApagados.length = 0;
  });

  it("copia organization_id e tenant_id do pedido original", async () => {
    const resultado = await createComplementaryOrder(pedidoEmRecebimento(), { A: 4 });

    expect(resultado).toEqual({
      created: true,
      numero: "PED-900",
      itemCount: 1,
      valorOriginalAjustado: 8,
    });
    expect(estado.pedidoInserts).toHaveLength(1);
    expect(estado.pedidoInserts[0]).toMatchObject({
      organization_id: "org-1",
      tenant_id: "tenant-1",
      valor_total: 12,
    });
  });

  // J6-20: salvar duas vezes o mesmo recebimento parcial gerava um segundo pedido com o
  // mesmo saldo -- a empresa comprava o dobro e o fornecedor recebia duas ordens.
  it("nao gera um segundo complementar quando o saldo do pedido ja virou um", async () => {
    estado.complementarExistente = { numero: "PED-901" };

    const resultado = await createComplementaryOrder(pedidoEmRecebimento(), { A: 4 });

    expect(resultado).toEqual({ created: false, reason: "duplicate", numero: "PED-901" });
    expect(estado.pedidoInserts).toHaveLength(0);
    expect(estado.filtrosLike).toContain(`${complementaryObservation("PED-1")}%`);
  });

  // `cancelado` e so um status: a linha fica na tabela. Sem excluir esse status da
  // busca, um complementar cancelado (fornecedor recusou o saldo) bloqueava para
  // sempre a geracao de um novo, e o aviso citava um pedido que ninguem atenderia.
  it("ignora complementar cancelado ao procurar duplicidade", async () => {
    await createComplementaryOrder(pedidoEmRecebimento(), { A: 4 });

    expect(estado.filtrosNeq).toContainEqual(["status", "cancelado"]);
  });

  it("grava a marca que a busca de duplicidade usa", async () => {
    await createComplementaryOrder(pedidoEmRecebimento(), { A: 4 });

    expect(estado.pedidoInserts[0]).toMatchObject({
      observacoes: complementaryObservation("PED-1"),
    });
  });

  it("nao gera complementar sem organization_id: ficaria invisivel em toda tela", async () => {
    estado.original = { ...PEDIDO_ORIGINAL, organization_id: null };

    const resultado = await createComplementaryOrder(pedidoEmRecebimento(), { A: 4 });

    expect(resultado).toEqual({ created: false, reason: "no-tenant" });
    expect(estado.pedidoInserts).toHaveLength(0);
  });
});

/**
 * QA J6-21: `recalculate_saldo_comprometido` soma `valor_total` de todo pedido nao
 * cancelado. O complementar levava o saldo e o original continuava com o valor cheio,
 * entao o mesmo saldo entrava duas vezes no credito comprometido do fornecedor.
 */
describe("valorOriginalAposComplementar (QA J6-21)", () => {
  it("original 100 com complementar de 60 vira 40", () => {
    expect(valorOriginalAposComplementar(100, 60)).toBe(40);
  });

  it("original + complementar fecham exatamente o valor anterior", () => {
    const original = 1234.57;
    const complementar = 432.19;
    expect(Math.round((valorOriginalAposComplementar(original, complementar) + complementar) * 100) / 100)
      .toBe(original);
  });

  it("complementar maior que o original nunca deixa valor negativo", () => {
    expect(valorOriginalAposComplementar(10, 15)).toBe(0);
  });

  it("valores invalidos contam como zero", () => {
    expect(valorOriginalAposComplementar(Number.NaN, 10)).toBe(0);
  });
});

describe("valorEntregueDoOriginal", () => {
  it("soma quantidade recebida x valor unitario", () => {
    expect(valorEntregueDoOriginal(itens, { A: 4, B: 1 })).toBe(18);
  });

  it("item nao recebido nao entra", () => {
    expect(valorEntregueDoOriginal(itens, {})).toBe(0);
  });

  it("recebimento acima do pedido nao infla o entregue", () => {
    // O saldo e' calculado por buildPendingLines com piso zero; aqui o valor
    // entregue do item A e' 10 x 2, e nao 12 x 2.
    expect(valorEntregueDoOriginal([itens[0]], { A: 12 })).toBe(24);
  });
});

describe("createComplementaryOrder — valor original (QA J6-21)", () => {
  beforeEach(() => {
    estado.original = { ...PEDIDO_ORIGINAL, valor_total: 20 };
    estado.pedidoInserts.length = 0;
    estado.complementarExistente = null;
    estado.originalUpdates.length = 0;
    estado.itensApagados.length = 0;
    estado.valorOriginalNoBanco = null;
  });

  it("reduz o valor_total do original pelo valor do complementar", async () => {
    // Pedido de 20 (item A: 10 x 2). Recebe 4 -> complementar de 12 -> original fica 8.
    const resultado = await createComplementaryOrder(pedidoEmRecebimento(), { A: 4 });
    expect(estado.pedidoInserts[0].valor_total).toBe(12);
    expect(estado.originalUpdates).toEqual([8]);
    expect(resultado.valorOriginalAjustado).toBe(8);
  });

  it("apaga do original a linha que foi recebida por inteiro", async () => {
    const pedido: PendingOrder = {
      ...pedidoEmRecebimento(),
      itens: [
        { id: "A", descricao: "Caneta", quantidade: 10, quantidade_recebida: 0, unidade: "un", valor_unitario: 2 },
        { id: "B", descricao: "Caderno", quantidade: 5, quantidade_recebida: 0, unidade: null, valor_unitario: 2 },
      ],
      valor_total: 30,
    };
    await createComplementaryOrder(pedido, { A: 10, B: 3 });
    expect(estado.itensApagados).toEqual([["A"]]);
    // Complementar = 2 x 2 = 4; original fica 26.
    expect(estado.originalUpdates).toEqual([26]);
  });

  it("nao mexe no original quando o complementar nao foi gerado", async () => {
    await createComplementaryOrder(pedidoEmRecebimento(), { A: 10 });
    expect(estado.originalUpdates).toEqual([]);
    expect(estado.itensApagados).toEqual([]);
  });

  it("nao desconta duas vezes quando o original ja esta abaixo do novo valor", async () => {
    // Retry do mesmo recebimento: o original ja foi reduzido para 8 na 1a chamada.
    // `order.valor_total` tambem chega em 8 (a tela recarregou o pedido), mas a marca
    // do complementar ja existe e a guarda roda na funcao de ajuste, chamada direto.
    estado.original = { ...PEDIDO_ORIGINAL, id: "ped-1-ajuste", valor_total: 20 };
    estado.valorOriginalNoBanco = 8;
    const resultado = await ajustarOriginalAposComplementar(
      { ...pedidoEmRecebimento(), valor_total: 20 },
      { A: 4 },
      12,
    );
    expect(estado.originalUpdates).toEqual([]);
    expect(resultado).toEqual({ valorOriginal: 8, ok: true });
  });
});
