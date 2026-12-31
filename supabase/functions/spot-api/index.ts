/**
 * spot-api — integração com a API oficial SPOT / Stricker.
 *
 * Ações: `createOrder`, `getOrders` e `status`. É o ÚNICO ponto que fala com
 * ws.spotgifts.com.br; toda chamada abre linha em `spot_api_sync_log` porque a
 * API tem cota diária.
 *
 * INT-01 (etapas 163-166): o catálogo NÃO é mais sincronizado aqui. Catálogo,
 * preço e estoque do fornecedor vêm do PIM (Promo Gifts V4), lidos pela view
 * `v_compras_catalogo` através do `external-db-bridge`. As ações `syncCatalog`,
 * `syncCustomization` e `syncStock` e o espelho local (`spot_produtos`,
 * `spot_skus`, `spot_customization_options`, `spot_estoque`) deixaram de existir.
 *
 * Restrições respeitadas:
 *  - /Orders: cron a cada 30 min (`getOrders`)
 *  - token válido 24h, reaproveitado via spot_sessions
 */
import { buildCorsHeaders, timingSafeEqualStr } from "../_shared/security.ts";
import { buildResponseHeaders } from "../_shared/http.ts";
import { analisarTextoJson, ehErroDeContrato, respostaDeContrato } from "../_shared/contrato_erro.ts";
import { SpotApiContract } from "../_shared/contracts.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { EdgeLogger } from "../_shared/logger.ts";
import { checkRateLimit, rateLimitedResponse } from "../_shared/rate_limit.ts";
import { retry } from "../_shared/retry.ts";
import {
  assignInternalReferences,
  buildInternalReference,
  describeSpotError,
  erroAposReautenticacao,
  shouldRetrySpot,
  upsertBatchedSpotPedidos,
  SpotUpsertError,
  evaluateQuota,
  parseSpotDate,
  parseSpotDecimal,
  readOrdersDetails,
  SPOT_ORDER_STATUSES,
  SPOT_ORDERS_PAGE,
} from "../_shared/spot_api.ts";

const BASE_URL = (Deno.env.get("SPOT_API_BASE_URL") ?? "https://ws.spotgifts.com.br/api/v1SSL").replace(/\/+$/, "");
const ACCESS_KEY = Deno.env.get("SPOT_API_ACCESS_KEY") ?? "";
const LANG = "PT";
const REQUEST_TIMEOUT_MS = 120_000; // payloads de catálogo chegam a dezenas de MB
const SESSION_TTL_MS = 23 * 60 * 60 * 1000; // 24h com margem
const ALLOWED_ROLES = ["admin", "coordinator", "buyer"] as const;

type Action = "createOrder" | "getOrders" | "status";

const VALID_ACTIONS: ReadonlySet<string> = new Set<Action>([
  "createOrder",
  "getOrders",
  "status",
]);

/** Ações que o cron pode disparar com a service role key (sem usuário). */
// `getOrders` é a única ação de leitura de pedidos: é ela que popula
// `spot_pedidos` — até 2026-11-21 nenhum cron a chamava e a tabela ficou
// permanentemente vazia (0 linhas com 1279 produtos sincronizados). É leitura
// idempotente (upsert por `spot_order_id`), sem efeito financeiro — diferente de
// `createOrder`, que segue fora da lista por criar compromisso de compra.
//
// INT-01 (etapas 163-166): `syncCatalog`, `syncCustomization` e `syncStock`
// saíram daqui. O catálogo de compras passou a ser lido do PIM
// (`v_compras_catalogo`, via external-db-bridge) e o espelho local
// (`spot_produtos`/`spot_skus`/`spot_estoque`/`spot_customization_options`)
// deixou de ser alimentado.
const CRON_ACTIONS: ReadonlySet<string> = new Set<Action>([
  "getOrders",
]);

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

function admin(): SupabaseClient {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
}

/* ------------------------------------------------------------------ *
 * Autenticação do chamador
 * ------------------------------------------------------------------ */

interface Caller {
  userId: string | null;
  isCron: boolean;
  /**
   * Empresa do chamador (EDGA-10). Nunca vem do cliente: o humano e resolvido em
   * `user_tenants` e o cron na empresa unica do projeto. `null` = nao resolvida —
   * nesse caso nada e gravado em nome de empresa (ver `createOrder`).
   */
  tenantId: string | null;
}

