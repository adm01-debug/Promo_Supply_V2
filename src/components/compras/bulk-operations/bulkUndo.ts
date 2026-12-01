import type { BulkAction, BulkItem } from './bulkOperationsTypes';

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
