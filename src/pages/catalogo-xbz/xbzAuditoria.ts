/**
 * Regras puras das telas somente leitura de auditoria XBZ:
 *  - `xbz_pedido_status_history`: transicoes de pagamento (idLoteDebitoStatus) e de status
 *    logistico, gravadas a cada ciclo do cron `xbz-sync-pedidos` (edge xbz-sync-pedidos);
 *  - `xbz_carrinho_log`: toda escrita no portal (carrinho, gerar/cancelar pedido, portador),
 *    gravada por `logCartOperation` (_shared/xbz_auth.ts) via xbz-proxy.
 * Ate aqui nenhuma tela lia essas tabelas; a RLS de leitura por grupo ja existe.
 */
import { pagamentoStatus } from './xbzHelpers';
import { statusEspelhoLinha } from './xbzEspelho';

export interface XbzStatusHistoryRow {
  id: string;
  pedido_numero: string;
  campo: string;
  valor_anterior: string | null;
  valor_novo: string | null;
  detectado_em: string;
}

export interface XbzCarrinhoLogRow {
  id: string;
  user_id: string | null;
  action: string;
  payload: unknown;
  response_status: number | null;
  success: boolean;
  error_message: string | null;
  created_at: string;
}

export const XBZ_CAMPOS_HISTORICO: Record<string, string> = {
  idLoteDebitoStatus: 'Pagamento',
  statusLogistico: 'Status logístico',
};

export function campoHistoricoLabel(campo: string): string {
  return XBZ_CAMPOS_HISTORICO[campo] ?? campo;
}

const PAGAMENTO_LABEL = { pago: 'Pago', pendente: 'Pendente', desconhecido: null } as const;

/** Traduz o valor gravado (sempre texto) para algo legivel; vazio vira "—". */
export function valorHistoricoLabel(campo: string, valor: string | null | undefined): string {
  if (valor === null || valor === undefined || !valor.trim()) return '—';
  if (campo === 'idLoteDebitoStatus') {
    const n = Number(valor);
    const rotulo = Number.isInteger(n) ? PAGAMENTO_LABEL[pagamentoStatus(n)] : null;
    return rotulo ? `${rotulo} (${valor})` : `Código ${valor}`;
  }
  return statusEspelhoLinha(valor) || '—';
}

export const XBZ_ACOES_CARRINHO: Record<string, string> = {
  itemLancar: 'Item adicionado ao carrinho',
  itemAlterar: 'Item alterado',
  itemAlterarQuantidade: 'Quantidade alterada',
  itemRemover: 'Item removido',
  gerarPedidos: 'Pedido gerado',
  cancelarPedido: 'Pedido cancelado',
  portadorAutorizar: 'Portador autorizado',
  portadorRevogar: 'Portador revogado',
};

export function acaoCarrinhoLabel(acao: string): string {
  return XBZ_ACOES_CARRINHO[acao] ?? acao;
}

export type FiltroResultadoLog = 'todos' | 'sucesso' | 'erro';

export interface FiltroCarrinhoLog {
  acao: string; // 'todas' ou uma chave de XBZ_ACOES_CARRINHO
  resultado: FiltroResultadoLog;
}

export const FILTRO_CARRINHO_LOG_PADRAO: FiltroCarrinhoLog = { acao: 'todas', resultado: 'todos' };

/** Limite da leitura: o log cresce a cada clique no carrinho, a tela mostra so os mais recentes. */
export const CARRINHO_LOG_LIMITE = 200;

export function usuarioLogLabel(userId: string | null, nomes: Record<string, string>): string {
  if (!userId) return 'Sistema';
  return nomes[userId] ?? `${userId.slice(0, 8)}…`;
}

/** Busca livre (cliente) por usuario resolvido, acao, erro ou numero de pedido no payload. */
export function filtrarCarrinhoLog(
  rows: XbzCarrinhoLogRow[],
  busca: string,
  nomes: Record<string, string>,
): XbzCarrinhoLogRow[] {
  const termo = busca.trim().toLowerCase();
  if (!termo) return rows;
  return rows.filter((r) => {
    const alvo = [
      r.user_id ? nomes[r.user_id] ?? r.user_id : '',
      acaoCarrinhoLabel(r.action),
      r.error_message ?? '',
      JSON.stringify(r.payload ?? {}),
    ].join(' ').toLowerCase();
    return alvo.includes(termo);
  });
}
