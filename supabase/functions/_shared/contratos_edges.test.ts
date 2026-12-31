// Contrato de cada edge registrada em `FunctionContracts`.
//
// Tres coisas ficam travadas aqui:
//  1. toda entrada do registro tem um payload valido conhecido (se alguem apertar
//     um schema e esquecer do chamador, este teste cai);
//  2. campo obrigatorio ausente, tipo errado e valor vazio REPROVAM — e reprovam
//     apontando o campo, nao uma mensagem solta;
//  3. a recusa sai sempre na mesma forma (422 + code/message/fields), qualquer
//     que seja a funcao.
//
// Os casos 2 sao gerados a partir do proprio payload valido: tirar cada chave e
// trocar cada valor por um tipo errado. Assim, campo novo no schema entra na
// varredura sem ninguem lembrar de escrever o caso.

import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { FunctionContracts } from "./contracts.ts";
import { analisarContrato, ehErroDeContrato, respostaDeContrato, type ErroDeContrato } from "./contrato_erro.ts";

const UUID = "550e8400-e29b-41d4-a716-446655440000";
const UUID2 = "11111111-1111-4111-8111-111111111111";

/** Payload minimo aceito por cada contrato, e os campos que nao podem faltar. */
const VALIDOS: Record<string, { payload: Record<string, unknown>; obrigatorios: string[] }> = {
  "ai-negotiation": {
    payload: {
      cotacoes: [{ id: UUID, fornecedor: "X", total: 100 }],
      solicitacao: { id: UUID, titulo: "Compra de canetas" },
    },
    obrigatorios: ["cotacoes", "solicitacao"],
  },
  "workflow-engine": {
    payload: {
      action: "start_workflow",
      template_id: UUID,
      entity_type: "pedido",
      entity_id: UUID2,
    },
    obrigatorios: ["action", "template_id", "entity_type", "entity_id"],
  },
  "erp-sync": {
    payload: { action: "push", connectionId: UUID, entity: "purchase_order" },
    obrigatorios: ["action", "connectionId", "entity"],
  },
  "fiscal-orchestrator": {
    payload: { action: "send", type: "NFe" },
    obrigatorios: ["action", "type"],
  },
  "telemetry": {
    payload: { level: "error", message: "falha ao gravar" },
    obrigatorios: ["message"],
  },
  "ai-demand-prediction": {
    payload: { historicalData: [{ mes: "2026-01", qtd: 10 }] },
    obrigatorios: ["historicalData"],
  },
  "ai-supplier-suggestion": {
    payload: { productDescription: "caneta esferografica azul" },
    obrigatorios: ["productDescription"],
  },
  "send-push-notification": {
    payload: { title: "Pedido aprovado", message: "O pedido 123 foi aprovado", type: "pedido" },
    obrigatorios: ["title", "message", "type"],
  },
  "migrate-storage-paths": {
    payload: { dryRun: true },
    obrigatorios: [],
  },
  "spot-api": {
    payload: {
      action: "createOrder",
      payload: {
        order: [{ sku: "ABC-1", quantity: 10 }],
        destination: { name: "Promo Brindes", zip: "01310-100" },
      },
    },
    obrigatorios: ["action", "payload"],
  },
  "punchout-setup": {
    payload: { catalog_id: "cat-1", return_url: "https://app.promobrindes.com/punchout" },
    obrigatorios: ["catalog_id", "return_url"],
  },
  "ai-supplier-risk": {
    payload: { supplier: { id: "forn-1", name: "XBZ" } },
    obrigatorios: ["supplier"],
  },
  "xbz-proxy": {
    payload: { action: "itemLancar", produtoId: 123, quantidade: 2 },
    obrigatorios: ["action", "produtoId", "quantidade"],
  },
  "receive-os-sync": {
    payload: { event: "os.fechada", payload: { os_id: "OS-123" } },
    obrigatorios: ["payload"],
  },
  "spot-proxy": {
    payload: { action: "removeFromCart", groupId: "G-1" },
    obrigatorios: ["action", "groupId"],
  },
  "punchout-encrypt": {
    payload: { secret: "segredo-do-catalogo" },
    obrigatorios: ["secret"],
  },
  "erp-credential-encrypt": {
    payload: { secret: "token-do-erp" },
    obrigatorios: ["secret"],
  },
  "admin-usuarios": {
    payload: { acao: "definir_ativo", user_id: UUID, ativo: false },
    obrigatorios: ["acao", "user_id", "ativo"],
  },
  "portal-fornecedor-convite": {
    payload: { acao: "aceitar", token: "t".repeat(43), senha: "senha-segura-1" },
    obrigatorios: ["acao", "token", "senha"],
  },
  "escalate-solicitacao": {
    payload: { solicitacao_id: UUID, target: "comprador" },
    obrigatorios: ["solicitacao_id"],
  },
  "cotacao-followup-request": {
    payload: { cotacao_id: UUID },
    obrigatorios: ["cotacao_id"],
  },
  "run-audit": {
    payload: { scan: "security_definer" },
    obrigatorios: [],
  },
  "security-event": {
    payload: { event_type: "login", origem: "tela-login" },
    obrigatorios: ["event_type"],
  },
  "generate-contract-pdf": {
    payload: { contract_id: UUID },
    obrigatorios: ["contract_id"],
  },
  "process-invoice-idp": {
    payload: { filePath: `uploads/${UUID}/nota.pdf` },
    obrigatorios: ["filePath"],
  },
  "external-db-bridge": {
    payload: { operation: "select", table: "v_compras_catalogo", selectColumns: "*", limit: 10 },
    obrigatorios: [],
  },
  "sincronizar-produtos-gifts": {
    payload: { organization_id: UUID, dry_run: true },
    obrigatorios: ["organization_id"],
  },
  "sincronizar-cadastros-singu": {
    payload: { organization_id: UUID, tenant_id: UUID2, dry_run: true },
    obrigatorios: ["organization_id", "tenant_id"],
  },
  "webauthn-authenticate": {
    payload: { action: "start", email: "comprador@promobrindes.com" },
    obrigatorios: ["action", "email"],
  },
  "webauthn-register": {
    payload: { action: "start", email: "comprador@promobrindes.com" },
    obrigatorios: ["action", "email"],
  },
};

