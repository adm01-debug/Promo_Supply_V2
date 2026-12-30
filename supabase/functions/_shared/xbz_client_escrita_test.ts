/**
 * Escrita na XBZ (POST/PUT/DELETE) pela RPC `xbz_api_write`. O `fetch` global é
 * substituído: nada aqui sai para a rede, nem para a XBZ nem para o Supabase.
 */
import { assert, assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { getBreaker } from "./circuit_breaker.ts";
import {
  xbzCancelarPedido,
  xbzCarrinhoGet,
  xbzCarrinhoWrite,
  XbzError,
  xbzPortadorAutorizar,
  xbzPortadorRevogar,
} from "./xbz_client.ts";
import { algumPedidoGerado, bloqueioGerarPedidos, itemConfirmado, listaDoCarrinho } from "./xbz_carrinho.ts";

const CRED = { user: "compras@empresa.com", password: "S3nh@ secreta&1" };
const PORTADOR = {
  MotoristaNome: "Fulano de Tal",
  MotoristaRg: "12.345.678-9",
  MotoristaCpf: "12345678909",
  VeiculoPlaca: "ABC1D23",
  Detalhes: "",
};

interface Chamada {
  rpc: string;
  args: Record<string, unknown>;
}

let chamadas: Chamada[] = [];
let resposta: (c: Chamada) => Response = () => json({});

function json(corpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json" } });
}

/** O que `xbz_api_write` devolve: status e corpo da XBZ. */
const daXbz = (status: number, body: string) => () => json({ status, body, error: null });

// O cliente supabase guarda o `fetch` na criação: troca antes da primeira chamada.
globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const req = new Request(input, init);
  const chamada = { rpc: new URL(req.url).pathname.split("/rpc/")[1], args: await req.json() };
  chamadas.push(chamada);
  return resposta(chamada);
};

/** `SUPABASE_*` só durante o teste: outros arquivos usam a presença para rodar ou pular. */
function teste(nome: string, fn: () => Promise<void>) {
  Deno.test(nome, async () => {
    const antes = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].map((k) => [k, Deno.env.get(k)] as const);
    Deno.env.set("SUPABASE_URL", "http://supabase.teste");
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "chave-de-teste");
    chamadas = [];
    getBreaker("xbz-api").recordSuccess();
    try {
      await fn();
    } finally {
      for (const [k, v] of antes) v === undefined ? Deno.env.delete(k) : Deno.env.set(k, v);
    }
  });
}

async function erroDe(p: Promise<unknown>): Promise<XbzError> {
  const erro = await assertRejects(() => p, XbzError);
  return erro as XbzError;
}

function semSegredo(erro: XbzError) {
  for (const texto of [erro.message, erro.body]) {
    for (const segredo of ["S3nh", "secreta", "compras@empresa", "compras%40empresa"]) {
      assert(!texto.includes(segredo), `erro expõe credencial (${segredo}): ${texto}`);
    }
  }
}

teste("POST, PUT e DELETE vão para rpc/xbz_api_write com método e corpo", async () => {
  resposta = daXbz(200, '"{\\"id\\":7}"');
  const post = await xbzCarrinhoWrite("CarrinhoItemLancar", "POST", CRED, { ProdutoId: 1, Quantidade: 2 });
  await xbzCarrinhoWrite("CarrinhoItemAlterar", "PUT", CRED, { id: 7 });
  await xbzCarrinhoWrite("CarrinhoItemRemover", "DELETE", CRED, { id: 7 });
  await xbzPortadorAutorizar(CRED, PORTADOR);
  await xbzPortadorRevogar(CRED);

  // Corpo com dupla codificação, como a XBZ manda.
  assertEquals(post.data, { id: 7 });
  assertEquals(chamadas.map((c) => c.rpc), Array(5).fill("xbz_api_write"));
  assertEquals(chamadas.map((c) => c.args._metodo), ["POST", "PUT", "DELETE", "POST", "DELETE"]);
  assertEquals(chamadas.map((c) => c.args._corpo), [
    '{"ProdutoId":1,"Quantidade":2}',
    '{"id":7}',
    '{"id":7}',
    JSON.stringify(PORTADOR),
    null,
  ]);
  const url = new URL(String(chamadas[0].args._url));
  assertEquals(url.origin + url.pathname, "https://api.minhaxbz.com.br:5001/api/carrinho/CarrinhoItemLancar");
  assertEquals(url.searchParams.get("_senha"), CRED.password);
});

