import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WorkflowAdmin from "../WorkflowAdmin";

type Resposta = { data: unknown[] | null; error: { message: string } | null; count: number | null };

const mocks = vi.hoisted(() => ({
  updates: [] as Array<{ table: string; valores: unknown; filtros: Array<[string, unknown]> }>,
  logs: [] as unknown[],
  respostaUpdate: { data: [{ id: "i1" }], error: null, count: null } as unknown,
  toast: { success: vi.fn(), error: vi.fn() },
}));

const instancia = {
  id: "i1",
  status: "running",
  entity_type: "pedido",
  entity_id: "e1",
  started_at: "2026-12-01T20:59:39.773Z",
  template_id: "t1",
  current_node_id: "n1",
  tenant_id: "tenant-1",
  template: { name: "Aprovação de Pedido Padrão" },
  node: { label: "Aprovação - coordinator" },
};

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      let ehUpdate = false;
      const filtros: Array<[string, unknown]> = [];
      let valores: unknown;
      const builder: Record<string, unknown> = {
        select: () => builder,
        update: (v: unknown) => {
          ehUpdate = true;
          valores = v;
          return builder;
        },
        insert: (v: unknown) => {
          if (table === "workflow_logs") mocks.logs.push(v);
          return Promise.resolve({ data: null, error: null });
        },
        in: (c: string, v: unknown) => (filtros.push([c, v]), builder),
        eq: (c: string, v: unknown) => (filtros.push([c, v]), builder),
        order: () => builder,
        limit: () => builder,
        ilike: () => builder,
        not: () => builder,
        then: (res: (r: Resposta) => unknown, rej?: (e: unknown) => unknown) => {
          if (ehUpdate) {
            mocks.updates.push({ table, valores, filtros });
            return Promise.resolve(mocks.respostaUpdate as Resposta).then(res, rej);
          }
          const r: Resposta =
            table === "workflow_instances"
              ? { data: [instancia], error: null, count: 1 }
              : { data: [], error: null, count: 0 };
          return Promise.resolve(r).then(res, rej);
        },
      };
      return builder;
    },
  },
}));

vi.mock("react-router-dom", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@/features/auth", () => ({ useAuth: () => ({ tenantId: "tenant-1" }) }));
vi.mock("@/lib/feedbackToast", () => ({ toast: mocks.toast }));

function abrirMonitoramento() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <WorkflowAdmin />
    </QueryClientProvider>,
  );
  fireEvent.mouseDown(screen.getByRole("tab", { name: /Monitoramento Realtime/i }));
}

beforeEach(() => {
  mocks.updates = [];
  mocks.logs = [];
  mocks.respostaUpdate = { data: [{ id: "i1" }], error: null, count: null };
  mocks.toast.success.mockClear();
  mocks.toast.error.mockClear();
});

afterEach(() => cleanup());

describe("cancelar instância na aba de monitoramento", () => {
  it("não grava nada enquanto o usuário não confirma", async () => {
    abrirMonitoramento();
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    expect(await screen.findByText("Cancelar esta instância?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(mocks.updates).toHaveLength(0);
  });

  it("confirmado: grava status cancelled só em instância ainda aberta e registra o log", async () => {
    abrirMonitoramento();
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar instância" }));
    await waitFor(() => expect(mocks.toast.success).toHaveBeenCalledWith("Instância cancelada."));
    expect(mocks.updates).toHaveLength(1);
    expect(mocks.updates[0].table).toBe("workflow_instances");
    expect(mocks.updates[0].valores).toEqual({ status: "cancelled" });
    expect(mocks.updates[0].filtros).toContainEqual(["id", "i1"]);
    expect(mocks.updates[0].filtros).toContainEqual(["status", ["running", "pending"]]);
    await waitFor(() => expect(mocks.logs).toHaveLength(1));
    expect(mocks.logs[0]).toMatchObject({ instance_id: "i1", tenant_id: "tenant-1", event_type: "cancelled" });
  });

  it("zero linhas afetadas (já fechada ou sem permissão): avisa e não registra log", async () => {
    mocks.respostaUpdate = { data: [], error: null, count: null };
    abrirMonitoramento();
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar instância" }));
    await waitFor(() => expect(mocks.toast.error).toHaveBeenCalled());
    expect(mocks.toast.success).not.toHaveBeenCalled();
    expect(mocks.logs).toHaveLength(0);
  });

  it("erro do banco aparece no toast", async () => {
    mocks.respostaUpdate = { data: null, error: { message: "permission denied" }, count: null };
    abrirMonitoramento();
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar instância" }));
    await waitFor(() => expect(mocks.toast.error).toHaveBeenCalledWith("permission denied"));
  });
});
