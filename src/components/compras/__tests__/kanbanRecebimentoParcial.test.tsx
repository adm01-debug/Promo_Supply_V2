/**
 * J5-06 e J5-07 do cahier de QA: pedido em recebimento parcial ('parcial') ou já
 * despachado pelo fornecedor ('enviado') desaparecia do Kanban de
 * /acompanhamento, e arrastar um card para "Em Trânsito" gravava 'enviado' —
 * status que nenhuma coluna exibia, então o card evaporava depois do toast de
 * sucesso. Os dois casos são o mesmo defeito: o vocabulário de status da tela
 * não cobria dois status que o banco aceita em `pedidos.status`.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { KanbanBoard, type KanbanPedido } from '../KanbanBoard';
import {
  mapPedidoStatus,
  avaliarAlteracaoStatusKanban,
} from '@/pages/acompanhamento/AcompanhamentoHelpers';

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));

vi.mock('@/lib/feedbackToast', () => ({
  toast: { error: toastError, success: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

const pedido = (over: Partial<KanbanPedido>): KanbanPedido => ({
  id: 'P1',
  status: 'PEDIDO_GERADO',
  produto: 'Caneta personalizada',
  empresa: 'ACME',
  quantidade: 500,
  tipo: 'PE_LISO',
  ...over,
});

const arrastarPara = (pedidoId: string, colunaTestId: string) => {
  const card = screen.getByText(`#${pedidoId}`).closest('div[draggable="true"]');
  if (!card) throw new Error(`card do pedido #${pedidoId} não encontrado`);
  const dataTransfer = { setData: vi.fn(), getData: vi.fn(), effectAllowed: '', dropEffect: '' };
  fireEvent.dragStart(card, { dataTransfer });
  fireEvent.drop(screen.getByTestId(colunaTestId), { dataTransfer });
};

/** Renderiza o quadro com um pedido cujo status vem do banco, como a tela faz. */
const renderComStatusDoBanco = (statusDoBanco: string, onStatusChange = vi.fn()) =>
  render(
    <KanbanBoard
      pedidos={[pedido({ id: 'P9', status: mapPedidoStatus(statusDoBanco) })]}
      onViewDetails={vi.fn()}
      onStatusChange={onStatusChange}
    />,
  );

describe('Kanban de acompanhamento — pedido no meio da entrega', () => {
  beforeEach(() => {
    toastError.mockClear();
  });

  // J5-06
  it.each([
    ['enviado', 'coluna-transito'],
    ['em_transito', 'coluna-transito'],
    ['parcial', 'coluna-parcial'],
  ])('pedido com status %s no banco aparece em %s', (statusDoBanco, colunaEsperada) => {
    renderComStatusDoBanco(statusDoBanco);

    expect(screen.getByTestId(colunaEsperada).textContent).toContain('#P9');
  });

  // J5-07
  it('o arraste para Em Trânsito grava um status que a própria coluna continua exibindo', () => {
    const onStatusChange = vi.fn();
    const { unmount } = renderComStatusDoBanco('aprovado', onStatusChange);

    arrastarPara('P9', 'coluna-transito');

    expect(onStatusChange).toHaveBeenCalledTimes(1);
    const novoStatusUI = onStatusChange.mock.calls[0][1] as string;

    // O que a tela grava de verdade no banco (mesma avaliação de Acompanhamento.tsx).
    const avaliacao = avaliarAlteracaoStatusKanban('aprovado', novoStatusUI);
    if (!avaliacao.permitido) throw new Error(`arraste recusado: ${avaliacao.mensagem}`);

    // Releitura: o status gravado tem de voltar para a mesma coluna.
    unmount();
    renderComStatusDoBanco(avaliacao.dbStatus);
    expect(screen.getByTestId('coluna-transito').textContent).toContain('#P9');
  });

  it('a coluna de entrega parcial não grava nada: o parcial sai da conferência no Recebimento', () => {
    const onStatusChange = vi.fn();
    render(
      <KanbanBoard
        pedidos={[pedido({ id: 'P4', status: 'EM_TRANSITO' })]}
        onViewDetails={vi.fn()}
        onStatusChange={onStatusChange}
      />,
    );

    arrastarPara('P4', 'coluna-parcial');

    expect(onStatusChange).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith(
      'A entrega é registrada na tela de Recebimento, com a conferência da mercadoria.',
    );
  });
});
