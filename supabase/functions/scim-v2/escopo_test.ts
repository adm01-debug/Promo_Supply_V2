/**
 * O token SCIM de uma empresa opera so os usuarios dela, inclusive na busca (filter) e na
 * paginacao do GET /Users. Roda o handler real contra um GoTrue/PostgREST falso com duas empresas.
 */
import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { sha256Hex } from "./auth.ts";

const EMPRESA_A = "aaaaaaaa-0000-0000-0000-000000000000";
const EMPRESA_B = "bbbbbbbb-0000-0000-0000-000000000000";
const TOKEN_A = "token-da-empresa-a";
const TOKEN_GLOBAL = "token-global";
// a1: so cadastro (profiles.tenant_id); a2: so vinculo (user_tenants).
const A1 = "a1000000-0000-0000-0000-000000000000";
const A2 = "a2000000-0000-0000-0000-000000000000";
const B1 = "b1000000-0000-0000-0000-000000000000";
const SEM_EMPRESA = "c1000000-0000-0000-0000-000000000000";
const NOVO = "d1000000-0000-0000-0000-000000000000";

type Usuario = { id: string; email: string; banned_until?: string };
type Linha = { user_id: string; tenant_id: string | null };

let usuarios: Usuario[] = [];
let tabelas: Record<string, Linha[]> = {};
let escritasNoAuth: string[] = [];

function reiniciar(): void {
  usuarios = [A1, A2, B1, SEM_EMPRESA].map((id) => ({ id, email: `${id.slice(0, 2)}@exemplo.test` }));
  tabelas = {
    profiles: [{ user_id: A1, tenant_id: EMPRESA_A }, { user_id: A2, tenant_id: null }, {
      user_id: B1,
      tenant_id: EMPRESA_B,
    }],
    user_tenants: [{ user_id: A2, tenant_id: EMPRESA_A }, { user_id: B1, tenant_id: EMPRESA_B }],
  };
  escritasNoAuth = [];
}

async function respostaFalsa(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const req = new Request(input, init);
  const url = new URL(req.url);
  const caminho = url.pathname;
  if (caminho.endsWith("/rpc/check_rate_limit")) return Response.json([{ allowed: true }]);
  if (caminho.endsWith("/sso_configurations")) {
    return Response.json([{ id: "cfg-a", tenant_id: EMPRESA_A, scim_token_hash: await sha256Hex(TOKEN_A) }]);
  }
  if (caminho.endsWith("/scim_provisioning_log")) return new Response(null, { status: 201 });
  // Consulta do portal do fornecedor no POST (PR #1500): nenhum vinculo externo aqui.
  if (caminho.endsWith("/fornecedor_usuarios")) return Response.json([]);

  const tabela = caminho.match(/^\/rest\/v1\/(profiles|user_tenants)$/)?.[1];
  if (tabela && req.method === "GET") {
    const filtros = [...url.searchParams].filter(([c]) => c === "tenant_id" || c === "user_id");
    return Response.json(tabelas[tabela].filter((l) =>
      filtros.every(([coluna, filtro]) => {
        const [op, valor] = filtro.split(".");
        const atual = l[coluna as keyof Linha];
        // Como no Postgres, `neq` nao casa com nulo.
        return op === "neq" ? atual !== null && atual !== valor : atual === valor;
      })
    ));
  }
  if (tabela && req.method === "POST") {
    tabelas[tabela].push(...[await req.json()].flat());
    return new Response(null, { status: 201 });
  }

  if (caminho === "/auth/v1/admin/users" && req.method === "GET") return Response.json({ users: usuarios });
  if (caminho === "/auth/v1/admin/users" && req.method === "POST") {
    const { email } = await req.json();
    if (usuarios.some((u) => u.email === email)) {
      return Response.json({ msg: "A user with this email address has already been registered" }, { status: 422 });
    }
    escritasNoAuth.push("POST");
    usuarios.push({ id: NOVO, email });
    return Response.json({ id: NOVO, email });
  }
  const id = caminho.match(/^\/auth\/v1\/admin\/users\/([^/]+)$/)?.[1];
  if (id) {
    const usuario = usuarios.find((u) => u.id === id);
    if (!usuario) return Response.json({ msg: "User not found" }, { status: 404 });
    if (req.method === "GET") return Response.json(usuario);
    escritasNoAuth.push(`${req.method} ${id}`);
    if (req.method === "DELETE") {
      usuarios = usuarios.filter((u) => u.id !== id);
      return Response.json({});
    }
    const corpo = await req.json();
    if (corpo.ban_duration && corpo.ban_duration !== "none") usuario.banned_until = "2999-01-01T00:00:00Z";
    return Response.json(usuario);
  }
  return Promise.reject(new Error(`chamada inesperada: ${req.method} ${caminho}`));
}

/**
 * O `serve` do std@0.190 nao devolve o handler: os pedidos entram por um socket e uma
 * conexao HTTP falsos, sem abrir porta. O modulo so sobe uma vez, entao vira uma fila.
 */
