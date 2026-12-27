import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WorkflowAdmin from "../WorkflowAdmin";

type Resposta = { data: unknown[] | null; error: { message: string } | null; count: number | null };

const mocks = vi.hoisted(() => ({
  instancias: null as Resposta | null,
  filtros: [] as Array<[string, unknown]>,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const resposta: Promise<Resposta> =
        table === "workflow_instances"
          ? mocks.instancias
            ? Promise.resolve(mocks.instancias)
            : new Promise<Resposta>(() => {})
          : Promise.resolve({ data: [], error: null, count: 0 });
      const builder = {
        select: () => builder,
        in: (coluna: string, valores: unknown) => {
          if (table === "workflow_instances") mocks.filtros.push([coluna, valores]);
          return builder;
        },
        order: () => builder,
        limit: () => builder,
        eq: () => builder,
        ilike: () => builder,
        not: () => builder,
        then: resposta.then.bind(resposta),
      };
      return builder;
    },
  },
}));

vi.mock("react-router-dom", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@/features/auth", () => ({ useAuth: () => ({ tenantId: "tenant-1" }) }));
vi.mock("@/lib/feedbackToast", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function abrirMonitoramento() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <WorkflowAdmin />
    </QueryClientProvider>,
  );
  fireEvent.mouseDown(screen.getByRole("tab", { name: /Monitoramento Realtime/i }));
}

const instancia = (over: Record<string, unknown>) => ({
  id: "i",
  status: "running",
  entity_type: "pedido",
  entity_id: "e",
  started_at: "2026-12-01T20:59:39.773Z",
  template_id: "t1",
  current_node_id: "n1",
  template: { name: "Aprovação de Pedido Padrão" },
  node: { label: "Aprovação - coordinator" },
  ...over,
});

beforeEach(() => {
  mocks.instancias = null;
  mocks.filtros = [];
});

afterEach(() => {
  cleanup();
});

describe("aba de monitoramento de workflows lê o banco", () => {
  it("mostra carregando enquanto a consulta não responde", async () => {
    abrirMonitoramento();
    await waitFor(() => {
      expect(screen.getAllByTestId("monitoramento-carregando").length).toBe(2);
    });
    expect(screen.queryByText("Nenhum workflow ativo no momento.")).toBeNull();
    expect(screen.queryByText("Aguardando dados de telemetria.")).toBeNull();
    expect(screen.queryByTestId("recorte-instancias")).toBeNull();
  });

  it("mostra o erro do banco em vez de lista vazia quando a RLS nega o SELECT", async () => {
    mocks.instancias = {
      data: null,
      error: { message: "permission denied for table workflow_instances" },
      count: null,
    };
    abrirMonitoramento();
    expect(await screen.findAllByText("Não foi possível carregar as instâncias")).toHaveLength(2);
    expect(
      screen.getAllByText("permission denied for table workflow_instances").length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText(/Nenhuma instância em aberto no grupo de tenants/)).toBeNull();
    expect(screen.queryByTestId("recorte-instancias")).toBeNull();
  });

  it("mostra vazio honesto quando a consulta volta com zero linhas", async () => {
    mocks.instancias = { data: [], error: null, count: 0 };
    abrirMonitoramento();
    expect(
      await screen.findByText("Nenhuma instância em aberto no grupo de tenants da sua conta."),
    ).toBeTruthy();
    expect(screen.getByText("Nenhuma instância em aberto — sem fila para medir.")).toBeTruthy();
    expect(screen.getByTestId("recorte-instancias").textContent).toBe(
      "Mostrando todas as 0 instâncias em aberto.",
    );
  });

  it("só pede instâncias em aberto ao banco, para o título não mentir", async () => {
    mocks.instancias = { data: [], error: null, count: 0 };
    abrirMonitoramento();
    await screen.findByText("Nenhuma instância em aberto no grupo de tenants da sua conta.");
    expect(mocks.filtros).toEqual([["status", ["running", "pending"]]]);
    expect(screen.getAllByText("Instâncias em Aberto").length).toBeGreaterThan(0);
    expect(screen.queryByText("Instâncias em Execução")).toBeNull();
  });

  it("agrupa a fila pelo nó atual, não pelo label, e mostra o workflow de cada etapa", async () => {
    mocks.instancias = {
      data: [
        instancia({ id: "i1", current_node_id: "n-a", template_id: "t-a", entity_type: "pedido" }),
        instancia({ id: "i2", current_node_id: "n-a", template_id: "t-a", entity_type: "cotacao" }),
        instancia({
          id: "i3",
          current_node_id: "n-b",
          template_id: "t-b",
          entity_type: "solicitacao",
          status: "pending",
          template: { name: "Aprovação de Cotação" },
          node: { label: "Aprovação - coordinator" },
        }),
      ],
      error: null,
      count: 3,
    };
    abrirMonitoramento();

    expect(await screen.findByText("pedido")).toBeTruthy();
    expect(screen.getByText("cotacao")).toBeTruthy();
    expect(screen.getByText("solicitacao")).toBeTruthy();
    // mesmo label em dois templates => duas etapas distintas, 2 e 1, nao uma de 3
    expect(screen.getAllByText("Aprovação - coordinator").length).toBe(5);
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.getByText("1")).toBeTruthy();
    expect(screen.queryByText("3")).toBeNull();
    expect(screen.getAllByText("Aprovação de Pedido Padrão").length).toBeGreaterThan(1);
    expect(screen.getAllByText("Aprovação de Cotação").length).toBeGreaterThan(1);
    expect(screen.getAllByText(/instância mais antiga desta etapa iniciada/).length).toBe(2);
    expect(screen.queryByText(/mais antiga parada/)).toBeNull();
    expect(screen.queryByTestId("recorte-fila")).toBeNull();
  });

  it("declara na tela o recorte quando há mais instâncias em aberto que o limite", async () => {
    mocks.instancias = {
      data: Array.from({ length: 100 }, (_, i) =>
        instancia({ id: `i${i}`, current_node_id: `n${i}`, template_id: `t${i}` }),
      ),
      error: null,
      count: 150,
    };
    abrirMonitoramento();
    expect((await screen.findByTestId("recorte-instancias")).textContent).toBe(
      "Mostrando as 100 mais antigas de 150 instâncias em aberto.",
    );
    expect(screen.getByTestId("recorte-fila").textContent).toContain(
      "Contagem feita sobre as 100 instâncias em aberto mais antigas de 150",
    );
  });
});

describe("abas de cadastro avisam que nada ali é executado", () => {
  const montar = () =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <WorkflowAdmin />
      </QueryClientProvider>,
    );

  it("a aba de templates diz que os modelos não são executados", () => {
    montar();
    expect(screen.getByText("Estes modelos ainda não são executados")).toBeTruthy();
    expect(screen.getByText(/aprovadores da faixa do valor/)).toBeTruthy();
    expect(screen.getByText(/Sem fluxo aberto, admin ou coordenador decide/)).toBeTruthy();
  });

  it("a aba de SoD diz que as regras não são cobradas", () => {
    montar();
    fireEvent.mouseDown(screen.getByRole("tab", { name: /Regras de SoD/i }));
    expect(screen.getByText("Estas regras não são cobradas pelo sistema")).toBeTruthy();
    expect(screen.getByText(/quem criou a solicitação não pode aprová-la/)).toBeTruthy();
    expect(screen.getByText(/esse bloqueio não existe/)).toBeTruthy();
  });
});
