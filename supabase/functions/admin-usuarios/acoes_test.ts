import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  BAN_DURATION_ATIVO,
  BAN_DURATION_DESATIVADO,
  estaAtivo,
  interpretarCorpo,
  mesmoGrupo,
  montarAuditLog,
  montarSecurityLog,
  podeDesativar,
  type DadosAuditoria,
} from "./acoes.ts";

const AGORA = Date.parse("2026-12-07T12:00:00.000Z");
const FUTURO = new Date(AGORA + 86_400_000).toISOString();
const PASSADO = new Date(AGORA - 86_400_000).toISOString();
const UID = "5f0c1c4e-1b6e-4f5c-9a55-0c1f6f2f9d11";

Deno.test("estaAtivo: sem ban, ban vencido e data ilegivel contam como ativo", () => {
  assertEquals(estaAtivo({ banned_until: null }, AGORA), true);
  assertEquals(estaAtivo(undefined, AGORA), true);
  assertEquals(estaAtivo({ banned_until: PASSADO }, AGORA), true);
  assertEquals(estaAtivo({ banned_until: "lixo" }, AGORA), true);
});

Deno.test("estaAtivo: ban no futuro e desativado", () => {
  assertEquals(estaAtivo({ banned_until: FUTURO }, AGORA), false);
});

Deno.test("interpretarCorpo aceita status e definir_ativo", () => {
  assertEquals(interpretarCorpo({ acao: "status" }), { acao: "status" });
  assertEquals(
    interpretarCorpo({ acao: "definir_ativo", user_id: UID.toUpperCase(), ativo: false }),
    { acao: "definir_ativo", userId: UID, ativo: false },
  );
});

Deno.test("interpretarCorpo recusa corpo, id, flag e acao invalidos", () => {
  assertEquals("erro" in (interpretarCorpo(null) as object), true);
  assertEquals("erro" in (interpretarCorpo({ acao: "apagar" }) as object), true);
  assertEquals("erro" in (interpretarCorpo({ acao: "definir_ativo", user_id: "x", ativo: true }) as object), true);
  assertEquals("erro" in (interpretarCorpo({ acao: "definir_ativo", user_id: UID, ativo: "false" }) as object), true);
});

Deno.test("duracoes de ban: desativar usa ~100 anos, ativar remove o ban", () => {
  assertEquals(BAN_DURATION_DESATIVADO, "876000h");
  assertEquals(BAN_DURATION_ATIVO, "none");
});

const G1 = "11111111-1111-4111-8111-111111111111";
const G2 = "22222222-2222-4222-8222-222222222222";
const T1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

Deno.test("mesmoGrupo: alvo sem grupo nenhum e permitido, mesmo para admin sem grupo", () => {
  const semGrupo = { tenantId: null, orgId: null, orgDoTenant: null };
  assertEquals(mesmoGrupo(G1, semGrupo), true);
  assertEquals(mesmoGrupo(null, semGrupo), true);
});

Deno.test("mesmoGrupo: mesmo grupo por organizacao ou por tenant", () => {
  assertEquals(mesmoGrupo(G1, { tenantId: null, orgId: G1, orgDoTenant: null }), true);
  assertEquals(mesmoGrupo(G1, { tenantId: T1, orgId: null, orgDoTenant: G1 }), true);
});

Deno.test("mesmoGrupo: grupo diferente e recusado, inclusive tenant de outro grupo", () => {
  assertEquals(mesmoGrupo(G1, { tenantId: null, orgId: G2, orgDoTenant: null }), false);
  assertEquals(mesmoGrupo(G1, { tenantId: T1, orgId: null, orgDoTenant: G2 }), false);
  // Tenant sem grupo cadastrado: tem grupo parcial, nao conta como "sem grupo".
  assertEquals(mesmoGrupo(G1, { tenantId: T1, orgId: null, orgDoTenant: null }), false);
});

Deno.test("mesmoGrupo: admin sem grupo so alcanca quem nao tem grupo", () => {
  assertEquals(mesmoGrupo(null, { tenantId: null, orgId: G1, orgDoTenant: null }), false);
  assertEquals(mesmoGrupo(null, { tenantId: T1, orgId: null, orgDoTenant: null }), false);
});

Deno.test("podeDesativar: so bloqueia admin sem outro admin ativo", () => {
  assertEquals(podeDesativar(true, 0), false);
  assertEquals(podeDesativar(true, 1), true);
  assertEquals(podeDesativar(false, 0), true);
});

const DADOS: DadosAuditoria = {
  adminId: UID,
  adminEmail: "admin@exemplo.com",
  alvoId: "7a0c1c4e-1b6e-4f5c-9a55-0c1f6f2f9d22",
  ativoAntes: true,
  ativoDepois: false,
  tenantId: T1,
  orgId: G1,
};

Deno.test("montarAuditLog: desativar vira block/usuario com tenant, antes e depois", () => {
  const l = montarAuditLog(DADOS)!;
  assertEquals(l.action_type, "block");
  assertEquals(l.entity_type, "usuario");
  assertEquals(l.entity_id, DADOS.alvoId);
  assertEquals(l.user_id, UID);
  assertEquals(l.tenant_id, T1);
  assertEquals(l.old_values, { ativo: true });
  assertEquals(l.new_values, { ativo: false });
});

Deno.test("montarAuditLog: ativar vira update; sem tenant devolve null e security_logs leva o tenant no metadata", () => {
  assertEquals(montarAuditLog({ ...DADOS, ativoAntes: false, ativoDepois: true })!.action_type, "update");
  const semTenant = { ...DADOS, tenantId: null };
  assertEquals(montarAuditLog(semTenant), null);
  const s = montarSecurityLog(semTenant);
  assertEquals(s.user_id, UID);
  assertEquals((s.metadata as Record<string, unknown>).alvo_user_id, DADOS.alvoId);
  assertEquals((s.metadata as Record<string, unknown>).ativo_depois, false);
});
