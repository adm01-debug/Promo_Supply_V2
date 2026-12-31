/**
 * Travas de escrita de pedido na XBZ.
 *
 * `GerarPedidos`, cancelamento e portador (autorizar/revogar) mexem em compra de
 * verdade ou liberam retirada de mercadoria no fornecedor. As tres dependem da
 * chave geral `XBZ_GERAR_PEDIDOS`, que nasce **desligada**: so o valor exato
 * `habilitado` liga. Qualquer outro valor, inclusive vazio, mantem desligado.
 */

/** Acoes que so podem sair com a chave geral ligada. */
export const ACOES_PROTEGIDAS = [
  "gerarPedidos",
  "cancelarPedido",
  "portadorAutorizar",
  "portadorRevogar",
] as const;

export type AcaoProtegida = typeof ACOES_PROTEGIDAS[number];

/** Le a chave geral. Recebe o ambiente por parametro para o teste poder variar. */
export function chaveGeralLigada(env: { get(nome: string): string | undefined }): boolean {
  return (env.get("XBZ_GERAR_PEDIDOS") ?? "").trim().toLowerCase() === "habilitado";
}

/**
 * Devolve a recusa (motivo) quando a acao exige a chave e ela esta desligada.
 * `null` significa liberado.
 */
export function recusaDaChave(
  acao: string,
  env: { get(nome: string): string | undefined },
): string | null {
  if (!(ACOES_PROTEGIDAS as readonly string[]).includes(acao)) return null;
  if (chaveGeralLigada(env)) return null;
  if (acao === "gerarPedidos") {
    return "Gerar pedidos na XBZ esta desligado. O dono habilita na data de uso (chave geral XBZ_GERAR_PEDIDOS).";
  }
  return "A escrita de pedido na XBZ esta desligada. O dono habilita na data de uso (chave geral XBZ_GERAR_PEDIDOS).";
}
