/**
 * Contrato dos tres endpoints que liam o corpo cru: `spot-api`, `punchout-setup`
 * e `ai-supplier-risk`.
 *
 * O que cada bloco prova e o bug que existia antes, nao a biblioteca:
 * - spot-api: `await req.json().catch(() => null)` (index.ts:623) + so
 *   `Array.isArray(payload.order)`; o conteudo de `order`/`destination` ia inteiro
 *   no POST /OrderV1 da SPOT e cru em `spot_pedidos.itens`.
 * - punchout-setup: `JSON.parse` fora de try (index.ts:50-51) => 500 text/plain do
 *   std/http SEM headers de CORS.
 * - ai-supplier-risk: `await req.json()` cru (index.ts:53) => SyntaxError no catch
 *   generico => 500 com o texto do parser.
 */
import { assert, assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import {
  PunchoutSetupContract,
  SpotApiContract,
  SupplierRiskContract,
} from "./contracts.ts";
import {
  analisarTextoJson,
  ehErroDeContrato,
  respostaDeContrato,
  STATUS_CONTRATO,
  type ErroDeContrato,
} from "./contrato_erro.ts";

function recusa(schema: unknown, texto: string): ErroDeContrato {
  try {
    // deno-lint-ignore no-explicit-any
    analisarTextoJson(schema as any, texto, { name: "teste", version: "v1" });
  } catch (err) {
    assert(ehErroDeContrato(err), "deveria ser ErroDeContrato");
    return err as ErroDeContrato;
  }
  throw new Error("payload invalido passou pelo contrato");
}

function campos(erro: ErroDeContrato): string[] {
  return erro.fields.map((f) => f.field);
}

const PEDIDO_VALIDO = {
  action: "createOrder",
  payload: {
    order: [{ sku: "ABC-1", quantity: 10 }],
    destination: { name: "Promo Brindes", zip: "01310-100" },
  },
};

// ---------------------------------------------------------------- spot-api

Deno.test("spot-api: pedido valido atravessa e mantem os itens", () => {
  const corpo = analisarTextoJson(SpotApiContract, JSON.stringify(PEDIDO_VALIDO));
  assertEquals(corpo.action, "createOrder");
  // Estreitamento da uniao: `payload` so existe em createOrder.
  if (corpo.action !== "createOrder") throw new Error("acao errada");
  assertEquals(corpo.payload.order.length, 1);
  assertEquals(corpo.payload.destination.zip, "01310-100");
});

Deno.test("spot-api: acao desconhecida reprova apontando action", () => {
  const erro = recusa(SpotApiContract, JSON.stringify({ action: "deleteOrder" }));
  assertEquals(campos(erro), ["action"]);
});

Deno.test("spot-api: createOrder sem payload reprova em vez de virar pedido vazio", () => {
  const erro = recusa(SpotApiContract, JSON.stringify({ action: "createOrder" }));
  assertEquals(campos(erro), ["payload"]);
});

Deno.test("spot-api: order vazio reprova (antes virava POST /OrderV1 sem item)", () => {
  const erro = recusa(
    SpotApiContract,
    JSON.stringify({ action: "createOrder", payload: { ...PEDIDO_VALIDO.payload, order: [] } }),
  );
  assertEquals(campos(erro), ["payload.order"]);
  assert(erro.fields[0].message.includes("ao menos um item"));
});

Deno.test("spot-api: item vazio dentro de order reprova apontando o indice", () => {
  const erro = recusa(
    SpotApiContract,
    JSON.stringify({
      action: "createOrder",
      payload: { ...PEDIDO_VALIDO.payload, order: [{ sku: "A" }, {}] },
    }),
  );
  assertEquals(campos(erro), ["payload.order.1"]);
});

Deno.test("spot-api: destination vazio reprova (antes ia objeto vazio para a SPOT)", () => {
  const erro = recusa(
    SpotApiContract,
    JSON.stringify({ action: "createOrder", payload: { ...PEDIDO_VALIDO.payload, destination: {} } }),
  );
  assertEquals(campos(erro), ["payload.destination"]);
});

Deno.test("spot-api: order fora de array reprova no lugar do Array.isArray antigo", () => {
  const erro = recusa(
    SpotApiContract,
    JSON.stringify({ action: "createOrder", payload: { ...PEDIDO_VALIDO.payload, order: "ABC-1" } }),
  );
  assertEquals(campos(erro), ["payload.order"]);
});

Deno.test("spot-api: noShipping so aceita texto, como a SPOT espera", () => {
  const ok = analisarTextoJson(
    SpotApiContract,
    JSON.stringify({ action: "createOrder", payload: { ...PEDIDO_VALIDO.payload, noShipping: "true" } }),
  );
  if (ok.action !== "createOrder") throw new Error("acao errada");
  assertEquals(ok.payload.noShipping, "true");

  const erro = recusa(
    SpotApiContract,
    JSON.stringify({ action: "createOrder", payload: { ...PEDIDO_VALIDO.payload, noShipping: true } }),
  );
  assertEquals(campos(erro), ["payload.noShipping"]);
});

Deno.test("spot-api: getOrders e status nao exigem payload (cron so chama getOrders)", () => {
  assertEquals(analisarTextoJson(SpotApiContract, '{"action":"getOrders"}').action, "getOrders");
  assertEquals(analisarTextoJson(SpotApiContract, '{"action":"status"}').action, "status");
});

Deno.test("spot-api: corpo nao-JSON vira 422 e nao a acao vazia de antes", async () => {
  const erro = recusa(SpotApiContract, "{");
  assertEquals(erro.code, "corpo_nao_e_json");
  const res = respostaDeContrato(erro, "req_1", { "Access-Control-Allow-Origin": "*" });
  assertEquals(res.status, STATUS_CONTRATO);
  assertEquals(res.headers.get("Access-Control-Allow-Origin"), "*");
  const corpo = await res.json();
  assertEquals(corpo.fields[0].field, "_body");
});

// ---------------------------------------------------------- punchout-setup

Deno.test("punchout-setup: o payload da tela de catalogos atravessa", () => {
  const corpo = analisarTextoJson(
    PunchoutSetupContract,
    JSON.stringify({ catalog_id: " cat-1 ", return_url: "https://app.promobrindes.com/punchout" }),
  );
  // trim() do contrato: o codigo antigo fazia isso a mao (index.ts:52-53).
  assertEquals(corpo.catalog_id, "cat-1");
});

Deno.test("punchout-setup: catalog_id vazio reprova com campo nomeado", () => {
  const erro = recusa(
    PunchoutSetupContract,
    JSON.stringify({ catalog_id: "   ", return_url: "https://app.promobrindes.com/x" }),
  );
  assertEquals(campos(erro), ["catalog_id"]);
});

Deno.test("punchout-setup: return_url ausente reprova antes da allowlist", () => {
  const erro = recusa(PunchoutSetupContract, JSON.stringify({ catalog_id: "cat-1" }));
  assertEquals(campos(erro), ["return_url"]);
});

Deno.test("punchout-setup: campo fora do contrato reprova (.strict)", () => {
  const erro = recusa(
    PunchoutSetupContract,
    JSON.stringify({ catalog_id: "cat-1", return_url: "https://app.promobrindes.com/x", admin: true }),
  );
  assertEquals(campos(erro), ["admin"]);
});

Deno.test("punchout-setup: corpo quebrado sai 422 com CORS, nao 500 sem CORS", async () => {
  const erro = recusa(PunchoutSetupContract, "[1,2");
  const res = respostaDeContrato(erro, "req_2", { "Access-Control-Allow-Origin": "https://app.promobrindes.com" });
  assertEquals(res.status, STATUS_CONTRATO);
  assertEquals(res.headers.get("Access-Control-Allow-Origin"), "https://app.promobrindes.com");
  assertEquals(res.headers.get("Content-Type"), "application/json");
  const corpo = await res.json();
  // O front le `error`; a forma nova mantem a chave.
  assertEquals(typeof corpo.error, "string");
});

// -------------------------------------------------------- ai-supplier-risk

Deno.test("ai-supplier-risk: o payload da tela de risco atravessa inteiro", () => {
  const corpo = analisarTextoJson(
    SupplierRiskContract,
    JSON.stringify({
      supplier: { id: "forn-1", name: "XBZ", cnpj: "00.000.000/0001-00", rating: 4 },
      purchaseHistory: [{ pedido: "P-1", valor: 1000 }],
    }),
  );
  // passthrough: o objeto inteiro vai para o prompt, nao so o id.
  assertEquals(corpo.supplier.name, "XBZ");
  assertEquals(corpo.purchaseHistory?.length, 1);
});

Deno.test("ai-supplier-risk: supplier sem id reprova apontando o caminho", () => {
  const erro = recusa(SupplierRiskContract, JSON.stringify({ supplier: { name: "XBZ" } }));
  assertEquals(campos(erro), ["supplier.id"]);
});

Deno.test("ai-supplier-risk: historico acima do teto reprova em vez de inchar o prompt", () => {
  const erro = recusa(
    SupplierRiskContract,
    JSON.stringify({
      supplier: { id: "forn-1" },
      purchaseHistory: Array.from({ length: 201 }, (_, i) => ({ pedido: `P-${i}` })),
    }),
  );
  assertEquals(campos(erro), ["purchaseHistory"]);
});

Deno.test("ai-supplier-risk: purchaseHistory nulo continua valendo (a tela pode nao mandar)", () => {
  const corpo = analisarTextoJson(
    SupplierRiskContract,
    JSON.stringify({ supplier: { id: "forn-1" }, purchaseHistory: null, marketData: null }),
  );
  assertEquals(corpo.purchaseHistory, null);
});

Deno.test("ai-supplier-risk: corpo nao-JSON sai 422 e nao 500 com texto do parser", () => {
  const erro = recusa(SupplierRiskContract, "nao sou json");
  assertEquals(erro.code, "corpo_nao_e_json");
  assertEquals(campos(erro), ["_body"]);
});