/**
 * Empresa do projeto no caminho sem usuario (cron / service role).
 *
 * Diferente da XBZ, a SPOT nao tem credencial por empresa: a conta e unica para o
 * projeto. Por isso so resolvemos quando existe exatamente UMA empresa cadastrada
 * (`null` com zero ou com varias) — nunca adivinhamos o dono de um pedido.
 */
async function resolveIntegrationTenantId(db: SupabaseClient): Promise<string | null> {
  const { data, error } = await db.from("tenants").select("id").limit(2);
  if (error || !data || data.length !== 1) return null;
  return (data[0] as { id: string }).id;
}

/**
 * Empresa do usuario autenticado, sempre lida de `user_tenants`.
 *
 * Nao usamos `getTenantId` de `_shared/security.ts` porque ele lanca quando o
 * usuario nao tem vinculo: aqui a ausencia de vinculo so precisa barrar a acao de
 * escrita (`createOrder`), nao as sincronizacoes de catalogo, que sao do projeto.
 */
async function resolveUserTenantId(db: SupabaseClient, userId: string): Promise<string | null> {
  const { data, error } = await db
    .from("user_tenants")
    .select("tenant_id, is_default")
    .eq("user_id", userId)
    .order("is_default", { ascending: false })
    .limit(1);
  if (error) throw new HttpError(500, "Falha ao resolver a empresa do usuário");
  return ((data?.[0] as { tenant_id?: string } | undefined)?.tenant_id) ?? null;
}

async function authorize(req: Request, db: SupabaseClient, action: string): Promise<Caller> {
  // Agendador interno (pg_cron): chave dedicada, sem service role key exposta no SQL.
  const cronKey = req.headers.get("x-spot-cron-key");
  const expectedCronKey = Deno.env.get("SPOT_CRON_KEY");
  if (cronKey && expectedCronKey && timingSafeEqualStr(cronKey, expectedCronKey)) {
    if (!CRON_ACTIONS.has(action)) throw new HttpError(403, "Ação não permitida para chamadas agendadas");
    return { userId: null, isCron: true, tenantId: await resolveIntegrationTenantId(db) };
  }

  const header = req.headers.get("authorization") ?? req.headers.get("Authorization") ?? "";
  if (!header.startsWith("Bearer ")) throw new HttpError(401, "Não autorizado: token ausente");
  const token = header.slice(7).trim();
  if (!token) throw new HttpError(401, "Não autorizado: token inválido");


  // Cron/serviço: service role key chamando um sync agendado.
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (serviceKey && timingSafeEqualStr(token, serviceKey)) {
    if (!CRON_ACTIONS.has(action)) throw new HttpError(403, "Ação não permitida para chamadas de serviço");
    return { userId: null, isCron: true, tenantId: await resolveIntegrationTenantId(db) };
  }

  const { data, error } = await db.auth.getUser(token);
  if (error || !data?.user) throw new HttpError(401, "Não autorizado: sessão inválida");
  const userId = data.user.id;

  const { data: roles, error: roleError } = await db
    .from("user_roles")
    .select("role")
    .eq("user_id", userId);
  if (roleError) throw new HttpError(500, "Falha ao verificar permissões");

  const allowed = (roles ?? []).some((r: { role: string }) => (ALLOWED_ROLES as readonly string[]).includes(r.role));
  if (!allowed) throw new HttpError(403, "Permissão insuficiente para a integração SPOT");

  return { userId, isCron: false, tenantId: await resolveUserTenantId(db, userId) };
}

/* ------------------------------------------------------------------ *
 * Sessão / token SPOT (cache em spot_sessions)
 * ------------------------------------------------------------------ */

const SESSION_TAG = "spot-api-token";

