import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRelatorioNegociacoes } from "../useRelatorioNegociacoes";

const mocks = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: mocks }));

// O hook le organizationId so' para compor a queryKey (cache por tenant); o
// teste nao monta AuthProvider, entao o valor vem do mock.
const auth = vi.hoisted(() => ({ organizationId: "org-teste" }));
vi.mock("@/features/auth", () => ({ useAuth: () => auth }));

type Response = { data: unknown[]; error: null };
type Query = {
  select: (columns: string) => Query; gte: () => Query; order: () => Query;
  then: Promise<Response>["then"];
};

const clients: QueryClient[] = [];
const profiles: Array<Record<string, unknown>> = [];
const cotacoesCustom: Array<Record<string, unknown>> = [];
const selects = new Map<string, string>();

function cotacao(id: string, valorTotal: number, desconto: number, createdAt: string) {
  return { id, numero: id, solicitacao_id: null, fornecedor_id: null, valor_total: valorTotal, valor_unitario: 10, desconto_percentual: desconto, status: "aprovada", selecionada: false, avaliador_id: "buyer", created_at: createdAt, prazo_entrega: 1, score_total: 0 };
}

function fixture() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  clients.push(client);
  return renderHook(() => useRelatorioNegociacoes("6m"), {
    wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
}

beforeEach(() => {
  vi.clearAllMocks(); selects.clear(); profiles.splice(0); cotacoesCustom.splice(0); auth.organizationId = "org-teste";
  vi.stubGlobal("fetch", vi.fn(() => { throw new Error("Rede bloqueada no teste"); }));
  vi.stubGlobal("WebSocket", vi.fn(() => { throw new Error("WebSocket bloqueado no teste"); }));
  mocks.from.mockImplementation((table: string) => {
    const rows: Array<Record<string, unknown>> = table === "profiles" ? profiles : table === "cotacoes"
      ? (cotacoesCustom.length ? cotacoesCustom : [80, 100].map((score, index) => ({ id: `cotacao-${index}`, numero: `C${index}`, solicitacao_id: null, fornecedor_id: null, valor_total: 100, valor_unitario: 100, desconto_percentual: 10, status: "aprovada", selecionada: true, avaliador_id: "buyer", created_at: "2026-11-01", prazo_entrega: 1, score_total: score })))
      : [];
    let selected = rows;
    const builder: Query = {
      select: (columns) => {
        selects.set(table, columns);
        selected = rows.map((row) => Object.fromEntries(columns.split(",").map((column) => [column.trim(), row[column.trim()]])));
        return builder;
      },
      gte: () => builder, order: () => builder,
      then: (resolve, reject) => Promise.resolve({ data: selected, error: null }).then(resolve, reject),
    };
    return builder;
  });
});

afterEach(() => { cleanup(); for (const client of clients.splice(0)) client.clear(); vi.unstubAllGlobals(); });

describe("contratos do relatorio de negociacoes", () => {
  it("consulta somente colunas existentes de profiles e inclui score_total na media", async () => {
    profiles.push({ id: "buyer", full_name: "Ana Souza", email: "ana@example.invalid" });
    const { result } = fixture();
    await waitFor(() => expect(result.current.data?.comparativoCompradores[0]).toMatchObject({ nome: "Ana Souza", avatar: "AS", melhorPreco: 90, cotacoes: 2 }));
    expect(selects.get("profiles")).toBe("id, full_name, email");
    expect(selects.get("cotacoes")?.split(",").map((column) => column.trim())).toContain("score_total");
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("usa email quando full_name e nulo e Usuario quando perfil nao existe", async () => {
    profiles.push({ id: "buyer", full_name: null, email: "comprador@example.invalid" });
    const first = fixture();
    await waitFor(() => expect(first.result.current.data?.comparativoCompradores[0].nome).toBe("comprador@example.invalid"));
    first.unmount();
    profiles.splice(0);
    const second = fixture();
    await waitFor(() => expect(second.result.current.data?.comparativoCompradores[0]).toMatchObject({ nome: "Usuário", avatar: "U", melhorPreco: 90 }));
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

      // Sem organizationId na queryKey o react-query devolveria o resultado da
      // organizacao anterior ate' o staleTime vencer: cache cruzado entre tenants.
      it("refaz a consulta quando a organizacao muda", async () => {
        profiles.push({ id: "buyer", full_name: "Ana Souza", email: "ana@example.invalid" });
        const { result, rerender } = fixture();
        await waitFor(() => expect(result.current.data).not.toBeNull());
        const chamadasAntes = mocks.from.mock.calls.length;

        auth.organizationId = "org-outra";
        rerender();

        await waitFor(() => expect(mocks.from.mock.calls.length).toBeGreaterThan(chamadasAntes));
      });
  // A conta antiga (valor_total - valor_unitario * desconto/100) devolvia 90 por
  // cotacao sobre um volume de 100, ou seja ~100% de "economia": rotulava o volume
  // comprado como economia. Economia e o desconto aplicado sobre o valor_total.
  it("economia e o desconto sobre o valor_total, nao sobre o preco unitario", async () => {
    profiles.push({ id: "buyer", full_name: "Ana Souza", email: "ana@example.invalid" });
    const { result } = fixture();
    await waitFor(() => expect(result.current.data?.historicoMensal).toHaveLength(1));
    expect(result.current.data?.historicoMensal[0]).toMatchObject({ economia: 20, volume: 200, percentual: 10, cotacoes: 2 });
    expect(result.current.data?.comparativoCompradores[0]).toMatchObject({ economia: 20, percentual: 10 });
  });

  // `tendencia` era "up" fixo: toda linha de comprador desenhava seta verde de alta.
  it("tendencia do comprador compara os dois ultimos meses com dado", async () => {
    profiles.push({ id: "buyer", full_name: "Ana Souza", email: "ana@example.invalid" });
    cotacoesCustom.push(cotacao("c-out", 1000, 10, "2026-10-05"), cotacao("c-nov", 1000, 5, "2026-11-05"));
    const queda = fixture();
    await waitFor(() => expect(queda.result.current.data?.comparativoCompradores[0]?.tendencia).toBe("down"));
    queda.unmount();

    cotacoesCustom.splice(0);
    cotacoesCustom.push(cotacao("c-out2", 1000, 5, "2026-10-05"), cotacao("c-nov2", 1000, 10, "2026-11-05"));
    const alta = fixture();
    await waitFor(() => expect(alta.result.current.data?.comparativoCompradores[0]?.tendencia).toBe("up"));
    alta.unmount();

    // Um unico mes nao permite comparar: fica "flat" e a tela nao desenha seta.
    cotacoesCustom.splice(0);
    cotacoesCustom.push(cotacao("c-so", 1000, 7, "2026-11-05"));
    const unico = fixture();
    await waitFor(() => expect(unico.result.current.data?.comparativoCompradores[0]?.tendencia).toBe("flat"));
  });
});