/**
 * Campos que o contrato COAGE de proposito em vez de reprovar, e por que.
 *
 * `telemetry.level` passa por `z.preprocess` (contracts.ts:76-81): qualquer
 * valor fora de info|warn|error|debug vira "info". E deliberado — perder um log
 * de producao porque o nivel veio errado e pior do que grava-lo como info. Os
 * demais campos do mesmo contrato continuam sendo checados normalmente.
 */
const COAGIDOS: Record<string, string[]> = {
  telemetry: ["level"],
  // `limit` aceita texto numerico de proposito: o index faz
  // `Number(rawLimit) || 100` e depois trava no MAX_SELECT_LIMIT, entao apertar
  // o tipo aqui recusaria chamada que hoje funciona.
  "external-db-bridge": ["limit"],
};

function reprova(nome: string, payload: unknown): ErroDeContrato | null {
  try {
    analisarContrato(FunctionContracts[nome], payload, { name: nome, version: "v1" });
    return null;
  } catch (e) {
    if (!ehErroDeContrato(e)) throw e;
    return e;
  }
}

Deno.test("todo contrato registrado tem payload valido conhecido neste teste", () => {
  const registrados = Object.keys(FunctionContracts).sort();
  const cobertos = Object.keys(VALIDOS).sort();
  assertEquals(registrados, cobertos);
});

for (const [nome, caso] of Object.entries(VALIDOS)) {
  Deno.test(`${nome}: payload valido passa`, () => {
    assertEquals(reprova(nome, caso.payload), null);
  });

  Deno.test(`${nome}: campo obrigatorio ausente reprova e aponta o campo`, () => {
    if (caso.obrigatorios.length === 0) return; // migrate-storage-paths nao tem obrigatorio
    for (const campo of caso.obrigatorios) {
      const sem = { ...caso.payload };
      delete sem[campo];
      const e = reprova(nome, sem);
      assertEquals(e !== null, true, `${nome}: sem "${campo}" deveria reprovar`);
      assertEquals(e!.code, "contrato_invalido");
      const apontados = e!.fields.map((f) => f.field.split(".")[0]);
      assertEquals(apontados.includes(campo), true, `${nome}: fields nao citou "${campo}" (veio ${apontados.join("|")})`);
    }
  });

  Deno.test(`${nome}: tipo incorreto reprova`, () => {
    for (const campo of Object.keys(caso.payload)) {
      if (COAGIDOS[nome]?.includes(campo)) continue;
      const atual = caso.payload[campo];
      // Troca por um tipo que nenhum campo deste repo aceita no lugar do original.
      const errado = typeof atual === "number" ? "texto" : Array.isArray(atual) ? 42 : 42;
      const e = reprova(nome, { ...caso.payload, [campo]: errado });
      assertEquals(e !== null, true, `${nome}: "${campo}" com tipo errado deveria reprovar`);
    }
  });

  Deno.test(`${nome}: corpo vazio nunca atravessa como objeto valido`, () => {
    if (caso.obrigatorios.length === 0) return;
    const e = reprova(nome, {});
    assertEquals(e !== null, true, `${nome}: {} deveria reprovar`);
    assertEquals(e!.fields.length > 0, true);
  });

  Deno.test(`${nome}: corpo que nao e objeto reprova na raiz`, () => {
    for (const lixo of ["texto solto", 42, true, null, []]) {
      const e = reprova(nome, lixo);
      assertEquals(e !== null, true, `${nome}: ${JSON.stringify(lixo)} deveria reprovar`);
    }
  });

  Deno.test(`${nome}: a recusa sai na forma unica 422`, async () => {
    const e = reprova(nome, "nao e objeto");
    const res = respostaDeContrato(e!, "req_x");
    const corpo = await res.json() as Record<string, unknown>;
    assertEquals(res.status, 422);
    assertEquals(typeof corpo.code, "string");
    assertEquals(typeof corpo.message, "string");
    assertEquals(Array.isArray(corpo.fields), true);
    assertEquals((corpo.contract as Record<string, string>).name, nome);
  });
}