async function authenticate(db: SupabaseClient, logger: EdgeLogger): Promise<string> {
  if (!ACCESS_KEY) throw new HttpError(500, "SPOT_API_ACCESS_KEY não configurada");
  const res = await fetch(`${BASE_URL}/AuthenticateClient?accessKey=${encodeURIComponent(ACCESS_KEY)}`, {
    signal: AbortSignal.timeout(30_000),
  });
  const json = await res.json().catch(() => null);
  const err = describeSpotError(json?.ErrorCode, json?.ErrorMessage);
  if (err) throw new HttpError(502, err.message);
  const token = String(json?.Token ?? "");
  // A SPOT recusa AuthenticateClient em rajada (ver 20261221) e responde sem
  // Token. Sessao valida em `spot_sessions` ainda serve — mas so a que a SPOT
  // ainda nao recusou: quem gera erro 22/13/12 fica com is_valid = false e nao
  // volta por aqui.
  if (!token) {
    const { data: fallback } = await db
      .from("spot_sessions")
      .select("session_cookie")
      .eq("is_valid", true)
      .contains("metadata", { tag: SESSION_TAG })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const previous = fallback?.session_cookie as string | undefined;
    if (previous) {
      logger.warn("API SPOT nao devolveu token novo — seguindo com a sessao em cache");
      return previous;
    }
    throw new HttpError(502, "API SPOT não devolveu token de sessão");
  }

  await db.from("spot_sessions").update({ is_valid: false }).eq("is_valid", true)
    .contains("metadata", { tag: SESSION_TAG });
  await db.from("spot_sessions").insert({
    session_cookie: token,
    is_valid: true,
    metadata: { tag: SESSION_TAG },
  });

  logger.info("Novo token SPOT obtido");
  return token;
}

async function getToken(db: SupabaseClient, logger: EdgeLogger, forceNew = false): Promise<string> {
  if (!forceNew) {
    const { data } = await db
      .from("spot_sessions")
      .select("session_cookie, created_at")
      .eq("is_valid", true)
      .contains("metadata", { tag: SESSION_TAG })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const cached = data?.session_cookie as string | undefined;
    const age = data?.created_at ? Date.now() - new Date(data.created_at as string).getTime() : Infinity;

    if (cached && age < SESSION_TTL_MS) return cached;
    if (cached) logger.warn("Token SPOT em cache vencido — reautenticando");
  }
  return authenticate(db, logger);
}

/**
 * Cria uma sessao nova esperando a SPOT liberar a anterior.
 *
 * A SPOT aceita `AuthenticateClient` e devolve um Token novo, mas deixa o
 * anterior levar erro 22 por alguns instantes — e um erro 22 nao pede
 * reautenticacao de novo, entao o ciclo do cron morria no meio das 8
 * consultas de status e perdia justamente os status que faltavam
 * (20261225: 40 de 59 ciclos em 24h entregaram menos que 8).
 *
 * Medido em 25/12: 8 consultas com 2s entre elas e a sessao antiga
 * aguentaram; 2 ciclos iniciados no mesmo minuto e nao. Esperar 3s cobre
 * qualquer uso isolado (8 x 2s) sem estourar `maxDuration` (8 x 5s = 40s
 * de espera, + ~8s de rede).
 */
const MIN_SPOT_INTERVAL_MS = 3000;
let lastSpotCallAt = 0;

async function authenticatePaced(db: SupabaseClient, logger: EdgeLogger): Promise<string> {
  for (;;) {
    const wait = lastSpotCallAt + MIN_SPOT_INTERVAL_MS - Date.now();
    if (wait <= 0) break;
    await new Promise((r) => setTimeout(r, wait));
  }
  // Reserva o slot ANTES da chamada, nao depois: dois ciclos concorrentes no
  // mesmo isolate nao pegam o mesmo horario e saem em rajada.
  lastSpotCallAt = Date.now();
  return authenticate(db, logger);
}


/* ------------------------------------------------------------------ *
 * Chamada com guarda de quota + tratamento de erros oficiais
 * ------------------------------------------------------------------ */

async function usedToday(db: SupabaseClient, endpoint: string): Promise<number> {
  // Reset da quota é 00h00 UTC-3.
  const now = new Date();
  const brt = new Date(now.getTime() - 3 * 3600_000);
  const startBrt = new Date(Date.UTC(brt.getUTCFullYear(), brt.getUTCMonth(), brt.getUTCDate()));
  const since = new Date(startBrt.getTime() + 3 * 3600_000).toISOString();

  const { count } = await db
    .from("spot_api_sync_log")
    .select("id", { count: "exact", head: true })
    .eq("endpoint", endpoint)
    // A recusa nao chega ao fornecedor, logo nao consome a cota dele.
    .neq("status", "quota_blocked")
    .gte("called_at", since);
  return count ?? 0;
}

