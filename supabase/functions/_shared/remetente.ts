/**
 * Remetente dos e-mails do sistema. O Resend so entrega por dominio verificado na
 * conta, entao o padrao e o dominio da empresa: `promo-supply.app` e
 * `promosupply.com.br` nunca foram dela.
 */
export const REMETENTE_PADRAO = "Promo Supply <nao-responda@promobrindes.com.br>";

export function resolveRemetente(valor: string | null | undefined): string {
  return (valor ?? "").trim() || REMETENTE_PADRAO;
}
