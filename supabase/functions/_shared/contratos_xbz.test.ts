/**
 * Contrato do `xbz-proxy` e o versionamento v1/v2 aplicado nele.
 *
 * Antes: o corpo passava por `JSON.parse` e so a acao era conferida contra
 * `VALID_ACTIONS` (index.ts:425-428); os campos de cada acao eram checados a mao
 * dentro de `handleAction`, cada um com um `XbzError(400, "frase")` -- o chamador
 * nunca recebia a lista de campos. Pior, `num(body.x, fallback)` virava default
 * silencioso em vez de recusa (index.ts:256-266).
 *
 * O v1/v2 aqui NAO e inventado: a XBZ substituiu o token de retirada pelo
 * portador em 23/11/2026 (xbz-proxy/index.ts:241-243). v1 ainda aceita
 * `pessoaToken`, v2 nao.
 */
import { assert, assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { XbzProxyContract, XbzProxyContractV2, XbzProxyContratoVersionado } from "./contracts.ts";
import {
  analisarContrato,
  ehErroDeContrato,
  respostaDeContrato,
  STATUS_CONTRATO,
  type ErroDeContrato,
} from "./contrato_erro.ts";
import { headersDeContrato, validarContratoVersionado } from "./contrato_versao.ts";

function req(headers: Record<string, string> = {}): Request {
  return new Request("https://edge.local/xbz-proxy", { method: "POST", headers });
}

function recusaVersionada(corpo: unknown, headers: Record<string, string> = {}): ErroDeContrato {
  try {
    validarContratoVersionado(XbzProxyContratoVersionado, req(headers), corpo);
  } catch (err) {
    assert(ehErroDeContrato(err), "deveria ser ErroDeContrato");
    return err as ErroDeContrato;
  }
  throw new Error("payload invalido passou pelo contrato");
}

function recusa(corpo: unknown): ErroDeContrato {
  try {
    analisarContrato(XbzProxyContract, corpo, { name: "xbz-proxy", version: "v1" });
  } catch (err) {
    assert(ehErroDeContrato(err), "deveria ser ErroDeContrato");
    return err as ErroDeContrato;
  }
  throw new Error("payload invalido passou pelo contrato");
}

const campos = (e: ErroDeContrato) => e.fields.map((f) => f.field);

// ----------------------------------------------- o que o front manda hoje

// Exatamente os payloads de src/hooks/useXbzIntegration.ts; se algum destes
// reprovar, a tela quebra em producao.
const DO_FRONT: Array<Record<string, unknown>> = [
  { action: "credentialsStatus" },
  { action: "saveCredentials", portalUser: "usuario", portalPassword: "segredo", cnpj: "00000000000191", label: "matriz" },
  { action: "testConnection" },
  { action: "login" },
  { action: "dashboard" },
  { action: "pessoaToken" },
  { action: "portadorCarregar" },
  { action: "portadorAutorizar", nome: "Joao da Silva", rg: "1234567", cpf: "39053344705", placa: "ABC1D23", detalhes: "" },
  { action: "portadorRevogar" },
  { action: "vendedor" },
  // numeroPedido vazio: useXbzIntegration.ts:508 manda `filters.numeroPedido ?? ''`.
  { action: "pedidos", periodo: 1, statusFinanceiro: 0, numeroPedido: "" },
  { action: "cancelarPedido", numeroPedido: "PED-123" },
  { action: "carrinhoResumo" },
  { action: "carrinhoListar" },
  { action: "itemLancar", produtoId: 99, quantidade: 1 },
  { action: "itemAlterarQuantidade", item: { Id: 1, Quantidade: 5 } },
  { action: "itemRemover", itemId: 7 },
  { action: "entregaTipos" },
  { action: "pagamentoTipos" },
  // solicitacaoId vai no payload (useXbzIntegration.ts `gerarPedidos`): sem ela o
  // proxy recusa a compra antes de falar com a XBZ, por nao ter alcada a conferir.
  { action: "gerarPedidos", confirm: true, solicitacaoId: "aaaaaaaa-0000-4000-8000-000000000001" },
];

for (const corpo of DO_FRONT) {
  Deno.test(`xbz-proxy: payload real da tela (${corpo.action}) atravessa o v1`, () => {
    const r = validarContratoVersionado(XbzProxyContratoVersionado, req(), corpo);
    assertEquals(r.versao, "v1");
  });
}

Deno.test("xbz-proxy: toda acao de VALID_ACTIONS esta no contrato", () => {
  // Espelha o conjunto do index.ts. Se uma acao nova entrar la sem contrato, a
  // lista abaixo passa a divergir e este teste reprova.
  const doIndex = [
    "login", "dashboard", "pessoaToken", "vendedor", "creditoLimite", "empresasGrupo",
    "pedidos", "pedidoDetalhe", "carrinhoResumo", "carrinhoListar", "entregaTipos",
    "pagamentoTipos", "credentialsStatus", "portadorCarregar", "itemLancar",
    "itemAlterar", "itemAlterarQuantidade", "itemRemover", "cancelarPedido",
    "portadorAutorizar", "portadorRevogar", "gerarPedidos", "saveCredentials",
    "testConnection",
  ].sort();
  const doContrato = XbzProxyContract.options
    .map((o: { shape: { action: { value: string } } }) => o.shape.action.value)
    .sort();
  assertEquals(doContrato, doIndex);
});

// ------------------------------------------------------- recusas por campo

Deno.test("xbz-proxy: acao inexistente reprova apontando action", () => {
  assertEquals(campos(recusa({ action: "raspaCatalogo" })), ["action"]);
});

Deno.test("xbz-proxy: acao vazia reprova apontando action, nao (vazia) em texto", () => {
  assertEquals(campos(recusa({})), ["action"]);
});

Deno.test("xbz-proxy: itemLancar sem produtoId reprova em vez de virar produtoId=0", () => {
  // `num(body.produtoId, 0)` devolvia 0 e so entao o handler reclamava por frase.
  assertEquals(campos(recusa({ action: "itemLancar", quantidade: 2 })), ["produtoId"]);
});

Deno.test("xbz-proxy: itemLancar com quantidade 0 reprova dizendo o minimo", () => {
  const erro = recusa({ action: "itemLancar", produtoId: 1, quantidade: 0 });
  assertEquals(campos(erro), ["quantidade"]);
  assert(erro.fields[0].message.includes("maior ou igual a 1"));
});

Deno.test("xbz-proxy: produtoId como texto reprova (antes Number() coagia)", () => {
  assertEquals(campos(recusa({ action: "itemLancar", produtoId: "99", quantidade: 1 })), ["produtoId"]);
});

Deno.test("xbz-proxy: pedidoDetalhe sem numeroPedido reprova com o campo nomeado", () => {
  assertEquals(campos(recusa({ action: "pedidoDetalhe" })), ["numeroPedido"]);
});

Deno.test("xbz-proxy: pedidoDetalhe com numeroPedido so de espaco reprova", () => {
  assertEquals(campos(recusa({ action: "pedidoDetalhe", numeroPedido: "   " })), ["numeroPedido"]);
});

Deno.test("xbz-proxy: cancelarPedido sem numero reprova antes de falar com a XBZ", () => {
  assertEquals(campos(recusa({ action: "cancelarPedido" })), ["numeroPedido"]);
});

Deno.test("xbz-proxy: item vazio em itemAlterar reprova", () => {
  assertEquals(campos(recusa({ action: "itemAlterar", item: {} })), ["item"]);
});

Deno.test("xbz-proxy: gerarPedidos sem confirm reprova -- pedido real na XBZ", () => {
  const compra = { solicitacaoId: "aaaaaaaa-0000-4000-8000-000000000001" };
  assertEquals(campos(recusa({ action: "gerarPedidos", ...compra })), ["confirm"]);
  assertEquals(campos(recusa({ action: "gerarPedidos", confirm: "true", ...compra })), ["confirm"]);
});

Deno.test("xbz-proxy: gerarPedidos sem solicitacaoId reprova -- sem compra nao ha alcada", () => {
  assertEquals(campos(recusa({ action: "gerarPedidos", confirm: true })), ["solicitacaoId"]);
  assertEquals(campos(recusa({ action: "gerarPedidos", confirm: true, solicitacaoId: "  " })), ["solicitacaoId"]);
});

Deno.test("xbz-proxy: saveCredentials com usuario curto reprova sem vazar valor", async () => {
  const erro = recusa({ action: "saveCredentials", portalUser: "ab", portalPassword: "segredo" });
  assertEquals(campos(erro), ["portalUser"]);
  const corpo = await respostaDeContrato(erro, "req_1").json();
  // A senha jamais entra na resposta, nem como campo recusado com valor.
  assertEquals(JSON.stringify(corpo).includes("segredo"), false);
});

Deno.test("xbz-proxy: saveCredentials sem senha aponta portalPassword", () => {
  assertEquals(campos(recusa({ action: "saveCredentials", portalUser: "usuario" })), ["portalPassword"]);
});

Deno.test("xbz-proxy: portadorAutorizar sem nome aponta o campo", () => {
  assertEquals(campos(recusa({ action: "portadorAutorizar", cpf: "39053344705", placa: "ABC1D23" })), ["nome"]);
});

Deno.test("xbz-proxy: a recusa sai 422 com code, message e fields", async () => {
  const erro = recusa({ action: "itemRemover" });
  const res = respostaDeContrato(erro, "req_2", { "Access-Control-Allow-Origin": "*" });
  assertEquals(res.status, STATUS_CONTRATO);
  assertEquals(res.headers.get("Access-Control-Allow-Origin"), "*");
  const corpo = await res.json();
  assertEquals(corpo.code, "contrato_invalido");
  assertEquals(corpo.fields[0].field, "itemId");
  assertEquals(typeof corpo.message, "string");
  // O front le `error` (useXbzIntegration.ts:183).
  assertEquals(typeof corpo.error, "string");
});

// --------------------------------------------------------- versionamento

Deno.test("v1/v2: sem header de versao cai no padrao v1, como o front manda hoje", () => {
  const r = validarContratoVersionado(XbzProxyContratoVersionado, req(), { action: "dashboard" });
  assertEquals(r.versao, "v1");
  assertEquals(r.contrato.name, "xbz-proxy");
});

Deno.test("v1/v2: pessoaToken continua valendo no v1 (compat retroativa)", () => {
  const r = validarContratoVersionado(
    XbzProxyContratoVersionado,
    req({ "X-Contract-Version": "v1" }),
    { action: "pessoaToken" },
  );
  assertEquals(r.versao, "v1");
});

Deno.test("v1/v2: pessoaToken ja e recusado no v2, a acao legada", () => {
  const erro = recusaVersionada({ action: "pessoaToken" }, { "X-Contract-Version": "v2" });
  assertEquals(campos(erro), ["action"]);
});

Deno.test("v1/v2: o resto do contrato vale igual nas duas versoes", () => {
  const corpo = { action: "itemLancar", produtoId: 5, quantidade: 3 };
  for (const versao of ["v1", "v2"]) {
    const r = validarContratoVersionado(
      XbzProxyContratoVersionado,
      req({ "X-Contract-Version": versao }),
      corpo,
    );
    assertEquals(r.versao, versao);
  }
  // E o mesmo payload passa direto pelo schema do v2 isolado.
  analisarContrato(XbzProxyContractV2, corpo);
});

Deno.test("v1/v2: quem fica no v1 recebe os headers de descontinuacao", () => {
  const r = validarContratoVersionado(XbzProxyContratoVersionado, req(), { action: "dashboard" });
  const h = headersDeContrato(r);
  assertEquals(h["X-Contract-Version"], "v1");
  assertEquals(h["Deprecation"], "true");
  assertEquals(h["X-Contract-Successor-Version"], "v2");
  // Sem `Sunset`: a data de corte e decisao do dono.
  assertEquals("Sunset" in h, false);
});

Deno.test("v1/v2: quem ja migrou para o v2 nao recebe Deprecation", () => {
  const r = validarContratoVersionado(
    XbzProxyContratoVersionado,
    req({ "X-Contract-Version": "v2" }),
    { action: "dashboard" },
  );
  assertEquals(headersDeContrato(r), { "X-Contract-Version": "v2" });
});

Deno.test("v1/v2: versao desconhecida vira 422 e diz as conhecidas", async () => {
  const erro = recusaVersionada({ action: "dashboard" }, { "X-Contract-Version": "v9" });
  assertEquals(erro.code, "versao_de_contrato_desconhecida");
  assertEquals(campos(erro), ["_contract_version"]);
  const corpo = await respostaDeContrato(erro, "req_3").json();
  assertEquals(corpo.message.includes("v9"), true);
  // As versoes aceitas vao no campo, para o cliente ler sem reparsear a frase.
  assertEquals(corpo.fields[0].message, "Versoes aceitas: v1, v2.");
});

Deno.test("v1/v2: versao tambem pode vir no corpo, normalizada", () => {
  const r = validarContratoVersionado(
    XbzProxyContratoVersionado,
    req(),
    { action: "dashboard", contract_version: 2 },
  );
  assertEquals(r.versao, "v2");
});
