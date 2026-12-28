/**
 * Regras puras do follow-up de cotacao pendente.
 *
 * Por que mora aqui: o cron `cotacao-followup-check` (job 116) chamava a edge
 * `check-cotacao-followup`, que deduplicava por `ilike('%numero%')` no texto da
 * notificacao. Substring casa numero errado (`COT-1` casa `COT-12`), entao uma
 * cotacao podia ficar sem follow-up porque a vizinha ja tinha sido alertada.
 * As colunas `cotacoes.last_follow_up_at` / `follow_up_status` existiam desde a
 * migration `20260517191414` e nunca eram escritas, entao a UI que as consome
 * sempre renderizava vazio.
 *
 * Separado do handler para poder testar sem Supabase (cotacaoFollowUp_test.ts).
 */

/** Follow-up so depois de 48h sem resposta do fornecedor. */
export const FOLLOW_UP_AFTER_HOURS = 48;

/** Mesmo numero nunca gera dois follow-ups dentro dessa janela. */
export const FOLLOW_UP_DEDUPE_HOURS = 24;

export interface StaleCotacaoRow {
  id: string;
  numero: string | null;
  created_at: string | null;
}

export function cutoffIso(now: Date, hours = FOLLOW_UP_AFTER_HOURS): string {
  return new Date(now.getTime() - hours * 60 * 60 * 1000).toISOString();
}

/** Data de referencia do dedupe: o envio anterior mais recente, se houver. */
export function dedupeSinceIso(now: Date, hours = FOLLOW_UP_DEDUPE_HOURS): string {
  return cutoffIso(now, hours);
}

/**
 * Marca textual exata usada na notificacao. Delimitada por `#` e espaco para
 * permitir dedupe por numero inteiro, nunca por prefixo.
 */
export function quoteMarker(numero: string | null, id: string): string {
  const ref = (numero ?? "").trim();
  return ref ? `#${ref} ` : `#${id} `;
}

function escapeLike(value: string): string {
  return value.replace(/[%_\\]/g, (m) => `\\${m}`);
}

/**
 * Padrao de busca do dedupe. `quoteMarker` termina com espaco, entao
 * `%#COT-1 %` NAO casa `#COT-12 `. Os curingas do usuario sao escapados para
 * que um numero com `%` ou `_` nao amplie o casamento.
 */
export function dedupePattern(numero: string | null, id: string): string {
  return `%${escapeLike(quoteMarker(numero, id))}%`;
}

export interface FollowUpDecision {
  shouldNotify: boolean;
  reason?: "sem_destinatario" | "recente_duplicado";
}

/**
 * Decide se a cotacao precisa de follow-up agora.
 * `ultimoFollowUpIso` vem de `cotacoes.last_follow_up_at` - mais barato e mais
 * exato que varrer `notifications`, e e o campo que a UI ja exibe.
 */
export function shouldSendFollowUp(
  cotacao: StaleCotacaoRow,
  solicitanteId: string | null | undefined,
  ultimoFollowUpIso: string | null | undefined,
  now: Date,
  dedupeHours = FOLLOW_UP_DEDUPE_HOURS,
): FollowUpDecision {
  if (!solicitanteId) return { shouldNotify: false, reason: "sem_destinatario" };
  if (ultimoFollowUpIso) {
    const last = Date.parse(ultimoFollowUpIso);
    if (!Number.isNaN(last) && now.getTime() - last < dedupeHours * 60 * 60 * 1000) {
      return { shouldNotify: false, reason: "recente_duplicado" };
    }
  }
  return { shouldNotify: true };
}

/** `FOLLOW_UP_EMAIL_FROM` troca o remetente sem deploy. */
export { REMETENTE_PADRAO as FOLLOW_UP_EMAIL_FROM_DEFAULT, resolveRemetente } from "../_shared/remetente.ts";

/**
 * Valor de `cotacoes.follow_up_status`, que a tela mostra. `notificado` afirma que
 * o e-mail saiu; aviso que ficou so dentro do sistema tem nome proprio.
 */
export type SituacaoFollowUp = "notificado" | "so_no_sistema";

export function situacaoDoEnvio(emailSaiu: boolean): SituacaoFollowUp {
  return emailSaiu ? "notificado" : "so_no_sistema";
}

/** Cotacao antiga o bastante para cobrar resposta. Datas invalidas sao ignoradas. */
export function isStale(cotacao: StaleCotacaoRow, now: Date, hours = FOLLOW_UP_AFTER_HOURS): boolean {
  if (!cotacao.created_at) return false;
  const created = Date.parse(cotacao.created_at);
  if (Number.isNaN(created)) return false;
  return now.getTime() - created >= hours * 60 * 60 * 1000;
}
