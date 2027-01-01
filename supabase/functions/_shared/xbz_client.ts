/**
 * Cliente HTTP da API XBZ Brindes (api.minhaxbz.com.br:5001).
 *
 * TrÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âªs controllers, dois esquemas de autenticaÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â§ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o:
 *  - /api/clientes/  ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ header `cnpj` + `token`   (36 req/dia ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â apenas fallback)
 *  - /api/ruiz/      ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ query `user` + `passwd`
 *  - /api/carrinho/  ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ query `_usuario` + `_senha`
 *
 * Armadilhas tratadas aqui (ver DOCS/INTEGRACOES/XBZ.md):
 *  - login sempre devolve HTTP 200 ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ validar por `Id > 0`
 *  - datas nulas chegam como "2000-01-01T00:00:00"
 *  - HTTP 425 no carrinho = conflito de estoque com corpo vÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡lido
 *  - `consultaEstoque` exige `busca` com ao menos 3 caracteres (desde nov/2026;
 *    termos curtos devolvem [] com HTTP 200 ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â o antigo hack `busca=a` morreu)
 *
 * Transporte: quem faz o HTTP ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â© o banco. GET pelo pg_net (`xbzGet`); POST, PUT e
 * DELETE pela extensÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o `http`, via `public.xbz_api_write` (`xbzWrite`).
 */
import { getBreaker } from "./circuit_breaker.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

export const XBZ_BASE = "https://api.minhaxbz.com.br:5001";

/** Sentinela usada pela XBZ para representar "sem data". */
export const XBZ_NULL_DATE = "2000-01-01T00:00:00";

const breaker = getBreaker("xbz-api", { failureThreshold: 5, cooldownMs: 30_000 });

let adminClient: ReturnType<typeof createClient> | null = null;
function admin() {
  adminClient ??= createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  return adminClient;
}

/** Teto de espera pela resposta da XBZ (a edge espera entre chamadas curtas).
 *  100s: a `consultaPedidos` (~3 MB de JSON) levou 51,0s e 50,7s em duas rodadas
 *  seguidas em 05/12/2026. Com 50s a sync era dada como falha com a XBZ
 *  respondendo 200 ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â o heartbeat nunca renovava e o `xbz_sync_stalled` ficava
 *  aberto mesmo com o dado chegando a cada 30 min. */
const XBZ_RPC_WAIT_MS = 100_000;
const XBZ_RPC_POLL_MS = 250;
/**
 * Ritmo do polling depois das primeiras consultas. A consulta de pedidos da
 * XBZ responde entre 52,7s e 53,8s depois de sair (12 de 12 respostas de
 * 328.392 B medidas em 01/01/2027); consultar de 250 em 250 ms ate o fim
 * sao ~320 RPCs por chamada, ~640 por rodada, sem ganho nenhum depois dos
 * primeiros segundos.
 */
const XBZ_RPC_POLL_RAPIDO_VEZES = 8;
const XBZ_RPC_POLL_LENTO_MS = 2_000;
/**
 * Orcamento de rodada publicado pelo chamador (ex.: `xbz-sync-pedidos`).
 * Em `globalThis` (e nao num modulo) porque cada edge embarca a sua copia de
 * `_shared/xbz_client.ts`: o handler so enxerga o estado se as duas copias
 * olharem para o mesmo objeto. Ausente = a chamada tem orcamento proprio.
 */
type RodadaXbz = { esgotou: () => boolean };

function rodadaEsgotada(): boolean {
  const g = globalThis as Record<string, unknown>;
  const r = g.__xbzRodadaXbz as RodadaXbz | undefined;
  return typeof r?.esgotou === "function" && r.esgotou() === true;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Grava a resposta em `public.xbz_api_cache` pela edge, nÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o pela funÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â§ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o SQL.
 *
 * Medido em 05/12/2026: a mesma gravaÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â§ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o feita pelo Management API (role
 * `supabase_read_only_user`) ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â© pulada em silÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âªncio ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â `INSERT ... SELECT` que lÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âª
 * `net._http_response` nÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o afeta linha nenhuma ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â e pela funÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â§ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o `SECURITY DEFINER`
 * o `SET LOCAL statement_timeout = 0` nÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o segura o teto do pool. O service_role
 * da edge nÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o passa pelo teto do PostgREST e vÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âª o erro.
 */
async function persistBody(reqId: number): Promise<boolean> {
  const res = await admin().rpc("xbz_api_cache_put", { _req_id: reqId });
  if (res.error) throw new XbzError(502, `Transporte XBZ indisponivel: ${res.error.message}`);
  const putOut = res.data as { data?: unknown } | boolean | null;
  return res.data === true ||
    (putOut && typeof putOut === "object" ? putOut.data : putOut) === true;
}

/** Normaliza o id devolvido por `xbz_api_enqueue` (bigint pode chegar como string). */
export function toRequestId(value: unknown): number | null {
  // O supabase-js do runtime entrega res.data como o corpo inteiro da RPC ({data, error});
  // o acesso direto ao PostgREST entrega o valor solto. Desembrulha uma camada.
  if (value && typeof value === "object" && "data" in value) {
    return toRequestId((value as { data: unknown }).data);
  }

  if (typeof value === "number") return Number.isSafeInteger(value) && value > 0 ? value : null;
  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    const n = Number(value.trim());
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  }
  return null;
}

