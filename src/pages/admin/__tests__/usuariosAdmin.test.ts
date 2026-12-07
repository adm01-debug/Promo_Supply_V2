import { describe, expect, it, vi } from "vitest";
import {
  aplicarPapel, definirAtivo, filtrarUsuarios, montarUsuarios, planejarTrocaDePapel,
  salvarPerfil, validarAlteracaoDePapel, validarPerfil,
  type PapelLinha, type PerfilLinha, type UsuarioAdmin,
} from "../usuariosAdmin";

const perfil = (user_id: string, extra: Partial<PerfilLinha> = {}): PerfilLinha => ({
  user_id, full_name: null, display_name: null, email: null, department: null, phone: null,
  created_at: "2026-12-01T00:00:00Z", ...extra,
});

describe("montarUsuarios", () => {
  it("junta perfil, papel e estado, e ordena por nome", () => {
    const r = montarUsuarios(
      [perfil("u2", { full_name: "Zeca" }), perfil("u1", { full_name: "Ana", email: "ana@x.com" })],
      [{ id: "r1", user_id: "u1", role: "buyer" }],
      [{ user_id: "u1", ativo: false, ultimo_login: "2026-12-05T10:00:00Z" }],
    );
    expect(r.map((u) => u.nome)).toEqual(["Ana", "Zeca"]);
    expect(r[0]).toMatchObject({ papel: "buyer", ativo: false, ultimoLogin: "2026-12-05T10:00:00Z" });
    expect(r[1]).toMatchObject({ papel: null, ativo: null });
  });

  it("sem resposta da edge de status, o estado e desconhecido, nunca 'ativo'", () => {
    const r = montarUsuarios([perfil("u1", { full_name: "Ana" })], [], null);
    expect(r[0].ativo).toBeNull();
  });

  it("papel legado duplicado mostra o de maior privilegio; papel fora do enum e ignorado", () => {
    const papeis: PapelLinha[] = [
      { id: "a", user_id: "u1", role: "viewer" },
      { id: "b", user_id: "u1", role: "admin" },
      { id: "c", user_id: "u2", role: "supplier" },
    ];
    const r = montarUsuarios([perfil("u1", { full_name: "A" }), perfil("u2", { full_name: "B" })], papeis, []);
    expect(r.find((u) => u.userId === "u1")?.papel).toBe("admin");
    expect(r.find((u) => u.userId === "u2")?.papel).toBeNull();
  });

  it("nome cai para exibicao, e-mail e por fim 'Sem nome', mantendo os valores crus", () => {
    const r = montarUsuarios(
      [perfil("u1", { display_name: "Bia" }), perfil("u2", { email: "c@x.com" }), perfil("u3")],
      [], [],
    );
    expect(r.map((u) => u.nome).sort()).toEqual(["Bia", "Sem nome", "c@x.com"]);
    expect(r.find((u) => u.userId === "u1")).toMatchObject({ nomeCompleto: null, nomeExibicao: "Bia" });
  });
});

describe("filtrarUsuarios", () => {
  const base: UsuarioAdmin[] = montarUsuarios(
    [perfil("u1", { full_name: "Ana", department: "Compras" }), perfil("u2", { full_name: "Beto", email: "beto@x.com" })],
    [{ id: "r", user_id: "u1", role: "admin" }],
    [{ user_id: "u1", ativo: true, ultimo_login: null }, { user_id: "u2", ativo: false, ultimo_login: null }],
  );
  const todos = { texto: "", papel: "todos", estado: "todos" } as const;

  it("filtra por texto em nome, e-mail e departamento", () => {
    expect(filtrarUsuarios(base, { ...todos, texto: "compras" }).map((u) => u.userId)).toEqual(["u1"]);
    expect(filtrarUsuarios(base, { ...todos, texto: "BETO@" }).map((u) => u.userId)).toEqual(["u2"]);
  });
  it("filtra por papel, sem papel e estado", () => {
    expect(filtrarUsuarios(base, { ...todos, papel: "admin" }).map((u) => u.userId)).toEqual(["u1"]);
    expect(filtrarUsuarios(base, { ...todos, papel: "sem_papel" }).map((u) => u.userId)).toEqual(["u2"]);
    expect(filtrarUsuarios(base, { ...todos, estado: "inativos" }).map((u) => u.userId)).toEqual(["u2"]);
    expect(filtrarUsuarios(base, { ...todos, estado: "ativos" }).map((u) => u.userId)).toEqual(["u1"]);
  });
});