teste("GET continua pelo pg_net", async () => {
  resposta = () => json({ message: "parado aqui" }, 500);
  await erroDe(xbzCarrinhoGet("CarrinhoResumo", CRED));
  assertEquals(chamadas.map((c) => c.rpc), ["xbz_api_enqueue"]);
});

teste("escrita com corpo vazio vira { ok: true }, nunca data nulo", async () => {
  for (const corpo of ["", '""', "null"]) {
    resposta = daXbz(200, corpo);
    assertEquals((await xbzCancelarPedido(CRED, "P1")).data, { ok: true }, `corpo ${JSON.stringify(corpo)}`);
    assertEquals((await xbzPortadorRevogar(CRED)).data as unknown, { ok: true });
  }
  resposta = daXbz(204, "");
  assertEquals((await xbzCarrinhoWrite("CarrinhoItemRemover", "DELETE", CRED, { id: 1 })).data, { ok: true });
});

teste("texto puro no CancelarPedido é sucesso", async () => {
  resposta = daXbz(200, "Pedido cancelado com sucesso");
  const r = await xbzCancelarPedido(CRED, "P1");
  assertEquals(r.data, { message: "Pedido cancelado com sucesso" });
});

teste("425 na escrita é conflito de estoque com corpo válido", async () => {
  resposta = daXbz(425, '{"id":7,"quantidade":10}');
  const r = await xbzCarrinhoWrite("CarrinhoItemAlterar", "PUT", CRED, { id: 7 });
  assertEquals(r.stockConflict, true);
});

teste("cancelamento por tempo (57014) é resultado desconhecido, sem repetir", async () => {
  resposta = () =>
    json({ code: "57014", message: "canceling statement due to statement timeout", details: null, hint: null }, 500);
  const erro = await erroDe(xbzCarrinhoWrite("GerarPedidos", "PUT", CRED));
  assertEquals(erro.status, 504);
  assert(erro.message.startsWith("Resultado desconhecido"), erro.message);
  assertEquals(chamadas.length, 1);
});

teste("status nulo (falha do libcurl) é resultado desconhecido, sem repetir", async () => {
  resposta = () =>
    json({ status: null, body: null, error: `Operation timed out ?_usuario=${CRED.user}&_senha=${CRED.password}` });
  const erro = await erroDe(xbzCarrinhoWrite("GerarPedidos", "PUT", CRED));
  assertEquals(erro.status, 504);
  assert(erro.message.includes("Operation timed out"), erro.message);
  assertEquals(chamadas.length, 1);
  semSegredo(erro);
});

teste("função ausente, sem permissão ou recusada: escrita não enviada, sem a URL", async () => {
  for (const code of ["PGRST202", "42501", "22023"]) {
    resposta = () => json({ code, message: `falha em ${chamadas.at(-1)?.args._url}`, details: null, hint: null }, 404);
    const erro = await erroDe(xbzCarrinhoWrite("CarrinhoItemLancar", "POST", CRED, {}));
    assertEquals(erro.status, 502);
    assert(erro.message.startsWith("Escrita não enviada"), erro.message);
    assert(!erro.message.includes("http"), erro.message);
    semSegredo(erro);
  }
});

