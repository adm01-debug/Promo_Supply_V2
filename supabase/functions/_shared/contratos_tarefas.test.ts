/**
 * Contrato das edges `tarefas-api` e `tarefas-inbox`: payload valido, campo
 * ausente, tipo incorreto e valor vazio.
 *
 * POR QUE SO TESTE, SEM CORRECAO: o handler inteiro das duas vem de
 * `_shared/promo-tarefas/` (api.ts, inbox.ts), que e **copia vendor travada por
 * lock** (`scripts/check-promo-tarefas.mjs`, versao 0.20.1). Os proprios
 * `tarefas-api/index.ts` e `tarefas-inbox/index.ts` estao na lista do lock --
 * medido: editar qualquer um dos dois faz `node scripts/check-promo-tarefas.mjs`
 * sair 1. E o repo dono (`adm01-debug/promo-tarefas`) nao aceita push desta
 * sessao (`add_repo` devolveu `push_check: "refused"`). Entao a divergencia
 * abaixo e TRAVADA aqui, nao corrigida:
 *
 *   - as duas recusam payload fora do contrato com **400**, nao 422 como o resto
 *     das edges deste repo;
 *   - e com **um codigo so** (`tarefa_id_invalido`, `evento_id_invalido`, ...),
 *     nunca a lista de campos errados: `codigoDoErro`
 *     (`promo-tarefas/eventos.ts:78-83`) percorre `CODIGO_POR_CAMPO` e devolve o
 *     PRIMEIRO que casou.
 *
 * Se um `vendor-sync` futuro trouxer o formato unico de 422, estes testes
 * reprovam e dizem exatamente o que mudou -- que e para o que servem.
 */