/** Fatia lida por vez: 256 KB e' o teto aceito por `xbz_api_body` e cabe no statement_timeout. */
export const XBZ_BODY_CHUNK = 262_144;

/**
 * Baixa o corpo da resposta em fatias.
 *
 * Devolver o corpo inteiro no jsonb do `xbz_api_result` estourava o
 * statement_timeout de 8s do PostgREST na consultaPedidos (~522 KB) e toda
 * sync terminava em 504. O banco guarda o texto uma vez e o cliente le por
 * `substr`, fatia a fatia.
 */
async function downloadBody(reqId: number, length: number): Promise<string> {
  if (!length) return "";
  let out = "";
  for (let offset = 0; offset < length; offset += XBZ_BODY_CHUNK) {
    const { data, error } = await admin().rpc("xbz_api_body", {
      _req_id: reqId,
      _from: offset,
      _len: Math.min(XBZ_BODY_CHUNK, length - offset),
    });
    if (error) throw new XbzError(502, `Transporte XBZ indisponivel: ${error.message}`);
    // O supabase-js do runtime entrega o retorno da RPC embrulhado em `{data, error}`;
    // o acesso direto ao PostgREST entrega o valor solto. Aceita os dois.
    const pedaco = typeof data === "object" && data !== null
      ? (data as { data?: unknown }).data
      : data;
    if (typeof pedaco !== "string") break;
    out += data;
  }
  return out;
}

/**
 * GET na API da XBZ pelo banco (`xbz_api_enqueue` -> `xbz_api_result` ->
 * `xbz_api_cache_put` -> `xbz_api_body`).
 *
 * O `fetch` do runtime das edge functions chega a XBZ e recebe HTTP 200 com
 * `Id: 0` ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â a XBZ nao reconhece a origem, e o resultado e indistinguivel de
 * senha errada. Medido em 04/12/2026: a mesma URL, mesmas credenciais, pelo
 * pg_net devolve o usuario autenticado. Por isso quem faz o HTTP e o banco.
 *
 * Enfileirar e esperar sao chamadas RPC separadas de proposito: o pg_net so
 * publica a requisicao no COMMIT, e a transacao do PostgREST tem
 * statement_timeout de 8s. Enfileirar e esperar na mesma chamada nunca termina.
 */
