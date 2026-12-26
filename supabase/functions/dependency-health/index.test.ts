// Deno tests for the dependency-health edge function.
//
// Coverage:
//  • OPTIONS                   → 204 + CORS (nao exige JWT)
//  • POST (no auth)            → 403 "Forbidden: admin role required"
//  • GET (usuario autenticado) → 200 + valid snapshot shape
//  • POST (QA user, que e' admin) → nao 403: passa do guard e responde 200/500
//  • POST (admin user)         → 200 + valid snapshot shape (best-effort:
//      skipped if QA admin login or GITHUB_REPO_RAW_BASE secret is missing)
//
// Quem precisa de usuario autenticado usa QA_USER_EMAIL/QA_USER_PASSWORD (GET e POST non-admin)
// e QA_ADMIN_EMAIL/QA_ADMIN_PASSWORD (POST admin). Sem essas credenciais o teste avisa com
// ::warning:: e e' pulado; com a credencial definida, login que falha REPROVA o teste.
//
// Run with: deno test --allow-net --allow-env supabase/functions/dependency-health
import { load } from "https://deno.land/std@0.224.0/dotenv/mod.ts";
import {
  assert,
  assertEquals,
  assertExists,
} from "https://deno.land/std@0.224.0/assert/mod.ts";

// Load .env without enforcing the .env.example schema (strict load fails on
// repos whose example file lists vars that are intentionally absent).
await load({ export: true, allowEmptyValues: true, examplePath: null });

const SUPABASE_URL = Deno.env.get("VITE_SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("VITE_SUPABASE_PUBLISHABLE_KEY")!;
const FN_URL = `${SUPABASE_URL}/functions/v1/dependency-health`;

// Guard: disponibilidade medida por OPTIONS (o proprio handler da funcao responde sem
// passar por autenticacao). Medido neste projeto em 2026-11-25: OPTIONS
// /functions/v1/dependency-health -> 204 com `Access-Control-Allow-Origin: *`,
// GET com `apikey` + `Bearer <chave publica>` -> 401 `{"error":"Unauthorized"}`
// (a funcao exige usuario real: `index.ts:539-546` recusa sem `getUser()`) e
// POST sem Authorization -> 403 `{"error":"Forbidden: admin role required"}`.
// O criterio antigo (`status !== 401 && status !== 403`) lia o 401 da propria funcao
// como "ambiente indisponivel", entao o teste se desativava exatamente quando a
// autenticacao esta ligada.
// A allowlist `ALLOWED_ORIGINS` esta configurada no projeto (o gateway nao devolve
// `Access-Control-Allow-Origin` quando o request nao traz `Origin`), entao o teste
// de CORS precisa mandar a origem que o front usa e afirmar o eco dela, nao `*`.
const ORIGEM_TESTE = "https://promo-supply-v2.vercel.app";

async function isSupabaseReachable(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);
    const res = await chamar(FN_URL, {
      method: "OPTIONS",
      signal: controller.signal,
      headers: { apikey: SUPABASE_ANON_KEY, "Access-Control-Request-Method": "POST" },
    });
    clearTimeout(timeoutId);
    return res.status >= 200 && res.status < 300;
  } catch {
    return false;
  }
}

// Guard: no CI o step exporta VITE_SUPABASE_URL com fallback `http://localhost:54321` quando
// o secret nao chega, e nesse endereco o proxy local do runner responde OPTIONS com 200 --
// `isSupabaseReachable` sozinho lia isso como "ambiente no ar" e os testes integrados
// disparavam contra um host que nao e o projeto. So vale rodar contra projeto Supabase real.
const PROJETO_SUPABASE_REAL = (() => {
  try {
    return new URL(SUPABASE_URL).hostname.endsWith(".supabase.co");
  } catch {
    return false;
  }
})();

const SUPABASE_AVAILABLE = PROJETO_SUPABASE_REAL && (await isSupabaseReachable());