// --- casos de valor vazio, campo a campo, onde vazio tem significado de negocio ---

Deno.test("texto vazio reprova onde o schema exige conteudo", () => {
  const casos: Array<[string, Record<string, unknown>, string]> = [
    ["send-push-notification", { title: "", message: "m", type: "t" }, "title"],
    ["send-push-notification", { title: "t", message: "   ", type: "t" }, "message"],
    ["send-push-notification", { title: "t", message: "m", type: "" }, "type"],
    ["ai-supplier-suggestion", { productDescription: "ab" }, "productDescription"],
  ];
  for (const [nome, payload, campo] of casos) {
    const e = reprova(nome, payload);
    assertEquals(e !== null, true, `${nome}/${campo}: vazio deveria reprovar`);
    assertEquals(e!.fields.some((f) => f.field === campo), true, `${nome}: esperava o campo ${campo}`);
  }
});

Deno.test("array vazio reprova onde o schema exige ao menos um item", () => {
  const e = reprova("ai-negotiation", {
    cotacoes: [],
    solicitacao: { id: UUID, titulo: "x" },
  });
  assertEquals(e !== null, true);
  assertEquals(e!.fields[0].field, "cotacoes");
});

Deno.test("uuid invalido reprova e aponta o caminho aninhado", () => {
  const e = reprova("ai-negotiation", {
    cotacoes: [{ id: UUID }],
    solicitacao: { id: "nao-e-uuid", titulo: "x" },
  });
  assertEquals(e !== null, true);
  assertEquals(e!.fields.map((f) => f.field), ["solicitacao.id"]);
});

Deno.test("enum fora da lista reprova dizendo os aceitos", () => {
  const e = reprova("erp-sync", { action: "explodir", connectionId: UUID, entity: "po" });
  assertEquals(e !== null, true);
  assertEquals(e!.fields[0].field, "action");
  assertEquals(e!.fields[0].message.toLowerCase().includes("push"), true);
});

// --- migrate-storage-paths: o caso que rodava migracao de verdade ---

Deno.test("migrate-storage-paths: chave fora do contrato reprova em vez de migrar pra valer", () => {
  // `dryrun` minusculo era ignorado por `Boolean(body?.dryRun)` -> dryRun=false
  // -> migracao real nos buckets de producao.
  for (const chave of ["dryrun", "dry_run", "DryRun"]) {
    const e = reprova("migrate-storage-paths", { [chave]: true });
    assertEquals(e !== null, true, `chave "${chave}" deveria reprovar`);
    assertEquals(e!.fields.some((f) => f.field === chave || f.rule === "unrecognized_keys"), true);
  }
});

Deno.test("migrate-storage-paths: dryRun com tipo errado reprova", () => {
  for (const valor of ["true", 1, null]) {
    const e = reprova("migrate-storage-paths", { dryRun: valor });
    assertEquals(e !== null, true, `dryRun=${JSON.stringify(valor)} deveria reprovar`);
    assertEquals(e!.fields[0].field, "dryRun");
  }
});

Deno.test("migrate-storage-paths: corpo ausente continua valendo migracao real (compat)", () => {
  // Nao mudamos o default: quem chama sem corpo quer migrar. O que mudou e que
  // corpo QUEBRADO deixou de virar `{}` em silencio.
  assertEquals(reprova("migrate-storage-paths", {}), null);
});
