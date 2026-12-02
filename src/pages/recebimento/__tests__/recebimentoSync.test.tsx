import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import RecebimentoOffline from "@/pages/recebimento/RecebimentoOffline";
import { OFFLINE_STORAGE_KEY, type ReceivingEntry } from "../recebimentoHelpers";

/**
 * J6-19 (dois conferentes se sobrescrevem) e J6-16 (o sync offline perde as
 * observacoes e o status). O mock guarda o estado de `pedido_itens` e aplica os
 * filtros do UPDATE, como o banco: sem o compare-and-set a gravacao absoluta passa
 * por cima da contagem do outro recebedor.
 */
const estado = vi.hoisted(() => ({
  /** Quantidade recebida que esta HOJE no banco, por item. */
  itens: new Map<string, number | null>(),
  itemUpdates: [] as Array<{ quantidade: number; filtros: Array<[string, string, unknown]> }>,
  pedidoUpdates: [] as Array<Record<string, unknown>>,
  listaPedidos: [] as Array<Record<string, unknown>>,
  /** Resposta da busca de um pedido so (o sync usa quando `orders` esta vazio). */
  pedidoDetalhe: null as Record<string, unknown> | null,
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    const ctx = {
      acao: null as "select" | "update" | null,
      payload: null as Record<string, unknown> | null,
      filtros: [] as Array<[string, string, unknown]>,
    };

    const filtroDe = (coluna: string) => ctx.filtros.filter(([, c]) => c === coluna);

    const resolver = async () => {
      if (table === "pedido_itens" && ctx.acao === "update") {
        const id = filtroDe("id")[0]?.[2] as string;
        const atual = estado.itens.get(id) ?? null;
        const casa = filtroDe("quantidade_recebida").every(([, , valor]) => atual === valor);
        const quantidade = Number(ctx.payload?.quantidade_recebida ?? 0);
        estado.itemUpdates.push({ quantidade, filtros: [...ctx.filtros] });
        if (!casa) return { data: [], error: null };
        estado.itens.set(id, quantidade);
        return { data: [{ id }], error: null };
      }
      if (table === "pedidos" && ctx.acao === "update") {
        estado.pedidoUpdates.push({ ...(ctx.payload || {}) });
        return { data: null, error: null };
      }
      if (table === "pedidos" && filtroDe("id").length > 0) {
        return { data: estado.pedidoDetalhe, error: null };
      }
      return { data: estado.listaPedidos, error: null };
    };

    const api: Record<string, unknown> = {};
    Object.assign(api, {
      select: () => api,
      update: (payload: Record<string, unknown>) => {
        ctx.acao = "update";
        ctx.payload = payload;
        return api;
      },
      eq: (coluna: string, valor: unknown) => {
        ctx.filtros.push(["eq", coluna, valor]);
        return api;
      },
      is: (coluna: string, valor: unknown) => {
        ctx.filtros.push(["is", coluna, valor]);
        return api;
      },
      in: () => api,
      limit: () => api,
      order: () => resolver(),
      single: () => resolver(),
      maybeSingle: () => resolver(),
      then: (ok: (v: unknown) => unknown, falha: (e: unknown) => unknown) =>
        resolver().then(ok, falha),
    });
    return api;
  };

  return { supabase: { from, rpc: () => Promise.resolve({ data: null, error: null }) } };
});

const toastMock = vi.hoisted(() => ({
  success: vi.fn(),
  info: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
}));

vi.mock("@/lib/feedbackToast", () => ({ toast: toastMock }));
vi.mock("@/features/auth", () => ({ useAuth: () => ({ user: { id: "u-1" } }) }));

/** Formulario minimo: conferir uma quantidade e salvar. */
vi.mock("../ReceivingFormView", () => ({
  ReceivingFormView: ({
    order,
    onSetReceivedQty,
    onSave,
  }: {
    order: { itens: Array<{ id: string }> };
    onSetReceivedQty: (q: Record<string, number>) => void;
    onSave: () => void;
  }) => (
    <div>
      <button type="button" onClick={() => onSetReceivedQty({ [order.itens[0].id]: 50 })}>
        conferir 50
      </button>
      <button type="button" onClick={() => onSave()}>
        registrar
      </button>
    </div>
  ),
}));

const PEDIDO_LISTA = {
  id: "ped-1",
  numero: "PO-0777",
  valor_total: 1000,
  status: "em_transito",
  observacoes: "OC enviada ao fornecedor",
  data_previsao: "2026-02-10",
  fornecedor: { razao_social: "Fornecedor Alfa" },
  pedido_itens: [
    {
      id: "it-1",
      descricao: "Caneta",
      quantidade: 100,
      quantidade_recebida: 0,
      unidade: "un",
      valor_unitario: 10,
      pim_product_id: null,
      pim_variant_id: null,
      codigo_fornecedor: null,
      ncm: null,
      ipi_rate: null,
    },
  ],
};

