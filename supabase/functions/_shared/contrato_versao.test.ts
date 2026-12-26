// Versionamento de contrato: v1 descontinuada continua aceita enquanto v2 e a atual.
//
// O que estes testes travam: webhook nao tem deploy coordenado. O emissor velho
// (que nao manda versao nenhuma) tem de continuar sendo aceito, e o handler tem
// de receber SEMPRE a forma da versao atual — sem `if (temCampoNovo)` espalhado.

import { assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { z } from "https://esm.sh/zod@3.22.4";
import {
  headersDeContrato,
  lerContratoVersionado,
  normalizarVersao,
  validarContratoVersionado,
  versaoPedida,
  type ContratoVersionado,
} from "./contrato_versao.ts";
import { ehErroDeContrato, type ErroDeContrato } from "./contrato_erro.ts";

// Contrato de teste que imita a mudanca real de um webhook: v1 mandava um unico
// `item` (sku + qtd soltos); v2 manda `itens: []`. A forma final e a da v2.
const V1 = z.object({
  contract_version: z.string().optional(),
  pedido_id: z.string().uuid(),
  sku: z.string().min(1),
  quantidade: z.number().int().positive(),
});

const V2 = z.object({
  contract_version: z.string().optional(),
  pedido_id: z.string().uuid(),
  itens: z.array(z.object({ sku: z.string().min(1), quantidade: z.number().int().positive() })).min(1),
});

const CONTRATO: ContratoVersionado = {
  nome: "teste-webhook",
  padrao: "v1", // emissor legado nao declara versao
  atual: "v2",
  versoes: {
    v1: {
      versao: "v1",
      schema: V1,
      descontinuada: { desde: "2026-12-25", sunset: "2027-06-30", sucessora: "v2" },
      migrar: (d) => ({
        pedido_id: d.pedido_id,
        itens: [{ sku: d.sku, quantidade: d.quantidade }],
      }),
    },
    v2: { versao: "v2", schema: V2 },
  },
};

const PEDIDO = "11111111-1111-4111-8111-111111111111";
const req = (headers: Record<string, string> = {}) => new Request("http://x/", { method: "POST", headers });

Deno.test("normalizarVersao aceita 2, v2, V2 e espaco", () => {
  assertEquals(normalizarVersao("2"), "v2");
  assertEquals(normalizarVersao("v2"), "v2");
  assertEquals(normalizarVersao("V2"), "v2");
  assertEquals(normalizarVersao("  v2 "), "v2");
});

Deno.test("versaoPedida: header vence o corpo", () => {
  assertEquals(versaoPedida(req({ "X-Contract-Version": "v2" }), { contract_version: "v1" }), "v2");
});

Deno.test("versaoPedida: sem header, le do corpo (emissor sem controle de header)", () => {
  assertEquals(versaoPedida(req(), { contract_version: "v2" }), "v2");
  assertEquals(versaoPedida(req(), { contract_version: 2 }), "v2");
});

Deno.test("versaoPedida: nada pedido e null, e ai vale o padrao", () => {
  assertEquals(versaoPedida(req(), {}), null);
  assertEquals(versaoPedida(req(), null), null);
  assertEquals(versaoPedida(req({ "X-Contract-Version": "  " }), {}), null);
});

Deno.test("compat: emissor legado sem versao cai na v1 e chega ao handler na forma da v2", () => {
  const r = validarContratoVersionado(CONTRATO, req(), {
    pedido_id: PEDIDO,
    sku: "ABC-1",
    quantidade: 3,
  });
  assertEquals(r.versao, "v1");
  assertEquals(r.dados, { pedido_id: PEDIDO, itens: [{ sku: "ABC-1", quantidade: 3 }] });
});

Deno.test("compat: v1 pedida por header tambem sobe para a forma da v2", () => {
  const r = validarContratoVersionado(CONTRATO, req({ "X-Contract-Version": "v1" }), {
    pedido_id: PEDIDO,
    sku: "ABC-1",
    quantidade: 1,
  });
  assertEquals(r.versao, "v1");
  assertEquals((r.dados as { itens: unknown[] }).itens.length, 1);
});

Deno.test("v2 passa direto, sem migracao", () => {
  const corpo = { pedido_id: PEDIDO, itens: [{ sku: "A", quantidade: 1 }, { sku: "B", quantidade: 2 }] };
  const r = validarContratoVersionado(CONTRATO, req({ "X-Contract-Version": "v2" }), corpo);
  assertEquals(r.versao, "v2");
  assertEquals((r.dados as { itens: unknown[] }).itens.length, 2);
  assertEquals(r.descontinuada, undefined);
});

Deno.test("payload da v2 enviado como v1 reprova com 422 e diz o campo", () => {
  const e = assertThrows(() =>
    validarContratoVersionado(CONTRATO, req({ "X-Contract-Version": "v1" }), {
      pedido_id: PEDIDO,
      itens: [{ sku: "A", quantidade: 1 }],
    })
  ) as ErroDeContrato;
  assertEquals(ehErroDeContrato(e), true);
  assertEquals(e.code, "contrato_invalido");
  assertEquals(e.fields.map((f) => f.field).sort(), ["quantidade", "sku"]);
  assertEquals(e.contract?.version, "v1");
});

Deno.test("versao inexistente e 422 proprio, nunca 500 nem 'tenta no schema novo'", () => {
  const e = assertThrows(() =>
    validarContratoVersionado(CONTRATO, req({ "X-Contract-Version": "v9" }), { pedido_id: PEDIDO })
  ) as ErroDeContrato;
  assertEquals(e.code, "versao_de_contrato_desconhecida");
  assertEquals(e.fields[0].field, "_contract_version");
  assertEquals(e.fields[0].message.includes("v1"), true);
  assertEquals(e.fields[0].message.includes("v2"), true);
});

Deno.test("headers anunciam versao aplicada e a descontinuacao da v1", () => {
  const legado = validarContratoVersionado(CONTRATO, req(), { pedido_id: PEDIDO, sku: "A", quantidade: 1 });
  const h = headersDeContrato(legado);
  assertEquals(h["X-Contract-Version"], "v1");
  assertEquals(h["Deprecation"], "true");
  assertEquals(h["Sunset"], "2027-06-30");
  assertEquals(h["X-Contract-Successor-Version"], "v2");

  const atual = validarContratoVersionado(CONTRATO, req({ "X-Contract-Version": "v2" }), {
    pedido_id: PEDIDO,
    itens: [{ sku: "A", quantidade: 1 }],
  });
  const h2 = headersDeContrato(atual);
  assertEquals(h2["X-Contract-Version"], "v2");
  assertEquals("Deprecation" in h2, false);
});

Deno.test("campo ausente, tipo errado e valor vazio reprovam em qualquer versao", () => {
  const casos: Array<[string, unknown, string[]]> = [
    ["ausente", { sku: "A", quantidade: 1 }, ["pedido_id"]],
    ["tipo errado", { pedido_id: PEDIDO, sku: "A", quantidade: "tres" }, ["quantidade"]],
    ["vazio", { pedido_id: PEDIDO, sku: "", quantidade: 1 }, ["sku"]],
    ["uuid invalido", { pedido_id: "x", sku: "A", quantidade: 1 }, ["pedido_id"]],
    ["zero", { pedido_id: PEDIDO, sku: "A", quantidade: 0 }, ["quantidade"]],
  ];
  for (const [nome, corpo, esperados] of casos) {
    const e = assertThrows(
      () => validarContratoVersionado(CONTRATO, req(), corpo),
      Error,
      undefined,
      `caso ${nome} deveria reprovar`,
    ) as ErroDeContrato;
    assertEquals(e.fields.map((f) => f.field).sort(), esperados, `caso ${nome}`);
  }
});

Deno.test("array vazio em itens reprova na v2", () => {
  const e = assertThrows(() =>
    validarContratoVersionado(CONTRATO, req({ "X-Contract-Version": "v2" }), { pedido_id: PEDIDO, itens: [] })
  ) as ErroDeContrato;
  assertEquals(e.fields[0].field, "itens");
});

Deno.test("lerContratoVersionado: JSON quebrado vira 422, nao 500", async () => {
  const r = new Request("http://x/", { method: "POST", body: "{quebrado" });
  try {
    await lerContratoVersionado(CONTRATO, r);
    throw new Error("esperava reprovar");
  } catch (e) {
    assertEquals(ehErroDeContrato(e), true);
    assertEquals((e as ErroDeContrato).code, "corpo_nao_e_json");
  }
});

Deno.test("lerContratoVersionado: corpo valido atravessa e migra", async () => {
  const r = new Request("http://x/", {
    method: "POST",
    body: JSON.stringify({ pedido_id: PEDIDO, sku: "Z", quantidade: 7 }),
  });
  const out = await lerContratoVersionado(CONTRATO, r);
  assertEquals(out.versao, "v1");
  assertEquals(out.dados, { pedido_id: PEDIDO, itens: [{ sku: "Z", quantidade: 7 }] });
});