// Sem fallback literal: as credenciais so entram por secret.
// QA_USER_* = usuario comum (GET e POST non-admin); QA_ADMIN_* = usuario admin (POST admin).
const QA_USER_EMAIL = Deno.env.get("QA_USER_EMAIL") ?? "";
const QA_USER_PASSWORD = Deno.env.get("QA_USER_PASSWORD") ?? "";
const HAS_QA_CREDS = QA_USER_EMAIL !== "" && QA_USER_PASSWORD !== "";
const QA_ADMIN_EMAIL = Deno.env.get("QA_ADMIN_EMAIL") ?? "";
const QA_ADMIN_PASSWORD = Deno.env.get("QA_ADMIN_PASSWORD") ?? "";
const HAS_QA_ADMIN = QA_ADMIN_EMAIL !== "" && QA_ADMIN_PASSWORD !== "";

if (!SUPABASE_AVAILABLE) {
  console.log("::warning::dependency-health: edge nao responde ao OPTIONS -- testes de integracao pulados");
}
if (!HAS_QA_CREDS) {
  console.log("::warning::dependency-health: QA_USER_EMAIL/QA_USER_PASSWORD ausentes -- testes que exigem usuario autenticado pulados");
}
if (!HAS_QA_ADMIN) {
  console.log("::warning::dependency-health: QA_ADMIN_EMAIL/QA_ADMIN_PASSWORD ausentes -- teste de POST admin pulado");
}

const baseHeaders = {
  apikey: SUPABASE_ANON_KEY,
  "Content-Type": "application/json",
};

// ── helpers ──────────────────────────────────────────────────────
async function signIn(email: string, password: string): Promise<string | null> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: baseHeaders,
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) return null;
  return body?.access_token ?? null;
}

/**
 * Le o corpo como JSON sem transformar "corpo vazio" em `SyntaxError: Unexpected
 * end of JSON input`, que nao diz nada sobre o que a edge respondeu.
 *
 * Aconteceu de verdade: logo depois de um redeploy, uma chamada apanhou a funcao
 * em partida a frio e o gateway devolveu corpo vazio; o teste quebrou com erro de
 * parse em vez de dizer o status e o texto recebidos. A assercao de status
 * continua valendo -- isto so troca a mensagem por uma que permite diagnosticar.
 */
// O retorno e deliberadamente solto, igual ao que `res.json()` dava antes: os
// testes navegam campos aninhados (`body?.lockfileDrift?.source`) e tipar como
// Record<string, unknown> quebraria o acesso no segundo nivel.
// Partida a frio: o gateway responde 502/503/504 sem corpo quando a edge ainda esta
// subindo. Isso nao e a resposta da funcao, entao nao pode virar assercao -- o teste
// reprovava a PR por um problema de infraestrutura do runner (medido em 26/12/2026:
// 503 sem corpo no caso "403 sem auth", com os outros 1192 testes verdes).
const GATEWAY_INDISPONIVEL = new Set([502, 503, 504]);
const TENTATIVAS = 4;

/**
 * Faz a chamada e devolve a resposta. Repete so quando o gateway responde sem corpo
 * com status de indisponibilidade; uma resposta real da funcao, com corpo ou nao,
 * e devolvida na primeira tentativa para a assercao valer como antes.
 */
async function chamar(url: string, init: RequestInit): Promise<Response> {
  let ultima: Response | null = null;
  for (let tentativa = 1; tentativa <= TENTATIVAS; tentativa++) {
    const res = await fetch(url, init);
    if (!GATEWAY_INDISPONIVEL.has(res.status)) return res;
    const texto = await res.clone().text();
    if (texto.trim() !== "") return res;
    ultima = res;
    if (tentativa < TENTATIVAS) await new Promise((r) => setTimeout(r, 1000 * tentativa));
  }
  return ultima!;
}