const entradaOffline = (): ReceivingEntry => ({
  pedido_id: "ped-1",
  pedido_numero: "PO-0777",
  items: [
    { item_id: "it-1", quantidade_recebida: 100, observacao: "caixa amassada", quantidade_base: 0 },
  ],
  observacao_geral: "entrega fora do horario",
  timestamp: "2026-12-01T10:00:00.000Z",
  synced: false,
});

const renderTela = () =>
  render(
    <MemoryRouter>
      <RecebimentoOffline />
    </MemoryRouter>,
  );

beforeEach(() => {
  localStorage.clear();
  estado.itens.clear();
  estado.itemUpdates.length = 0;
  estado.pedidoUpdates.length = 0;
  estado.listaPedidos = [];
  estado.pedidoDetalhe = null;
  toastMock.success.mockClear();
  toastMock.info.mockClear();
  toastMock.warning.mockClear();
  toastMock.error.mockClear();
});

describe("J6-19 - dois conferentes no mesmo pedido", () => {
  it("nao apaga a quantidade que o outro recebedor acabou de gravar", async () => {
    // A tela abriu com 0 recebido; B gravou 30 antes de A clicar em registrar.
    estado.listaPedidos = [PEDIDO_LISTA];
    estado.itens.set("it-1", 30);

    renderTela();
    fireEvent.click(await screen.findByRole("button", { name: "Selecionar pedido PO-0777" }));
    fireEvent.click(screen.getByRole("button", { name: "conferir 50" }));
    fireEvent.click(screen.getByRole("button", { name: "registrar" }));

    await waitFor(() => expect(toastMock.warning).toHaveBeenCalled());
    expect(estado.itens.get("it-1")).toBe(30);
    expect(toastMock.success).not.toHaveBeenCalled();
    expect(String(toastMock.warning.mock.calls[0][0])).toContain("mudou no banco");
    // A conferencia de A nao se perde: volta para a fila offline.
    expect(JSON.parse(localStorage.getItem(OFFLINE_STORAGE_KEY) || "[]")).toHaveLength(1);
  });

  it("grava quando a quantidade no banco e a mesma que a tela abriu", async () => {
    estado.listaPedidos = [PEDIDO_LISTA];
    estado.itens.set("it-1", 0);
    estado.pedidoDetalhe = PEDIDO_LISTA;

    renderTela();
    fireEvent.click(await screen.findByRole("button", { name: "Selecionar pedido PO-0777" }));
    fireEvent.click(screen.getByRole("button", { name: "conferir 50" }));
    fireEvent.click(screen.getByRole("button", { name: "registrar" }));

    await waitFor(() => expect(estado.itens.get("it-1")).toBe(50));
  });
});

describe("J6-16 - sync offline do recebimento", () => {
  it("grava observacoes e status mesmo quando o pedido ainda nao esta em memoria", async () => {
    // `orders` nasce vazio (fetchOrders e assincrono): o sync tem de buscar o pedido.
    localStorage.setItem(OFFLINE_STORAGE_KEY, JSON.stringify([entradaOffline()]));
    estado.itens.set("it-1", 0);
    estado.pedidoDetalhe = {
      status: "em_transito",
      observacoes: "OC enviada",
      pedido_itens: [{ id: "it-1", quantidade: 100 }],
    };

    renderTela();

    await waitFor(() => expect(estado.pedidoUpdates.length).toBeGreaterThan(0));
    const gravado = estado.pedidoUpdates[0];
    expect(gravado.status).toBe("entregue");
    expect(String(gravado.observacoes)).toContain("caixa amassada");
    expect(String(gravado.observacoes)).toContain("entrega fora do horario");
    await waitFor(() =>
      expect(JSON.parse(localStorage.getItem(OFFLINE_STORAGE_KEY) || "[]")[0].synced).toBe(true),
    );
  });

  it("mantem a entrada na fila quando o pedido nao e encontrado", async () => {
    localStorage.setItem(OFFLINE_STORAGE_KEY, JSON.stringify([entradaOffline()]));
    estado.itens.set("it-1", 0);
    estado.pedidoDetalhe = null;

    renderTela();

    await waitFor(() => expect(estado.itemUpdates.length).toBeGreaterThan(0));
    await waitFor(() => expect(toastMock.warning).toHaveBeenCalled());
    expect(estado.pedidoUpdates).toHaveLength(0);
    expect(JSON.parse(localStorage.getItem(OFFLINE_STORAGE_KEY) || "[]")[0].synced).toBe(false);
  });
});
