import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Tela somente leitura de public.scim_provisioning_log: a consulta tem de ser
// limitada a empresa e aplicar data/operacao/status no banco, e nao pode mostrar
// registro inventado quando a tabela vem vazia.

const { chamadas, estado } = vi.hoisted(() => ({
  chamadas: [] as Array<[string, ...unknown[]]>,
  estado: { linhas: [] as unknown[], erro: null as { message: string } | null, admin: true },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      chamadas.push(["from", tabela]);
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "gte", "lte", "order", "limit"]) {
        q[m] = (...args: unknown[]) => {
          chamadas.push([m, ...args]);
          return q;
        };
      }
      q.then = (resolve: (v: unknown) => unknown) =>
        Promise.resolve({ data: estado.erro ? null : estado.linhas, error: estado.erro }).then(resolve);
      return q;
    },
  },
}));

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ tenantId: "t-1", isAdmin: estado.admin }),
}));

import ScimProvisioningLog from "@/pages/admin/ScimProvisioningLog";

const renderizar = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ScimProvisioningLog />
    </QueryClientProvider>,
  );
};

const L = (p: Record<string, unknown>) => ({
  id: crypto.randomUUID(),
  operation: "create",
  target_email: "ana@empresa.com",
  status: "success",
  error_message: null,
  payload: null,
  created_at: "2026-12-07T15:00:00.000Z",
  ...p,
});

describe("ScimProvisioningLog", () => {
  beforeEach(() => {
    chamadas.length = 0;
    estado.linhas = [];
    estado.erro = null;
    estado.admin = true;
  });

  it("lista as linhas reais com operacao, e-mail, status e erro", async () => {
    estado.linhas = [
      L({ operation: "delete", target_email: "bob@empresa.com" }),
      L({ operation: "create", status: "error", target_email: "cia@empresa.com", error_message: "User already registered" }),
    ];
    renderizar();
    expect(await screen.findByText("bob@empresa.com")).toBeTruthy();
    expect(screen.getByText("Exclusão de usuário")).toBeTruthy();
    expect(screen.getByText("User already registered")).toBeTruthy();
    expect(screen.getByText(/2 registro\(s\): 1 com sucesso, 1 com erro/)).toBeTruthy();
    expect(chamadas).toContainEqual(["from", "scim_provisioning_log"]);
    expect(chamadas).toContainEqual(["eq", "tenant_id", "t-1"]);
  });

  it("tabela vazia mostra estado vazio honesto, sem linha inventada", async () => {
    renderizar();
    expect(await screen.findByText("Nenhum provisionamento registrado até agora.")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("erro de leitura aparece como alerta, nao como lista vazia", async () => {
    estado.erro = { message: "permission denied for table scim_provisioning_log" };
    renderizar();
    expect(await screen.findByText("Histórico indisponível")).toBeTruthy();
    expect(screen.getByText("permission denied for table scim_provisioning_log")).toBeTruthy();
  });

  it("filtro de data vai para o banco e 'limpar' volta ao padrao", async () => {
    renderizar();
    await screen.findByText("Nenhum provisionamento registrado até agora.");
    fireEvent.change(screen.getByLabelText("De"), { target: { value: "2026-12-01" } });
    await waitFor(() => expect(chamadas.some((c) => c[0] === "gte" && c[1] === "created_at")).toBe(true));
    expect(await screen.findByText("Nenhum registro bate com os filtros.")).toBeTruthy();
    fireEvent.click(screen.getByText("Limpar filtros"));
    expect(await screen.findByText("Nenhum provisionamento registrado até agora.")).toBeTruthy();
  });

  it("periodo invertido avisa e nao consulta", async () => {
    renderizar();
    await screen.findByText("Nenhum provisionamento registrado até agora.");
    chamadas.length = 0;
    fireEvent.change(screen.getByLabelText("Até"), { target: { value: "2026-12-01" } });
    fireEvent.change(screen.getByLabelText("De"), { target: { value: "2026-12-05" } });
    expect(await screen.findByText("Período inválido")).toBeTruthy();
    // com "de" preenchido so existiria consulta com .gte; invertido nao consulta
    expect(chamadas.filter((c) => c[0] === "gte")).toHaveLength(0);
  });

  it("quem nao e admin ve acesso restrito e nada e consultado", () => {
    estado.admin = false;
    renderizar();
    expect(screen.getByText("Acesso Restrito")).toBeTruthy();
    expect(chamadas).toHaveLength(0);
  });
});