teste("recusa da XBZ aparece na mensagem, com credencial e documento mascarados", async () => {
  const query = new URLSearchParams({ _usuario: CRED.user, _senha: CRED.password }).toString();
  resposta = daXbz(
    400,
    `Quantidade invalida. ${query} | ${CRED.user} ${CRED.password} ${encodeURIComponent(CRED.password)}` +
      ` CPF 123.456.789-09 CNPJ 36.835.552/0001-67 doc 12345678909`,
  );
  const erro = await erroDe(xbzCarrinhoWrite("CarrinhoItemLancar", "POST", CRED, {}));
  assertEquals(erro.status, 400);
  assert(erro.message.startsWith("XBZ respondeu 400: Quantidade invalida."), erro.message);
  for (const doc of ["123.456", "36.835", "12345678909"]) assert(!erro.message.includes(doc), erro.message);
  semSegredo(erro);
});

teste("só os 200 primeiros caracteres da recusa, mascarados antes do corte", async () => {
  // A senha atravessa a posição 200: cortar antes de mascarar deixaria pedaço.
  resposta = daXbz(400, "x".repeat(195) + CRED.password + "y".repeat(300));
  const erro = await erroDe(xbzCarrinhoWrite("CarrinhoItemLancar", "POST", CRED, {}));
  assertEquals(erro.message.length, "XBZ respondeu 400: ".length + 200);
  semSegredo(erro);
});

teste("erro do portador não anexa o corpo da XBZ (CPF e RG)", async () => {
  resposta = daXbz(400, "Motorista Fulano de Tal, RG 12.345.678-9, recusado");
  for (const p of [xbzPortadorAutorizar(CRED, PORTADOR), xbzPortadorRevogar(CRED)]) {
    const erro = await erroDe(p);
    assertEquals(erro.message, "XBZ respondeu 400");
    assertEquals(erro.body, "");
  }
});

Deno.test("carrinhoListar aceita os quatro formatos e não esconde formato novo", () => {
  const itens = [{ id: 1 }];
  for (const d of [itens, { itens }, { items: itens }, { dados: itens }]) assertEquals(listaDoCarrinho(d), itens);
  for (const vazio of [null, "", {}, [], { itens: null }]) assertEquals(listaDoCarrinho(vazio), []);
  for (const ruim of [{ Itens: itens }, { itens: "erro" }, "texto"]) {
    let lancou = false;
    try {
      listaDoCarrinho(ruim);
    } catch (e) {
      lancou = e instanceof XbzError && e.status === 502;
    }
    assert(lancou, `formato aceito em silêncio: ${JSON.stringify(ruim)}`);
  }
});

Deno.test("item e pedido só contam como confirmados com id maior que zero", () => {
  assert(itemConfirmado({ id: 7 }) && itemConfirmado({ Id: "7" }));
  for (const d of [{ id: 0 }, { ok: true }, { message: "erro" }, null]) assert(!itemConfirmado(d));
  assert(algumPedidoGerado([{ pedidoId: 0 }, { pedidoId: 9 }]));
  for (const d of [[], [{ pedidoId: 0 }], { ok: true }, null]) assert(!algumPedidoGerado(d));
});

Deno.test("gerarPedidos fica bloqueado 30s após sucesso e 5 min após um 504", () => {
  const agora = Date.parse("2026-12-27T12:00:00Z");
  const ha = (segundos: number, success: boolean, response_status: number) => [
    { success, response_status, created_at: new Date(agora - segundos * 1000).toISOString() },
  ];
  assert(bloqueioGerarPedidos(ha(10, true, 200), agora));
  assertEquals(bloqueioGerarPedidos(ha(31, true, 200), agora), null);
  assert(bloqueioGerarPedidos(ha(299, false, 504), agora));
  assertEquals(bloqueioGerarPedidos(ha(301, false, 504), agora), null);
  assertEquals(bloqueioGerarPedidos(ha(10, false, 502), agora), null);
  assertEquals(bloqueioGerarPedidos([], agora), null);
});
