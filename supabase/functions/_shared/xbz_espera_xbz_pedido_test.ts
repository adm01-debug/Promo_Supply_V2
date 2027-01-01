/**
 * E593: a consulta de pedidos da XBZ responde ~53s depois de sair (12 de 12
 * respostas grandes de 01/01/2027: 52,7s-53,8s depois do cabecalho `Date`,
 * 200, 328.392 B), mas o pg_net corta o pedido em 60s. O polling antigo
 * consultava `xbz_api_result` a cada 250ms e, ao estourar o teto de 100s,
 * dizia "XBZ sem resposta em 100s (req 214315; 318 consultas sem resposta)"
 * mesmo com a resposta ja publicada, e a rodada comecava outro pedido.
 *
 * Este teste executa `xbzConsultaPedidos` de verdade. O `fetch` global e'
 * substituido por um PostgREST falso: nada sai para a rede. O supabase-js v2
 * embrulha o retorno da RPC em `{ data: <retorno>, error }`.
 *
 *  - o ritmo passa de 250ms para 2s depois das primeiras consultas;
 *  - a resposta publicada aos ~53s e' devolvida (sem 504);
 *  - quando o teto da rodada estoura no meio da espera, a chamada devolve 504
 *    sem enfileirar outro pedido.
 */
import { assert, assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { xbzConsultaPedidos, XbzError, type XbzPortalCredentials } from "./xbz_client.ts";

// O supabase-js prende o `fetch` e o breaker em um cliente singleton do modulo.
// Para cada teste ter um estado limpo, o teste 2 carrega uma instancia propria do
// modulo (query string diferente) em vez de reusar a do teste 1.
const MODULO_2 = "./xbz_client.ts?t=2";

const CRED: XbzPortalCredentials = { user: "compras@empresa.com", password: "S3nh@ secreta&1" };

// No supabase-js 2.49.4 carregado aqui, `rpc()` entrega o corpo inteiro em
// `.data` (`{data: <retorno>, error}`); o xbzGet le `.data.data`, o valor da
// funcao. Os wrappers deste teste aceitam os dois formatos.
function lerRpc(res: any): unknown {
  const v = res?.data;
  return v && typeof v === "object" && !Array.isArray(v) && "data" in v && "error" in v &&
      Object.keys(v).length === 2
    ? v.data
    : v;
}

function rpcOk(retorno: unknown) {
  // Resposta do PostgREST para `rpc()`: `{ data: <retorno>, error: null }`.
  return new Response(JSON.stringify({ data: retorno, error: null }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

interface Cenario {
  publicaNaConsulta: number;
  esgotaNaConsulta?: number;
  // Consultas do xbz_api_result (republicacao) antes da confirmacao do cache
  // contar; a confirmacao nao pode gastar o ritmo do polling.
  consultasAntesDaConfirmacao?: number;
}

function stRodada(): unknown {
  return (globalThis as Record<string, unknown>).__xbzRodadaXbz;
}
function instalar(cenario: Cenario) {
  const st = {
    consultas: 0,
    enfileirados: 0,
    ora: [] as number[],
    rpcAtual: 0,
    rodada: null as null | (() => boolean),
  };
  const cache = new Map<
    number,
    {
      status: number | null;
      body: string | null;
      error: string | null;
      length: number;
      pending: boolean;
    }
  >();
  const fetchFalso = (input: string | URL | Request, init?: RequestInit) => {
    const url = String(
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url,
    );
    let args: Record<string, unknown> = {};
    try {
      args = init?.body ? JSON.parse(String(init.body)) : {};
    } catch {
    }
    if (url.endsWith("/rpc/xbz_api_enqueue")) {
      st.enfileirados++;
      const reqId = 9000 + st.enfileirados;
      st.rpcAtual = reqId;
      cache.set(reqId, { status: null, body: null, error: null, length: 0, pending: true });
      // Dois formatos aceitos pelo xbzGet: numero direto (producao) ou objeto
      // embrulhado (o que o supabase-js 2.49.4 desta maquina entrega em `.data`).
      return Promise.resolve(rpcOk(reqId));
    }
    if (url.endsWith("/rpc/xbz_api_result") && Number(args._req_id) === st.rpcAtual) {
      st.consultas++;
      st.ora.push(Date.now());
      if (cenario.esgotaNaConsulta && st.consultas >= cenario.esgotaNaConsulta && !st.rodada) {
        st.rodada = () => st.consultas >= cenario.esgotaNaConsulta!;
        (globalThis as Record<string, unknown>).__xbzRodadaXbz = { esgotou: st.rodada };
      }
      const reqId = Number(args._req_id);
      const slot = cache.get(reqId)!;
      if (slot.pending && st.consultas >= cenario.publicaNaConsulta) {
        slot.pending = false;
      }
      return Promise.resolve(
        rpcOk({
          status: slot.status,
          body: slot.body,
          error: slot.error,
          length: slot.length,
          pending: slot.pending,
        }),
      );
    }
    if (url.endsWith("/rpc/xbz_api_cache_put")) {
      const reqIdPut = Number(args._req_id);
      const slot = cache.get(reqIdPut);
      if (!slot || slot.pending) return Promise.resolve(rpcOk(null));
      // JSON valido: o cliente recusa texto puro na leitura (como a XBZ).
      const corpo = JSON.stringify([{ ok: true }]);
      Object.assign(slot, { status: 200, body: corpo, length: corpo.length, error: null });
      return Promise.resolve(rpcOk(true));
    }
    if (url.endsWith("/rpc/xbz_api_body")) {
      const slot = cache.get(Number(args._req_id));
      if (!slot || slot.body == null) return Promise.resolve(rpcOk(null));
      const from = Number(args._from ?? 0);
      const len = Number(args._len ?? slot.body.length);
      return Promise.resolve(rpcOk({ data: slot.body.slice(from, from + len), error: null }));
    }
    return Promise.resolve(
      new Response(
        JSON.stringify({ code: "PGRST202", message: `rpc inesperada ${url.slice(-40)}` }),
        { status: 404, headers: { "content-type": "application/json" } },
      ),
    );
  };
  return { st, fetchFalso };
}

Deno.test("E593: polling rapido no inicio, lento depois (2s) e a resposta publicada aos ~53s e devolvida", async () => {
  Deno.env.set("SUPABASE_URL", "https://fake.supabase.co");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "fake-service-role");
  delete (globalThis as Record<string, unknown>).__xbzRodadaXbz;
  const c = instalar({ publicaNaConsulta: 46, consultasAntesDaConfirmacao: 2 });
  const originalFetch = globalThis.fetch;
  globalThis.fetch = c.fetchFalso as typeof fetch;
  try {
    const r = await xbzConsultaPedidos(CRED);
    assertEquals(r.status, 200);
    assertEquals(r.data, [{ ok: true }] as unknown as Record<string, unknown>[]);
    assertEquals(c.st.enfileirados, 1);
    assertEquals(c.st.consultas, 47);
    const gaps = c.st.ora.slice(1).map((t, i) => t - c.st.ora[i]);
    console.log(
      "gaps(ms):",
      gaps.slice(0, 3).join(","),
      "...",
      gaps.slice(8, 12).join(","),
      "...",
      gaps.slice(-3).join(","),
    );
    assert(
      gaps.slice(0, 5).every((g) => g >= 180 && g < 700),
      `primeiros intervalos deveriam ser ~250ms: ${gaps.slice(0, 5)}`,
    );
    assert(
      gaps.slice(10, 14).every((g) => g >= 1700),
      `intervalos depois das primeiras deveriam ser ~2s: ${gaps.slice(10, 14)}`,
    );
    assert(
      gaps.every((g) => g < 3000),
      `nenhum intervalo deveria passar de 2s: ${Math.max(...gaps)}`,
    );
  } finally {
    globalThis.fetch = originalFetch;
    delete (globalThis as Record<string, unknown>).__xbzRodadaXbz;
  }
});

Deno.test("E593: teto da rodada estourado no meio da espera encerra com 504 e nao enfileira outro pedido", async () => {
  Deno.env.set("SUPABASE_URL", "https://fake.supabase.co");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "fake-service-role");
  delete (globalThis as Record<string, unknown>).__xbzRodadaXbz;
  const c = instalar({ publicaNaConsulta: 99, esgotaNaConsulta: 3 });
  const originalFetch = globalThis.fetch;
  globalThis.fetch = c.fetchFalso as typeof fetch;
  try {
    const mod = await import(MODULO_2) as typeof import("./xbz_client.ts");
    const err = await assertRejects(() => mod.xbzConsultaPedidos(CRED), Error);
    assertEquals(c.st.enfileirados, 1);
    assert(
      c.st.consultas <= 4,
      `polling deveria parar ao estourar a rodada, foi ate ${c.st.consultas} consultas`,
    );
    const falha = err as XbzError;
    assert(
      falha.status === 504 && /orcamento da rodada esgotado/i.test(err.message),
      `esperado 504 de orcamento, veio: ${falha.status} ${err.message}`,
    );
  } finally {
    globalThis.fetch = originalFetch;
    delete (globalThis as Record<string, unknown>).__xbzRodadaXbz;
  }
});