async function xbzGet(url: string): Promise<{ status: number; text: string; ok: boolean }> {
  const enq = await admin().rpc("xbz_api_enqueue", { _url: url });
  // Resposta do PostgREST: direto (fetch cru: {data: 140019}) ou embrulhada pelo
  // supabase-js ({data: {data: 140019}, error: null}).
  if (enq.error) throw new XbzError(502, `Transporte XBZ indisponivel: ${enq.error.message}`);
  // O pg_net devolve bigint; dependendo do codificador, chega como string e `_req_id: "140019"` deixa de casar com `id = 140019` no WHERE.
  const reqId = toRequestId(enq.data);
  if (!reqId) throw new XbzError(502, "Transporte XBZ indisponivel: pedido nao enfileirado");

  type Result = {
    status: number | null;
    body: string | null;
    error: string | null;
    length?: number;
    pending?: boolean;
  };
  // Espera ate a resposta sair de `net._http_response`. O `pending` so' e'
  // falso quando o pg_net ja publicou o resultado: antes era descartado no
  // proximo laco e a resposta nunca chegava a ser lida.
  const deadline = Date.now() + XBZ_RPC_WAIT_MS;
  let payload: Result | null = null;
  // Ultimo motivo de falha do polling: entra na mensagem do 504 para nao
  // repetir meses de "sem resposta" quando o problema e' o transporte.
  let lastError = "";
  let polls = 0;
  let esperou = false;

  try {
    while (Date.now() < deadline) {
      // Orcamento da rodada (quando ha): uma sync que enfileira a consulta
      // seguinte depois de o teto da rodada estourar nunca teria a resposta lida.
      if (rodadaEsgotada()) {
        lastError = "orcamento da rodada esgotado";
        break;
      }
      // Espera curta nas primeiras consultas (resposta imediata nao paga 2s) e
      // ritmo lento depois: a XBZ so responde a consulta de pedidos por volta
      // dos 53s, entao 250 ms ate o fim so gasta RPC.
      const ritmo = polls < XBZ_RPC_POLL_RAPIDO_VEZES ? XBZ_RPC_POLL_MS : XBZ_RPC_POLL_LENTO_MS;
      const res = await admin().rpc("xbz_api_result", { _req_id: reqId });
      polls++;
      if (res.error) {
        lastError = res.error.message;
        await sleep(ritmo);
        continue;
      }
      const resOut = res.data as (Result & { data?: unknown }) | null;
      const current = (resOut && typeof resOut === "object" && "data" in resOut && resOut.data &&
          typeof resOut.data === "object"
        ? resOut.data
        : resOut) as Result | null;
      if (current && !current.pending) {
        payload = current;
        // `length` zero sem erro significa resposta publicada e ainda fora do
        // cache: grava antes de ler. (204 legitimo volta como `body` vazio.)
        //
        // Nao exigir `status != null` aqui: o ramo "publicado e ainda nao
        // gravado" de `xbz_api_result` devolve justamente `status: null` com
        // `length: 0`. Exigindo status, a gravacao nunca era chamada e toda sync
        // caia no throw 502 "sem resposta" com a XBZ tendo respondido 200
        // (medido em 06/12/2026: 14 respostas 200 em 48h, 0 gravadas).
        const semCorpoNoCache = current.body == null && !current.length && !current.error;
        if (semCorpoNoCache) {
          const gravado = await persistBody(reqId);
          if (!gravado) {
            lastError = "resposta nao gravada no cache (xbz_api_cache_put)";
            await sleep(ritmo);
            continue;
          }
          const confirm = await admin().rpc("xbz_api_result", { _req_id: reqId });
          if (confirm.error) {
            lastError = confirm.error.message;
            await sleep(ritmo);
            continue;
          }
          const confOut = confirm.data as (Result & { data?: unknown }) | null;
          payload = ((confOut && typeof confOut === "object" && "data" in confOut && confOut.data &&
              typeof confOut.data === "object"
            ? confOut.data
            : confOut) as Result | null) ?? current;
        }
        break;
      }
      esperou = true;
      await sleep(ritmo);
    }
  } finally {
    // nada a liberar: o estado da rodada pertence ao chamador
  }

  if (!payload) {
    const motivo = lastError ? `; ultima falha: ${lastError}` : `; ${polls} consultas sem resposta`;
    throw new XbzError(
      504,
      `XBZ sem resposta em ${Math.round(XBZ_RPC_WAIT_MS / 1000)}s (req ${reqId}${motivo})`,
    );
  }
  if (payload.error || payload.status == null) {
    throw new XbzError(502, `Falha de rede na XBZ: ${payload.error ?? "sem resposta"}`);
  }
  // Pedido dado como vencido pelo pg_net mas que a XBZ respondeu: 12 de 12
  // respostas grandes de 01/01/2027 chegaram 52,7s-53,8s depois do `Date`, com
  // 200 e 328.392 B. O que nao pode acontecer e' a rodada seguir para a
  // proxima chamada depois de o orcamento estourar.
  if (esperou && rodadaEsgotada()) {
    throw new XbzError(504, `Orcamento da rodada esgotado no meio da chamada XBZ (req ${reqId})`);
  }
  // O supabase-js do runtime entrega o retorno da RPC embrulhado em `{data, error}`;
  // o acesso direto ao PostgREST entrega o valor solto. `body` do resultado e'
  // sempre texto (o JSON da XBZ): desembrulha uma camada quando vier objeto.
  const bodyBruto = payload.body ?? (await downloadBody(reqId, payload.length ?? 0));
  const bodyOut = bodyBruto as unknown;
  const bodyTxt = typeof bodyOut === "object" && bodyOut !== null && "data" in (bodyOut as object)
    ? (bodyOut as { data: unknown }).data
    : bodyOut;
  const text = decodificaCorpo(typeof bodyTxt === "string" ? bodyTxt : String(bodyTxt ?? ""));
  console.error(
    "XBZDEC",
    JSON.stringify({ bodyBruto, payloadBody: payload.body, payloadLen: payload.length, text: text.slice(0, 20), textLen: text.length }),
  );
  return { status: payload.status, text, ok: payload.status >= 200 && payload.status < 300 };
}

