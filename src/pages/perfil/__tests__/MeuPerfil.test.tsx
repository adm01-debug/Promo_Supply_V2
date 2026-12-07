import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MeuPerfil from "../MeuPerfil";

const USER_ID = "00000000-0000-4000-8000-000000000009";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  recarregar: vi.fn(),
  toastOk: vi.fn(),
  toastErro: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from } }));
vi.mock("@/features/auth", () => ({
  useAuth: () => ({
    user: { id: "00000000-0000-4000-8000-000000000009", email: "ana@x.com" },
    profile: { user_id: "00000000-0000-4000-8000-000000000009", full_name: "Ana Souza", department: "Compras", phone: null },
    role: "buyer",
    recarregarDadosDaConta: mocks.recarregar,
  }),
  roleLabels: { buyer: "Comprador" },
  roleColors: { buyer: "" },
}));
vi.mock("@/lib/feedbackToast", () => ({ toast: { success: mocks.toastOk, error: mocks.toastErro } }));

const escritas: Array<{ op: string; args: unknown[] }> = [];
let linhasAfetadas: unknown[] = [{ id: "p" }];

beforeEach(() => {
  vi.clearAllMocks();
  escritas.length = 0;
  linhasAfetadas = [{ id: "p" }];
  mocks.from.mockImplementation(() => {
    let op = "select";
    const b: Record<string, unknown> = {};
    for (const nome of ["select", "update", "eq", "maybeSingle"]) {
      b[nome] = (...args: unknown[]) => {
        if (nome === "update") op = "update";
        escritas.push({ op: nome, args });
        return b;
      };
    }
    b.then = (res: (v: unknown) => unknown) =>
      Promise.resolve(op === "update" ? { data: linhasAfetadas, error: null } : { data: { display_name: "Aninha" }, error: null }).then(res);
    return b;
  });
});
afterEach(cleanup);

const renderizar = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter><MeuPerfil /></MemoryRouter>
    </QueryClientProvider>,
  );

describe("Meu perfil", () => {
  it("carrega os dados do proprio usuario e grava so o proprio registro", async () => {
    renderizar();
    expect((screen.getByLabelText("Nome completo") as HTMLInputElement).value).toBe("Ana Souza");
    await waitFor(() => expect((screen.getByLabelText("Nome de exibição (opcional)") as HTMLInputElement).value).toBe("Aninha"));
    fireEvent.change(screen.getByLabelText("Telefone"), { target: { value: "(11) 91234-5678" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(mocks.toastOk).toHaveBeenCalledWith("Perfil atualizado."));
    expect(escritas.find((e) => e.op === "update")?.args).toEqual([
      { full_name: "Ana Souza", display_name: "Aninha", department: "Compras", phone: "(11) 91234-5678" },
    ]);
    expect(escritas.filter((e) => e.op === "eq").some((e) => e.args[0] === "user_id" && e.args[1] === USER_ID)).toBe(true);
    expect(mocks.recarregar).toHaveBeenCalled();
  });

  it("telefone invalido nao chega ao banco", async () => {
    renderizar();
    fireEvent.change(screen.getByLabelText("Telefone"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText(/Telefone deve ter/)).toBeTruthy();
    expect(escritas.some((e) => e.op === "update")).toBe(false);
    expect(mocks.recarregar).not.toHaveBeenCalled();
  });

  it("RLS barrando (0 linhas) mostra erro em vez de 'atualizado'", async () => {
    linhasAfetadas = [];
    renderizar();
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(mocks.toastErro).toHaveBeenCalledWith("Sem permissão para alterar este perfil."));
    expect(mocks.toastOk).not.toHaveBeenCalled();
  });
});
