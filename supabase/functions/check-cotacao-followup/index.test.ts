/**
 * E084: a tela so pode dizer "notificado" se o e-mail saiu. O carimbo era gravado
 * ANTES do envio, entao falha do Resend, chave ausente ou pessoa sem e-mail
 * apareciam como cobranca feita. Aqui roda o handler de verdade, com banco e
 * Resend trocados por um `fetch` falso: nada sai da maquina.
 */
import { assertEquals, assertMatch } from "https://deno.land/std@0.224.0/assert/mod.ts";

type Handler = (req: Request) => Promise<Response>;

// O ambiente e do processo inteiro: sem devolver o que havia, `run-audit/rls_test.ts`, que se
// pula quando falta a chave, passava a rodar contra este endereco falso e reprovava.
const AMBIENTE: Record<string, string | undefined> = {
  SUPABASE_URL: "http://banco.invalid",
  SUPABASE_SERVICE_ROLE_KEY: "chave-de-teste",
  CRON_SECRET: "segredo-de-teste",
  FOLLOW_UP_EMAIL_FROM: undefined,
  RESEND_API_KEY: undefined,
};
function trocarAmbiente(novo: Record<string, string | undefined>): () => void {
  const antes = Object.fromEntries(Object.keys(novo).map((k) => [k, Deno.env.get(k)]));
  const aplicar = (valores: Record<string, string | undefined>) => {
    for (const [k, v] of Object.entries(valores)) v === undefined ? Deno.env.delete(k) : Deno.env.set(k, v);
  };
  aplicar(novo);
  return () => aplicar(antes);
}

let handler: Handler;
const serveOriginal = Deno.serve;
// deno-lint-ignore no-explicit-any
(Deno as any).serve = (h: Handler) => {
  handler = h;
};
const devolverAmbiente = trocarAmbiente(AMBIENTE);
await import("./index.ts");
devolverAmbiente();
// deno-lint-ignore no-explicit-any
(Deno as any).serve = serveOriginal;

interface Cenario {
  resend?: number | "sem_chave" | "cai";
  email?: string | null;
  notificacaoFalha?: boolean;
  jaAvisada?: boolean;
}

async function rodar(c: Cenario) {
  const passos: string[] = [];
  let carimbo: Record<string, unknown> | null = null;
  let remetente = "";
  const json = (corpo: unknown, status = 200) =>
    new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });

  const devolver = trocarAmbiente({ ...AMBIENTE, RESEND_API_KEY: c.resend === "sem_chave" ? undefined : "chave-resend-de-teste" });

  const original = globalThis.fetch;
  globalThis.fetch = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const url = entrada instanceof Request ? entrada.url : String(entrada);
    const metodo = init?.method ?? (entrada instanceof Request ? entrada.method : "GET");
    const corpo = typeof init?.body === "string" ? JSON.parse(init.body) : null;
    if (new URL(url).hostname === "api.resend.com") {
      passos.push("email");
      remetente = corpo.from;
      if (c.resend === "cai") throw new Error("rede fora");
      return json({ id: "e1" }, (c.resend as number) ?? 200);
    }
    const tabela = new URL(url).pathname.split("/").pop();
    if (tabela === "cotacoes" && metodo === "GET") {
      return json([{
        id: "cot-1", numero: "COT-1", created_at: "2026-01-01T00:00:00Z", valor_total: 10, last_follow_up_at: null,
        solicitacao: { titulo: "Caneca", solicitante_id: "u1", tenant_id: "t1" },
      }]);
    }
    if (tabela === "cotacoes" && metodo === "PATCH") {
      passos.push("carimbo");
      carimbo = corpo;
      return json([]);
    }
    if (tabela === "notifications" && metodo === "GET") return json(c.jaAvisada ? [{ id: "n1" }] : []);
    if (tabela === "notifications" && metodo === "POST") {
      passos.push("aviso");
      return c.notificacaoFalha ? json({ message: "falhou" }, 500) : json([], 201);
    }
    if (tabela === "profiles") {
      const perfil = { email: c.email === undefined ? "pessoa@exemplo.invalid" : c.email, full_name: "Pessoa" };
      return json(new Headers(init?.headers).get("accept")?.includes("object") ? perfil : [perfil]);
    }
    return json([]);
  }) as typeof fetch;
  try {
    const res = await handler(new Request("http://edge.invalid", { method: "POST", headers: { Authorization: "Bearer segredo-de-teste" } }));
    await res.body?.cancel();
    return { status: res.status, passos, carimbo: carimbo as Record<string, unknown> | null, remetente };
  } finally {
    globalThis.fetch = original;
    devolver();
  }
}

const opcoes = { sanitizeOps: false, sanitizeResources: false };
const teste = (nome: string, fn: () => Promise<void>) => Deno.test({ name: nome, fn, ...opcoes });

teste("e-mail saiu: carimba depois do envio, como notificado, pelo dominio da empresa", async () => {
  const r = await rodar({ resend: 200 });
  assertEquals(r.status, 200);
  assertEquals(r.passos, ["aviso", "email", "carimbo"]);
  assertEquals(r.carimbo?.follow_up_status, "notificado");
  assertMatch(r.remetente, /@promobrindes\.com\.br>$/);
});

for (const [nome, cenario] of [
  ["Resend recusou", { resend: 403 }],
  ["rede caiu", { resend: "cai" }],
  ["sem chave do Resend", { resend: "sem_chave" }],
  ["pessoa sem e-mail", { email: null }],
] as Array<[string, Cenario]>) {
  teste(`${nome}: nao afirma envio`, async () => {
    const r = await rodar(cenario);
    assertEquals(r.status, 200);
    assertEquals(r.passos.at(-1), "carimbo");
    assertEquals(r.carimbo?.follow_up_status, "so_no_sistema");
  });
}

teste("aviso no sistema falhou mas o e-mail saiu: carimba, para nao mandar outro amanha", async () => {
  const r = await rodar({ notificacaoFalha: true });
  assertEquals(r.carimbo?.follow_up_status, "notificado");
});

teste("nada saiu: nao carimba e tenta de novo", async () => {
  const r = await rodar({ notificacaoFalha: true, resend: 500 });
  assertEquals(r.carimbo, null);
});

teste("aviso recente sem carimbo: registra sem afirmar e-mail e sem reenviar", async () => {
  const r = await rodar({ jaAvisada: true });
  assertEquals(r.passos, ["carimbo"]);
  assertEquals(r.carimbo?.follow_up_status, "so_no_sistema");
});
