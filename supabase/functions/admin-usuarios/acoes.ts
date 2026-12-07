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
