/**
 * O cadastro de passkey usa a identidade da sessao (user_id e e-mail da conta)
 * no `start` e no `finish`; o e-mail do corpo so existe pelo contrato.
 * Roda o handler real contra um GoTrue/PostgREST falso que aplica os filtros.
 */
import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";

const ANA = { id: "11111111-1111-4111-8111-111111111111", email: "ana@exemplo.test" };
const BIA = { id: "22222222-2222-4222-8222-222222222222", email: "bia@exemplo.test" };
const SESSOES: Record<string, typeof ANA> = { "token-ana": ANA, "token-bia": BIA };
const ORIGEM = "https://app.exemplo.test";

type Linha = Record<string, string>;
let desafios: Linha[] = [];
let passkeys: Linha[] = [];
let sequencia = 0;

async function respostaFalsa(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const req = new Request(input, init);
  const url = new URL(req.url);
  if (url.pathname === "/auth/v1/user") {
    const usuario = SESSOES[(req.headers.get("authorization") ?? "").replace("Bearer ", "")];
    return usuario ? Response.json(usuario) : Response.json({ message: "invalid" }, { status: 401 });
  }
  if (url.pathname.endsWith("/rpc/check_rate_limit")) return Response.json([{ allowed: true }]);

  const filtros = [...url.searchParams].filter(([, v]) => v.startsWith("eq."));
  const casa = (linha: Linha) => filtros.every(([coluna, v]) => linha[coluna] === v.slice(3));

  if (url.pathname.endsWith("/webauthn_credentials")) {
    if (req.method === "GET") return Response.json(passkeys.filter(casa));
    passkeys.push(await req.json());
    return new Response(null, { status: 201 });
  }
  if (url.pathname.endsWith("/webauthn_challenges")) {
    if (req.method === "POST") {
      desafios.push({ ...(await req.json()), id: `d${++sequencia}` });
      return new Response(null, { status: 201 });
    }
    if (req.method === "DELETE") {
      desafios = desafios.filter((d) => !casa(d));
      return new Response(null, { status: 204 });
    }
    // `order=created_at.desc&limit=1` + `.single()`: o mais recente ou PGRST116.
    const linha = desafios.filter(casa).at(-1);
    return linha ? Response.json(linha) : Response.json({ code: "PGRST116" }, { status: 406 });
  }
  throw new Error(`chamada inesperada: ${req.method} ${url.pathname}`);
}

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
const texto = (s: string) => new TextEncoder().encode(s);

/** Credencial minima que o handler aceita: attestationObject CBOR `none` com UP+AT. */
async function credencial(challenge: string) {
  const rpIdHash = new Uint8Array(await crypto.subtle.digest("SHA-256", texto(new URL(ORIGEM).hostname)));
  // flags, signCount, aaguid, tamanho do credentialId, credentialId, chave COSE (mapa vazio)
  const authData = [...rpIdHash, 0x41, 0, 0, 0, 0, ...new Array(16).fill(0), 0, 1, 7, 0xa0];
  const attestationObject = new Uint8Array([
    0xa3,
    0x63, ...texto("fmt"), 0x64, ...texto("none"),
    0x67, ...texto("attStmt"), 0xa0,
    0x68, ...texto("authData"), 0x58, authData.length, ...authData,
  ]);
  return {
    id: "cred-1",
    response: {
      attestationObject: b64url(attestationObject),
      clientDataJSON: b64url(texto(JSON.stringify({ type: "webauthn.create", challenge }))),
    },
  };
}

Deno.test({
  name: "webauthn-register: start e finish usam a identidade da sessao, nao o e-mail do corpo",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async (t) => {
    const chaves = ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"];
    const envAntes = chaves.map((k) => [k, Deno.env.get(k)] as const);
    Deno.env.set("SUPABASE_URL", "http://supabase.falso");
    Deno.env.set("SUPABASE_ANON_KEY", "anon-falsa");
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "chave-falsa");
    const fetchOriginal = globalThis.fetch;
    const serveOriginal = Deno.serve;
    let handler!: (req: Request) => Promise<Response>;
    try {
      globalThis.fetch = respostaFalsa as typeof fetch;
      // deno-lint-ignore no-explicit-any
      (Deno as any).serve = (h: typeof handler) => (handler = h);
      await import("./index.ts");

      const chamar = async (token: string, corpo: Record<string, unknown>) => {
        const res = await handler(
          new Request("http://edge.falso/webauthn-register", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, origin: ORIGEM },
            body: JSON.stringify(corpo),
          }),
        );
        return { status: res.status, corpo: await res.json() };
      };
      const zerar = () => {
        desafios = [];
        passkeys = [];
      };

      await t.step("start grava e devolve o e-mail da conta", async () => {
        zerar();
        const res = await chamar("token-ana", { action: "start", userId: ANA.id, email: BIA.email });
        assertEquals(res.status, 200, JSON.stringify(res.corpo));
        assertEquals(desafios.map((d) => [d.user_id, d.email]), [[ANA.id, ANA.email]]);
        assertEquals(res.corpo.options.user.name, ANA.email);
        assertEquals(res.corpo.options.user.displayName, "ana");
      });

      await t.step("finish usa o desafio do proprio usuario mesmo havendo outro mais recente", async () => {
        zerar();
        const minha = await chamar("token-ana", { action: "start", userId: ANA.id, email: ANA.email });
        await chamar("token-bia", { action: "start", userId: BIA.id, email: ANA.email });
        const res = await chamar("token-ana", {
          action: "finish",
          userId: ANA.id,
          email: ANA.email,
          credential: await credencial(minha.corpo.options.challenge),
        });
        assertEquals(res.status, 200, JSON.stringify(res.corpo));
        assertEquals(passkeys.map((p) => p.user_id), [ANA.id]);
        assertEquals(desafios.map((d) => d.user_id), [BIA.id]);
      });

      await t.step("finish nao le nem consome desafio de outro usuario", async () => {
        zerar();
        const delaBia = await chamar("token-bia", { action: "start", userId: BIA.id, email: BIA.email });
        const res = await chamar("token-ana", {
          action: "finish",
          userId: ANA.id,
          email: BIA.email,
          credential: await credencial(delaBia.corpo.options.challenge),
        });
        assertEquals(res.status, 400, JSON.stringify(res.corpo));
        assertEquals(passkeys, []);
        assertEquals(desafios.map((d) => d.user_id), [BIA.id]);
      });

      await t.step("finish ignora linha com o user_id da conta e outro e-mail", async () => {
        zerar();
        const minha = await chamar("token-ana", { action: "start", userId: ANA.id, email: ANA.email });
        desafios.push({ ...desafios[0], id: "fora-da-edge", email: BIA.email, challenge: "outro" });
        const res = await chamar("token-ana", {
          action: "finish",
          userId: ANA.id,
          email: ANA.email,
          credential: await credencial(minha.corpo.options.challenge),
        });
        assertEquals(res.status, 200, JSON.stringify(res.corpo));
      });
    } finally {
      globalThis.fetch = fetchOriginal;
      // deno-lint-ignore no-explicit-any
      (Deno as any).serve = serveOriginal;
      for (const [k, v] of envAntes) v === undefined ? Deno.env.delete(k) : Deno.env.set(k, v);
    }
  },
});
