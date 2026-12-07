/**
 * CRUD-01: regras puras da edge `admin-usuarios` (ativar/desativar usuario).
 * Ficam fora do `index.ts` para serem testaveis sem subir o servidor HTTP.
 *
 * O estado "ativo" do usuario e o ban do GoTrue (`banned_until`): ban no futuro
 * bloqueia login e refresh de sessao. E o mesmo mecanismo que o SCIM usa
 * (`scim-v2/active.ts`), entao desativar aqui e desativar pelo IdP sao a mesma coisa.
 */

/** ~100 anos: a maior duracao pratica aceita pelo GoTrue; `"none"` desfaz o ban. */
export const BAN_DURATION_DESATIVADO = "876000h";
export const BAN_DURATION_ATIVO = "none";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type Acao =
  | { acao: "status" }
  | { acao: "definir_ativo"; userId: string; ativo: boolean };

export function estaAtivo(
  user: { banned_until?: string | null } | null | undefined,
  agora: number = Date.now(),
): boolean {
  const bannedUntil = user?.banned_until;
  if (!bannedUntil) return true;
  const ts = Date.parse(bannedUntil);
  // Data ilegivel nao pode virar "desativado": isso trancaria o usuario fora por
  // erro de formato. Trata como ativo, que e o estado sem ban.
  return Number.isNaN(ts) ? true : ts <= agora;
}

/** Valida o corpo da requisicao. Devolve a acao ou a mensagem de erro (400). */
export function interpretarCorpo(corpo: unknown): Acao | { erro: string } {
  if (typeof corpo !== "object" || corpo === null) return { erro: "Corpo inválido." };
  const c = corpo as Record<string, unknown>;
  if (c.acao === "status") return { acao: "status" };
  if (c.acao === "definir_ativo") {
    if (typeof c.user_id !== "string" || !UUID_RE.test(c.user_id)) {
      return { erro: "user_id inválido." };
    }
    if (typeof c.ativo !== "boolean") return { erro: "ativo deve ser true ou false." };
    return { acao: "definir_ativo", userId: c.user_id.toLowerCase(), ativo: c.ativo };
  }
  return { erro: "Ação desconhecida." };
}

/**
 * Escopo de grupo (empresa). Espelha `public.perfil_no_meu_grupo` +
 * `public.tenant_in_my_group` da migration 20261207340000 (#929): o grupo do admin e o
 * `current_organization_id` do perfil dele; o alvo esta no grupo se o tenant dele
 * pertence a esse grupo, se o perfil aponta para o grupo, ou se ainda nao tem grupo
 * nenhum (cadastro novo, tenant_id e current_organization_id nulos).
 * A edge usa service_role (ignora RLS), entao a regra tem de ser aplicada aqui.
 */
export interface PerfilGrupo {
  tenantId: string | null;
  orgId: string | null;
  /** `tenants.organization_id` do `tenantId` do alvo; null se nao ha tenant ou ele nao existe. */
  orgDoTenant: string | null;
}

export function mesmoGrupo(grupoAdmin: string | null, alvo: PerfilGrupo): boolean {
  if (alvo.tenantId === null && alvo.orgId === null) return true;
  if (grupoAdmin === null) return false;
  return alvo.orgDoTenant === grupoAdmin || alvo.orgId === grupoAdmin;
}

/**
 * Ultimo admin: desativar um admin so e permitido se sobrar outro admin ativo.
 * `adminsAtivosRestantes` conta os admins ativos EXCLUINDO o alvo.
 */
export function podeDesativar(alvoEhAdmin: boolean, adminsAtivosRestantes: number): boolean {
  return !alvoEhAdmin || adminsAtivosRestantes > 0;
}

export interface DadosAuditoria {
  adminId: string;
  adminEmail: string | null;
  alvoId: string;
  ativoAntes: boolean;
  ativoDepois: boolean;
  tenantId: string | null;
  orgId: string | null;
}

/**
 * Linha de `public.audit_logs` para uma mudanca de estado. `tenant_id` e NOT NULL e o
 * gatilho `fill_tenant_id_from_profile` nao preenche sem `auth.uid()` (service_role),
 * entao vem daqui. Sem tenant devolve null e o chamador cai em `security_logs`.
 * Enums: action_type `block` (desativar) / `update` (ativar); entity_type `usuario`.
 */
export function montarAuditLog(d: DadosAuditoria): Record<string, unknown> | null {
  if (!d.tenantId) return null;
  return {
    user_id: d.adminId,
    user_email: d.adminEmail,
    action_type: d.ativoDepois ? "update" : "block",
    entity_type: "usuario",
    entity_id: d.alvoId,
    entity_description: d.ativoDepois ? "Usuário ativado" : "Usuário desativado",
    old_values: { ativo: d.ativoAntes },
    new_values: { ativo: d.ativoDepois },
    metadata: { origem: "admin-usuarios", acao: "definir_ativo", admin_user_id: d.adminId, alvo_user_id: d.alvoId },
    tenant_id: d.tenantId,
    organization_id: d.orgId,
  };
}

/** Linha de `public.security_logs` (sem coluna de tenant: o tenant vai no metadata). */
export function montarSecurityLog(d: DadosAuditoria): Record<string, unknown> {
  return {
    user_id: d.adminId,
    event_type: "admin_usuarios_definir_ativo",
    event_description: d.ativoDepois ? "Usuário ativado" : "Usuário desativado",
    severity: "warning",
    metadata: {
      origem: "admin-usuarios",
      admin_user_id: d.adminId,
      alvo_user_id: d.alvoId,
      ativo_antes: d.ativoAntes,
      ativo_depois: d.ativoDepois,
      tenant_id: d.tenantId,
      organization_id: d.orgId,
    },
  };
}