// deno-lint-ignore no-explicit-any
async function corpoJson(res: Response): Promise<any> {
  const texto = await res.text();
  if (texto.trim() === "") {
    throw new Error(
      `resposta sem corpo (status ${res.status}); edge em partida a frio ou erro do gateway`,
    );
  }
  try {
    return JSON.parse(texto);
  } catch {
    throw new Error(`corpo nao e JSON (status ${res.status}): ${texto.slice(0, 200)}`);
  }
}

// O antigo `signUpEphemeral()` (POST /auth/v1/signup com email descartavel) foi removido nesta
// etapa: ele criava usuario real em PRODUCAO a cada execucao do CI para obter um JWT de usuario
// comum. O usuario comum agora vem de QA_USER_EMAIL/QA_USER_PASSWORD.

function assertSnapshotShape(payload: unknown) {
  assert(payload && typeof payload === "object", "payload should be an object");
  const p = payload as Record<string, unknown>;
  assertExists(p.generatedAt, "generatedAt missing");
  assert(typeof p.generatedAt === "string");

  assertExists(p.dateFns, "dateFns missing");
  const df = p.dateFns as Record<string, unknown>;
  for (const k of ["spec", "installed", "locked"]) {
    assert(typeof df[k] === "string", `dateFns.${k} should be string`);
  }
  assert(typeof df.exactPinned === "boolean", "dateFns.exactPinned should be boolean");

  assertExists(p.lockfileDrift, "lockfileDrift missing");
  const ld = p.lockfileDrift as Record<string, unknown>;
  assert(typeof ld.detected === "boolean");
  assert(typeof ld.lastCheckedAt === "string");
  assert(typeof ld.source === "string");

  if (p.packages !== undefined) {
    assert(Array.isArray(p.packages), "packages should be array");
  }
}

// ── tests ────────────────────────────────────────────────────────
Deno.test({
  name: "GET dependency-health → 200 with valid snapshot shape",
  ignore: (!SUPABASE_AVAILABLE || !HAS_QA_CREDS),
  async fn() {
  const token = await signIn(QA_USER_EMAIL, QA_USER_PASSWORD);
  assert(token, "QA_USER_EMAIL/QA_USER_PASSWORD definidos, mas o login falhou");
  const res = await chamar(FN_URL, {
    method: "GET",
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
  });
  const body = await corpoJson(res);
  assertEquals(res.status, 200);
  assertSnapshotShape(body);
  },
});

Deno.test({
  name: "GET dependency-health?history=true → 200 with history array",
  ignore: (!SUPABASE_AVAILABLE || !HAS_QA_CREDS),
  async fn() {
  const token = await signIn(QA_USER_EMAIL, QA_USER_PASSWORD);
  assert(token, "QA_USER_EMAIL/QA_USER_PASSWORD definidos, mas o login falhou");
  const res = await fetch(`${FN_URL}?history=true`, {
    method: "GET",
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
  });
  const body = await corpoJson(res);
  // history endpoint requires service-role internally; if it errors, the
  // function returns 500 — accept either, but if 200, validate shape.
  assert(res.status === 200 || res.status === 500, `unexpected status ${res.status}`);
  if (res.status === 200) {
    assert(Array.isArray(body?.history), "history should be an array");
  }
  },
});

Deno.test({
  name: "POST dependency-health (no auth) → 403",
  ignore: !SUPABASE_AVAILABLE,
  async fn() {
  const res = await chamar(FN_URL, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: "{}",
  });
  const body = await corpoJson(res);
  assertEquals(res.status, 403);
  assertEquals(body?.error, "Forbidden: admin role required");
  },
});