/** A XBZ devolve o JSON como string dentro do corpo (dupla codificacao). */
function decodificaCorpo(text: string): string {
  try {
    const once = JSON.parse(text);
    if (typeof once === "string") return once;
  } catch {
    // corpo nao-JSON: fica como veio
  }
  return text;
}

/** Erros da RPC em que a escrita comprovadamente nao saiu do banco. */
const XBZ_ESCRITA_NAO_ENVIADA = new Set(["PGRST202", "42501", "22023"]);

const XBZ_RESULTADO_DESCONHECIDO =
  "Resultado desconhecido: confira carrinho/pedidos na XBZ antes de repetir";

/**
 * Tira credencial e documento de um texto antes de ele virar mensagem de erro
 * (a mensagem vai para o log da edge e para `xbz_carrinho_log`). A credencial
 * viaja na query, entao um erro que ecoe a requisicao a traz de volta.
 */
function mascarar(texto: string, url: string): string {
  let out = texto;
  const query = new URL(url).searchParams;
  for (const chave of ["_usuario", "_senha"]) {
    const valor = query.get(chave);
    if (!valor) continue;
    const formas = [
      valor,
      encodeURIComponent(valor),
      new URLSearchParams({ v: valor }).toString().slice(2),
      JSON.stringify(valor).slice(1, -1),
    ];
    for (const forma of formas) out = out.split(forma).join("***");
  }
  return out
    .replace(/(_usuario|_senha)=[^&\s"'<]*/gi, "$1=***")
    // CPF, CNPJ, RG e afins, com ou sem pontuacao.
    .replace(/\d(?:[.\-/ ]?\d){6,}/g, "***");
}

/**
 * POST/PUT/DELETE pelo banco (`xbz_api_write`, sincrona). NUNCA repete: a API da
 * XBZ nao tem chave de idempotencia, e sem resposta nao se sabe se ela executou.
 */
async function xbzWrite(
  url: string,
  method: string,
  body: string | null,
): Promise<{ status: number; text: string; ok: boolean }> {
  const { data, error } = await admin().rpc("xbz_api_write", {
    _metodo: method,
    _url: url,
    _corpo: body,
  });
  if (error) {
    // SÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³ o cÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³digo: a mensagem do banco pode trazer a URL, que leva a senha.
    if (XBZ_ESCRITA_NAO_ENVIADA.has(error.code)) {
      throw new XbzError(502, `Escrita nÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o enviada ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â  XBZ (transporte ${error.code})`);
    }
    throw new XbzError(
      504,
      `${XBZ_RESULTADO_DESCONHECIDO} (${error.code || "sem resposta do banco"})`,
    );
  }
  const res = data as { status: number | null; body: string | null; error: string | null } | null;
  if (!res || res.status == null) {
    const motivo = mascarar(res?.error ?? "sem resposta", url).slice(0, 200);
    throw new XbzError(504, `${XBZ_RESULTADO_DESCONHECIDO} (${motivo})`);
  }
  const text = decodificaCorpo(res.body ?? "");
  return { status: res.status, text, ok: res.status >= 200 && res.status < 300 };
}

export class XbzError extends Error {
  status: number;
  body: string;

  constructor(status: number, message: string, body = "") {
    super(message);
    this.name = "XbzError";
    this.status = status;
    this.body = body;
  }
}

export class XbzCircuitOpenError extends XbzError {
  constructor() {
    super(503, "IntegraÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â§ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o XBZ temporariamente indisponÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­vel (circuit breaker aberto)");
    this.name = "XbzCircuitOpenError";
  }
}

export interface XbzPortalCredentials {
  user: string;
  password: string;
}

export interface XbzResult<T> {
  data: T;
  status: number;
  /** true quando a XBZ devolveu 425 (conflito de estoque com corpo vÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡lido). */
  stockConflict: boolean;
}

type QueryValue = string | number | boolean | undefined | null;

function buildUrl(path: string, params: Record<string, QueryValue | QueryValue[]>): string {
  const url = new URL(`${XBZ_BASE}${path}`);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    // Listas (`lista_cores_id=1&lista_cores_id=2`) sÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o repetidas, como o portal faz.
    if (Array.isArray(value)) {
      for (const v of value) {
        if (v !== undefined && v !== null) url.searchParams.append(key, String(v));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

interface RequestOptions {
  /**
   * Tolerante a corpo vazio (HTTP 204 ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ `null`) e a texto puro (vira `{ message }`).
   * Usado pelo controller `expedicaoautorizacao`, que devolve 204 sem portador e
   * texto no `Revogar`.
   */
  loose?: boolean;
}

async function request<T>(
  url: string,
  init: RequestInit = {},
  opts: RequestOptions = {},
): Promise<XbzResult<T>> {
  if (!breaker.canRequest()) throw new XbzCircuitOpenError();

  const escrita = !!init.method && init.method !== "GET";
  let res: { status: number; text: string; ok: boolean };
  try {
    res = escrita
      ? await xbzWrite(url, init.method!, (init.body as string | undefined) ?? null)
      : await xbzGet(url);
  } catch (err) {
    if (err instanceof XbzError) {
      breaker.recordFailure();
      throw err;
    }
    breaker.recordFailure();
    throw new XbzError(502, `Falha de rede na XBZ: ${(err as Error).message}`);
  }

  const text = res.text; console.error("XBZREQ", JSON.stringify({ st: res.status, ok: res.ok, t: text.slice(0, 60), len: text.length, stack: String(new Error().stack).split("|").join(" | ") }));

  // 425 = conflito de estoque; o corpo ainda traz o item corrigido.
  const stockConflict = res.status === 425;

  if (!res.ok && !stockConflict) {
    if (res.status >= 500) breaker.recordFailure();
    else breaker.recordSuccess();

    const message = res.status === 403
      ? "Conta XBZ bloqueada por excesso de requisiÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â§ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âµes (limite de 36/dia da API /clientes)"
      : res.status === 401
      ? "Credenciais XBZ invÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡lidas ou token revogado"
      : `XBZ respondeu ${res.status}`;
    if (!escrita) throw new XbzError(res.status, message, text.slice(0, 500));
    // Na escrita a resposta explica a recusa. A do portador pode trazer CPF e
    // RG: nÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â© anexada. Mascara antes de cortar, para nÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o sobrar pedaÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â§o.
    const anexo = url.includes("/api/expedicaoautorizacao/")
      ? ""
      : mascarar(text, url).trim().slice(0, 200);
    throw new XbzError(res.status, anexo ? `${message}: ${anexo}` : message, anexo);
  }

  breaker.recordSuccess();

  // Escrita aceita texto puro (CancelarPedido, Revogar) e corpo vazio, que vira
  // `{ ok: true }`: as telas tratam `data: null` como "nÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o confirmado".
  let data: T;
  if (!text.trim()) {
    data = (escrita ? { ok: true } : opts.loose ? null : {}) as T;
  } else {
    try {
      data = JSON.parse(text) as T;
    } catch {
      if (!opts.loose && !escrita) {
        throw new XbzError(502, "Resposta da XBZ nÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â© JSON vÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡lido", text.slice(0, 300));
      }
      data = { message: text.trim().slice(0, 500) } as T;
    }
    if (escrita && (data === null || data === "")) data = { ok: true } as T;
  }

  return { data, status: res.status, stockConflict };
}

// ---------------------------------------------------------------- /api/ruiz/

function ruizAuth(c: XbzPortalCredentials): Record<string, QueryValue> {
  return { user: c.user, passwd: c.password, browserFingerPrint: "xbz" };
}

export interface XbzLoginResponse {
  Id: number;
  RazaoSocialNome: string | null;
  NomeFantasia: string | null;
  WebToken: string | null;
  Bloqueado: boolean;
  BloqueioMotivoDivulgado: string | null;
  [key: string]: unknown;
}

/** Flags de permissÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o retornadas pelo getToken ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â a UI deve respeitÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡-las. */
export const XBZ_PERMISSION_FLAGS = [
  "WebHabilitarAcessoPortal",
  "WebExibePreco",
  "WebExibeQuantidade",
  "WebIgnoraRestricoes",
  "WebConsultaProdutos",
  "WebConsultaPedidos",
  "WebExibePrecosPedidos",
  "WebCarrinhoInserir",
  "WebCarrinhoVisualizar",
  "WebPedidoEnviar",
] as const;

export function extractPermissions(login: XbzLoginResponse): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const flag of XBZ_PERMISSION_FLAGS) out[flag] = login[flag] === true;
  return out;
}

export async function xbzLogin(c: XbzPortalCredentials): Promise<XbzLoginResponse> {
  const { data } = await request<XbzLoginResponse>(
    buildUrl("/api/ruiz/getToken", ruizAuth(c)),
  );
  // ÃƒÆ’Ã‚Â¢Ãƒâ€¦Ã‚Â¡Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¯Ãƒâ€šÃ‚Â¸Ãƒâ€šÃ‚Â A XBZ devolve 200 mesmo com credenciais erradas ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â validar por Id.
  if (!data || typeof data.Id !== "number" || data.Id <= 0) {
    throw new XbzError(401, "Login XBZ recusado: usuÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡rio ou senha invÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡lidos");
  }
  return data;
}

export function xbzDashboard(c: XbzPortalCredentials) {
  return request<Record<string, unknown>>(buildUrl("/api/ruiz/GetDashboard", ruizAuth(c)));
}

export function xbzPessoaToken(c: XbzPortalCredentials) {
  return request<Record<string, unknown>>(buildUrl("/api/ruiz/GetPessoaToken", ruizAuth(c)));
}

export interface XbzPedidosFilters {
  idPeriodoSelecionado?: number;
  idStatusFinanceiroSelecionado?: number;
  idStatusLogisticoSelecionado?: number;
  idPessoaEmissao?: number;
  idTipoListagemSelecionada?: number;
  idMostraEntregues?: number;
  numeroPedido?: string;
}

export function xbzConsultaPedidos(c: XbzPortalCredentials, f: XbzPedidosFilters = {}) {
  return request<Array<Record<string, unknown>>>(
    buildUrl("/api/ruiz/consultaPedidos", {
      ...ruizAuth(c),
      idPeriodoSelecionado: f.idPeriodoSelecionado ?? 1,
      idStatusFinanceiroSelecionado: f.idStatusFinanceiroSelecionado ?? 0,
      idStatusLogisticoSelecionado: f.idStatusLogisticoSelecionado ?? 0,
      idPessoaEmissao: f.idPessoaEmissao ?? 0,
      idTipoListagemSelecionada: f.idTipoListagemSelecionada ?? 2,
      idMostraEntregues: f.idMostraEntregues ?? 1,
      numeroPedido: f.numeroPedido ?? "",
    }),
  );
}

export interface XbzCatalogoFilters {
  busca?: string;
  cor_id?: number;
  filtro_id?: number;
  web_tipo_id?: number;
  web_sub_tipo_id?: number;
  tema_id?: number;
  quantidade?: number;
  preco_minimo?: number;
  preco_maximo?: number;
}

/** Tamanho mÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­nimo de `busca` aceito pela XBZ; abaixo disso ela devolve [] silenciosamente. */
export const XBZ_BUSCA_MIN = 3;

export function xbzConsultaEstoque(c: XbzPortalCredentials, f: XbzCatalogoFilters = {}) {
  const busca = (f.busca ?? "").trim();
  if (busca.length < XBZ_BUSCA_MIN) {
    throw new XbzError(
      400,
      `Informe ao menos ${XBZ_BUSCA_MIN} caracteres para buscar no catÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡logo XBZ`,
    );
  }
  return request<Array<Record<string, unknown>>>(
    buildUrl("/api/ruiz/consultaEstoque", {
      ...ruizAuth(c),
      webToken: "xbz",
      browserId: 0,
      busca,
      cor_id: f.cor_id ?? 0,
      filtro_id: f.filtro_id ?? 0,
      web_tipo_id: f.web_tipo_id ?? 0,
      web_sub_tipo_id: f.web_sub_tipo_id ?? 0,
      tema_id: f.tema_id ?? 0,
      quantidade: f.quantidade ?? 0,
      preco_minimo: f.preco_minimo ?? 0,
      preco_maximo: f.preco_maximo ?? 0,
    }),
  );
}

/** Filtros facetados do `mxbzConsultaEstoque` (ids repetÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­veis na query). */
export interface XbzCatalogoListas {
  lista_cores_id?: number[];
  lista_departamentos_id?: number[];
  lista_categorias_id?: number[];
  lista_tipos_id?: number[];
  lista_familias_materiais_id?: number[];
  lista_materiais_id?: number[];
  lista_temas_grupos_id?: number[];
  lista_temas_subgrupos_id?: number[];
  lista_temas_id?: number[];
}

export interface XbzMxbzCatalogoFilters extends XbzCatalogoListas {
  busca?: string;
  filtro_id?: number;
  quantidade?: number;
  preco_minimo?: number;
  preco_maximo?: number;
}

function hasListas(f: XbzCatalogoListas): boolean {
  return Object.entries(f).some(([k, v]) =>
    k.startsWith("lista_") && Array.isArray(v) && v.length > 0
  );
}

/**
 * CatÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡logo atual do portal (nov/2026). Mesmos 35 campos do `consultaEstoque`,
 * mas em camelCase ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â aqui normalizados para PascalCase (`toPascalKeys`) para
 * que o restante do sistema veja um ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºnico formato.
 *
 * Regras observadas em 21/11/2026: `busca=a` varre o catÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡logo inteiro;
 * `busca=` vazio sÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³ devolve dados quando hÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ algum `lista_*_id`.
 */
export async function xbzMxbzConsultaEstoque(
  c: XbzPortalCredentials,
  f: XbzMxbzCatalogoFilters = {},
) {
  const busca = (f.busca ?? "").trim();
  if (!busca && !hasListas(f)) {
    throw new XbzError(
      400,
      "Informe um termo de busca ou ao menos um filtro para consultar o catÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡logo XBZ",
    );
  }
  const result = await request<Array<Record<string, unknown>>>(
    buildUrl("/api/ruiz/mxbzConsultaEstoque", {
      user: c.user,
      passwd: c.password,
      busca,
      filtro_id: f.filtro_id ?? 0,
      quantidade: f.quantidade ?? 0,
      preco_minimo: f.preco_minimo ?? 0,
      preco_maximo: f.preco_maximo ?? 0,
      lista_cores_id: f.lista_cores_id,
      lista_departamentos_id: f.lista_departamentos_id,
      lista_categorias_id: f.lista_categorias_id,
      lista_tipos_id: f.lista_tipos_id,
      lista_familias_materiais_id: f.lista_familias_materiais_id,
      lista_materiais_id: f.lista_materiais_id,
      lista_temas_grupos_id: f.lista_temas_grupos_id,
      lista_temas_subgrupos_id: f.lista_temas_subgrupos_id,
      lista_temas_id: f.lista_temas_id,
    }),
  );
  const data = Array.isArray(result.data)
    ? result.data.map((item) => toPascalKeys(item) as Record<string, unknown>)
    : [];
  return { ...result, data };
}

/** Endpoint pÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âºblico ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â nÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o exige autenticaÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â§ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o. */
export function xbzCores() {
  return request<Array<Record<string, unknown>>>(`${XBZ_BASE}/api/ruiz/produtosCores`);
}

export function xbzGetSt(produtoId: number, pessoaId: number) {
  return request<Record<string, unknown>>(
    buildUrl("/api/ruiz/getSt", { produto_id: produtoId, pessoa_id: pessoaId }),
  );
}

// ------------------------------------------------------------ /api/carrinho/

function carrinhoAuth(c: XbzPortalCredentials): Record<string, QueryValue> {
  return { _usuario: c.user, _senha: c.password };
}

function carrinhoUrl(
  action: string,
  c: XbzPortalCredentials,
  extra: Record<string, QueryValue> = {},
) {
  return buildUrl(`/api/carrinho/${action}`, { ...carrinhoAuth(c), ...extra });
}

export function xbzCarrinhoGet<T = unknown>(
  action: string,
  c: XbzPortalCredentials,
  extra: Record<string, QueryValue> = {},
) {
  return request<T>(carrinhoUrl(action, c, extra));
}

export function xbzCarrinhoWrite<T = unknown>(
  action: string,
  method: "POST" | "PUT" | "DELETE",
  c: XbzPortalCredentials,
  body?: unknown,
  extra: Record<string, QueryValue> = {},
) {
  return request<T>(carrinhoUrl(action, c, extra), {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

// -------------------------------------------------- /api/expedicaoautorizacao/
// Cadastro antecipado do portador (motorista/placa) para retirada. Substitui o
// token de retirada (`GetPessoaToken`) a partir de 23/11/2026. 1 portador ativo
// por cliente: `Autorizar` revoga o anterior automaticamente.

export interface XbzPortadorInput {
  MotoristaNome: string;
  MotoristaRg: string;
  /** SÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â³ dÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â­gitos (11). */
  MotoristaCpf: string;
  /** Normalizada: ABC1234 (antiga) ou ABC1D23 (Mercosul). */
  VeiculoPlaca: string;
  Detalhes: string;
}

/** Como a XBZ devolve o portador (camelCase no `Carregar`). */
export interface XbzPortadorRecord {
  motoristaNome?: string;
  motoristaRg?: string;
  motoristaCpf?: string;
  veiculoPlaca?: string;
  detalhes?: string;
  cadastroData?: string;
  [key: string]: unknown;
}

function expedicaoUrl(acao: string, c: XbzPortalCredentials) {
  return buildUrl(`/api/expedicaoautorizacao/${acao}`, carrinhoAuth(c));
}

/** 200 com o portador ativo ou 204 (ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ `data: null`) quando nÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o hÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¡ nenhum. */
export function xbzPortadorCarregar(c: XbzPortalCredentials) {
  return request<XbzPortadorRecord | null>(expedicaoUrl("Carregar", c), {}, { loose: true });
}

export function xbzPortadorAutorizar(c: XbzPortalCredentials, p: XbzPortadorInput) {
  return request<XbzPortadorRecord | null>(
    expedicaoUrl("Autorizar", c),
    { method: "POST", body: JSON.stringify(p) },
    { loose: true },
  );
}

/** Revoga todas as autorizaÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â§ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âµes do cliente; a XBZ responde texto. */
export function xbzPortadorRevogar(c: XbzPortalCredentials) {
  return request<{ message?: string } | null>(expedicaoUrl("Revogar", c), { method: "DELETE" }, {
    loose: true,
  });
}

/** Cancela um pedido. Desde nov/2026 o portal usa **PUT** (v5 documentava GET ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ 405). */
export function xbzCancelarPedido(c: XbzPortalCredentials, pedidoNumero: string) {
  return xbzCarrinhoWrite<unknown>("CancelarPedido", "PUT", c, undefined, {
    _pedido_numero: pedidoNumero,
  });
}

// ------------------------------------------------------------- normalizaÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â§ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â£o

/**
 * Data/hora do XBZ em ISO UTC.
 *
 * O XBZ manda data/hora SEM offset ("2026-11-20T09:15:30"). Date.parse trata essa
 * string como hora LOCAL do runtime: em UTC da 09:15:30Z; em America/Sao_Paulo da
 * 12:15:30Z. O resultado dependia do fuso de QUEM executava - a edge rodava em UTC,
 * mas o mesmo codigo rodando local (ou num teste) dava 3h de diferenca. Aqui a
 * ausencia de offset e fixada em UTC explicitamente, entao o valor e identico em
 * qualquer ambiente e igual ao que a producao ja gravava.
 */
const TEM_OFFSET = /(?:Z|[+-]\d{2}:?\d{2})$/i;

export function parseXbzDate(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  if (value.startsWith("2000-01-01T00:00:00")) return null;
  const semEspaco = value.trim().replace(" ", "T");
  const comOffset = TEM_OFFSET.test(semEspaco) ? semEspaco : `${semEspaco}Z`;
  const ts = Date.parse(comOffset);
  return Number.isNaN(ts) ? null : new Date(ts).toISOString();
}

export function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.replace(/\./g, "").replace(",", "."));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function toInt(value: unknown): number | null {
  const n = toNumber(value);
  return n === null ? null : Math.trunc(n);
}

export function toText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  return s ? s : null;
}

/**
 * Converte recursivamente chaves camelCase ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ PascalCase (`idProduto` ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ `IdProduto`),
 * como o portal faz (`chavesEmPascalCase`) com o retorno do `mxbzConsultaEstoque`.
 * Arrays e primitivos passam intactos.
 */
export function toPascalKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(toPascalKeys);
  if (!value || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const key = k ? k.charAt(0).toUpperCase() + k.slice(1) : k;
    out[key] = toPascalKeys(v);
  }
  return out;
}

/** `idLoteDebitoStatus`: 0 = pendente, 2/3 = pago. */
export function isPago(idLoteDebitoStatus: number | null): boolean {
  return idLoteDebitoStatus === 2 || idLoteDebitoStatus === 3;
}

/** Extrai a data embutida em "PAGO (06/03/26 17:48:21)". */
export function parsePagamentoLabel(label: unknown): string | null {
  if (typeof label !== "string") return null;
  const m = label.match(/(\d{2})\/(\d{2})\/(\d{2})\s+(\d{2}):(\d{2}):(\d{2})/);
  if (!m) return null;
  const [, dd, mm, yy, hh, mi, ss] = m;
  const iso = `20${yy}-${mm}-${dd}T${hh}:${mi}:${ss}Z`;
  const ts = Date.parse(iso);
  return Number.isNaN(ts) ? null : new Date(ts).toISOString();
}
