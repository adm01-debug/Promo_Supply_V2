import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { ACOES_PROTEGIDAS, chaveGeralLigada, recusaDaChave } from "./xbz_travas.ts";

function env(valor?: string) {
  return { get: (nome: string) => (nome === "XBZ_GERAR_PEDIDOS" ? valor : undefined) };
}

Deno.test("chave geral: so a palavra habilitado liga", () => {
  assertEquals(chaveGeralLigada(env(undefined)), false);
  assertEquals(chaveGeralLigada(env("")), false);
  assertEquals(chaveGeralLigada(env("ligado")), false);
  assertEquals(chaveGeralLigada(env("true")), false);
  assertEquals(chaveGeralLigada(env("habilitado")), true);
  assertEquals(chaveGeralLigada(env(" Habilitado ")), true);
});

Deno.test("sem chave, gerar pedido e recusado", () => {
  const r = recusaDaChave("gerarPedidos", env(undefined));
  assert(r !== null, "deveria recusar");
});

Deno.test("sem chave, cancelar pedido e recusado", () => {
  const r = recusaDaChave("cancelarPedido", env(""));
  assert(r !== null, "deveria recusar");
});

Deno.test("sem chave, autorizar e revogar portador sao recusados", () => {
  for (const acao of ["portadorAutorizar", "portadorRevogar"]) {
    const r = recusaDaChave(acao, env(undefined));
    assert(r !== null, acao + " deveria ser recusada");
  }
});

Deno.test("com chave ligada, as quatro acoes passam", () => {
  for (const acao of ACOES_PROTEGIDAS) {
    assertEquals(recusaDaChave(acao, env("habilitado")), null, acao);
  }
});

Deno.test("acoes de carrinho nao dependem da chave", () => {
  for (const acao of ["itemLancar", "itemAlterar", "itemRemover", "carrinhoListar"]) {
    assertEquals(recusaDaChave(acao, env(undefined)), null, acao);
  }
});