type Pedido = { request: Request; respondWith: (r: Response | Promise<Response>) => void };
const fila: Pedido[] = [];
let aguardando: ((p: Pedido) => void) | null = null;
let subiu = false;

async function pedirAoServidor(request: Request): Promise<Response> {
  const resposta = Promise.withResolvers<Response>();
  const pedido = { request, respondWith: resposta.resolve };
  if (aguardando) {
    aguardando(pedido);
    aguardando = null;
  } else fila.push(pedido);

  if (subiu) return await resposta.promise;
  subiu = true;
  // deno-lint-ignore no-explicit-any
  const deno = Deno as any;
  const originais = { listen: deno.listen, serveHttp: deno.serveHttp };
  let conexoes = 0;
  deno.listen = () => ({
    addr: { transport: "tcp", hostname: "0.0.0.0", port: 8000 },
    accept: () => (conexoes++ === 0 ? Promise.resolve({}) : new Promise<never>(() => {})),
    close: () => {},
  });
  deno.serveHttp = () => ({
    nextRequest: () => {
      const proximo = fila.shift();
      return proximo ? Promise.resolve(proximo) : new Promise<Pedido>((r) => (aguardando = r));
    },
    close: () => {},
  });
  try {
    await import("./index.ts");
    return await resposta.promise;
  } finally {
    deno.listen = originais.listen;
    deno.serveHttp = originais.serveHttp;
  }
}

type Chamar = (
  metodo: string,
  caminho?: string,
  corpo?: unknown,
  token?: string,
  // deno-lint-ignore no-explicit-any
) => Promise<{ status: number; corpo: any; location: string | null }>;