describe("validarAlteracaoDePapel", () => {
  const ok = { atorId: "admin1", alvoId: "u1", papelAtual: "viewer", novoPapel: "buyer", totalAdmins: 2 } as const;
  it("permite promover e remover papel de outra pessoa", () => {
    expect(validarAlteracaoDePapel(ok)).toBeNull();
    expect(validarAlteracaoDePapel({ ...ok, novoPapel: null })).toBeNull();
  });
  it("recusa mexer no proprio papel", () => {
    expect(validarAlteracaoDePapel({ ...ok, alvoId: "admin1", papelAtual: "admin", novoPapel: "viewer" })).toMatch(/próprio papel/);
  });
  it("recusa tirar admin do ultimo administrador, mas permite se houver outro", () => {
    const ultimo = { ...ok, papelAtual: "admin", novoPapel: "buyer", totalAdmins: 1 } as const;
    expect(validarAlteracaoDePapel(ultimo)).toMatch(/último administrador/);
    expect(validarAlteracaoDePapel({ ...ultimo, totalAdmins: 2 })).toBeNull();
    expect(validarAlteracaoDePapel({ ...ultimo, novoPapel: null })).toMatch(/último administrador/);
  });
  it("recusa quando nada muda", () => {
    expect(validarAlteracaoDePapel({ ...ok, novoPapel: "viewer" })).toMatch(/já está/);
  });
});

describe("planejarTrocaDePapel", () => {
  const linha = (id: string, role: string): PapelLinha => ({ id, user_id: "u1", role });
  it("sem linha: insere", () => {
    expect(planejarTrocaDePapel([], "buyer")).toEqual({ inserir: "buyer", atualizar: null, remover: [] });
  });
  it("uma linha: atualiza a existente (nao empilha papeis)", () => {
    expect(planejarTrocaDePapel([linha("a", "viewer")], "buyer")).toEqual({ inserir: null, atualizar: { id: "a", role: "buyer" }, remover: [] });
  });
  it("linhas duplicadas: reaproveita a que ja tem o papel e remove o resto", () => {
    expect(planejarTrocaDePapel([linha("a", "viewer"), linha("b", "buyer")], "buyer")).toEqual({ inserir: null, atualizar: null, remover: ["a"] });
    expect(planejarTrocaDePapel([linha("a", "viewer"), linha("b", "finance")], "buyer")).toEqual({ inserir: null, atualizar: { id: "a", role: "buyer" }, remover: ["b"] });
  });
  it("null remove todas", () => {
    expect(planejarTrocaDePapel([linha("a", "viewer"), linha("b", "buyer")], null)).toEqual({ inserir: null, atualizar: null, remover: ["a", "b"] });
  });
});

/** Mini-cliente encadeavel: cada chamada de tabela devolve o proximo resultado da fila. */
function clienteFalso(resultados: Array<{ data?: unknown; error?: { message: string } | null }>) {
  const chamadas: Array<{ tabela: string; op: string; args: unknown[] }> = [];
  let i = 0;
  const from = vi.fn((tabela: string) => {
    const r = resultados[i++] ?? { data: [], error: null };
    const b: Record<string, unknown> = {};
    for (const op of ["select", "insert", "update", "delete", "eq", "in"]) {
      b[op] = (...args: unknown[]) => { chamadas.push({ tabela, op, args }); return b; };
    }
    b.then = (res: (v: unknown) => unknown) => Promise.resolve({ data: r.data ?? null, error: r.error ?? null }).then(res);
    return b;
  });
  const invoke = vi.fn();
  return { client: { from, functions: { invoke } } as never, chamadas, invoke };
}

