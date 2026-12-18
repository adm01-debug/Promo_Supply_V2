import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WorkflowAdmin from "../WorkflowAdmin";

type Linhas = unknown[];

const mocks = vi.hoisted(() => ({
  nos: [] as Linhas,
  arestas: [] as Linhas,
  inserts: [] as Array<{ table: string; valores: unknown }>,
  deletes: [] as Array<{ table: string; id: unknown }>,
  templateUpdates: [] as unknown[],
  toast: { success: vi.fn(), error: vi.fn() },
}));

const template = {
  id: "t1",
  name: "Fluxo Inativo",
  description: "",
  trigger_type: "pedido_criado",
  is_active: false,
  version: 1,
  config: {},
  tenant_id: "tenant-1",
  created_at: "2026-12-01T00:00:00Z",
};

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      let op: "select" | "delete" | "update" = "select";
      let idFiltro: unknown;
      const builder: Record<string, unknown> = {
        select: () => builder,
        update: (v: unknown) => {
          op = "update";
          if (table === "workflow_templates") mocks.templateUpdates.push(v);
          return builder;
        },
        delete: () => {
          op = "delete";
          return builder;
        },
        insert: (v: unknown) => {
          mocks.inserts.push({ table, valores: v });
          return Promise.resolve({ data: null, error: null });
        },
        eq: (c: string, v: unknown) => {
          if (c === "id") idFiltro = v;
          return builder;
        },
        in: () => builder,
        order: () => builder,
        limit: () => builder,
        ilike: () => builder,
        not: () => builder,
        then: (res: (r: unknown) => unknown, rej?: (e: unknown) => unknown) => {
          if (op === "delete") mocks.deletes.push({ table, id: idFiltro });
          let data: Linhas = [];
          if (table === "workflow_templates") data = [template];
          if (table === "workflow_nodes") data = mocks.nos;
          if (table === "workflow_edges") data = mocks.arestas;
          return Promise.resolve({ data, error: null, count: data.length }).then(res, rej);
        },
      };
      return builder;
    },
  },
}));

vi.mock("react-router-dom", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@/features/auth", () => ({ useAuth: () => ({ tenantId: "tenant-1" }) }));
vi.mock("@/lib/feedbackToast", () => ({ toast: mocks.toast }));

function renderizar() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <WorkflowAdmin />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  // jsdom nao implementa estes metodos que o Select do Radix usa ao abrir.
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
  mocks.nos = [];
  mocks.arestas = [];
  mocks.inserts = [];
  mocks.deletes = [];
  mocks.templateUpdates = [];
  mocks.toast.success.mockClear();
  mocks.toast.error.mockClear();
});

afterEach(() => cleanup());

describe("editor de etapas do template", () => {
  it("template sem etapas: avisa que não pode ativar e adiciona o Início com tenant do template", async () => {
    renderizar();
    fireEvent.click(await screen.findByRole("button", { name: "Etapas" }));
    expect(await screen.findByTestId("etapas-problemas")).toBeTruthy();
    expect(screen.getByText(/Falta a etapa de Início/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Nova etapa"), { target: { value: "Inicio" } });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar" }));
    await waitFor(() => expect(mocks.inserts).toHaveLength(1));
    expect(mocks.inserts[0]).toMatchObject({
      table: "workflow_nodes",
      valores: { template_id: "t1", tenant_id: "tenant-1", label: "Inicio", position_y: 0 },
    });
  });

  it("lista etapas e conexões do banco e remove uma etapa pelo id", async () => {
    mocks.nos = [
      { id: "n1", label: "Inicio", type: "start", position_y: 0 },
      { id: "n2", label: "Fim", type: "end", position_y: 120 },
    ];
    mocks.arestas = [{ id: "a1", source_node_id: "n1", target_node_id: "n2", condition_expression: null }];
    renderizar();
    fireEvent.click(await screen.findByRole("button", { name: "Etapas" }));
    expect(await screen.findByText("Inicio → Fim")).toBeTruthy();
    expect(screen.queryByTestId("etapas-problemas")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Remover etapa Fim" }));
    await waitFor(() => expect(mocks.deletes).toContainEqual({ table: "workflow_nodes", id: "n2" }));
  });
});

describe("ativar template exige grafo válido", () => {
  it("recusa ativar template inativo sem nó de início e não grava", async () => {
    renderizar();
    fireEvent.click(await screen.findByRole("button", { name: "Configurar" }));
    fireEvent.pointerDown(await screen.findByRole("combobox", { name: "Status" }), { button: 0, ctrlKey: false, pointerType: "mouse" });
    fireEvent.click(await screen.findByRole("option", { name: "Ativo" }));
    fireEvent.click(await screen.findByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(mocks.toast.error).toHaveBeenCalledWith(expect.stringContaining("Falta a etapa de Início")),
    );
    expect(mocks.templateUpdates).toHaveLength(0);
  });

  it("ativa quando o grafo tem Início com saída e Fim", async () => {
    mocks.nos = [
      { id: "n1", type: "start" },
      { id: "n2", type: "end" },
    ];
    mocks.arestas = [{ source_node_id: "n1", target_node_id: "n2" }];
    renderizar();
    fireEvent.click(await screen.findByRole("button", { name: "Configurar" }));
    fireEvent.pointerDown(await screen.findByRole("combobox", { name: "Status" }), { button: 0, ctrlKey: false, pointerType: "mouse" });
    fireEvent.click(await screen.findByRole("option", { name: "Ativo" }));
    fireEvent.click(await screen.findByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(mocks.templateUpdates).toHaveLength(1));
    expect(mocks.templateUpdates[0]).toMatchObject({ is_active: true });
  });
});
