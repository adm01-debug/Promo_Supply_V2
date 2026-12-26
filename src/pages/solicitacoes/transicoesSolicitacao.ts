/**
 * E051: acao individual e acao em lote recusam a mesma coisa. Antes o lote gravava
 * qualquer status em qualquer linha, inclusive reabrir uma cancelada ou "concluir"
 * uma que nunca foi aprovada.
 *
 * Vive em modulo proprio (e nao em `solicitacoesHelpers`) porque o hook que executa
 * o lote importa daqui: morar junto do adaptador da tela criava o ciclo
 * useSolicitacoes -> features/solicitacoes/index -> solicitacoesHelpers.
 */
import type { Solicitacao } from "@/features/solicitacoes";

/**
 * E052/E051: a acao individual e a acao em lote passam a recusar a mesma coisa.
 * Antes o lote gravava qualquer status em qualquer linha, inclusive reabrir uma
 * solicitacao cancelada ou "concluir" uma que nunca foi aprovada.
 */
const TRANSICOES_SOLICITACAO: Record<Solicitacao['status'], ReadonlyArray<Solicitacao['status']>> = {
  pendente: ['em_cotacao', 'aprovada', 'rejeitada', 'cancelada'],
  em_cotacao: ['aprovada', 'rejeitada', 'cancelada'],
  aprovada: ['em_andamento', 'cancelada'],
  em_andamento: ['concluida', 'cancelada'],
  concluida: [],
  rejeitada: [],
  cancelada: [],
};

export function transicaoDeSolicitacaoPermitida(
  de: Solicitacao['status'],
  para: Solicitacao['status'],
): boolean {
  if (de === para) return true;
  return (TRANSICOES_SOLICITACAO[de] ?? []).includes(para);
}

/** Separa um lote em ids que podem ir para o status alvo e ids recusados. */
export function separarLotePorTransicao<T extends { id: string; status: string }>(
  linhas: ReadonlyArray<T>,
  alvo: Solicitacao['status'],
): { aceitos: T[]; recusadosCount: number } {
  const aceitos: T[] = [];
  let recusadosCount = 0;
  for (const l of linhas) {
    if (transicaoDeSolicitacaoPermitida(l.status as Solicitacao['status'], alvo)) aceitos.push(l);
    else recusadosCount += 1;
  }
  return { aceitos, recusadosCount };
}
