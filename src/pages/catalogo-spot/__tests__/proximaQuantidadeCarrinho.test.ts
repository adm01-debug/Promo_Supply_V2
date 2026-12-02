import { describe, expect, it } from 'vitest';

import { proximaQuantidadeCarrinho } from '../spotHelpers';

describe('proximaQuantidadeCarrinho (QA-165 / L03)', () => {
  it('soma e subtrai um a um', () => {
    expect(proximaQuantidadeCarrinho(3, 1, 10)).toBe(4);
    expect(proximaQuantidadeCarrinho(3, -1, 10)).toBe(2);
  });

  it('quantidade ausente conta como 1 (o portal nem sempre informa)', () => {
    expect(proximaQuantidadeCarrinho(undefined, 1, 10)).toBe(2);
    // de 1 para 0 e remocao, nao atualizacao
    expect(proximaQuantidadeCarrinho(undefined, -1, 10)).toBeNull();
  });

  it('nao desce abaixo de 1 — para zerar existe o botao de remover', () => {
    expect(proximaQuantidadeCarrinho(1, -1, 10)).toBeNull();
    expect(proximaQuantidadeCarrinho(2, -1, 10)).toBe(1);
  });

  it('respeita o estoque disponivel como teto', () => {
    expect(proximaQuantidadeCarrinho(9, 1, 10)).toBe(10);
    expect(proximaQuantidadeCarrinho(10, 1, 10)).toBeNull();
  });

  it('estoque desconhecido (0 ou negativo) NAO impede aumentar', () => {
    // Travar aqui esconderia item valido: o portal e a fonte final e recusa o que nao tem.
    expect(proximaQuantidadeCarrinho(5, 1, 0)).toBe(6);
    expect(proximaQuantidadeCarrinho(5, 1, -1)).toBe(6);
  });

  it('valor fracionario ou invalido cai para 1 antes de somar', () => {
    expect(proximaQuantidadeCarrinho(2.7, 1, 10)).toBe(3);
    expect(proximaQuantidadeCarrinho(0, 1, 10)).toBe(2);
    expect(proximaQuantidadeCarrinho(NaN, 1, 10)).toBe(2);
    expect(proximaQuantidadeCarrinho(-5, 1, 10)).toBe(2);
  });

  it('delta zero nao chama o fornecedor', () => {
    expect(proximaQuantidadeCarrinho(3, 0, 10)).toBeNull();
  });
});
