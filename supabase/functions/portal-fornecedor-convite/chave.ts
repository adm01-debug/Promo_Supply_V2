/**
 * Chave geral do convite ao fornecedor externo.
 *
 * Nasce DESLIGADA: hoje ninguem fala com fornecedor sem o dono liberar. So a variavel
 * de ambiente do servico liga (nada vindo do corpo do pedido), igual a XBZ_GERAR_PEDIDOS.
 * Revogar continua liberado com a chave desligada: tirar acesso nunca depende dela.
 */
export type AcaoDoConvite = "criar" | "revogar" | "aceitar";

const CHAVE = "PORTAL_FORNECEDOR_CONVITE";

export function conviteLiberado(ler: (nome: string) => string | undefined = (n) => Deno.env.get(n)): boolean {
  return (ler(CHAVE) ?? "").trim().toLowerCase() === "habilitado";
}

/** Motivo da recusa, pronto para a resposta; `null` quando a acao pode seguir. */
export function recusaDaChave(acao: AcaoDoConvite, ler?: (nome: string) => string | undefined): string | null {
  if (acao === "revogar" || conviteLiberado(ler)) return null;
  return "O portal do fornecedor esta desligado. O dono habilita na data de uso (chave geral PORTAL_FORNECEDOR_CONVITE).";
}