async function logCall(
  db: SupabaseClient,
  entry: {
    endpoint: string;
    action: string;
    status: string;
    errorCode?: string | null;
    errorMessage?: string | null;
    records?: number;
    durationMs?: number;
  },
): Promise<void> {
  await db.from("spot_api_sync_log").insert({
    endpoint: entry.endpoint,
    action: entry.action,
    status: entry.status,
    error_code: entry.errorCode ?? null,
    error_message: entry.errorMessage ?? null,
    records_processed: entry.records ?? 0,
    duration_ms: entry.durationMs ?? null,
  });
}

interface CallOptions {
  method?: "GET" | "POST";
  body?: unknown;
  query?: Record<string, string>;
  /** Endpoints ilimitados podem pular a checagem de quota. */
  skipQuota?: boolean;
}

/**
 * A cota do fornecedor conta requisicao HTTP, nao chamada logica: cada retry e
 * cada reautenticacao consomem cota. Por isso a linha nasce ANTES do fetch
 * (status "attempt") e e fechada com o resultado daquela tentativa — uma linha
 * por requisicao enviada.
 */
async function openAttempt(db: SupabaseClient, endpoint: string, action: string): Promise<string | null> {
  const { data, error } = await db
    .from("spot_api_sync_log")
    .insert({ endpoint, action, status: "attempt" })
    .select("id")
    .maybeSingle();
  if (error) return null;
  return (data as { id: string } | null)?.id ?? null;
}

async function closeAttempt(
  db: SupabaseClient,
  id: string | null,
  result: { status: "success" | "error"; errorCode?: string | null; errorMessage?: string | null; durationMs: number },
): Promise<void> {
  if (!id) return;
  await db
    .from("spot_api_sync_log")
    .update({
      status: result.status,
      error_code: result.errorCode ?? null,
      error_message: result.errorMessage ?? null,
      duration_ms: result.durationMs,
    })
    .eq("id", id);
}

