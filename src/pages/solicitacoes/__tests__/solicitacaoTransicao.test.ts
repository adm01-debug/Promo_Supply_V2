/**
 * E051: "Aguardando Cotacao" e "Volume Estimado" somavam apenas a pagina carregada,
 * e a acao em lote gravava qualquer status em qualquer linha -- dava para concluir
 * uma solicitacao que nunca foi aprovada ou reabrir uma cancelada. A tela passou a
 * ler o total do banco (get_solicitacoes_kpis) e o lote a recusar transicao invalida
 * pela mesma regra da acao individual. Este teste cobra a regra que o lote usa.
 */
import { describe, it, expect } from 'vitest';
import { separarLotePorTransicao, transicaoDeSolicitacaoPermitida } from '@/lib/solicitacoesHelpers';

describe('transicaoDeSolicitacaoPermitida (E051)', () => {
  it('permite cotar uma pendente e concluir uma em andamento', () => {
    expect(transicaoDeSolicitacaoPermitida('pendente', 'em_cotacao')).toBe(true);
    expect(transicaoDeSolicitacaoPermitida('em_andamento', 'concluida')).toBe(true);
  });

  it('recusa concluir sem passar por aprovacao', () => {
    expect(transicaoDeSolicitacaoPermitida('pendente', 'concluida')).toBe(false);
    expect(transicaoDeSolicitacaoPermitida('em_cotacao', 'concluida')).toBe(false);
  });

  it('recusa reabrir cancelada, concluida ou rejeitada', () => {
    expect(transicaoDeSolicitacaoPermitida('cancelada', 'pendente')).toBe(false);
    expect(transicaoDeSolicitacaoPermitida('concluida', 'em_andamento')).toBe(false);
    expect(transicaoDeSolicitacaoPermitida('rejeitada', 'aprovada')).toBe(false);
  });
});

describe('separarLotePorTransicao (E051)', () => {
  it('separa so as linhas que podem ir para o alvo e conta as recusadas', () => {
    const lote = [
      { id: 'a', status: 'em_andamento' },
      { id: 'b', status: 'pendente' },
      { id: 'c', status: 'em_andamento' },
    ];

    const { aceitos, recusadosCount } = separarLotePorTransicao(lote, 'concluida');

    expect(aceitos.map((l) => l.id)).toEqual(['a', 'c']);
    expect(recusadosCount).toBe(1);
  });

  it('lote inteiro recusado devolve nenhum aceito', () => {
    const lote = [
      { id: 'a', status: 'cancelada' },
      { id: 'b', status: 'rejeitada' },
    ];

    const { aceitos, recusadosCount } = separarLotePorTransicao(lote, 'pendente');

    expect(aceitos).toHaveLength(0);
    expect(recusadosCount).toBe(2);
  });

  it('linha que ja esta no status alvo nao e recusada', () => {
    const { aceitos, recusadosCount } = separarLotePorTransicao([{ id: 'a', status: 'concluida' }], 'concluida');

    expect(aceitos).toHaveLength(1);
    expect(recusadosCount).toBe(0);
  });
});
