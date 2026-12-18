import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Usuarios from "../Usuarios";

const ADMIN_ID = "00000000-0000-4000-8000-000000000001";
const ANA_ID = "00000000-0000-4000-8000-000000000002";
const BETO_ID = "00000000-0000-4000-8000-000000000003";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  invoke: vi.fn(),
  toastOk: vi.fn(),
  toastErro: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: mocks.from, functions: { invoke: mocks.invoke } },
}));
vi.mock("@/features/auth", () => ({
  useAuth: () => ({ user: { id: "00000000-0000-4000-8000-000000000001" } }),
  roleLabels: { admin: "Administrador", coordinator: "Coordenador", buyer: "Comprador", finance: "Financeiro", viewer: "Visualizador", supplier: "Fornecedor" },
}));
vi.mock("@/lib/feedbackToast", () => ({ toast: { success: mocks.toastOk, error: mocks.toastErro } }));

const perfis = [
  { user_id: ADMIN_ID, full_name: "Admin Geral", display_name: null, email: "admin@x.com", department: "TI", phone: null, created_at: "2026-12-01T00:00:00Z" },
  { user_id: ANA_ID, full_name: "Ana Souza", display_name: "Aninha", email: "ana@x.com", department: "Compras", phone: null, created_at: "2026-12-02T00:00:00Z" },
  { user_id: BETO_ID, full_name: "Beto Lima", display_name: null, email: "beto@x.com", department: null, phone: null, created_at: "2026-12-03T00:00:00Z" },
];
const papeis = [
  { id: "r1", user_id: ADMIN_ID, role: "admin" },
  { id: "r2", user_id: ANA_ID, role: "viewer" },
];

const escritas: Array<{ tabela: string; op: string; args: unknown[] }> = [];

/** Cada `from(tabela)` devolve um builder encadeavel; leituras e escritas tem resultado por tabela. */
function instalarBanco(opts: { erroPerfis?: boolean } = {}) {
  escritas.length = 0;
  mocks.from.mockImplementation((tabela: string) => {
    let op = "select";
    const b: Record<string, unknown> = {};
    for (const nome of ["select", "insert", "update", "delete", "eq", "in", "order", "limit"]) {
      b[nome] = (...args: unknown[]) => {
        if (["insert", "update", "delete"].includes(nome)) op = nome;
        escritas.push({ tabela, op: nome, args });
        return b;
      };
    }
    b.then = (res: (v: unknown) => unknown) => {
      let r: { data: unknown; error: unknown };
      if (op !== "select") r = { data: [{ id: "ok" }], error: null };
      else if (tabela === "profiles") r = opts.erroPerfis ? { data: null, error: { message: "rls" } } : { data: perfis, error: null };
      else r = { data: papeis, error: null };
      return Promise.resolve(r).then(res);
    };
    return b;
  });
  mocks.invoke.mockImplementation((_nome: string, { body }: { body: { acao: string } }) =>
    Promise.resolve(
      body.acao === "status"
        ? {
            data: {
              usuarios: [
                { user_id: ADMIN_ID, ativo: true, ultimo_login: "2026-12-06T10:00:00Z" },
                { user_id: ANA_ID, ativo: true, ultimo_login: null },
                { user_id: BETO_ID, ativo: false, ultimo_login: null },
              ],
            },
            error: null,
          }
        : { data: {}, error: null },
    ),
  );
}

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><Usuarios /></QueryClientProvider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  // Radix Select/AlertDialog dependem destes no jsdom.
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.scrollIntoView = () => {};
});
afterEach(cleanup);