import { assert, assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { cabecalhosAssinados } from "./promo-tarefas/assinatura.ts";
import { criarHandlerApi } from "./promo-tarefas/api.ts";
import { criarHandlerInbox } from "./promo-tarefas/inbox.ts";
import type { BancoTarefas } from "./promo-tarefas/banco.ts";

const SEGREDO = "segredo-de-teste";
const AGORA = Date.parse("2026-12-15T14:05:00Z");
const TAREFA = "5b0f3a52-8c1e-4a57-9d55-2f4f0b7c9a10";
const AUTOR = "7d0c1e9a-3b0f-4d55-9a53-0a6f3f2b1c11";
const EVENTO = "c1d2e3f4-0000-4000-8000-000000000001";

/** Conta o que chegou ao banco: payload recusado nao pode tocar nele. */
function bancoFalso() {
  const chamadas = { processarEvento: 0, listar: 0, atualizar: 0 };
  const banco: BancoTarefas = {
    processarEvento() {
      chamadas.processarEvento++;
      return Promise.resolve({ ok: true } as never);
    },
    listar() {
      chamadas.listar++;
      return Promise.resolve({ tarefas: [] });
    },
    atualizar() {
      chamadas.atualizar++;
      return Promise.resolve({ ok: true } as never);
    },
  };
  return { banco, chamadas };
}

async function post(corpo: unknown): Promise<Request> {
  const texto = JSON.stringify(corpo);
  const cab = await cabecalhosAssinados(SEGREDO, texto, AGORA);
  return new Request("https://supply.test/functions/v1/tarefas", {
    method: "POST",
    headers: cab,
    body: texto,
  });
}

function api() {
  const b = bancoFalso();
  return {
    chamadas: b.chamadas,
    handler: criarHandlerApi({ segredos: [SEGREDO], banco: b.banco, agoraMs: () => AGORA, logErro: () => {} }),
  };
}

function inbox() {
  const b = bancoFalso();
  return {
    chamadas: b.chamadas,
    handler: criarHandlerInbox({ segredos: [SEGREDO], banco: b.banco, agoraMs: () => AGORA, logErro: () => {} }),
  };
}

const envelopeValido = {
  evento_id: EVENTO,
  tipo: "tarefa.criada",
  dados: { titulo: "conferir nota" },
  ids: { supply_pedido_compra_id: TAREFA },
  ocorrido_em: "2026-12-15T14:03:21.482913+00:00",
};

// -----------------------------------------------------------------------------
// tarefas-api: payload valido
// -----------------------------------------------------------------------------

Deno.test("api: `listar` valido passa e chega ao banco", async () => {
  const { handler, chamadas } = api();
  const res = await handler(await post({ acao: "listar", responsavel_id: AUTOR }));
  assertEquals(res.status, 200);
  assertEquals(chamadas.listar, 1);
  await res.body?.cancel();
});

Deno.test("api: `atualizar` valido passa e chega ao banco", async () => {
  const { handler, chamadas } = api();
  const res = await handler(await post({
    acao: "atualizar",
    tarefa_id: TAREFA,
    autor_id: AUTOR,
    versao: 3,
    patch: { status: "concluida" },
  }));
  assertEquals(res.status, 200);
  assertEquals(chamadas.atualizar, 1);
  await res.body?.cancel();
});

// -----------------------------------------------------------------------------
// tarefas-api: campo ausente, tipo incorreto, valor vazio
// -----------------------------------------------------------------------------

const CASOS_API: Array<[string, Record<string, unknown>, string]> = [
  // campo ausente
  ["listar sem responsavel_id", { acao: "listar" }, "responsavel_id_invalido"],
  ["atualizar sem tarefa_id", { acao: "atualizar", autor_id: AUTOR, versao: 1, patch: {} }, "tarefa_id_invalido"],
  ["atualizar sem autor_id", { acao: "atualizar", tarefa_id: TAREFA, versao: 1, patch: {} }, "autor_id_invalido"],
  ["atualizar sem versao", { acao: "atualizar", tarefa_id: TAREFA, autor_id: AUTOR, patch: {} }, "versao_invalida"],
  ["atualizar sem patch", { acao: "atualizar", tarefa_id: TAREFA, autor_id: AUTOR, versao: 1 }, "patch_invalido"],
  // tipo incorreto
  ["responsavel_id numerico", { acao: "listar", responsavel_id: 42 }, "responsavel_id_invalido"],
  ["versao como texto", { acao: "atualizar", tarefa_id: TAREFA, autor_id: AUTOR, versao: "3", patch: {} }, "versao_invalida"],
  ["versao fracionada", { acao: "atualizar", tarefa_id: TAREFA, autor_id: AUTOR, versao: 1.5, patch: {} }, "versao_invalida"],
  ["patch como lista", { acao: "atualizar", tarefa_id: TAREFA, autor_id: AUTOR, versao: 1, patch: [] }, "patch_invalido"],
  ["patch como texto", { acao: "atualizar", tarefa_id: TAREFA, autor_id: AUTOR, versao: 1, patch: "status=ok" }, "patch_invalido"],
  // valor vazio
  ["responsavel_id vazio", { acao: "listar", responsavel_id: "" }, "responsavel_id_invalido"],
  ["tarefa_id vazio", { acao: "atualizar", tarefa_id: "", autor_id: AUTOR, versao: 1, patch: {} }, "tarefa_id_invalido"],
  ["responsavel_id nulo", { acao: "listar", responsavel_id: null }, "responsavel_id_invalido"],
  ["patch nulo", { acao: "atualizar", tarefa_id: TAREFA, autor_id: AUTOR, versao: 1, patch: null }, "patch_invalido"],
  // acao
  ["acao desconhecida", { acao: "apagar", tarefa_id: TAREFA }, "acao_desconhecida"],
  ["acao ausente", {}, "acao_desconhecida"],
];

for (const [nome, corpo, esperado] of CASOS_API) {
  Deno.test(`api: ${nome} -> 400 ${esperado}, nada chega ao banco`, async () => {
    const { handler, chamadas } = api();
    const res = await handler(await post(corpo));
    // TRAVA A DIVERGENCIA: e 400, nao o 422 do resto do repo. So muda com
    // vendor-sync do kit.
    assertEquals(res.status, 400, nome);
    assertEquals((await res.json() as { erro: string }).erro, esperado, nome);
    assertEquals(chamadas.listar + chamadas.atualizar, 0, nome);
  });
}

Deno.test("api: a recusa traz UM codigo, nunca a lista de campos errados", async () => {
  // Tres campos errados de uma vez: o kit devolve so o primeiro que casou, e
  // nenhuma lista. Quem corrige um reenvia e leva outra recusa pelo seguinte.
  const { handler } = api();
  const res = await handler(await post({ acao: "atualizar", tarefa_id: "x", autor_id: "y", versao: "z", patch: 1 }));
  assertEquals(res.status, 400);
  const corpo = await res.json() as Record<string, unknown>;
  assertEquals(corpo.erro, "tarefa_id_invalido");
  assertEquals(Object.keys(corpo), ["erro"]);
  assertEquals(corpo.fields, undefined);
  assertEquals(corpo.code, undefined);
});

// -----------------------------------------------------------------------------
// tarefas-inbox: payload valido
// -----------------------------------------------------------------------------

Deno.test("inbox: envelope valido passa e chega ao banco", async () => {
  const { handler, chamadas } = inbox();
  const res = await handler(await post(envelopeValido));
  assertEquals(res.status, 200);
  assertEquals(chamadas.processarEvento, 1);
  await res.body?.cancel();
});

Deno.test("inbox: `dados` e `ids` ausentes sao aceitos (viram {})", async () => {
  // Normalizacao proposital do kit (`eventos.ts:49-60`); o teste trava que
  // continua sendo aceito, para um vendor-sync nao endurecer isso sem aviso.
  const { handler, chamadas } = inbox();
  const { dados: _d, ids: _i, ...semOsDois } = envelopeValido;
  const res = await handler(await post(semOsDois));
  assertEquals(res.status, 200);
  assertEquals(chamadas.processarEvento, 1);
  await res.body?.cancel();
});

// -----------------------------------------------------------------------------
// tarefas-inbox: campo ausente, tipo incorreto, valor vazio
// -----------------------------------------------------------------------------

const CASOS_INBOX: Array<[string, Record<string, unknown>, string]> = [
  // campo ausente
  ["sem evento_id", { ...envelopeValido, evento_id: undefined }, "evento_id_invalido"],
  ["sem tipo", { ...envelopeValido, tipo: undefined }, "tipo_invalido"],
  // tipo incorreto
  ["evento_id nao-uuid", { ...envelopeValido, evento_id: "nao-e-uuid" }, "evento_id_invalido"],
  ["evento_id numerico", { ...envelopeValido, evento_id: 7 }, "evento_id_invalido"],
  ["tipo sem ponto", { ...envelopeValido, tipo: "tarefacriada" }, "tipo_invalido"],
  ["tipo com maiuscula", { ...envelopeValido, tipo: "Tarefa.Criada" }, "tipo_invalido"],
  ["dados como lista", { ...envelopeValido, dados: [1, 2] }, "dados_invalidos"],
  ["dados como texto", { ...envelopeValido, dados: "titulo=x" }, "dados_invalidos"],
  ["ids com valor nao textual", { ...envelopeValido, ids: { pedido_id: 12 } }, "ids_invalidos"],
  ["ids com nome fora do padrao", { ...envelopeValido, ids: { "Pedido-Id": "x" } }, "ids_invalidos"],
  ["ocorrido_em nao e data", { ...envelopeValido, ocorrido_em: "15/12/2026" }, "ocorrido_em_invalido"],
  // valor vazio
  ["evento_id vazio", { ...envelopeValido, evento_id: "" }, "evento_id_invalido"],
  ["tipo vazio", { ...envelopeValido, tipo: "" }, "tipo_invalido"],
  ["ocorrido_em vazio", { ...envelopeValido, ocorrido_em: "" }, "ocorrido_em_invalido"],
];

for (const [nome, corpo, esperado] of CASOS_INBOX) {
  Deno.test(`inbox: ${nome} -> 400 ${esperado}, nada chega ao banco`, async () => {
    const { handler, chamadas } = inbox();
    const res = await handler(await post(corpo));
    assertEquals(res.status, 400, nome);
    assertEquals((await res.json() as { erro: string }).erro, esperado, nome);
    assertEquals(chamadas.processarEvento, 0, nome);
  });
}

Deno.test("inbox: envelope com varios campos errados devolve so o primeiro", async () => {
  // Mesma limitacao do api: `codigoDoErro` percorre CODIGO_POR_CAMPO na ordem
  // declarada e retorna o primeiro que casou.
  const { handler } = inbox();
  const res = await handler(await post({ evento_id: "x", tipo: "y", dados: [], ids: { "A-B": "c" }, ocorrido_em: "ontem" }));
  assertEquals(res.status, 400);
  const corpo = await res.json() as Record<string, unknown>;
  assertEquals(corpo.erro, "evento_id_invalido");
  assertEquals(Object.keys(corpo), ["erro"]);
});

// -----------------------------------------------------------------------------
// Consistencia entre as duas
// -----------------------------------------------------------------------------

Deno.test("as duas recusam sem assinatura antes de olhar o payload", async () => {
  // Importante para a ordem: nao se analisa corpo de quem nao se autenticou.
  for (const [nome, { handler }] of [["api", api()], ["inbox", inbox()]] as const) {
    const res = await handler(new Request("https://supply.test/x", {
      method: "POST",
      body: JSON.stringify({ acao: "listar", responsavel_id: 1 }),
    }));
    assert(res.status === 401 || res.status === 400, `${nome}: ${res.status}`);
    const corpo = await res.json() as { erro?: string };
    // Nao pode vazar analise de payload para quem nao assinou.
    assertEquals(corpo.erro === "responsavel_id_invalido", false, nome);
  }
});

Deno.test("as duas respondem JSON com content-type correto em toda recusa", async () => {
  const a = await api().handler(await post({ acao: "nada" }));
  const i = await inbox().handler(await post({ evento_id: "x" }));
  for (const res of [a, i]) {
    assertEquals(res.headers.get("content-type"), "application/json; charset=utf-8");
    await res.body?.cancel();
  }
});
