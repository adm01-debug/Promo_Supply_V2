/**
 * Contrato de `spot-proxy`, `punchout-encrypt` e `erp-credential-encrypt`.
 *
 * Os tres liam o corpo sem contrato nenhum:
 *  - `spot-proxy` tinha um contrato REGISTRADO que nao era o dele (declarava
 *    `create_session`/`sync_pedidos`/`verify_callback`, nenhuma existente);
 *  - os dois `*-encrypt` faziam `JSON.parse(await req.text())` dentro do try, e
 *    corpo nao-JSON saia **500** com o texto do SyntaxError.
 */
import { assert, assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import {
  SecretParaCifrarContract,
  SpotProxyContract,
} from "./contracts.ts";
import {
  analisarContrato,
  analisarTextoJson,
  ehErroDeContrato,
  respostaDeContrato,
  STATUS_CONTRATO,
  type ErroDeContrato,
} from "./contrato_erro.ts";

// deno-lint-ignore no-explicit-any
function recusa(schema: any, valor: unknown, nome: string): ErroDeContrato {
  try {
    analisarContrato(schema, valor, { name: nome, version: "v1" });
  } catch (err) {
    assert(ehErroDeContrato(err), `deveria ser ErroDeContrato, veio: ${err}`);
    return err as ErroDeContrato;
  }
  throw new Error("payload invalido passou pelo contrato");
}

const campos = (e: ErroDeContrato) => e.fields.map((f) => f.field);

// -------------------------------------------------------------- spot-proxy

Deno.test("spot-proxy: as 8 chamadas reais do front atravessam", () => {
  // Uma a uma, de src/hooks/useSpotIntegration.ts:85-142.
  const reais = [
    { action: "addToCart", productId: "SKU-1", quantity: 10, opcional0: "0", opcional1: "0" },
    { action: "getCart" },
    { action: "removeFromCart", groupId: "G-1" },
    { action: "updateCartQty", groupId: "G-1", quantity: 3 },
    { action: "orders", year: "2026", page: "1" },
    { action: "orders" },
    { action: "financial" },
    { action: "checkout", addressId: "END-1" },
    { action: "checkout" },
    { action: "login" },
  ];
  for (const p of reais) {
    const r = SpotProxyContract.safeParse(p);
    assertEquals(r.success, true, `reprovou ${JSON.stringify(p)}`);
  }
});

Deno.test("spot-proxy: o contrato cobre exatamente as acoes vivas da funcao", () => {
  // Trava contra o que ja aconteceu: contrato registrado com acoes de outra
  // funcao. Se o index ganhar ou perder acao, este teste cai.
  const doContrato = SpotProxyContract.options
    .map((o: { shape: { action: { value: string } } }) => o.shape.action.value)
    .sort();
  assertEquals(doContrato, [
    "addToCart",
    "checkout",
    "financial",
    "getCart",
    "login",
    "orders",
    "removeFromCart",
    "updateCartQty",
  ]);
  // E nenhuma das tres acoes falsas do registro antigo.
  for (const morta of ["create_session", "sync_pedidos", "verify_callback"]) {
    assertEquals(SpotProxyContract.safeParse({ action: morta }).success, false);
  }
});

Deno.test("spot-proxy: acao desconhecida reprova apontando action", () => {
  assertEquals(campos(recusa(SpotProxyContract, { action: "search" }, "spot-proxy")), ["action"]);
});

Deno.test("spot-proxy: addToCart sem productId reprova no campo certo", () => {
  assertEquals(
    campos(recusa(SpotProxyContract, { action: "addToCart", quantity: 1 }, "spot-proxy")),
    ["productId"],
  );
});

Deno.test("spot-proxy: quantity como texto reprova (antes virava 400 por frase)", () => {
  assertEquals(
    campos(recusa(SpotProxyContract, { action: "addToCart", productId: "S", quantity: "10" }, "spot-proxy")),
    ["quantity"],
  );
});

Deno.test("spot-proxy: removeFromCart sem groupId reprova", () => {
  assertEquals(campos(recusa(SpotProxyContract, { action: "removeFromCart" }, "spot-proxy")), ["groupId"]);
});

Deno.test("spot-proxy: campo ausente e tipo errado saem juntos na mesma recusa", () => {
  const erro = recusa(SpotProxyContract, { action: "updateCartQty", quantity: null }, "spot-proxy");
  assertEquals(campos(erro).sort(), ["groupId", "quantity"]);
});

Deno.test("spot-proxy: regra de negocio NAO foi puxada para o contrato", () => {
  // `quantity: 0` passa pelo contrato de proposito: quem recusa inteiro < 1 e o
  // `readPositiveInteger` do index, com o 400 que ja devolvia. Trazer a regra
  // para ca mudaria a resposta de chamadas que hoje recebem 400.
  assertEquals(SpotProxyContract.safeParse({ action: "addToCart", productId: "S", quantity: 0 }).success, true);
  assertEquals(SpotProxyContract.safeParse({ action: "orders", year: "99" }).success, true);
});

// ------------------------------------------------- punchout/erp encrypt

Deno.test("cripto: segredo valido atravessa", () => {
  const r = SecretParaCifrarContract.safeParse({ secret: "token-do-erp" });
  assertEquals(r.success, true);
});

Deno.test("cripto: campo extra do chamador nao derruba a cifragem", () => {
  // `.passthrough()`: o front pode mandar tenant_id junto sem virar recusa.
  const r = SecretParaCifrarContract.safeParse({ secret: "x", tenant_id: "t-1" });
  assertEquals(r.success, true);
});

Deno.test("cripto: secret ausente reprova nomeando secret", () => {
  assertEquals(campos(recusa(SecretParaCifrarContract, {}, "punchout-encrypt")), ["secret"]);
});

Deno.test("cripto: secret vazio reprova (antes virava 400 por frase)", () => {
  assertEquals(campos(recusa(SecretParaCifrarContract, { secret: "" }, "punchout-encrypt")), ["secret"]);
});

Deno.test("cripto: secret de outro tipo reprova em vez de virar string vazia", () => {
  // `typeof body?.secret === "string" ? ... : ""` transformava numero em "".
  for (const valor of [12345, true, null, { a: 1 }, ["x"]]) {
    assertEquals(campos(recusa(SecretParaCifrarContract, { secret: valor }, "erp-credential-encrypt")), ["secret"]);
  }
});

Deno.test("cripto: corpo nao-JSON vira 422 _body, nao 500 com texto do SyntaxError", async () => {
  let erro: ErroDeContrato | null = null;
  try {
    analisarTextoJson(SecretParaCifrarContract, "{ secret: ", {
      name: "erp-credential-encrypt",
      version: "v1",
    });
  } catch (err) {
    assert(ehErroDeContrato(err));
    erro = err as ErroDeContrato;
  }
  assert(erro, "esperava recusa");
  assertEquals(erro.code, "corpo_nao_e_json");
  const res = respostaDeContrato(erro, "req_1", { "Access-Control-Allow-Origin": "*" });
  assertEquals(res.status, STATUS_CONTRATO);
  assertEquals(res.headers.get("Access-Control-Allow-Origin"), "*");
  await res.body?.cancel();
});

Deno.test("cripto: a recusa nunca ecoa o valor do segredo", () => {
  // Importa muito: a resposta de erro de uma funcao de cifragem nao pode conter
  // o proprio segredo, nem truncado.
  const segredo = "sk-live-NAO-PODE-VAZAR";
  const erro = recusa(SecretParaCifrarContract, { secret: 42, outro: segredo }, "punchout-encrypt");
  assertEquals(JSON.stringify({ m: erro.message, f: erro.fields }).includes("NAO-PODE-VAZAR"), false);
});
