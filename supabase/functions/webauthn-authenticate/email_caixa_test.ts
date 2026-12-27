/**
 * O GoTrue e o gatilho `trg_normalize_email` guardam o e-mail em minusculas:
 * quem digitava com maiuscula nao entrava por passkey. Roda o handler real
 * contra um GoTrue/PostgREST falso que compara o e-mail como o de verdade.
 */
import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";

const EMAIL = "fulano@exemplo.test";
const DIGITADO = " Fulano@Exemplo.test";
let challengeGravado = "";

async function respostaFalsa(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const req = new Request(input, init);
  const url = new URL(req.url);
  if (url.pathname.endsWith("/rpc/check_rate_limit")) return Response.json([{ allowed: true }]);
  if (url.pathname === "/auth/v1/admin/users") return Response.json({ users: [{ id: "u1", email: EMAIL }] });
  if (url.pathname.endsWith("/webauthn_challenges")) {
    if (req.method === "POST") {
      const linha = await req.json();
      challengeGravado = linha.email.trim().toLowerCase(); // o que o gatilho faz
      return new Response(null, { status: 201 });
    }
    if (url.searchParams.get("email") === `eq.${challengeGravado}`) {
      return Response.json({ id: "ch1", user_id: "u1", challenge: "x" });
    }
    return Response.json({ code: "PGRST116" }, { status: 406 });
  }
  if (url.pathname.endsWith("/webauthn_credentials")) {
    // `start` lista por usuario; `finish` busca uma credencial que nao existe.
    return url.searchParams.has("user_id")
      ? Response.json([{ credential_id: "c1", transports: ["internal"] }])
      : Response.json({ code: "PGRST116" }, { status: 406 });
  }
  throw new Error(`chamada inesperada: ${req.method} ${url.pathname}`);
}

Deno.test({
  name: "start e finish: e-mail digitado com maiuscula acha o usuario e o challenge",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const envAntes = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].map((k) => [k, Deno.env.get(k)] as const);
    Deno.env.set("SUPABASE_URL", "http://supabase.falso");
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "chave-falsa");
    const fetchOriginal = globalThis.fetch;
    const serveOriginal = Deno.serve;
    let handler!: (req: Request) => Promise<Response>;
    const chamar = (body: unknown) =>
      handler(
        new Request("http://edge.falso/webauthn-authenticate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
      );
    try {
      globalThis.fetch = respostaFalsa as typeof fetch;
      // deno-lint-ignore no-explicit-any
      (Deno as any).serve = (h: typeof handler) => (handler = h);
      await import("./index.ts");

      const inicio = await chamar({ action: "start", email: DIGITADO });
      const corpoInicio = await inicio.json();
      assertEquals(inicio.status, 200, JSON.stringify(corpoInicio));
      assertEquals(corpoInicio.userId, "u1");

      // Parar em "credencial" prova que o challenge foi encontrado.
      const fim = await chamar({ action: "finish", email: DIGITADO, credential: { id: "outra", response: {} } });
      assertEquals((await fim.json()).error, "Credential not registered");
    } finally {
      globalThis.fetch = fetchOriginal;
      // deno-lint-ignore no-explicit-any
      (Deno as any).serve = serveOriginal;
      for (const [k, v] of envAntes) v === undefined ? Deno.env.delete(k) : Deno.env.set(k, v);
    }
  },
});
