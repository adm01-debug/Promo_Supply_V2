import { describe, it, expect } from 'vitest';
import { calcularScorePreco, calcularScoreTotal, exigeNotaTecnica } from '../licitacaoScore';

describe('licitacaoScore', () => {
  it('score de preco: 100 no estimado, cai 1 ponto por 1% acima, nunca passa de 100 nem fica negativo', () => {
    expect(calcularScorePreco(1000, 1000)).toBe(100);
    expect(calcularScorePreco(1100, 1000)).toBe(90);
    expect(calcularScorePreco(500, 1000)).toBe(100); // antes dava 150
    expect(calcularScorePreco(3000, 1000)).toBe(0);
    expect(calcularScorePreco(100, 0)).toBe(50);
    expect(calcularScorePreco(100, null)).toBe(50);
  });

  it('menor_preco ignora a nota tecnica', () => {
    expect(calcularScoreTotal('menor_preco', 80, 10)).toBe(80);
  });

  it('melhor_tecnica usa so a nota tecnica', () => {
    expect(calcularScoreTotal('melhor_tecnica', 10, 90)).toBe(90);
  });

  it('tecnica_preco pondera 60% tecnica e 40% preco', () => {
    expect(calcularScoreTotal('tecnica_preco', 50, 100)).toBe(80);
    expect(calcularScoreTotal('tecnica_preco', 100, 0)).toBe(40);
  });

  it('entradas nulas ou fora da faixa viram 0..100', () => {
    expect(calcularScoreTotal('menor_preco', null, null)).toBe(0);
    expect(calcularScoreTotal('melhor_tecnica', 0, 250)).toBe(100);
    expect(calcularScoreTotal('melhor_tecnica', 0, NaN)).toBe(0);
  });

  it('so tecnica_preco e melhor_tecnica pedem nota tecnica', () => {
    expect(exigeNotaTecnica('menor_preco')).toBe(false);
    expect(exigeNotaTecnica('tecnica_preco')).toBe(true);
    expect(exigeNotaTecnica('melhor_tecnica')).toBe(true);
  });
});
