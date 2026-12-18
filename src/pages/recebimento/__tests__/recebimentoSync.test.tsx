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
  /**
   * Erro de rede transitorio no UPDATE de um item: falha as N primeiras vezes e
   * depois passa. Reproduz o caso real desta tela, que auto-sincroniza no instante
   * em que a rede volta e pode pegar a queda no meio da fila.
   */
  falharItem: null as null | { id: string; vezes: number },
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
        // O compare-and-set virou IDEMPOTENTE e usa `.or(...)`: a linha casa com a
        // base OU com o valor alvo. Aqui o mock avalia a disjuncao do PostgREST
        // ("col.op.valor,col.op.valor"), senao o teste mediria a sintaxe e nao o
        // comportamento.
        const casaAlternativa = (alternativa: string): boolean => {
          const [, op, bruto] = alternativa.split(".");
          if (op === "is") return atual === null;
          return atual === Number(bruto);
        };
        const casa =
          filtroDe("quantidade_recebida").every(([tipo, , valor]) =>
            tipo === "or"
              ? String(valor)
                  .split(",")
                  .some((alternativa) => casaAlternativa(alternativa.trim()))
              : atual === valor,
          );
        const quantidade = Number(ctx.payload?.quantidade_recebida ?? 0);
        estado.itemUpdates.push({ quantidade, filtros: [...ctx.filtros] });
        if (estado.falharItem && estado.falharItem.id === id && estado.falharItem.vezes > 0) {
          estado.falharItem.vezes -= 1;
          return { data: null, error: { message: "Failed to fetch" } };
        }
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
      or: (expressao: string) => {
        // A coluna vem dentro da expressao; registro sob ela para o filtroDe achar.
        const coluna = expressao.split(".")[0];
        ctx.filtros.push(["or", coluna, expressao]);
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
  estado.falharItem = null;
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
    // J6-28: a entrada sincronizada sai da fila. Antes ela ficava para sempre no
    // localStorage (nada lia as sincronizadas) e a fila crescia a cada recebimento
    // ate estourar a cota do navegador.
    await waitFor(() =>
      expect(JSON.parse(localStorage.getItem(OFFLINE_STORAGE_KEY) || "[]")).toHaveLength(0),
    );
  });

  // REGRESSAO pega pela revisao adversarial: com o compare-and-set ligado a APENAS
  // a `quantidade_base`, o retry da fila deixou de ser idempotente.
  // `gravarItensRecebidos` reprocessa a entrada do PRIMEIRO item e com a base
  // original, entao o item que a propria entrada ja gravou nao casava mais, voltavam
  // 0 linhas e a funcao retornava ali -- o item que faltava nunca gravava, as
  // observacoes e o status do pedido nunca chegavam ao banco e a entrada ficava presa
  // em synced:false para sempre. Medido lado a lado: a main se recuperava sozinha.
  it("retry da fila drena a entrada quando so um item falhou na primeira tentativa", async () => {
    const entrada = entradaOffline();
    entrada.items.push({
      item_id: "it-2",
      quantidade_recebida: 50,
      observacao: "ok",
      quantidade_base: 0,
    });
    localStorage.setItem(OFFLINE_STORAGE_KEY, JSON.stringify([entrada]));
    estado.itens.set("it-1", 0);
    estado.itens.set("it-2", 0);
    estado.pedidoDetalhe = {
      status: "em_transito",
      observacoes: "OC enviada",
      pedido_itens: [
        { id: "it-1", quantidade: 100 },
        { id: "it-2", quantidade: 50 },
      ],
    };
    // A rede cai no 2o item na primeira passada e volta em seguida.
    estado.falharItem = { id: "it-2", vezes: 1 };

    renderTela();

    // it-1 grava na 1a tentativa; it-2 so na seguinte -- e e isso que travava antes,
    // porque it-1 ja nao casava com a base na reprocessagem.
    await waitFor(() => expect(estado.itens.get("it-2")).toBe(50), { timeout: 4000 });
    expect(estado.itens.get("it-1")).toBe(100);
    await waitFor(() => expect(estado.pedidoUpdates.length).toBeGreaterThan(0), { timeout: 4000 });
    expect(String(estado.pedidoUpdates[0].observacoes)).toContain("caixa amassada");
  });

  it("mantem a entrada na fila quando o pedido nao e encontrado", async () => {
    localStorage.setItem(OFFLINE_STORAGE_KEY, JSON.stringify([entradaOffline()]));
    estado.itens.set("it-1", 0);
    estado.pedidoDetalhe = null;

    renderTela();

    await waitFor(() => expect(estado.itemUpdates.length).toBeGreaterThan(0));
    // Pedido ausente (cancelado/excluido) e falha DEFINITIVA: insistir repetiria o
    // mesmo erro para sempre. A entrada continua guardada -- o que esta asserção
    // sempre cobrou -- mas agora marcada, com o motivo, e anunciada como erro em vez
    // de "tente sincronizar de novo".
    await waitFor(() => expect(toastMock.error).toHaveBeenCalled());
    expect(estado.pedidoUpdates).toHaveLength(0);
    const naFila = JSON.parse(localStorage.getItem(OFFLINE_STORAGE_KEY) || "[]")[0];
    expect(naFila.synced).toBe(false);
    expect(naFila.bloqueada?.motivo).toContain("nao encontrado para gravar");
  });

  // A fila precisa ter saida: antes, uma entrada que nao podia sincronizar ficava
  // para sempre recebendo "tente sincronizar de novo" a cada volta da rede, e nada
  // no arquivo removia entradas do localStorage.
  describe("fila travada tem saida", () => {
    const travada = (): ReceivingEntry => ({
      ...entradaOffline(),
      bloqueada: { motivo: "Item it-1: a quantidade recebida mudou no banco desde a abertura do pedido", em: "2026-12-01T11:00:00.000Z" },
    });

    it("nao tenta sincronizar de novo a entrada travada", async () => {
      localStorage.setItem(OFFLINE_STORAGE_KEY, JSON.stringify([travada()]));
      estado.itens.set("it-1", 0);

      renderTela();

      await waitFor(() => expect(screen.getByText(/nao podem mais sincronizar/i)).toBeInTheDocument());
      expect(estado.itemUpdates).toHaveLength(0);
      expect(estado.pedidoUpdates).toHaveLength(0);
      expect(toastMock.warning).not.toHaveBeenCalled();
    });

    it("mostra o motivo e deixa o conferente descartar", async () => {
      localStorage.setItem(OFFLINE_STORAGE_KEY, JSON.stringify([travada()]));
      estado.itens.set("it-1", 0);

      renderTela();

      await waitFor(() => expect(screen.getByText(/mudou no banco desde a abertura/i)).toBeInTheDocument());
      expect(screen.getByText("Pedido PO-0777")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: /Descartar/i }));

      await waitFor(() =>
        expect(JSON.parse(localStorage.getItem(OFFLINE_STORAGE_KEY) || "[]")).toHaveLength(0),
      );
      expect(toastMock.info).toHaveBeenCalled();
    });
  });
});
