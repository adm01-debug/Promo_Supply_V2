import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  mensagemDeErro,
  operacaoDoPatch,
  registrarProvisionamento,
  type ScimLogEntrada,
  tenantDoToken,
} from "./log.ts";

const ENTRADA: ScimLogEntrada = {
  tenant_id: "t-1",
  operation: "create",
  target_email: "ana@empresa.com",
  status: "success",
  error_message: null,
  payload: { scim_user_id: "u-1" },
};

Deno.test("tenantDoToken acha a empresa dona do hash", () => {
  const configs = [
    { tenant_id: "t-1", scim_token_hash: "aaa" },
    { tenant_id: "t-2", scim_token_hash: "bbb" },
  ];
  assertEquals(tenantDoToken(configs, "bbb"), "t-2");
});

Deno.test("tenantDoToken devolve null para o token global legado", () => {
  assertEquals(tenantDoToken([{ tenant_id: "t-1", scim_token_hash: "aaa" }], "zzz"), null);
  assertEquals(tenantDoToken([], "zzz"), null);
});

Deno.test("tenantDoToken ignora hash vazio ou sem tenant", () => {
  assertEquals(tenantDoToken([{ tenant_id: "t-1", scim_token_hash: "" }], ""), null);
  assertEquals(tenantDoToken([{ scim_token_hash: "aaa" }], "aaa"), null);
});

Deno.test("operacaoDoPatch separa desativar, reativar e atualizar", () => {
  assertEquals(operacaoDoPatch(false), "deactivate");
  assertEquals(operacaoDoPatch(true), "activate");
  assertEquals(operacaoDoPatch(undefined), "update");
});

Deno.test("mensagemDeErro corta e aceita qualquer tipo", () => {
  assertEquals(mensagemDeErro(new Error("falhou")), "falhou");
  assertEquals(mensagemDeErro("texto"), "texto");
  assertEquals(mensagemDeErro(42), "erro desconhecido");
  assertEquals(mensagemDeErro(new Error("x".repeat(900))).length, 500);
});

Deno.test("registrarProvisionamento grava na tabela certa", async () => {
  const gravados: Array<[string, ScimLogEntrada]> = [];
  await registrarProvisionamento({
    from: (tabela) => ({
      insert: (valor) => {
        gravados.push([tabela, valor]);
        return Promise.resolve({ error: null });
      },
    }),
  }, ENTRADA);
  assertEquals(gravados, [["scim_provisioning_log", ENTRADA]]);
});

Deno.test("registrarProvisionamento sem entrada (token global) nao toca no banco", async () => {
  let chamou = false;
  await registrarProvisionamento({
    from: () => {
      chamou = true;
      return { insert: () => Promise.resolve({ error: null }) };
    },
  }, null);
  assertEquals(chamou, false);
});

Deno.test("registrarProvisionamento engole erro do banco e excecao", async () => {
  await registrarProvisionamento({
    from: () => ({ insert: () => Promise.resolve({ error: { message: "rls" } }) }),
  }, ENTRADA);
  await registrarProvisionamento({
    from: () => ({ insert: () => Promise.reject(new Error("rede")) }),
  }, ENTRADA);
});
