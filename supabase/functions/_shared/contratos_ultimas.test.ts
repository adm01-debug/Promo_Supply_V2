/**
 * Contrato das 6 ultimas edges que liam o corpo sem schema: nota fiscal, ponte
 * de leitura do PIM, as duas sincronizacoes e as duas de passkey.
 *
 * O achado mais caro esta nas sincronizacoes: `dry_run === true` fazia qualquer
 * outro valor virar execucao REAL.
 */
import { assert, assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import {
  ExternalDbBridgeContract,
  ProcessInvoiceIdpContract,
  SincronizarGiftsContract,
  SincronizarSinguContract,
  WebauthnAuthenticateContract,
  WebauthnRegisterContract,
} from "./contracts.ts";
import {
  analisarContrato,
  ehErroDeContrato,
  type ErroDeContrato,
} from "./contrato_erro.ts";

const UUID = "11111111-2222-4333-8444-555555555555";
const UUID2 = "99999999-8888-4777-8666-555555555555";
const EMAIL = "comprador@promobrindes.com";

// deno-lint-ignore no-explicit-any
function recusa(schema: any, valor: unknown, nome: string): ErroDeContrato {
  try {
    analisarContrato(schema, valor, { name: nome, version: "v1" });
  } catch (err) {
    assert(ehErroDeContrato(err), `deveria ser ErroDeContrato, veio: ${err}`);
    return err as ErroDeContrato;
  }
  throw new Error("payload invalido passou pelo contrato");
}

const campos = (e: ErroDeContrato) => e.fields.map((f) => f.field);

// ----------------------------------------------------- process-invoice-idp

Deno.test("nota fiscal: filePath valido atravessa", () => {
  assertEquals(ProcessInvoiceIdpContract.safeParse({ filePath: `uploads/${UUID}/nota.pdf` }).success, true);
});

Deno.test("nota fiscal: filePath ausente, vazio ou de outro tipo reprova", () => {
  for (const errado of [undefined, "", 123, null, ["a"]]) {
    const corpo = errado === undefined ? {} : { filePath: errado };
    assertEquals(campos(recusa(ProcessInvoiceIdpContract, corpo, "process-invoice-idp")), ["filePath"]);
  }
});

Deno.test("nota fiscal: a allowlist do caminho NAO foi duplicada no contrato", () => {
  // `validarFilePathNota` continua sendo quem recusa caminho fora de
  // `uploads/<user.id>/`, inclusive o ponto codificado em percent. O contrato so
  // garante que chegou uma string.
  assertEquals(ProcessInvoiceIdpContract.safeParse({ filePath: "../../etc/passwd" }).success, true);
});

// ------------------------------------------------------- external-db-bridge

Deno.test("bridge: leitura tipica do catalogo atravessa", () => {
  const r = ExternalDbBridgeContract.safeParse({
    operation: "select",
    table: "v_compras_catalogo",
    selectColumns: "sku,nome,custo",
    limit: 50,
    offset: 0,
    countMode: "exact",
    filters: { ativo: true },
  });
  assertEquals(r.success, true);
});

Deno.test("bridge: corpo vazio vale (o index aplica os defaults)", () => {
  assertEquals(ExternalDbBridgeContract.safeParse({}).success, true);
});

Deno.test("bridge: limit como texto numerico continua valendo", () => {
  // O index faz `Number(rawLimit) || 100` e depois trava no MAX_SELECT_LIMIT.
  assertEquals(ExternalDbBridgeContract.safeParse({ table: "x", limit: "50" }).success, true);
});

Deno.test("bridge: filters como lista ou texto reprova (ia para o query builder)", () => {
  assertEquals(campos(recusa(ExternalDbBridgeContract, { filters: ["ativo"] }, "external-db-bridge")), ["filters"]);
  assertEquals(campos(recusa(ExternalDbBridgeContract, { filters: "ativo=true" }, "external-db-bridge")), ["filters"]);
});

Deno.test("bridge: offset negativo reprova", () => {
  assertEquals(campos(recusa(ExternalDbBridgeContract, { offset: -10 }, "external-db-bridge")), ["offset"]);
  assertEquals(campos(recusa(ExternalDbBridgeContract, { offset: 1.5 }, "external-db-bridge")), ["offset"]);
});

Deno.test("bridge: a allowlist de tabela e rpc NAO foi duplicada no contrato", () => {
  // `assertBridgeRequest` segue sendo quem responde 403 por tabela fora da
  // lista; o contrato so cobra a forma.
  assertEquals(ExternalDbBridgeContract.safeParse({ table: "tabela_inventada" }).success, true);
});

// ------------------------------------------------------- sincronizacoes

Deno.test("sincronizacao: ACHADO -- dry_run nao booleano virava execucao REAL", () => {
  // `corpo.dry_run === true`: "true", 1 e "sim" caiam no else e GRAVAVAM.
  for (const errado of ["true", "sim", 1, "false", 0]) {
    assertEquals(
      campos(recusa(SincronizarGiftsContract, { organization_id: UUID, dry_run: errado }, "sincronizar-produtos-gifts")),
      ["dry_run"],
    );
    assertEquals(
      campos(recusa(SincronizarSinguContract, { organization_id: UUID, tenant_id: UUID2, dry_run: errado }, "sincronizar-cadastros-singu")),
      ["dry_run"],
    );
  }
});

Deno.test("sincronizacao: dry_run booleano e ausencia atravessam", () => {
  assertEquals(SincronizarGiftsContract.safeParse({ organization_id: UUID, dry_run: true }).success, true);
  assertEquals(SincronizarGiftsContract.safeParse({ organization_id: UUID, dry_run: false }).success, true);
  assertEquals(SincronizarGiftsContract.safeParse({ organization_id: UUID }).success, true);
});

Deno.test("sincronizacao: ids ausentes ou de outro tipo reprovam nomeando o campo", () => {
  assertEquals(campos(recusa(SincronizarGiftsContract, {}, "sincronizar-produtos-gifts")), ["organization_id"]);
  assertEquals(
    campos(recusa(SincronizarSinguContract, { organization_id: UUID }, "sincronizar-cadastros-singu")),
    ["tenant_id"],
  );
  assertEquals(
    campos(recusa(SincronizarSinguContract, { organization_id: 7, tenant_id: 8 }, "sincronizar-cadastros-singu")).sort(),
    ["organization_id", "tenant_id"],
  );
});

// ------------------------------------------------------------- passkey

Deno.test("passkey: start e finish reais atravessam", () => {
  assertEquals(WebauthnAuthenticateContract.safeParse({ action: "start", email: EMAIL }).success, true);
  assertEquals(
    WebauthnAuthenticateContract.safeParse({
      action: "finish",
      email: EMAIL,
      credential: { id: "cred-1", response: { clientDataJSON: "x", authenticatorData: "y", signature: "z" } },
    }).success,
    true,
  );
  assertEquals(
    WebauthnRegisterContract.safeParse({
      action: "finish",
      email: EMAIL,
      userId: UUID,
      credentialName: "MacBook",
      credential: { id: "cred-1", response: { clientDataJSON: "x", attestationObject: "y" } },
    }).success,
    true,
  );
});

Deno.test("passkey: ACHADO -- finish sem credential virava TypeError no 400", () => {
  // `const { id, response } = credential` com credential undefined devolvia
  // "Cannot destructure property ..." para o navegador.
  assertEquals(
    campos(recusa(WebauthnAuthenticateContract, { action: "finish", email: EMAIL }, "webauthn-authenticate")),
    ["credential"],
  );
  assertEquals(
    campos(recusa(WebauthnRegisterContract, { action: "finish", email: EMAIL }, "webauthn-register")),
    ["credential"],
  );
});

Deno.test("passkey: credential sem id ou sem response reprova no caminho aninhado", () => {
  assertEquals(
    campos(recusa(WebauthnAuthenticateContract, { action: "finish", email: EMAIL, credential: { response: {} } }, "webauthn-authenticate")),
    ["credential.id"],
  );
  assertEquals(
    campos(recusa(WebauthnAuthenticateContract, { action: "finish", email: EMAIL, credential: { id: "c" } }, "webauthn-authenticate")),
    ["credential.response"],
  );
});

Deno.test("passkey: action fora de start/finish reprova", () => {
  for (const errado of ["login", "", null, 1]) {
    assertEquals(campos(recusa(WebauthnAuthenticateContract, { action: errado, email: EMAIL }, "webauthn-authenticate")), ["action"]);
  }
});

Deno.test("passkey: email invalido reprova (mesma regra de antes, agora com campo)", () => {
  for (const errado of ["sem-arroba", 123, null, "x".repeat(255) + "@a.com"]) {
    assertEquals(campos(recusa(WebauthnAuthenticateContract, { action: "start", email: errado }, "webauthn-authenticate")), ["email"]);
  }
});

Deno.test("passkey: a verificacao criptografica NAO foi puxada para o contrato", () => {
  // O attestationObject/assertion segue sendo conferido pela regra que ja
  // existe; o contrato so cobra que a credencial tenha id e response.
  assertEquals(
    WebauthnRegisterContract.safeParse({
      action: "finish",
      email: EMAIL,
      credential: { id: "c", response: { attestationObject: "lixo" } },
    }).success,
    true,
  );
});
