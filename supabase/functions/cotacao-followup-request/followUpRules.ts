/**
 * Regras do disparo manual de follow-up, lado Deno.
 *
 * Espelha `cotacaoFollowUp.ts` (que o cron usa): o marcador `#NUMERO ` e
 * delimitado por espaco para `#COT-1 ` nunca casar `#COT-12 `.
 */

export const FOLLOW_UP_DEDUPE_HOURS = 24;

export function quoteMarker(numero: string | null, id: string): string {
  const ref = (numero ?? "").trim();
  return ref ? `#${ref} ` : `#${id} `;
}

function escapeLike(value: string): string {
  return value.replace(/[%_\\]/g, (m) => `\\${m}`);
}

export function dedupePattern(numero: string | null, id: string): string {
  return `%${escapeLike(quoteMarker(numero, id))}%`;
}

export function dedupeSinceIso(now: Date, hours = FOLLOW_UP_DEDUPE_HOURS): string {
  return new Date(now.getTime() - hours * 3_600_000).toISOString();
}

export function mensagemFollowUpManual(numeroRef: string, titulo: string | null | undefined): string {
  const item = (titulo ?? "").trim() || "item";
  return `Follow-up manual: a cotacao #${numeroRef} do item "${item}" segue sem resposta. Entre em contato com o fornecedor.`;
}