const chamar: Chamar = async (metodo, caminho = "", corpo, token = TOKEN_A) => {
  const res = await pedirAoServidor(
    new Request(`http://edge.falso/scim-v2/Users${caminho}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    }),
  );
  const texto = await res.text();
  return { status: res.status, corpo: texto ? JSON.parse(texto) : null, location: res.headers.get("Location") };
};

function cenario(name: string, fn: () => Promise<void>): void {
  Deno.test({
    name,
    sanitizeOps: false,
    sanitizeResources: false,
    fn: async () => {
      const envAntes = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "SCIM_BEARER_TOKEN"]
        .map((k) => [k, Deno.env.get(k)] as const);
      Deno.env.set("SUPABASE_URL", "http://supabase.falso");
      Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "chave-falsa");
      Deno.env.set("SCIM_BEARER_TOKEN", TOKEN_GLOBAL);
      const fetchOriginal = globalThis.fetch;
      try {
        globalThis.fetch = respostaFalsa as typeof fetch;
        reiniciar();
        await fn();
      } finally {
        globalThis.fetch = fetchOriginal;
        for (const [k, v] of envAntes) v === undefined ? Deno.env.delete(k) : Deno.env.set(k, v);
      }
    },
  });
}

const DESATIVAR = { Operations: [{ op: "replace", path: "active", value: false }] };

cenario("GET /Users: lista e conta so os usuarios da empresa do token", async () => {
  const { status, corpo } = await chamar("GET");
  assertEquals(status, 200, JSON.stringify(corpo));
  assertEquals(corpo.totalResults, 2);
  assertEquals(corpo.Resources.map((u: { id: string }) => u.id), [A1, A2]);
});

cenario("GET /Users/:id: fora da empresa responde 404", async () => {
  for (const id of [B1, SEM_EMPRESA, NOVO]) assertEquals((await chamar("GET", `/${id}`)).status, 404, id);
  for (const id of [A1, A2]) assertEquals((await chamar("GET", `/${id}`)).status, 200, id);
});

cenario("PATCH /Users/:id: fora da empresa responde 404 e nada muda", async () => {
  assertEquals((await chamar("PATCH", `/${B1}`, DESATIVAR)).status, 404);
  assertEquals(escritasNoAuth, []);
  assertEquals((await chamar("PATCH", `/${A2}`, DESATIVAR)).corpo.active, false);
  assertEquals(escritasNoAuth, [`PUT ${A2}`]);
});

cenario("PUT /Users/:id: fora da empresa responde 404 e nada muda", async () => {
  assertEquals((await chamar("PUT", `/${B1}`, { displayName: "X" })).status, 404);
  // PUT continua sem implementacao para quem e da empresa.
  assertEquals((await chamar("PUT", `/${A1}`, { displayName: "X" })).status, 405);
  assertEquals(escritasNoAuth, []);
});

cenario("DELETE /Users/:id: fora da empresa responde 404 e nada muda", async () => {
  assertEquals((await chamar("DELETE", `/${B1}`)).status, 404);
  assertEquals(escritasNoAuth, []);
  assertEquals((await chamar("DELETE", `/${A1}`)).status, 204);
  assertEquals(escritasNoAuth, [`DELETE ${A1}`]);
});

cenario("POST /Users: o criado fica vinculado a empresa; e-mail existente nao e alterado", async () => {
  const repetido = await chamar("POST", "", { displayName: "X", emails: [{ value: "b1@exemplo.test" }] });
  assertEquals(repetido.status, 409);
  assertEquals(escritasNoAuth, []);
  assertEquals(tabelas.user_tenants.length, 2);

  const criado = await chamar("POST", "", { displayName: "Novo", emails: [{ value: "novo@exemplo.test" }] });
  assertEquals(criado.status, 201, JSON.stringify(criado.corpo));
  assertEquals(tabelas.user_tenants.at(-1)?.user_id, NOVO);
  assertEquals(tabelas.user_tenants.at(-1)?.tenant_id, EMPRESA_A);
  assertEquals((await chamar("GET", `/${NOVO}`)).status, 200);
});

cenario("vinculo de grupo nao tira o usuario da empresa do cadastro", async () => {
  tabelas.user_tenants.push({ user_id: B1, tenant_id: EMPRESA_A });
  assertEquals((await chamar("GET")).corpo.Resources.map((u: { id: string }) => u.id), [A1, A2]);
  assertEquals((await chamar("GET", `/${B1}`)).status, 404);
  assertEquals((await chamar("PATCH", `/${B1}`, DESATIVAR)).status, 404);
  assertEquals((await chamar("DELETE", `/${B1}`)).status, 404);
  assertEquals(escritasNoAuth, []);
});

cenario("token global legado: sem empresa, segue alcancando todos", async () => {
  const { corpo } = await chamar("GET", "", undefined, TOKEN_GLOBAL);
  assertEquals(corpo.totalResults, 4);
});

const ERRO_SCIM = "urn:ietf:params:scim:api:messages:2.0:Error";
const busca = (filter: string, token?: string) =>
  chamar("GET", `?${new URLSearchParams({ filter })}`, undefined, token);
const ids = (corpo: { Resources: { id: string }[] }) => corpo.Resources.map((u) => u.id);

cenario("GET /Users?filter: devolve so o usuario procurado, sem diferenciar maiusculas", async () => {
  for (const filtro of ['userName eq "a2@exemplo.test"', 'USERNAME EQ "A2@Exemplo.TEST"', 'emails.value eq "a2@exemplo.test"']) {
    const { status, corpo } = await busca(filtro);
    assertEquals(status, 200, JSON.stringify(corpo));
    assertEquals([corpo.totalResults, corpo.itemsPerPage, corpo.startIndex], [1, 1, 1], filtro);
    assertEquals(ids(corpo), [A2], filtro);
  }
});

cenario("GET /Users?filter: usuario de outra empresa ou inexistente volta vazio", async () => {
  for (const email of ["b1@exemplo.test", "c1@exemplo.test", "ninguem@exemplo.test", ""]) {
    const { status, corpo } = await busca(`userName eq "${email}"`);
    assertEquals(status, 200, JSON.stringify(corpo));
    assertEquals([corpo.totalResults, corpo.Resources], [0, []], email);
  }
  assertEquals(ids((await busca('userName eq "b1@exemplo.test"', TOKEN_GLOBAL)).corpo), [B1]);
});

cenario("GET /Users?filter: filtro nao suportado responde 400 invalidFilter", async () => {
  for (
    const filtro of [
      "",
      'externalId eq "x"',
      'displayName eq "x"',
      'userName co "a1"',
      "userName eq a1@exemplo.test",
      'userName eq "a1@exemplo.test" or userName eq "a2@exemplo.test"',
      'userName eq "\\x"',
    ]
  ) {
    const { status, corpo } = await busca(filtro);
    assertEquals([status, corpo.scimType, corpo.schemas[0]], [400, "invalidFilter", ERRO_SCIM], filtro);
  }
});

cenario("GET /Users: startIndex e count paginam dentro da empresa", async () => {
  const casos: [string, number, string[]][] = [
    ["", 1, [A1, A2]],
    ["?count=1", 1, [A1]],
    ["?startIndex=2&count=1", 2, [A2]],
    ["?startIndex=2", 2, [A2]],
    ["?startIndex=0&count=5", 1, [A1, A2]],
    ["?startIndex=-3&count=1", 1, [A1]],
    ["?startIndex=3", 3, []],
    ["?count=0", 1, []],
    ["?count=-1", 1, []],
  ];
  for (const [consulta, inicio, esperados] of casos) {
    const { status, corpo } = await chamar("GET", consulta);
    assertEquals(status, 200, JSON.stringify(corpo));
    assertEquals([corpo.totalResults, corpo.startIndex, corpo.itemsPerPage], [2, inicio, esperados.length], consulta);
    assertEquals(ids(corpo), esperados, consulta);
  }
});

cenario("GET /Users: startIndex ou count nao inteiro responde 400 invalidValue", async () => {
  for (const consulta of ["?count=abc", "?count=", "?startIndex=1.5"]) {
    const { status, corpo } = await chamar("GET", consulta);
    assertEquals([status, corpo.scimType], [400, "invalidValue"], consulta);
  }
});

cenario("POST /Users: Location aponta para o recurso criado", async () => {
  const novo = { displayName: "Novo", emails: [{ value: "novo@exemplo.test" }] };
  const { status, location } = await chamar("POST", "", novo);
  assertEquals(status, 201);
  assertEquals(location, `http://edge.falso/scim-v2/Users/${NOVO}`);
});
