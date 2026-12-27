/**
 * `auth.admin.listUsers()` sem parametros devolve so 50 usuarios: o GET /Users
 * entregava ao IdP uma lista cortada. Roda o handler real contra um GoTrue falso
 * que pagina como o de verdade.
 */
import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";

const USUARIOS = Array.from({ length: 1200 }, (_, i) => ({ id: `u${i + 1}`, email: `u${i + 1}@exemplo.test` }));

function respostaFalsa(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const req = new Request(input, init);
  const url = new URL(req.url);
  if (url.pathname.endsWith("/rpc/check_rate_limit")) return Promise.resolve(Response.json([{ allowed: true }]));
  if (url.pathname.endsWith("/sso_configurations")) return Promise.resolve(Response.json([]));
  if (url.pathname === "/auth/v1/admin/users") {
    const pagina = Number(url.searchParams.get("page")) || 1;
    const porPagina = Number(url.searchParams.get("per_page")) || 50;
    return Promise.resolve(Response.json({ users: USUARIOS.slice((pagina - 1) * porPagina, pagina * porPagina) }));
  }
  return Promise.reject(new Error(`chamada inesperada: ${req.method} ${url.pathname}`));
}

/**
 * O `serve` do std@0.190 nao devolve o handler: entrega o pedido por um socket e
 * uma conexao HTTP falsos, sem abrir porta.
 */
async function pedirAoServidor(request: Request): Promise<Response> {
  const resposta = Promise.withResolvers<Response>();
  const nunca = new Promise<never>(() => {});
  // deno-lint-ignore no-explicit-any
  const deno = Deno as any;
  const originais = { listen: deno.listen, serveHttp: deno.serveHttp };
  let conexoes = 0;
  let pedidos = 0;
  deno.listen = () => ({
    addr: { transport: "tcp", hostname: "0.0.0.0", port: 8000 },
    accept: () => (conexoes++ === 0 ? Promise.resolve({}) : nunca),
    close: () => {},
  });
  deno.serveHttp = () => ({
    nextRequest: () => Promise.resolve(pedidos++ === 0 ? { request, respondWith: resposta.resolve } : null),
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

Deno.test({
  name: "GET /Users: lista todos, nao so a primeira pagina do GoTrue",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const envAntes = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "SCIM_BEARER_TOKEN"]
      .map((k) => [k, Deno.env.get(k)] as const);
    Deno.env.set("SUPABASE_URL", "http://supabase.falso");
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "chave-falsa");
    Deno.env.set("SCIM_BEARER_TOKEN", "token-de-teste");
    const fetchOriginal = globalThis.fetch;
    try {
      globalThis.fetch = respostaFalsa as typeof fetch;
      const res = await pedirAoServidor(
        new Request("http://edge.falso/scim-v2/Users", { headers: { Authorization: "Bearer token-de-teste" } }),
      );
      const corpo = await res.json();
      assertEquals(res.status, 200, JSON.stringify(corpo));
      assertEquals(corpo.totalResults, 1200);
      assertEquals(corpo.Resources.at(-1).id, "u1200");
    } finally {
      globalThis.fetch = fetchOriginal;
      for (const [k, v] of envAntes) v === undefined ? Deno.env.delete(k) : Deno.env.set(k, v);
    }
  },
});
