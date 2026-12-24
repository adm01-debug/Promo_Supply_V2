/**
 * Prova que o lado da edge propaga o `x-request-id` do front, gera um quando a
 * chamada nao traz nenhum, recusa valor que sujaria o log, e que o id usado
 * volta nos headers da resposta.
 */
import { assert, assertEquals, assertMatch } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { REQUEST_ID_HEADER, requestIdHeaders, resolveRequestId } from "./request_id.ts";
import { buildResponseHeaders } from "./http.ts";
import { EdgeLogger } from "./logger.ts";

const req = (headers: Record<string, string> = {}): Request =>
  new Request("https://edge.local/telemetry", { method: "POST", headers });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

Deno.test("propaga o x-request-id que veio do front", () => {
  const doFront = "9f1c2b3a-0000-4000-8000-0123456789ab-1";
  assertEquals(resolveRequestId(req({ [REQUEST_ID_HEADER]: doFront })), doFront);
});

Deno.test("gera um id quando a chamada nao manda o header", () => {
  assertMatch(resolveRequestId(req()), UUID);
});

Deno.test("gera um id novo quando o header vem vazio ou so com espaco", () => {
  assertMatch(resolveRequestId(req({ [REQUEST_ID_HEADER]: "   " })), UUID);
});

Deno.test("recusa id que sujaria a linha de log e gera um limpo", () => {
  // Caractere fora de [A-Za-z0-9._:-] — espaco e aspas quebrariam o JSON da
  // linha de log; um valor gigante inflaria telemetry_logs.
  for (const sujo of ['id" ,"level":"error', "id com espaco", "a".repeat(201)]) {
    assertMatch(resolveRequestId(req({ [REQUEST_ID_HEADER]: sujo })), UUID);
  }
});

Deno.test("ids gerados nao se repetem", () => {
  assert(resolveRequestId(req()) !== resolveRequestId(req()));
});

Deno.test("o id usado volta nos headers da resposta", () => {
  const id = resolveRequestId(req({ [REQUEST_ID_HEADER]: "sessao-7" }));
  assertEquals(requestIdHeaders(id), { [REQUEST_ID_HEADER]: "sessao-7" });

  const headers = buildResponseHeaders({ "Access-Control-Allow-Origin": "https://app.local" }, id);
  assertEquals(headers[REQUEST_ID_HEADER], "sessao-7");
  // Nao mexe no que ja ia na resposta (CORS + headers de seguranca).
  assertEquals(headers["Access-Control-Allow-Origin"], "https://app.local");
  assertEquals(headers["X-Content-Type-Options"], "nosniff");
  assertEquals(headers["Content-Type"], "application/json; charset=utf-8");
});

Deno.test("sem requestId, buildResponseHeaders devolve o mesmo de antes", () => {
  const headers = buildResponseHeaders({ "Access-Control-Allow-Origin": "https://app.local" });
  assertEquals(headers[REQUEST_ID_HEADER], undefined);
  assertEquals(headers["X-Content-Type-Options"], "nosniff");
});

Deno.test("EdgeLogger.fromRequest adota o id da requisicao", () => {
  const logger = EdgeLogger.fromRequest("telemetry", req({ [REQUEST_ID_HEADER]: "sessao-42" }));
  assertEquals(logger.getRequestId(), "sessao-42");
  assertMatch(EdgeLogger.fromRequest("telemetry", req()).getRequestId(), UUID);
});
