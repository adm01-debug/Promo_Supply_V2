/**
 * Contrato das 6 edges de negocio/admin que liam o corpo sem schema.
 *
 * Duas delas tinham defeito de payload que mudava o RESULTADO, nao so a forma
 * da resposta -- estao marcadas abaixo.
 */
import { assert, assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import {
  AdminUsuariosContract,
  CotacaoFollowupContract,
  EscalateSolicitacaoContract,
  GenerateContractPdfContract,
  RunAuditContract,
  SecurityEventContract,
} from "./contracts.ts";
import {
  analisarContrato,
  ehErroDeContrato,
  type ErroDeContrato,
} from "./contrato_erro.ts";

const UUID = "11111111-2222-4333-8444-555555555555";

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

// ---------------------------------------------------------- admin-usuarios

Deno.test("admin-usuarios: as duas acoes reais atravessam", () => {
  assertEquals(AdminUsuariosContract.safeParse({ acao: "status" }).success, true);
  assertEquals(
    AdminUsuariosContract.safeParse({ acao: "definir_ativo", user_id: UUID, ativo: true }).success,
    true,
  );
});

Deno.test("admin-usuarios: acao desconhecida reprova apontando acao", () => {
  assertEquals(campos(recusa(AdminUsuariosContract, { acao: "excluir" }, "admin-usuarios")), ["acao"]);
});

Deno.test("admin-usuarios: user_id que nao e uuid reprova", () => {
  assertEquals(
    campos(recusa(AdminUsuariosContract, { acao: "definir_ativo", user_id: "123", ativo: true }, "admin-usuarios")),
    ["user_id"],
  );
});

Deno.test("admin-usuarios: ativo como texto reprova em vez de virar verdadeiro", () => {
  // Desativar conta e acao sensivel: "false" (string) nao pode passar por booleano.
  assertEquals(
    campos(recusa(AdminUsuariosContract, { acao: "definir_ativo", user_id: UUID, ativo: "false" }, "admin-usuarios")),
    ["ativo"],
  );
});

Deno.test("admin-usuarios: campo ausente e tipo errado saem na mesma recusa", () => {
  const erro = recusa(AdminUsuariosContract, { acao: "definir_ativo", ativo: 1 }, "admin-usuarios");
  assertEquals(campos(erro).sort(), ["ativo", "user_id"]);
});

// ----------------------------------------------------- escalate-solicitacao

Deno.test("escalate: ACHADO -- target fora da lista ia para a gerencia em silencio", () => {
  // `payload.target === "comprador" ? "comprador" : "gerencia"` (index.ts:86):
  // typo, caixa alta ou null escalavam para o nivel ERRADO sem erro nenhum.
  for (const errado of ["COMPRADOR", "compradore", "gerente", 1, true, {}]) {
    assertEquals(
      campos(recusa(EscalateSolicitacaoContract, { solicitacao_id: UUID, target: errado }, "escalate-solicitacao")),
      ["target"],
    );
  }
});

Deno.test("escalate: target ausente continua valendo (default gerencia)", () => {
  assertEquals(EscalateSolicitacaoContract.safeParse({ solicitacao_id: UUID }).success, true);
});

Deno.test("escalate: os dois alvos legitimos atravessam", () => {
  for (const alvo of ["comprador", "gerencia"]) {
    assertEquals(EscalateSolicitacaoContract.safeParse({ solicitacao_id: UUID, target: alvo }).success, true);
  }
});

Deno.test("escalate: solicitacao_id de outro tipo reprova (antes ia cru para o .eq)", () => {
  for (const errado of [123, true, { id: UUID }, [UUID]]) {
    assertEquals(
      campos(recusa(EscalateSolicitacaoContract, { solicitacao_id: errado }, "escalate-solicitacao")),
      ["solicitacao_id"],
    );
  }
});

Deno.test("escalate: solicitacao_id ausente ou vazio reprova", () => {
  assertEquals(campos(recusa(EscalateSolicitacaoContract, {}, "escalate-solicitacao")), ["solicitacao_id"]);
  assertEquals(
    campos(recusa(EscalateSolicitacaoContract, { solicitacao_id: "" }, "escalate-solicitacao")),
    ["solicitacao_id"],
  );
});

// ------------------------------------------------ cotacao-followup-request

Deno.test("cotacao-followup: ACHADO -- cotacao_id numerico quebrava com TypeError", () => {
  // `(payload.cotacao_id ?? "").trim()` (index.ts:75): `.trim` nao existe em
  // number, entao a funcao saia 500 em vez de recusar o payload.
  assertEquals(campos(recusa(CotacaoFollowupContract, { cotacao_id: 12345 }, "cotacao-followup-request")), ["cotacao_id"]);
  assertEquals(campos(recusa(CotacaoFollowupContract, { cotacao_id: true }, "cotacao-followup-request")), ["cotacao_id"]);
});

Deno.test("cotacao-followup: id valido atravessa, com espaco em volta", () => {
  const r = CotacaoFollowupContract.safeParse({ cotacao_id: `  ${UUID}  ` });
  assertEquals(r.success, true);
  if (r.success) assertEquals(r.data.cotacao_id, UUID);
});

Deno.test("cotacao-followup: id vazio ou ausente reprova", () => {
  assertEquals(campos(recusa(CotacaoFollowupContract, { cotacao_id: "   " }, "cotacao-followup-request")), ["cotacao_id"]);
  assertEquals(campos(recusa(CotacaoFollowupContract, {}, "cotacao-followup-request")), ["cotacao_id"]);
});

// ---------------------------------------------------------------- run-audit

Deno.test("run-audit: corpo vazio vale (e o relatorio de RLS que o painel consome)", () => {
  assertEquals(RunAuditContract.safeParse({}).success, true);
});

Deno.test("run-audit: a unica varredura existente atravessa", () => {
  assertEquals(RunAuditContract.safeParse({ scan: "security_definer" }).success, true);
});

Deno.test("run-audit: scan desconhecido reprova em vez de devolver o relatorio errado", () => {
  // Antes `scan: "tudo"` era ignorado e o chamador recebia o relatorio de RLS
  // como se a varredura (que ESCREVE) tivesse rodado.
  for (const errado of ["tudo", "security-definer", "SECURITY_DEFINER", 1]) {
    assertEquals(campos(recusa(RunAuditContract, { scan: errado }, "run-audit")), ["scan"]);
  }
});

// ----------------------------------------------------------- security-event

Deno.test("security-event: login e logout atravessam, com e sem origem", () => {
  assertEquals(SecurityEventContract.safeParse({ event_type: "login" }).success, true);
  assertEquals(SecurityEventContract.safeParse({ event_type: "logout", origem: "tela-login" }).success, true);
  assertEquals(SecurityEventContract.safeParse({ event_type: "login", origem: null }).success, true);
});

Deno.test("security-event: tipo fora da lista reprova apontando event_type", () => {
  assertEquals(campos(recusa(SecurityEventContract, { event_type: "senha_trocada" }, "security-event")), ["event_type"]);
});

Deno.test("security-event: origem fora do padrao reprova", () => {
  // O valor vai para `_metadata` do log de seguranca: precisa ser slug simples.
  for (const errado of ["Tela Login", "tela_login", "x".repeat(65), 1]) {
    assertEquals(campos(recusa(SecurityEventContract, { event_type: "login", origem: errado }, "security-event")), ["origem"]);
  }
});

// ----------------------------------------------------- generate-contract-pdf

Deno.test("generate-contract-pdf: contract_id valido atravessa", () => {
  assertEquals(GenerateContractPdfContract.safeParse({ contract_id: UUID }).success, true);
});

Deno.test("generate-contract-pdf: ACHADO -- campo ausente respondia 500", () => {
  // `throw new Error("contract_id é obrigatório")` caia no catch do fim, que
  // devolve 500: payload errado do cliente aparecia como falha do servidor.
  assertEquals(campos(recusa(GenerateContractPdfContract, {}, "generate-contract-pdf")), ["contract_id"]);
  assertEquals(campos(recusa(GenerateContractPdfContract, { contract_id: 7 }, "generate-contract-pdf")), ["contract_id"]);
  assertEquals(campos(recusa(GenerateContractPdfContract, { contract_id: "nao-e-uuid" }, "generate-contract-pdf")), ["contract_id"]);
});
