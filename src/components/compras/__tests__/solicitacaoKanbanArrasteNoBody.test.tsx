/**
 * A transicao de pagina deixa `filter`/`will-change` no conteudo, e isso vira o
 * bloco de referencia de `position: fixed`: a copia arrastada aparecia deslocada
 * do ponteiro e o cartao caia na coluna errada. Ela precisa morar no body.
 */
import { describe, it, expect } from 'vitest';
import { render, fireEvent, act } from '@testing-library/react';
import { SolicitacaoKanban } from '../SolicitacaoKanban';
import type { Solicitacao } from '@/types/legacyTypes';

const sol = {
  id: 's1', produto: 'Canetas', empresa: 'Marketing', quantidade: 10,
  status: 'AGUARDANDO_COTACAO', prazoEntrega: '2027-03-01',
} as unknown as Solicitacao;

describe('SolicitacaoKanban: copia arrastada', () => {
  it('e desenhada fora do conteudo da pagina', async () => {
    Element.prototype.scrollIntoView = () => {}; // o jsdom nao implementa e o sensor de teclado chama
    const { container, getByText } = render(<SolicitacaoKanban solicitacoes={[sol]} onStatusChange={() => {}} />);
    const cartao = getByText('Canetas').closest('[aria-roledescription="sortable"]') as HTMLElement;

    await act(async () => { fireEvent.keyDown(cartao, { code: 'Space', key: ' ' }); });

    const copias = [...document.body.querySelectorAll('h4')].filter((h) => h.textContent === 'Canetas');
    expect(copias).toHaveLength(2);
    expect(copias.filter((h) => !container.contains(h))).toHaveLength(1);
  });
});
