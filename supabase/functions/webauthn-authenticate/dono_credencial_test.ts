/**
 * O link de sessao do `finish` so pode sair para a conta dona da credencial. Roda o handler
 * real, com assinatura ES256 de verdade, contra um GoTrue/PostgREST falso.
 */
import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { base64UrlEncode } from "../_shared/webauthn_verify.ts";

const RP_ID = "app.exemplo.test";
const ORIGEM = `https://${RP_ID}`;
const DONO = { id: "d0000000-0000-4000-8000-000000000000", email: "dono@exemplo.test" };
const OUTRO = "outro@exemplo.test";
const CHALLENGE = "Y2hhbGxlbmdl";

const juntar = (...partes: (number[] | Uint8Array)[]) => new Uint8Array(partes.flatMap((p) => Array.from(p)));
const sha256 = async (b: BufferSource) => new Uint8Array(await crypto.subtle.digest("SHA-256", b));
// CBOR minimo: cabecalho com tamanho ate 255.
const cabeca = (tipo: number, n: number) => (n < 24 ? [(tipo << 5) | n] : [(tipo << 5) | 24, n]);
const texto = (s: string) => juntar(cabeca(3, s.length), new TextEncoder().encode(s));
const bytes = (b: Uint8Array) => juntar(cabeca(2, b.length), b);

async function credencialAssinada() {
  const par = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const bruta = new Uint8Array(await crypto.subtle.exportKey("raw", par.publicKey)); // 0x04 || x || y
  // COSE: {1: 2, 3: -7, -1: 1, -2: x, -3: y}
  const cose = juntar([0xa5, 0x01, 0x02, 0x03, 0x26, 0x20, 0x01, 0x21], bytes(bruta.slice(1, 33)), [0x22], bytes(bruta.slice(33)));
  const rpIdHash = await sha256(new TextEncoder().encode(RP_ID));
  const atestado = juntar(rpIdHash, [0x45, 0, 0, 0, 0], new Uint8Array(16), [0, 1, 7], cose);
  const attestationObject = juntar([0xa2], texto("fmt"), texto("none"), texto("authData"), bytes(atestado));
  const authenticatorData = juntar(rpIdHash, [0x05, 0, 0, 0, 1]);
  const clientDataJSON = new TextEncoder().encode(
    JSON.stringify({ type: "webauthn.get", challenge: CHALLENGE, origin: ORIGEM }),
  );
  // Assinatura no formato r||s, que o verificador aceita junto com DER.
  const assinatura = new Uint8Array(
    await crypto.subtle.sign(
      { name: "ECDSA", hash: "SHA-256" },
      par.privateKey,
      juntar(authenticatorData, await sha256(clientDataJSON)),
    ),
  );
  return {
    publicKey: base64UrlEncode(attestationObject),
    credential: {
      id: "c1",
      response: {
        authenticatorData: base64UrlEncode(authenticatorData),
        clientDataJSON: base64UrlEncode(clientDataJSON),
        signature: base64UrlEncode(assinatura),
      },
    },
  };
}

Deno.test({
  name: "finish: o link de sessao so sai para a conta dona da credencial",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const { publicKey, credential } = await credencialAssinada();
    const linksGerados: string[] = [];
    const respostaFalsa = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const req = new Request(input, init);
      const url = new URL(req.url);
      if (url.pathname.endsWith("/rpc/check_rate_limit")) return Response.json([{ allowed: true }]);
      if (url.pathname.endsWith("/rpc/log_security_event")) return Response.json(null);
      if (url.pathname.endsWith("/webauthn_challenges")) {
        // A linha casa com qualquer e-mail pedido e aponta para o dono da credencial.
        if (req.method === "GET") return Response.json({ id: "ch1", user_id: DONO.id, challenge: CHALLENGE });
        return new Response(null, { status: 204 });
      }
      if (url.pathname.endsWith("/webauthn_credentials")) {
        if (req.method !== "GET") return new Response(null, { status: 204 });
        return Response.json({ id: "w1", user_id: DONO.id, credential_id: "c1", public_key: publicKey, counter: 0 });
      }
      if (url.pathname === `/auth/v1/admin/users/${DONO.id}`) return Response.json(DONO);
      if (url.pathname === "/auth/v1/admin/generate_link") {
        linksGerados.push((await req.json()).email);
        return Response.json({ action_link: "http://supabase.falso/auth/v1/verify?token=t&type=magiclink" });
      }
      throw new Error(`chamada inesperada: ${req.method} ${url.pathname}`);
    };

    const envAntes = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].map((k) => [k, Deno.env.get(k)] as const);
    Deno.env.set("SUPABASE_URL", "http://supabase.falso");
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "chave-falsa");
    const fetchOriginal = globalThis.fetch;
    const serveOriginal = Deno.serve;
    let handler!: (req: Request) => Promise<Response>;
    const finalizar = (email: string) =>
      handler(
        new Request("http://edge.falso/webauthn-authenticate", {
          method: "POST",
          headers: { "Content-Type": "application/json", Origin: ORIGEM },
          body: JSON.stringify({ action: "finish", email, credential }),
        }),
      );
    try {
      globalThis.fetch = respostaFalsa as typeof fetch;
      // deno-lint-ignore no-explicit-any
      (Deno as any).serve = (h: typeof handler) => (handler = h);
      await import("./index.ts");

      const recusada = await finalizar(OUTRO);
      assertEquals([recusada.status, (await recusada.json()).error], [400, "Credencial não pertence a este e-mail"]);
      assertEquals(linksGerados, []);

      const aceita = await finalizar(DONO.email);
      const corpo = await aceita.json();
      assertEquals(aceita.status, 200, JSON.stringify(corpo));
      assertEquals(linksGerados, [DONO.email]);
    } finally {
      globalThis.fetch = fetchOriginal;
      // deno-lint-ignore no-explicit-any
      (Deno as any).serve = serveOriginal;
      for (const [k, v] of envAntes) v === undefined ? Deno.env.delete(k) : Deno.env.set(k, v);
    }
  },
});
