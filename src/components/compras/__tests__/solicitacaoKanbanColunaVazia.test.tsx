/**
 * Coluna sem cartao precisa ser alvo de arraste: sem isso o cartao so podia ir
 * para uma coluna que ja tivesse outro, e soltar numa vazia nao fazia nada.
 */
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import type * as DndCore from '@dnd-kit/core';

const h = vi.hoisted(() => ({ alvos: [] as string[] }));

vi.mock('@dnd-kit/core', async (importOriginal) => {
  const real = await importOriginal<typeof DndCore>();
  return {
    ...real,
    useDroppable: (args: Parameters<typeof real.useDroppable>[0]) => {
      h.alvos.push(String(args.id));
      return real.useDroppable(args);
    },
  };
});

import { SolicitacaoKanban } from '../SolicitacaoKanban';

describe('SolicitacaoKanban: colunas vazias aceitam o cartao', () => {
  it('cada coluna visivel se registra como alvo', () => {
    render(<SolicitacaoKanban solicitacoes={[]} onStatusChange={() => {}} />);

    expect([...new Set(h.alvos)]).toEqual([
      'AGUARDANDO_COTACAO', 'EM_COTACAO', 'FORNECEDOR_SELECIONADO', 'PEDIDO_GERADO',
      'AGUARDANDO_PAGAMENTO', 'PAGO', 'EM_TRANSITO', 'ENTREGUE',
    ]);
  });
});
