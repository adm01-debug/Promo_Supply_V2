/**
 * Contrato do carrinho PunchOut (cXML) que o fornecedor devolve.
 *
 * O que estes testes travam: valor quebrado agora e RECUSADO em vez de
 * consertado em silencio. Antes `quantity <= 0` virava 1 e `price` invalido
 * virava 0 -- item entrava na solicitacao de compra com preco zerado -- e
 * carrinho acima de 500 itens era truncado sem aviso.
 */
import { assert, assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { MAX_ITENS_CARRINHO, parsePunchOutOrderMessage } from "./cxml.ts";
import { ehErroDeContrato, type ErroDeContrato } from "../_shared/contrato_erro.ts";

/** cXML minimo de um PunchOutOrderMessage, com os itens que o teste pedir. */
function cxml(itens: string, buyerCookie = "cookie-123"): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<cXML>
  <Header>
    <Credential domain="SharedSecret"><Identity>segredo-do-catalogo</Identity></Credential>
  </Header>
  <Message>
    <PunchOutOrderMessage>
      <BuyerCookie>${buyerCookie}</BuyerCookie>
      <PunchOutOrderMessageHeader operationAllowed="create">
        <Total><Money currency="BRL">100.00</Money></Total>
      </PunchOutOrderMessageHeader>
      ${itens}
    </PunchOutOrderMessage>
  </Message>
</cXML>`;
}

function item(quantity: string, price: string, extra = ""): string {
  return `<ItemIn quantity="${quantity}">
    <ItemID><SupplierPartID>SKU-1</SupplierPartID></ItemID>
    <ItemDetail>
      <UnitPrice><Money currency="BRL">${price}</Money></UnitPrice>
      <Description xml:lang="pt-BR">Caneta metalica</Description>
      <UnitOfMeasure>EA</UnitOfMeasure>
      <SupplierPartID>SKU-1</SupplierPartID>
      ${extra}
    </ItemDetail>
  </ItemIn>`;
}

function recusa(xml: string): ErroDeContrato {
  try {
    parsePunchOutOrderMessage(xml);
  } catch (err) {
    assert(ehErroDeContrato(err), `deveria ser ErroDeContrato, veio: ${err}`);
    return err as ErroDeContrato;
  }
  throw new Error("carrinho invalido passou pelo contrato");
}

const campos = (e: ErroDeContrato) => e.fields.map((f) => f.field);

// --------------------------------------------------------- carrinho valido

Deno.test("carrinho valido do fornecedor atravessa com item, preco e moeda", () => {
  const r = parsePunchOutOrderMessage(cxml(item("10", "12.50")));
  assertEquals(r.buyerCookie, "cookie-123");
  assertEquals(r.items.length, 1);
  assertEquals(r.items[0].quantity, 10);
  assertEquals(r.items[0].price, 12.5);
  assertEquals(r.items[0].currency, "BRL");
  assertEquals(r.items[0].supplier_part_id, "SKU-1");
  assertEquals(r.items[0].unit, "EA");
});

Deno.test("ACHADO: Identity sem atributo nao e lido como shared secret", () => {
  // Comportamento ATUAL, nao o desejado. O parser le `Credential.Identity["#text"]`
  // (cxml.ts, vindo de index.ts:56), e o fast-xml-parser so cria `#text` quando a
  // tag tem atributo: `<Identity>segredo</Identity>` vira string pura e o segredo
  // sai `null`. Com `null` o index cai no 403 de catalogo sem segredo.
  // Nao esta corrigido aqui: mexer na leitura da credencial e mudanca de
  // autenticacao, nao de contrato de payload. Fica em "Proximos passos".
  const semAtributo = parsePunchOutOrderMessage(cxml(item("1", "1")));
  assertEquals(semAtributo.sharedSecret, null);

  const comAtributo = parsePunchOutOrderMessage(
    cxml(item("1", "1")).replace("<Identity>", '<Identity type="x">'),
  );
  assertEquals(comAtributo.sharedSecret, "segredo-do-catalogo");
});

Deno.test("preco zero continua valendo: brinde e cortesia sao legitimos", () => {
  const r = parsePunchOutOrderMessage(cxml(item("1", "0")));
  assertEquals(r.items[0].price, 0);
});

Deno.test("varios itens atravessam na ordem em que vieram", () => {
  const r = parsePunchOutOrderMessage(cxml(item("2", "5") + item("3", "7")));
  assertEquals(r.items.map((i) => i.quantity), [2, 3]);
});

Deno.test("carrinho no teto de itens ainda atravessa", () => {
  const r = parsePunchOutOrderMessage(cxml(item("1", "1").repeat(MAX_ITENS_CARRINHO)));
  assertEquals(r.items.length, MAX_ITENS_CARRINHO);
});

// ----------------------------------------------------------------- recusas

Deno.test("quantity zero reprova (antes virava 1 e o pedido saia errado)", () => {
  const erro = recusa(cxml(item("0", "10")));
  assertEquals(campos(erro), ["items.0.quantity"]);
  assert(erro.fields[0].message.includes("maior que zero"));
});

Deno.test("quantity negativa reprova apontando o indice do item", () => {
  assertEquals(campos(recusa(cxml(item("5", "1") + item("-2", "1")))), ["items.1.quantity"]);
});

Deno.test("quantity nao numerica reprova (antes virava 1)", () => {
  assertEquals(campos(recusa(cxml(item("muitas", "10")))), ["items.0.quantity"]);
});

Deno.test("preco negativo reprova (antes virava 0)", () => {
  const erro = recusa(cxml(item("1", "-9.90")));
  assertEquals(campos(erro), ["items.0.price"]);
  assert(erro.fields[0].message.includes("negativo"));
});

Deno.test("carrinho acima do teto reprova em vez de perder item em silencio", () => {
  const erro = recusa(cxml(item("1", "1").repeat(MAX_ITENS_CARRINHO + 1)));
  assertEquals(campos(erro), ["items"]);
  assert(erro.fields[0].message.includes(String(MAX_ITENS_CARRINHO)));
});

Deno.test("carrinho sem nenhum item reprova apontando items", () => {
  assertEquals(campos(recusa(cxml(""))), ["items"]);
});

Deno.test("BuyerCookie ausente reprova com o campo nomeado", () => {
  const xml = cxml(item("1", "1")).replace("<BuyerCookie>cookie-123</BuyerCookie>", "");
  assertEquals(campos(recusa(xml)), ["buyerCookie"]);
});

Deno.test("BuyerCookie vazio reprova (antes era 400 por frase)", () => {
  assertEquals(campos(recusa(cxml(item("1", "1"), ""))), ["buyerCookie"]);
});

Deno.test("a recusa nunca traz o shared secret do catalogo", () => {
  // O segredo e credencial: fica fora do contrato e nao pode vazar na resposta.
  const erro = recusa(cxml(item("0", "1")));
  assertEquals(JSON.stringify({ m: erro.message, f: erro.fields }).includes("segredo-do-catalogo"), false);
});

Deno.test("XML que nao e cXML reprova pelo contrato, nao por excecao crua", () => {
  const erro = recusa("<outraCoisa><a>1</a></outraCoisa>");
  // Sem BuyerCookie nem ItemIn: os dois campos saem de uma vez.
  assertEquals(campos(erro).sort(), ["buyerCookie", "items"]);
});
