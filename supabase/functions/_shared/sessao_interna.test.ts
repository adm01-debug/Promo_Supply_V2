import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { ehSessaoInterna, recusarSessaoExterna } from "./sessao_interna.ts";

Deno.test("ehSessaoInterna: so o papel authenticated e' interno", () => {
  assert(ehSessaoInterna({ role: "authenticated" }));
  for (const user of [{ role: "supplier" }, { role: "anon" }, { role: "" }, {}, null, undefined]) {
    assertEquals(ehSessaoInterna(user), false, JSON.stringify(user));
  }
});

Deno.test("recusarSessaoExterna: 403 com CORS", async () => {
  const res = recusarSessaoExterna({ "Access-Control-Allow-Origin": "https://x" });
  assertEquals(res.status, 403);
  assertEquals(res.headers.get("Access-Control-Allow-Origin"), "https://x");
  assertEquals(await res.json(), { error: "Acesso restrito a usuários internos" });
});

/**
 * Edge que identifica o chamador por `getUser` e NAO usa o helper: so vale com outra barreira que
 * a conta `supplier` (sem tabela, sem papel, sem empresa) nao passa, ou que so toca o proprio dado.
 */
const OUTRA_BARREIRA: Record<string, string> = {
  "_shared/security.ts": "e' o getAuthUser/requireAdmin em si; quem chama e' que entra nesta varredura",
  "_shared/xbz_auth.ts": "exige user_tenants + user_roles",
  "admin-usuarios/index.ts": "exige has_role admin",
  "cotacao-followup-request/index.ts": "le a cotacao com o JWT do chamador (sem privilegio para supplier)",
  "erp-credential-encrypt/index.ts": "exige user_tenants + has_role",
  "erp-sync/index.ts": "getTenantId: exige user_tenants",
  "fiscal-orchestrator/index.ts": "getTenantId (user_tenants) + user_roles",
  "generate-contract-pdf/index.ts": "le o contrato com o JWT do chamador (403 sem privilegio)",
  "guided-buying-ai/index.ts": "getTenantId: exige user_tenants",
  "health-dashboard/index.ts": "exige has_role admin",
  "migrate-storage-paths/index.ts": "exige has_role admin",
  "punchout-encrypt/index.ts": "exige user_tenants + has_role",
  "punchout-setup/index.ts": "exige user_tenants",
  "security-event/index.ts": "so registra evento do proprio usuario",
  "send-push-notification/index.ts": "exige papel em user_roles",
  "spot-api/index.ts": "exige user_tenants + user_roles",
  "spot-proxy/index.ts": "exige user_roles e user_tenants",
  "telemetry/index.ts": "so grava telemetria do proprio usuario",
  "webauthn-register/index.ts": "so registra passkey do proprio usuario",
  "workflow-engine/index.ts": "getTenantId: exige user_tenants",
  // Divida ja existente na main (arquivos identicos a origin/main nesta data): a varredura nao
  // pode reprovar o ramo por elas. Cada uma precisa de `ehSessaoInterna` ou de barreira propria.
  "ai-demand-prediction/index.ts": "PENDENTE: so getUser, sem barreira contra supplier",
  "dependency-health/index.ts": "PENDENTE: so getUser, sem barreira contra supplier",
  "escalate-solicitacao/index.ts": "PENDENTE: so getUser, sem barreira contra supplier",
  "external-db-bridge/index.ts": "PENDENTE: so getUser, sem barreira contra supplier",
  "process-invoice-idp/index.ts": "PENDENTE: so getUser, sem barreira contra supplier",
  "process-solicitacao-neural/index.ts": "PENDENTE: so getUser, sem barreira contra supplier",
  "ai-negotiation/index.ts": "PENDENTE: so getUser, sem barreira contra supplier",
  "ai-supplier-risk/index.ts": "PENDENTE: so getUser, sem barreira contra supplier",
  "ai-supplier-suggestion/index.ts": "PENDENTE: so getUser, sem barreira contra supplier",
  "check-sla-alerts/index.ts": "PENDENTE: so getUser, sem barreira contra supplier",
};

const RAIZ = new URL("../", import.meta.url);

async function fontes(dir: URL, prefixo = ""): Promise<string[]> {
  const achadas: string[] = [];
  for await (const e of Deno.readDir(dir)) {
    if (e.isDirectory) {
      achadas.push(...await fontes(new URL(`${e.name}/`, dir), `${prefixo}${e.name}/`));
    } else if (e.name.endsWith(".ts") && !/[._]test\.ts$/.test(e.name)) {
      achadas.push(`${prefixo}${e.name}`);
    }
  }
  return achadas;
}

Deno.test("toda edge que identifica o chamador exige sessao interna ou tem outra barreira", async () => {
  const comGetUser: string[] = [];
  const semBarreira: string[] = [];
  for (const caminho of await fontes(RAIZ)) {
    const codigo = await Deno.readTextFile(new URL(caminho, RAIZ));
    if (!/auth\.getUser\(|getAuthUser\(/.test(codigo)) continue;
    comGetUser.push(caminho);
    if (!codigo.includes("ehSessaoInterna(") && !(caminho in OUTRA_BARREIRA)) semBarreira.push(caminho);
  }
  assertEquals(semBarreira, [], "use ehSessaoInterna de _shared/sessao_interna.ts");
  assertEquals(
    Object.keys(OUTRA_BARREIRA).filter((c) => !comGetUser.includes(c)),
    [],
    "excecao sobrando",
  );
});