async function callSpot<T = Record<string, unknown>>(
  db: SupabaseClient,
  logger: EdgeLogger,
  endpoint: string,
  action: string,
  opts: CallOptions = {},
): Promise<T> {
  if (!opts.skipQuota) {
    const verdict = evaluateQuota(endpoint, await usedToday(db, endpoint));
    if (!verdict.allowed) {
      await logCall(db, { endpoint, action, status: "quota_blocked", errorMessage: verdict.reason });
      throw new HttpError(429, verdict.reason!);
    }
  }

  let token = await getToken(db, logger);
  let authFailures = 0;
  const REAUTH_PER_CALL = 1;

  const execute = async (currentToken: string): Promise<T> => {
    const attemptStarted = Date.now();
    const attemptId = await openAttempt(db, endpoint, action);
    try {
      const params = new URLSearchParams({ token: currentToken, lang: LANG, ...(opts.query ?? {}) });
      const url = `${BASE_URL}/${endpoint}?${params.toString()}`;
      // Mesmo intervalo da reautenticacao: com 8 chamadas em serie (getOrders)
      // a SPOT derrubava a sessao por volume, nao por token invalido.
      const pacing = lastSpotCallAt + MIN_SPOT_INTERVAL_MS - Date.now();
      if (pacing > 0) await new Promise((r) => setTimeout(r, pacing));
      lastSpotCallAt = Date.now();
      const res = await fetch(url, {
        method: opts.method ?? "GET",
        headers: opts.body ? { "Content-Type": "application/json" } : undefined,
        body: opts.body ? JSON.stringify(opts.body) : undefined,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`SPOT HTTP ${res.status}`);
      const json = (await res.json()) as Record<string, unknown>;
      const err = describeSpotError(json?.ErrorCode, json?.ErrorMessage as string | undefined);
      if (err) {
        const tagged = new Error(err.message) as Error & { spot?: ReturnType<typeof describeSpotError> };
        tagged.spot = err;
        throw tagged;
      }
      await closeAttempt(db, attemptId, { status: "success", durationMs: Date.now() - attemptStarted });
      return json as T;
    } catch (error: unknown) {
      const spot = (error as { spot?: ReturnType<typeof describeSpotError> }).spot;
      await closeAttempt(db, attemptId, {
        status: "error",
        errorCode: spot?.code ?? null,
        errorMessage: error instanceof Error ? error.message : String(error),
        durationMs: Date.now() - attemptStarted,
      });
      throw error;
    }
  };

  try {
    return await retry(
      async () => {
        try {
          return await execute(token);
        } catch (error: unknown) {
          const spot = (error as { spot?: ReturnType<typeof describeSpotError> }).spot;
          if (spot?.reauth) {
            // Erro 22/13/12 = a SPOT recusou o token que mandamos. A troca
            // espera dois erros para nao reautenticar em rajada, mas
            // `authFailures` e' local da chamada: como cada ciclo do cron faz
            // UMA chamada, o contador nunca chegava a 2 e o token invalido
            // ficava em cache — 32 ciclos seguidos falharam com erro 22
            // (20261223). Renova na primeira vez e, no maximo, uma vez por
            // chamada; o terceiro erro 22 vira falha de verdade.
            authFailures += 1;
            if (authFailures > REAUTH_PER_CALL) {
              const persistente = new Error(
                "SPOT recusou o token mesmo apos reautenticar ? AccessKey ou conta SPOT",
              ) as Error & { spot?: unknown };
              persistente.spot = undefined;
              throw persistente;
            }
            const recusado = token;
            // Invalida ANTES de pedir outro: se a SPOT responder sem Token, o
            // fallback de `authenticate` devolveria justamente o token recusado.
            if (recusado) {
              await db.from("spot_sessions").update({ is_valid: false })
                .eq("session_cookie", recusado).eq("is_valid", true);
            }
            token = await authenticatePaced(db, logger);
            // Reaproveita o retry do backoff exponencial em vez de reexecutar na
            // hora: a SPOT rejeita a chamada seguinte quando o token trocou ha
            // milissegundos, e a reautenticacao em rajada devolvia HTTP 502.
            // `retryable: true` e obrigatorio: sem `spot`, `shouldRetry` cai
            // no teste de mensagem (timeout|network|5xx) e a mensagem do 22
            // ("Sessao SPOT invalida - reautenticando") nao casa, entao a
            // chamada morria aqui e derrubava o resto do ciclo. O token ja foi
            // trocado acima, repetir e exatamente o comportamento certo.
            throw erroAposReautenticacao(error, spot);
          }
          throw error;
        }
      },
      {
        retries: 3,
        baseDelayMs: 500,
        maxDelayMs: 8000,
        shouldRetry: shouldRetrySpot,
      },
    );
  } catch (error: unknown) {
    // Sucesso/erro ja foram gravados por tentativa em `execute`; aqui so
    // traduzimos o desfecho da chamada logica para o cliente HTTP.
    throw new HttpError(502, error instanceof Error ? error.message : String(error));
  }
}


/* ------------------------------------------------------------------ *
 * Ações
 * ------------------------------------------------------------------ */

interface CreateOrderInput {
  order: Array<Record<string, unknown>>;
  destination: Record<string, unknown>;
  courier?: string;
  shippingDate?: string;
  noShipping?: string;
  test?: boolean;
}

async function createOrder(
  db: SupabaseClient,
  logger: EdgeLogger,
  input: CreateOrderInput,
  tenantId: string,
) {
  const internalReference = buildInternalReference();
  const payload = {
    order: input.order,
    destination: input.destination,
    courier: input.courier ?? "Economy",
    internalReference,
    shippingDate: input.shippingDate,
    noShipping: input.noShipping ?? "false",
  };

  const response = await callSpot<Record<string, unknown>>(db, logger, "OrderV1", "createOrder", {
    method: "POST",
    body: payload,
    query: input.test ? { test: "true" } : {},
    skipQuota: true,
  });

  const details = readOrdersDetails(response);
  const first = details[0] ?? {};
  const orderStamp = String(first.OrderStamp ?? "");

  if (orderStamp) {
    // Falha de upsert era engolida em silencio: ate a migration
    // 20260726184620 ser aplicada por inteiro, `internal_reference` e
    // `status_synced_at` nao existiam e nenhum pedido era gravado.
    const { error: upsertError } = await db.from("spot_pedidos").upsert(
      {
        spot_order_id: orderStamp,
        tenant_id: tenantId,
        internal_reference: internalReference,
        status: "PROCESSING",
        valor_total: parseSpotDecimal(first.OrderTotal) ?? 0,
        codigo_rastreamento: first.Tracking ? String(first.Tracking) : null,
        itens: input.order,
        last_synced_at: new Date().toISOString(),
        status_synced_at: new Date().toISOString(),
      },
      { onConflict: "spot_order_id" },
    );

    if (upsertError) {
      console.error("spot_pedidos upsert failed", {
        spot_order_id: orderStamp,
        error: upsertError.message,
      });
    }
  }

  return { internalReference, details };
}

/**
 * Grava em `records_processed` quantos pedidos o ciclo sincronizou.
 *
 * `closeAttempt` fecha a linha quando a resposta da SPOT chega, e nesse momento
 * o volume ainda nao existe (o upsert acontece depois, com todos os status
 * juntos). Sem isso a coluna ficava sempre em 0 e o painel nao distinguia
 * "rodada vazia" de "rodada com 30 pedidos". Atualiza a tentativa mais recente
 * de `OrdersV1`, que e a ultima chamada da serie.
 */
async function registrarRegistrosDaRodada(db: SupabaseClient, total: number): Promise<void> {
  const { data } = await db
    .from("spot_api_sync_log")
    .select("id")
    .eq("endpoint", "OrdersV1")
    .eq("action", "getOrders")
    .eq("status", "success")
    .order("called_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const id = (data as { id?: string } | null)?.id;
  if (!id) return;
  await db.from("spot_api_sync_log").update({ records_processed: total }).eq("id", id);
}

async function getOrders(db: SupabaseClient, logger: EdgeLogger, tenantId: string | null) {
  // OrdersV1 exige `status` e nao tem valor para "todos": uma consulta por status (ver SPOT_ORDER_STATUSES).
  //
  // EM SERIE, nao com `Promise.all`. Disparar os 8 status de uma vez derruba a
  // sessao na SPOT: as rajadas coincidem com o erro 22 "Sessao SPOT invalida"
  // nas horas cheias do cron (10h/19h) e com os HTTP 502 seguintes, ou seja, a
  // sincronizacao de pedidos falhava justamente o ciclo que reautenticava. O
  // manual nao promete paralelismo e o volume aqui e 8 requisicoes por ciclo.
  const responses: Array<Record<string, unknown>> = [];
  for (const status of SPOT_ORDER_STATUSES) {
    responses.push(
      await callSpot<Record<string, unknown>>(db, logger, "OrdersV1", "getOrders", {
        skipQuota: true,
        query: { status, number: String(SPOT_ORDERS_PAGE) },
      }),
    );
  }
  // Um pedido pode mudar de status entre duas consultas: fica uma linha por OrderStamp.
  const porPedido = new Map<string, Record<string, unknown>>();
  for (const d of responses.flatMap(readOrdersDetails)) {
    const stamp = String(d.OrderStamp ?? "").trim();
    if (stamp) porPedido.set(stamp, d);
  }
  const now = new Date().toISOString();

  const rows: Record<string, unknown>[] = [];
  for (const { stamp, order: d, internalReference } of assignInternalReferences(porPedido)) {
    const dia = parseSpotDate(d.Date);
    rows.push({
      spot_order_id: stamp,
      internal_reference: internalReference,
      referencia_cliente: d.InternalReference ? String(d.InternalReference) : null,
      // A SPOT manda so o dia: meio-dia UTC mostra o mesmo dia no horario de Brasilia.
      data_pedido: dia ? `${dia}T12:00:00Z` : null,
      transportadora: d.Courier ? String(d.Courier) : null,
      itens: Array.isArray(d.OrderLines) ? d.OrderLines : [],
      status: String(d.Status ?? "PROCESSING"),
      valor_total: parseSpotDecimal(d.OrderTotal) ?? 0,
      codigo_rastreamento: d.Tracking ? String(d.Tracking) : null,
      estimated_ship_date: parseSpotDate(d.ShippingDate),
      last_synced_at: now,
      status_synced_at: now,
      // A chave entra so quando a empresa foi resolvida, e vale para TODAS as
      // linhas do lote (o upsert exige forma unica). Omitir a chave preserva a
      // atribuicao existente: o PostgREST so atualiza as colunas enviadas, e
      // `tenant_id: null` apagaria o dono de um pedido ja atribuido.
      ...(tenantId ? { tenant_id: tenantId } : {}),
    });
  }
  if (rows.length > 0) {
    try {
      await upsertBatchedSpotPedidos({ db, logger, table: "spot_pedidos", rows });
    } catch (error) {
      if (error instanceof SpotUpsertError) throw new HttpError(500, error.message);
      throw error;
    }
    // Fecha o log do ciclo com o volume real. A ultima chamada da serie e a
    // unica linha que o operador olha como "a rodada", e ate 29/12/2026 ela
    // dizia `records_processed = 0` mesmo gravando 30 pedidos.
    await registrarRegistrosDaRodada(db, rows.length);
  }
  return { orders: rows.length };
}

async function status(db: SupabaseClient) {
  const endpoints = ["products", "optionals", "customizationOptions", "Stocks"];
  const quotas: Record<string, unknown> = {};
  for (const endpoint of endpoints) {
    quotas[endpoint] = evaluateQuota(endpoint, await usedToday(db, endpoint));
  }
  return { quotas };
}

/* ------------------------------------------------------------------ *
 * Handler
 * ------------------------------------------------------------------ */

Deno.serve(async (req: Request) => {
  const cors = buildCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const logger = new EdgeLogger("spot-api");
  const headers = buildResponseHeaders(cors);

  try {
    if (req.method !== "POST") throw new HttpError(405, "Método não permitido — use POST");

    // Contrato unico (422 com code/message/fields). Antes: corpo nao-JSON virava
    // `null` e saia como "Acao invalida: (vazia)", e o payload de createOrder so
    // era conferido por `Array.isArray` mais abaixo.
    const corpo = analisarTextoJson(SpotApiContract, await req.text(), {
      name: "spot-api",
      version: "v1",
    });
    const action: Action = corpo.action;

    const db = admin();
    const caller = await authorize(req, db, action);

    if (caller.userId) {
      const limit = await checkRateLimit({
        identifier: caller.userId,
        endpoint: "spot-api",
        maxRequests: 30,
        windowSeconds: 60,
      });
      if (!limit.allowed) return rateLimitedResponse(limit.retryAfterSeconds, cors);
    }

    let result: unknown;
    // Switch na uniao discriminada (nao em `action`), para o tsc estreitar
    // `corpo.payload` dentro do case de createOrder.
    switch (corpo.action) {
      case "createOrder": {
        // `order`/`destination` ja vieram conferidos pelo contrato acima.
        const input = corpo.payload;
        // Fail-closed (EDGA-10): pedido real na SPOT tem que ter dono. Sem empresa
        // resolvida nao criamos compromisso de compra em nome do grupo.
        if (!caller.tenantId) {
          throw new HttpError(403, "Usuário sem empresa vinculada: criar pedido na SPOT exige empresa");
        }
        result = await createOrder(db, logger, input, caller.tenantId);
        break;
      }
      case "getOrders":
        result = await getOrders(db, logger, caller.tenantId);
        break;
      case "status":
        result = await status(db);
        break;
    }

    return new Response(JSON.stringify({ success: true, action, ...(result as object) }), { headers });
  } catch (error: unknown) {
    // Falha de contrato sai como o 422 unico, com os campos reprovados.
    if (ehErroDeContrato(error)) {
      return respostaDeContrato(error, logger.getRequestId(), headers);
    }
    const status = error instanceof HttpError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Erro desconhecido na integração SPOT";
    if (status >= 500) logger.error("spot-api falhou", { error: message });
    else logger.warn("spot-api rejeitou requisição", { error: message, status });
    return new Response(JSON.stringify({ error: message, status: "error" }), { status, headers });
  }
});