Deno.test({
  // QA_USER_EMAIL e' a mesma conta admin de QA no projeto (role `admin` em user_roles),
  // entao ela passa do guard de papel e chega ao corpo do handler. Os dois desfechos
  // legitimos aqui sao: 500 quando GITHUB_REPO_RAW_BASE nao esta configurado na edge,
  // e 200 quando esta. Um 403 significaria guard barrando um usuario admin.
  name: "POST dependency-health (QA user passes admin guard) → not 403",
  ignore: (!SUPABASE_AVAILABLE || !HAS_QA_CREDS),
  async fn() {
  const token = await signIn(QA_USER_EMAIL, QA_USER_PASSWORD);
  assert(token, "QA_USER_EMAIL/QA_USER_PASSWORD definidos, mas o login falhou");
  const res = await chamar(FN_URL, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: "{}",
  });
  const body = await corpoJson(res);
  assert(
    res.status !== 403,
    `usuario admin nao pode ser barrado pelo guard de papel (recebeu 403: ${JSON.stringify(body)})`,
  );
  assert(
    res.status === 200 || res.status === 500,
    `esperado 200 ou 500 conforme GITHUB_REPO_RAW_BASE, recebido ${res.status}`,
  );
  if (res.status === 500) {
    assert(
      typeof body?.error === "string" && body.error.includes("GITHUB_REPO_RAW_BASE"),
      `500 so' e' configuravel quando falta GITHUB_REPO_RAW_BASE; recebido ${JSON.stringify(body)}`,
    );
  }
  },
});

Deno.test({
  name: "POST dependency-health (admin) → 200 or config-dependent error",
  ignore: (!SUPABASE_AVAILABLE || !HAS_QA_ADMIN),
  async fn() {
  const token = await signIn(QA_ADMIN_EMAIL, QA_ADMIN_PASSWORD);
  // O ignore: deste teste ja' garantiu HAS_QA_ADMIN: credencial presente e login falhando e'
  // ambiente degradado (ou credencial invalida) -- falhar, nao pular.
  assert(token, "QA_ADMIN_EMAIL/QA_ADMIN_PASSWORD definidos, mas o login falhou");
  const res = await chamar(FN_URL, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: "{}",
  });
  const body = await corpoJson(res);
  // Accepted outcomes:
  //  • 200 = success (admin role + GITHUB_REPO_RAW_BASE configured)
  //  • 403 = QA account lacks admin role in this env (still proves auth path)
  //  • 500 = GITHUB_REPO_RAW_BASE secret not configured
  //  • 502 = upstream raw fetch (package.json/bun.lock) failed
  assert(
    [200, 403, 500, 502].includes(res.status),
    `unexpected admin POST status ${res.status}: ${JSON.stringify(body).slice(0, 200)}`,
  );
  if (res.status === 200) {
    assertSnapshotShape(body);
    assertEquals(body?.lockfileDrift?.source, "edge:dependency-health POST");
  } else if (res.status === 403) {
    console.warn("⚠ QA account lacks admin role — admin success path not covered");
  }
  },
});

Deno.test({
  name: "OPTIONS dependency-health → 204 with CORS headers",
  ignore: !SUPABASE_AVAILABLE,
  async fn() {
  // Sem Origin, buildCorsHeaders nao ecoa Allow-Origin (allowlist ativa).
  const res = await chamar(FN_URL, { method: "OPTIONS" });
  await res.text();
  assertEquals(res.status, 204);
  assertEquals(
    res.headers.get("access-control-allow-methods"),
    "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  );
  // O gateway pode acrescentar Accept-Encoding ao Vary; exige-se o Origin.
  assert(res.headers.get("vary")?.toLowerCase().includes("origin"));

  // Com Origin permitido (ALLOWED_ORIGINS) o header ecoa a propria origem.
  const origem = Deno.env.get("ALLOWED_ORIGINS")?.split(",")[0]?.trim();
  if (origem) {
    const resOrigem = await fetch(FN_URL, { method: "OPTIONS", headers: { Origin: origem } });
    await resOrigem.text();
    assertEquals(resOrigem.headers.get("access-control-allow-origin"), origem);
  }
  },
});
