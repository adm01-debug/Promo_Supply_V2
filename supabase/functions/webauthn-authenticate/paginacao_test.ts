/**
 * `auth.admin.listUsers()` sem parametros devolve so 50 usuarios: o passkey de
 * quem estava depois disso respondia "Autenticacao falhou". Roda o handler real
 * contra um GoTrue/PostgREST falso que pagina como o de verdade.
 */
import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";

const USUARIOS = Array.from({ length: 1200 }, (_, i) => ({ id: `u${i + 1}`, email: `u${i + 1}@exemplo.test` }));

function respostaFalsa(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const req = new Request(input, init);
  const url = new URL(req.url);
  if (url.pathname.endsWith("/rpc/check_rate_limit")) return Promise.resolve(Response.json([{ allowed: true }]));
  if (url.pathname === "/auth/v1/admin/users") {
    const pagina = Number(url.searchParams.get("page")) || 1;
    const porPagina = Number(url.searchParams.get("per_page")) || 50;
    return Promise.resolve(Response.json({ users: USUARIOS.slice((pagina - 1) * porPagina, pagina * porPagina) }));
  }
  if (url.pathname.endsWith("/webauthn_credentials")) {
    return Promise.resolve(Response.json([{ credential_id: "c1", transports: ["internal"] }]));
  }
  if (url.pathname.endsWith("/webauthn_challenges")) return Promise.resolve(new Response(null, { status: 201 }));
  return Promise.reject(new Error(`chamada inesperada: ${req.method} ${url.pathname}`));
}

Deno.test({
  name: "start: acha o usuario que esta alem da primeira pagina do GoTrue",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const envAntes = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].map((k) => [k, Deno.env.get(k)] as const);
    Deno.env.set("SUPABASE_URL", "http://supabase.falso");
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "chave-falsa");
    const fetchOriginal = globalThis.fetch;
    const serveOriginal = Deno.serve;
    let handler!: (req: Request) => Promise<Response>;
    try {
      globalThis.fetch = respostaFalsa as typeof fetch;
      // deno-lint-ignore no-explicit-any
      (Deno as any).serve = (h: typeof handler) => (handler = h);
      await import("./index.ts");
      const res = await handler(
        new Request("http://edge.falso/webauthn-authenticate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "start", email: "u1100@exemplo.test" }),
        }),
      );
      const corpo = await res.json();
      assertEquals(res.status, 200, JSON.stringify(corpo));
      assertEquals(corpo.userId, "u1100");
    } finally {
      globalThis.fetch = fetchOriginal;
      // deno-lint-ignore no-explicit-any
      (Deno as any).serve = serveOriginal;
      for (const [k, v] of envAntes) v === undefined ? Deno.env.delete(k) : Deno.env.set(k, v);
    }
  },
});
