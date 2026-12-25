// Contrato da resposta 422: codigo, mensagem e lista de campos.
//
// O que estes testes travam: a FORMA da recusa. Qualquer edge que valide payload
// devolve exatamente isto, para o cliente poder ramificar por `code` e destacar
// campo por campo sem reparsear texto. Antes, `errorResponse` montava a lista
// quebrando a mensagem por ", " (validation.ts), entao mensagem de Zod com
// virgula partia o nome do campo ao meio.

import { assertEquals, assertNotEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { z } from "https://esm.sh/zod@3.22.4";
import {
  camposDeIssuesZod,
  ehErroDeContrato,
  erroCorpoNaoEJson,
  erroDeIssuesZod,
  ErroDeContrato,
  respostaDeContrato,
  STATUS_CONTRATO,
} from "./contrato_erro.ts";
import { errorResponse, validateBody } from "./validation.ts";

const Alvo = z.object({
  id: z.string().uuid(),
  titulo: z.string().min(1, "titulo obrigatorio"),
  quantidade: z.number().int().positive(),
  item: z.object({ sku: z.string().min(1) }),
});

function issuesDe(payload: unknown) {
  const r = Alvo.safeParse(payload);
  if (r.success) throw new Error("esperava reprovar");
  return r.error.errors;
}

async function corpoDe(res: Response): Promise<Record<string, unknown>> {
  return await res.json() as Record<string, unknown>;
}

Deno.test("422: a recusa traz code, message e fields", async () => {
  const erro = erroDeIssuesZod(issuesDe({}), { name: "alvo", version: "v1" });
  const res = respostaDeContrato(erro, "req_1");
  const corpo = await corpoDe(res);

  assertEquals(res.status, 422);
  assertEquals(STATUS_CONTRATO, 422);
  assertEquals(corpo.code, "contrato_invalido");
  assertEquals(typeof corpo.message, "string");
  assertEquals(Array.isArray(corpo.fields), true);
  assertEquals(corpo.requestId, "req_1");
  assertEquals(corpo.status, "error");
  assertEquals((corpo.contract as Record<string, string>).version, "v1");
  // Compat: o front le `error` em varios pontos; repete `message`.
  assertEquals(corpo.error, corpo.message);
});

Deno.test("422: campo ausente aparece em fields com o caminho dele", () => {
  const campos = camposDeIssuesZod(issuesDe({ titulo: "x", quantidade: 1, item: { sku: "a" } }));
  assertEquals(campos.length, 1);
  assertEquals(campos[0].field, "id");
  assertEquals(campos[0].rule, "invalid_type");
});

Deno.test("422: tipo errado aparece com a regra do Zod", () => {
  const campos = camposDeIssuesZod(issuesDe({
    id: "11111111-1111-4111-8111-111111111111",
    titulo: "x",
    quantidade: "muitos",
    item: { sku: "a" },
  }));
  assertEquals(campos.map((c) => c.field), ["quantidade"]);
  assertEquals(campos[0].rule, "invalid_type");
});

Deno.test("422: valor vazio reprova e diz qual campo", () => {
  const campos = camposDeIssuesZod(issuesDe({
    id: "11111111-1111-4111-8111-111111111111",
    titulo: "",
    quantidade: 1,
    item: { sku: "" },
  }));
  const nomes = campos.map((c) => c.field).sort();
  assertEquals(nomes, ["item.sku", "titulo"]);
  assertEquals(campos.find((c) => c.field === "titulo")!.message, "titulo obrigatorio");
});

Deno.test("422: campo aninhado usa caminho com ponto", () => {
  const campos = camposDeIssuesZod(issuesDe({
    id: "11111111-1111-4111-8111-111111111111",
    titulo: "x",
    quantidade: 1,
    item: {},
  }));
  assertEquals(campos.map((c) => c.field), ["item.sku"]);
});

Deno.test("422: erro na raiz vira _root e nao string vazia", () => {
  const r = Alvo.safeParse("nao e objeto");
  assertEquals(r.success, false);
  const campos = camposDeIssuesZod((r as { error: { errors: never[] } }).error.errors);
  assertEquals(campos[0].field, "_root");
  assertNotEquals(campos[0].field, "");
});

Deno.test("422: varios campos invalidos saem todos de uma vez", () => {
  const campos = camposDeIssuesZod(issuesDe({ id: "nao-uuid", titulo: "", quantidade: -3, item: {} }));
  const nomes = campos.map((c) => c.field).sort();
  assertEquals(nomes, ["id", "item.sku", "quantidade", "titulo"]);
});

Deno.test("422: mensagem do Zod com virgula nao parte o campo em dois", () => {
  // Regressao direta do bug de `errorResponse`: a lista era `message.split(", ")`.
  const comVirgula = z.object({ tipo: z.enum(["a", "b", "c"]) });
  const r = comVirgula.safeParse({ tipo: "z" });
  assertEquals(r.success, false);
  const campos = camposDeIssuesZod((r as { error: { errors: never[] } }).error.errors);
  assertEquals(campos.length, 1);
  assertEquals(campos[0].field, "tipo");
  assertEquals(campos[0].message.includes(","), true);
});

Deno.test("422: corpo que nao e JSON tem code proprio e campo _body", async () => {
  const erro = erroCorpoNaoEJson({ name: "alvo", version: "v1" });
  const res = respostaDeContrato(erro, "req_2");
  const corpo = await corpoDe(res);
  assertEquals(res.status, 422);
  assertEquals(corpo.code, "corpo_nao_e_json");
  assertEquals((corpo.fields as Array<{ field: string }>)[0].field, "_body");
});

Deno.test("422: a resposta declara a versao de contrato aplicada no header", async () => {
  const res = respostaDeContrato(erroDeIssuesZod(issuesDe({}), { name: "alvo", version: "v2" }), "req_3");
  assertEquals(res.headers.get("X-Contract-Version"), "v2");
  await res.body?.cancel();
});

Deno.test("422: headers do chamador (CORS) sobrevivem na recusa", async () => {
  const res = respostaDeContrato(
    erroDeIssuesZod(issuesDe({}), { name: "alvo", version: "v1" }),
    "req_4",
    { "Access-Control-Allow-Origin": "https://app.exemplo" },
  );
  assertEquals(res.headers.get("Access-Control-Allow-Origin"), "https://app.exemplo");
  assertEquals(res.headers.get("Content-Type"), "application/json");
  await res.body?.cancel();
});

Deno.test("ehErroDeContrato reconhece copia estrutural de outro modulo", () => {
  const nativo = new ErroDeContrato("contrato_invalido", "x", []);
  assertEquals(ehErroDeContrato(nativo), true);
  // Duas copias do modulo (import por URL vs relativo) quebram `instanceof`.
  const clone = { name: "ErroDeContrato", message: "x", code: "contrato_invalido", fields: [] };
  assertEquals(ehErroDeContrato(clone), true);
  assertEquals(ehErroDeContrato(new Error("validation error: x")), false);
  assertEquals(ehErroDeContrato(null), false);
});

Deno.test("errorResponse devolve 422 para falha de contrato", async () => {
  const res = errorResponse(erroDeIssuesZod(issuesDe({}), { name: "alvo", version: "v1" }));
  const corpo = await corpoDe(res);
  assertEquals(res.status, 422);
  assertEquals(corpo.code, "contrato_invalido");
  assertEquals(Array.isArray(corpo.fields), true);
});

Deno.test("errorResponse: erro solto continua caindo na categorizacao antiga", async () => {
  const res = errorResponse(new Error("registro not found"));
  assertEquals(res.status, 404);
  await res.body?.cancel();
});

Deno.test("validateBody reprovando entrega o 422 ponta a ponta", async () => {
  const req = new Request("http://x/", {
    method: "POST",
    body: JSON.stringify({ titulo: "", quantidade: 0, item: {} }),
  });
  let res: Response;
  try {
    await validateBody(req, Alvo, undefined, { name: "alvo", version: "v1" });
    throw new Error("esperava reprovar");
  } catch (e) {
    res = errorResponse(e);
  }
  const corpo = await corpoDe(res!);
  assertEquals(res!.status, 422);
  assertEquals(corpo.code, "contrato_invalido");
  const nomes = (corpo.fields as Array<{ field: string }>).map((f) => f.field).sort();
  assertEquals(nomes, ["id", "item.sku", "quantidade", "titulo"]);
  assertEquals((corpo.contract as Record<string, string>).name, "alvo");
});
