/**
 * Recusa de schema dos webhooks de evento no formato unico de 422.
 *
 * O que estes testes travam: a resposta traz a LISTA INTEIRA de campos errados
 * (antes so o primeiro) e mantem as chaves legadas que os despachantes do
 * Finance, do Estoki e do Promo Champions ja leem.
 */
import { assert, assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { recusaDeEvento, recusaDeVersao, VERSAO_ENVELOPE } from "./recusaDeContrato.ts";
import type { IssueZod } from "../_shared/contrato_erro.ts";

type Corpo = {
  code: string;
  message: string;
  fields: { field: string; rule: string; message: string }[];
  contract?: { name: string; version: string };
  requestId: string;
  status: string;
  error: string;
  erro?: string;
  campo?: string;
  versao?: unknown;
};

const issue = (path: (string | number)[], message = "obrigatorio"): IssueZod => ({
  path,
  message,
  code: "invalid_type",
});

Deno.test("recusa de evento: 422, nao mais 400", async () => {
  // O despachante do emissor distingue 4xx permanente de payload recusado; o
  // resto do repo ja padronizou 422 para falha de validacao.
  const res = recusaDeEvento("triagem.ok", [issue(["dados", "liberacao"])]);
  assertEquals(res.status, 422);
  assertEquals(res.headers.get("content-type"), "application/json; charset=utf-8");
  await res.body?.cancel();
});

Deno.test("recusa de evento: a lista inteira de campos, nao so o primeiro", async () => {
  // Antes: quem mandasse tres campos errados corrigia um, reenviava e levava
  // outra recusa pelo seguinte.
  const res = recusaDeEvento("triagem.ok", [
    issue(["ids", "pedido_item_id"]),
    issue(["dados", "liberacao"]),
    issue(["dados", "quantidade_recebida"]),
  ]);
  const corpo = await res.json() as Corpo;
  assertEquals(corpo.fields.map((f) => f.field), [
    "ids.pedido_item_id",
    "dados.liberacao",
    "dados.quantidade_recebida",
  ]);
});

Deno.test("recusa de evento: as chaves legadas continuam no corpo", async () => {
  // Tirar `erro`/`campo` quebraria o despachante do emissor, que ja as le.
  const res = recusaDeEvento("pagamento.efetuado", [issue(["dados", "parcela"])]);
  const corpo = await res.json() as Corpo;
  assertEquals(corpo.erro, "evento_invalido");
  assertEquals(corpo.campo, "dados.parcela");
  // E o formato unico entra ao lado.
  assertEquals(corpo.code, "contrato_invalido");
  assertEquals(corpo.status, "error");
  assert(corpo.requestId.length > 0);
  assertEquals(typeof corpo.error, "string");
});

Deno.test("recusa de evento: o contrato diz de qual evento e qual versao", async () => {
  const res = recusaDeEvento("ocorrencia.aberta", [issue(["dados", "motivo"])]);
  const corpo = await res.json() as Corpo;
  assertEquals(corpo.contract, { name: "ocorrencia.aberta", version: "v1" });
  assertEquals(res.headers.get("X-Contract-Version"), "v1");
});

Deno.test("recusa de evento: prefixo separa campos de mesmo nome nos dois blocos", async () => {
  // `ids` e `dados` podem ter campo homonimo; sem prefixo a resposta ficava
  // ambigua sobre qual dos dois estava errado.
  const res = recusaDeEvento("triagem.ok", [issue(["ids", "id"]), issue(["dados", "id"])]);
  const corpo = await res.json() as Corpo;
  assertEquals(corpo.fields.map((f) => f.field), ["ids.id", "dados.id"]);
});

Deno.test("recusa de versao: diz quais versoes sao aceitas", async () => {
  // Antes a resposta so ecoava a versao pedida; quem emitiu nao sabia o que o
  // receptor aceita.
  const res = recusaDeVersao("pedido.prazo_iniciado", 2);
  assertEquals(res.status, 422);
  const corpo = await res.json() as Corpo;
  assertEquals(corpo.code, "versao_de_contrato_desconhecida");
  assertEquals(corpo.fields[0].field, "_contract_version");
  assertEquals(corpo.fields[0].message, `Versoes aceitas: v${VERSAO_ENVELOPE}.`);
  // Legado intacto.
  assertEquals(corpo.erro, "versao_nao_suportada");
  assertEquals(corpo.versao, 2);
});

Deno.test("recusa de evento sem nenhum issue nao explode", async () => {
  // Defesa: lista vazia nao pode virar TypeError no caminho de erro.
  const res = recusaDeEvento("triagem.ok", []);
  assertEquals(res.status, 422);
  const corpo = await res.json() as Corpo;
  assertEquals(corpo.fields, []);
  assertEquals(corpo.campo, undefined);
});
