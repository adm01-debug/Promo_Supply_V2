/**
 * Contrato do envelope do `receive-os-sync` (webhook assinado do Promo Design e do
 * Promo Champions).
 *
 * Antes a funcao so conferia `payload.os_id` a mao (index.ts:195-198); todo o
 * resto do `payload` entrava cru no mapeamento e so quebrava la dentro. A
 * assinatura HMAC ja e conferida ANTES disto (index.ts:181-184), entao aqui so se
 * discute forma.
 */
import { assert, assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { ReceiveOsSyncContract } from "../_shared/contracts.ts";
import {
  analisarTextoJson,
  ehErroDeContrato,
  respostaDeContrato,
  STATUS_CONTRATO,
  type ErroDeContrato,
} from "../_shared/contrato_erro.ts";

function recusa(texto: string): ErroDeContrato {
  try {
    analisarTextoJson(ReceiveOsSyncContract, texto, {
      name: "receive-os-sync",
      version: "v1",
    });
  } catch (err) {
    assert(ehErroDeContrato(err), "deveria ser ErroDeContrato");
    return err as ErroDeContrato;
  }
  throw new Error("payload invalido passou pelo contrato");
}

const campos = (e: ErroDeContrato) => e.fields.map((f) => f.field);

Deno.test("evento do Promo Design atravessa com o payload inteiro", () => {
  const corpo = analisarTextoJson(ReceiveOsSyncContract, JSON.stringify({
    event: "os.fechada",
    correlation_key: "design:OS-991",
    payload: {
      os_id: "OS-991",
      os_number: 991,
      produto: "Caneta metalica",
      quantidade: 500,
      empresa: "Cliente X",
      prazo_entrega: "2027-01-20",
    },
  }));
  assertEquals(corpo.payload.os_id, "OS-991");
  // passthrough: campo que nao esta no contrato chega inteiro no mapeamento.
  assertEquals(corpo.payload.produto, "Caneta metalica");
});

Deno.test("evento do Promo Champions atravessa com os campos proprios dele", () => {
  const corpo = analisarTextoJson(ReceiveOsSyncContract, JSON.stringify({
    event: "pedido.aprovado",
    payload: {
      os_id: "CH-120",
      source: "promo_champions",
      champions_pedido_id: "a1b2",
      champions_item_id: "c3d4",
      cor: "Azul",
    },
  }));
  assertEquals(corpo.payload.source, "promo_champions");
});

Deno.test("campo novo do emissor nao derruba o webhook", () => {
  // O emissor e outro sistema: acrescentar campo nao pode virar recusa, senao o
  // dispatcher passa a acumular falha a cada deploy do outro lado.
  const corpo = analisarTextoJson(ReceiveOsSyncContract, JSON.stringify({
    event: "os.fechada",
    campo_que_nao_existia: true,
    payload: { os_id: "OS-1", novidade: { a: 1 } },
  }));
  assertEquals(corpo.payload.os_id, "OS-1");
});

Deno.test("payload ausente reprova apontando payload, nao os_id", () => {
  assertEquals(campos(recusa(JSON.stringify({ event: "os.fechada" }))), ["payload"]);
});

Deno.test("os_id ausente reprova com o caminho completo", () => {
  assertEquals(campos(recusa(JSON.stringify({ payload: {} }))), ["payload.os_id"]);
});

Deno.test("os_id vazio ou so espaco reprova (antes virava string vazia)", () => {
  assertEquals(campos(recusa(JSON.stringify({ payload: { os_id: "" } }))), ["payload.os_id"]);
  assertEquals(campos(recusa(JSON.stringify({ payload: { os_id: "   " } }))), ["payload.os_id"]);
});

Deno.test("os_id numerico reprova em vez de virar string vazia la na frente", () => {
  // `typeof payload.os_id === "string" ? ... : ""` devolvia "" para numero.
  assertEquals(campos(recusa(JSON.stringify({ payload: { os_id: 991 } }))), ["payload.os_id"]);
});

Deno.test("payload que nao e objeto reprova na raiz do campo", () => {
  assertEquals(campos(recusa(JSON.stringify({ payload: "OS-1" }))), ["payload"]);
});

Deno.test("event com tipo errado reprova apontando event", () => {
  assertEquals(campos(recusa(JSON.stringify({ event: 7, payload: { os_id: "OS-1" } }))), ["event"]);
});

Deno.test("corpo vazio reprova dizendo que falta payload", () => {
  // O handler fazia `JSON.parse(bodyText || "{}")`: corpo vazio virava {}.
  assertEquals(campos(recusa("")), ["payload"]);
});

Deno.test("corpo nao-JSON vira 422 _body, nao o 400 'Invalid JSON' de antes", async () => {
  const erro = recusa("{ nao sou json");
  assertEquals(erro.code, "corpo_nao_e_json");
  const res = respostaDeContrato(erro, "req_1", { "Access-Control-Allow-Origin": "*" });
  assertEquals(res.status, STATUS_CONTRATO);
  const corpo = await res.json();
  assertEquals(corpo.fields[0].field, "_body");
  // O dispatcher le `error`; a forma nova mantem a chave.
  assertEquals(typeof corpo.error, "string");
});
