/**
 * `motivoBloqueioAnalise` espelha a matriz de
 * `validate_cotacao_status_transition`: 'analisando' tem uma unica entrada,
 * 'pendente' -> 'analisando'. Sem este bloqueio a tela deixaria o trigger
 * estourar com "Transição de status de cotação inválida".
 */
import { describe, expect, it } from 'vitest';
import { STATUS_COTACAO_ANALISANDO, motivoBloqueioAnalise, rotuloStatusCotacao } from '../cotacaoHelpers';

describe('motivoBloqueioAnalise', () => {
  it('libera a cotação pendente e solta', () => {
    expect(motivoBloqueioAnalise({ statusCotacao: 'pendente' })).toBeNull();
  });

  it('trata status ausente como pendente', () => {
    expect(motivoBloqueioAnalise({})).toBeNull();
  });

  it('avisa que já está em análise em vez de repetir a gravação', () => {
    expect(motivoBloqueioAnalise({ statusCotacao: STATUS_COTACAO_ANALISANDO }))
      .toBe('Esta proposta já está em análise.');
  });

  it.each(['aprovada', 'rejeitada', 'expirada'])(
    'bloqueia a partir de %s, que o trigger não admite',
    (status) => {
      const motivo = motivoBloqueioAnalise({ statusCotacao: status });
      expect(motivo).toContain(rotuloStatusCotacao(status).toLowerCase());
      expect(motivo).toContain('a partir de pendente');
    },
  );

  it('o congelamento da cotação vence o status: pedido ligado bloqueia antes', () => {
    const motivo = motivoBloqueioAnalise({ statusCotacao: 'pendente' }, undefined, ['PED-1']);
    expect(motivo).toContain('PED-1');
  });

  it('cotação já selecionada como vencedora não entra em análise', () => {
    expect(motivoBloqueioAnalise({ selecionada: true, statusCotacao: 'pendente' })).not.toBeNull();
  });
});

describe('STATUS_COTACAO_ANALISANDO', () => {
  it('é exatamente o valor do CHECK cotacoes_status_check', () => {
    expect(STATUS_COTACAO_ANALISANDO).toBe('analisando');
    expect(rotuloStatusCotacao(STATUS_COTACAO_ANALISANDO)).toBe('Em análise');
  });
});