describe("aplicarPapel", () => {
  it("atualiza a linha existente em vez de inserir outra", async () => {
    const { client, chamadas } = clienteFalso([
      { data: [{ id: "a", user_id: "u1", role: "viewer" }] },
      { data: [{ id: "a" }] },
    ]);
    await aplicarPapel(client, "u1", "buyer");
    expect(chamadas.find((c) => c.op === "update")?.args).toEqual([{ role: "buyer" }]);
    expect(chamadas.some((c) => c.op === "insert")).toBe(false);
  });
  it("insere quando nao ha papel", async () => {
    const { client, chamadas } = clienteFalso([{ data: [] }, { data: [{ id: "n" }] }]);
    await aplicarPapel(client, "u1", "finance");
    expect(chamadas.find((c) => c.op === "insert")?.args).toEqual([{ user_id: "u1", role: "finance" }]);
  });
  it("remove o papel com null", async () => {
    const { client, chamadas } = clienteFalso([
      { data: [{ id: "a", user_id: "u1", role: "viewer" }] },
      { data: [{ id: "a" }] },
    ]);
    await aplicarPapel(client, "u1", null);
    expect(chamadas.find((c) => c.op === "in")?.args).toEqual(["id", ["a"]]);
  });
  it("RLS barrando (0 linhas) vira erro, nao sucesso silencioso", async () => {
    const { client } = clienteFalso([{ data: [{ id: "a", user_id: "u1", role: "viewer" }] }, { data: [] }]);
    await expect(aplicarPapel(client, "u1", "buyer")).rejects.toThrow(/Sem permissão/);
  });
  it("propaga erro do banco", async () => {
    const { client } = clienteFalso([{ data: [], error: null }, { error: { message: "boom" } }]);
    await expect(aplicarPapel(client, "u1", "buyer")).rejects.toThrow(/boom/);
  });
});

describe("salvarPerfil", () => {
  it("grava os quatro campos do usuario alvo", async () => {
    const { client, chamadas } = clienteFalso([{ data: [{ id: "p" }] }]);
    const valores = { full_name: "Ana", display_name: null, department: "Compras", phone: null };
    await salvarPerfil(client, "u1", valores);
    expect(chamadas.find((c) => c.op === "update")?.args).toEqual([valores]);
    expect(chamadas.find((c) => c.op === "eq")?.args).toEqual(["user_id", "u1"]);
  });
  it("0 linhas afetadas = sem permissao", async () => {
    const { client } = clienteFalso([{ data: [] }]);
    await expect(salvarPerfil(client, "u1", { full_name: "A", display_name: null, department: null, phone: null })).rejects.toThrow(/Sem permissão/);
  });
});

describe("validarPerfil", () => {
  it("exige nome, normaliza vazio para null e confere o telefone", () => {
    expect(validarPerfil({ full_name: " ", display_name: "", department: " TI ", phone: "" }).erros.full_name).toBeDefined();
    const ok = validarPerfil({ full_name: " Ana ", display_name: "", department: " TI ", phone: "(11) 91234-5678" });
    expect(ok.erros).toEqual({});
    expect(ok.valores).toMatchObject({ full_name: "Ana", display_name: null, department: "TI" });
    expect(validarPerfil({ full_name: "Ana", display_name: "", department: "", phone: "123" }).erros.phone).toBeDefined();
  });
});

describe("definirAtivo", () => {
  it("chama a edge admin-usuarios com a acao e o alvo", async () => {
    const { client, invoke } = clienteFalso([]);
    invoke.mockResolvedValue({ data: {}, error: null });
    await definirAtivo(client, "u1", false);
    expect(invoke).toHaveBeenCalledWith("admin-usuarios", { body: { acao: "definir_ativo", user_id: "u1", ativo: false } });
  });
  it("traduz erro da edge em mensagem", async () => {
    const { client, invoke } = clienteFalso([]);
    invoke.mockResolvedValue({ data: null, error: { message: "falhou" } });
    await expect(definirAtivo(client, "u1", true)).rejects.toThrow("falhou");
  });
  it.each([
    [403, "Você só pode gerenciar usuários do seu grupo."],
    [409, "Não é possível desativar o último administrador ativo."],
  ])("mostra a mensagem do corpo da edge no erro %i", async (status, mensagem) => {
    const { client, invoke } = clienteFalso([]);
    const error = { name: "FunctionsHttpError", message: `Edge returned ${status}`, context: { json: async () => ({ error: mensagem }) } };
    invoke.mockResolvedValue({ data: null, error });
    await expect(definirAtivo(client, "u1", false)).rejects.toThrow(mensagem);
  });
});
