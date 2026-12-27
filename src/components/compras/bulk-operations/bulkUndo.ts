import { mapLegacyStatusToDb } from '@/lib/solicitacoesHelpers';
import {
  TRANSICOES_PAGAMENTO_BANCO,
  TRANSICOES_PEDIDO_BANCO,
  TRANSICOES_SOLICITACAO_BANCO,
} from '@/lib/statusTransitionsBanco';
import type { BulkAction, BulkItem, BulkOperationsPreviewProps } from './bulkOperationsTypes';

type Entidade = BulkOperationsPreviewProps['entityType'];

const MATRIZ_DO_BANCO: Partial<Record<Entidade, Record<string, string[]>>> = {
  solicitacoes: TRANSICOES_SOLICITACAO_BANCO,
  pedidos: TRANSICOES_PEDIDO_BANCO,
  pagamentos: TRANSICOES_PAGAMENTO_BANCO,
};

/** Status para onde o banco até deixa voltar, mas a volta não é um "desfazer". */
const VOLTA_QUE_NAO_DESFAZ: Partial<Record<Entidade, string[]>> = {
  // Decisão de alçada: grava nova decisão, e ninguém decide o próprio pedido.
  solicitacoes: ['aprovada', 'rejeitada'],
  // Entregar cria a conta a pagar, conclui a solicitação e regrava `data_entrega`
  // e multa: voltar o status, num sentido ou no outro, não desfaz nada disso.
  pedidos: ['entregue', 'parcial'],
};

/** True só quando todos os itens podem voltar de `destino` ao status que tinham. */
export function voltaPermitida(
  entidade: Entidade,
  destino: string,
  anteriores: readonly string[],
): boolean {
  const matriz = MATRIZ_DO_BANCO[entidade];
  if (!matriz) return true;
  // A tela de solicitações fala o vocabulário da UI ('REJEITADA'), o banco não.
  const noBanco = (status: string) =>
    entidade !== 'solicitacoes' || status in matriz ? status : mapLegacyStatusToDb(status);
  const atual = noBanco(destino);
  return anteriores.map(noBanco).every(
    (anterior) =>
      !!matriz[atual]?.includes(anterior) && !VOLTA_QUE_NAO_DESFAZ[entidade]?.includes(anterior),
  );
}

/**
 * QA (botões/mocks item 6): o "Desfazer" do toast de ação em massa só tinha
 * snapshot para a ação genérica `change-status`. Para `mark-paid`,
 * `mark-shipped`, `mark-delivered`, `approve` e `deactivate` o botão aparecia
 * igual e respondia "Nada para desfazer" — e essas cinco **são** mudança de
 * status: `useBulkOperations.ts:33-40` manda as cinco para o mesmo
 * `onUpdateStatus(ids, action.targetStatus)`.
 *
 * Esta função decide se a ação é reversível por status e monta o snapshot do
 * estado anterior. `handleUndo` já sabe reagrupar por status antigo, então
 * basta ele existir.
 */
export function montarSnapshotDeStatus(
  acao: Pick<BulkAction, 'id' | 'targetStatus'>,
  targetStatusEscolhido: string | undefined,
  itens: readonly Pick<BulkItem, 'id' | 'status'>[],
): Record<string, string> | null {
  // Exclusão é definitiva: não existe estado anterior para voltar.
  if (acao.id === 'delete') return null;

  // `change-status` recebe o destino pela UI; as outras já o carregam na ação.
  const destino = acao.id === 'change-status' ? targetStatusEscolhido : acao.targetStatus;
  if (!destino) return null;

  const snapshot: Record<string, string> = {};
  for (const item of itens) {
    // Item que já estava no destino não precisa (nem deve) voltar: desfazer
    // mandaria ele para um status que a ação não mudou.
    if (!item.status || item.status === destino) continue;
    snapshot[item.id] = item.status;
  }
  return Object.keys(snapshot).length > 0 ? snapshot : null;
}