describe("tela de usuarios e papeis", () => {
  it("lista perfil, papel e estado reais; o proprio admin nao pode mexer em si", async () => {
    instalarBanco();
    renderizar();
    expect(await screen.findByText("Ana Souza")).toBeTruthy();
    expect(screen.getByText("Admin Geral")).toBeTruthy();
    expect(screen.getByText("você")).toBeTruthy();
    // 1 admin entre 3 usuarios
    expect(screen.getByText(/3 de 3 usuários · 1 administrador/)).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Desativar Admin Geral" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("switch", { name: "Ativar Beto Lima" }).getAttribute("aria-checked")).toBe("false");
    expect(screen.getByRole("switch", { name: "Desativar Ana Souza" }).getAttribute("aria-checked")).toBe("true");
  });

  it("estado de erro oferece nova tentativa", async () => {
    instalarBanco({ erroPerfis: true });
    renderizar();
    expect(await screen.findByText("Não foi possível carregar os usuários")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeTruthy();
  });

  it("falha da edge de status nao derruba a lista: mostra 'indisponível' e bloqueia o switch", async () => {
    instalarBanco();
    mocks.invoke.mockResolvedValue({ data: null, error: { message: "edge fora do ar" } });
    renderizar();
    expect(await screen.findByText("Ana Souza")).toBeTruthy();
    await waitFor(() => expect(screen.getByText("Estado de ativação indisponível")).toBeTruthy());
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.getAllByText("indisponível").length).toBe(3);
  });

  it("filtro por texto esconde quem nao bate e mostra vazio quando ninguem bate", async () => {
    instalarBanco();
    renderizar();
    await screen.findByText("Ana Souza");
    fireEvent.change(screen.getByLabelText("Buscar usuário"), { target: { value: "compras" } });
    expect(screen.queryByText("Beto Lima")).toBeNull();
    expect(screen.getByText("Ana Souza")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Buscar usuário"), { target: { value: "zzz" } });
    expect(screen.getByText("Nenhum usuário com esses filtros.")).toBeTruthy();
  });

  it("desativar pede confirmacao e so entao chama a edge", async () => {
    instalarBanco();
    renderizar();
    await screen.findByText("Ana Souza");
    fireEvent.click(screen.getByRole("switch", { name: "Desativar Ana Souza" }));
    expect(mocks.invoke).not.toHaveBeenCalledWith("admin-usuarios", { body: { acao: "definir_ativo", user_id: ANA_ID, ativo: false } });
    const dialogo = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialogo).getByRole("button", { name: "Desativar" }));
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith("admin-usuarios", { body: { acao: "definir_ativo", user_id: ANA_ID, ativo: false } }),
    );
    await waitFor(() => expect(mocks.toastOk).toHaveBeenCalledWith(expect.stringContaining("Ana Souza desativado")));
  });

  it("reativar nao pede confirmacao", async () => {
    instalarBanco();
    renderizar();
    await screen.findByText("Beto Lima");
    fireEvent.click(screen.getByRole("switch", { name: "Ativar Beto Lima" }));
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith("admin-usuarios", { body: { acao: "definir_ativo", user_id: BETO_ID, ativo: true } }),
    );
  });

  it("trocar o papel atualiza a linha existente em user_roles", async () => {
    instalarBanco();
    renderizar();
    await screen.findByText("Ana Souza");
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Papel de Ana Souza" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("option", { name: "Comprador" }));
    await waitFor(() => expect(mocks.toastOk).toHaveBeenCalledWith("Ana Souza agora é Comprador."));
    const update = escritas.find((e) => e.tabela === "user_roles" && e.op === "update");
    expect(update?.args).toEqual([{ role: "buyer" }]);
  });

  it("editar perfil grava o formulario em profiles sem apagar o nome de exibicao", async () => {
    instalarBanco();
    renderizar();
    await screen.findByText("Ana Souza");
    fireEvent.click(screen.getAllByRole("button", { name: /Editar/ })[1]);
    const campo = await screen.findByLabelText("Departamento");
    expect((screen.getByLabelText("Nome de exibição (opcional)") as HTMLInputElement).value).toBe("Aninha");
    fireEvent.change(campo, { target: { value: "Suprimentos" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(mocks.toastOk).toHaveBeenCalledWith("Perfil atualizado."));
    const update = escritas.find((e) => e.tabela === "profiles" && e.op === "update");
    expect(update?.args).toEqual([{ full_name: "Ana Souza", display_name: "Aninha", department: "Suprimentos", phone: null }]);
  });

  it("perfil sem nome e barrado antes de ir ao banco", async () => {
    instalarBanco();
    renderizar();
    await screen.findByText("Ana Souza");
    fireEvent.click(screen.getAllByRole("button", { name: /Editar/ })[1]);
    fireEvent.change(await screen.findByLabelText("Nome completo"), { target: { value: " " } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText("Informe o nome completo.")).toBeTruthy();
    expect(escritas.some((e) => e.tabela === "profiles" && e.op === "update")).toBe(false);
  });
});
