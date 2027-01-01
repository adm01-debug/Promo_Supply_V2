/**
 * Cancelamento e estado do pedido (E630, casos 2, 7, 8, 9, 10).
 *
 * "Cancelado" so' vale quando a XBZ diz (`idStatus = 0`), como manda
 * `DOCS/INTEGRACOES/XBZ.md` 4.2. Erro, resposta vazia, demora e status
 * desconhecido nunca cancelam: viram "a confirmar" ou "nao_cancelado".
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { statusDoCancelamento } from "./xbz_pedidos.ts";

Deno.test("E630: status 0 do fornecedor e' cancelado (caso 2)", () => {
  assertEquals(statusDoCancelamento([{ pedidoNumero: "XBZ-1", idStatus: 0 }]), "cancelado");
  assertEquals(statusDoCancelamento([{ pedidoNumero: "XBZ-1", id_status: "0" }]), "cancelado");
});

Deno.test("E630: erro, silencio e resposta vazia ficam a confirmar, nunca cancelado (casos 7 e 8)", () => {
  assertEquals(statusDoCancelamento(null), "a_confirmar");
  assertEquals(statusDoCancelamento(undefined), "a_confirmar");
  assertEquals(statusDoCancelamento([]), "a_confirmar");
  assertEquals(statusDoCancelamento([null, "texto"]), "a_confirmar");
  assertEquals(statusDoCancelamento({ erro: "falha" }), "a_confirmar");
});

Deno.test("E630: status diferente ou desconhecido nao cancela (caso 9)", () => {
  assertEquals(statusDoCancelamento([{ idStatus: 1 }]), "nao_cancelado");
  assertEquals(statusDoCancelamento([{ idStatus: "PEDIDO EM SEPARACAO" }]), "nao_cancelado");
  assertEquals(statusDoCancelamento([{ idStatus: null }]), "nao_cancelado");
});

Deno.test("E630: repetir o cancelamento continua cancelado, sem virar outro estado (caso 10)", () => {
  const resposta = [{ pedidoNumero: "XBZ-1", idStatus: 0 }];
  assertEquals(statusDoCancelamento(resposta), "cancelado");
  assertEquals(statusDoCancelamento(resposta), "cancelado");
});