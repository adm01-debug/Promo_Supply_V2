import { describe, expect, it } from 'vitest';

import {
  CENARIOS_DA_SIMULACAO,
  ITERACOES_MAXIMO,
  ITERACOES_PADRAO,
  corpoDaSimulacao,
  custoDaSimulacao,
  iteracoesValidas,
  rotuloDoBotao,
  textoDaConfirmacao,
} from '../simulacaoHelpers';

const TODOS = CENARIOS_DA_SIMULACAO.map((c) => c.id);

describe('iteracoesValidas', () => {
  it('prende em 1..100 e cai no padrao quando nao e numero', () => {
    expect(iteracoesValidas(0)).toBe(1);
    expect(iteracoesValidas(-7)).toBe(1);
    expect(iteracoesValidas(10)).toBe(10);
    expect(iteracoesValidas(999)).toBe(ITERACOES_MAXIMO);
    expect(iteracoesValidas('abc')).toBe(ITERACOES_PADRAO);
    expect(iteracoesValidas(undefined)).toBe(ITERACOES_PADRAO);
    expect(iteracoesValidas('25')).toBe(25);
    expect(iteracoesValidas(3.9)).toBe(3);
  });
});

describe('corpoDaSimulacao', () => {
  it('manda corpo explicito, para a edge nao usar os proprios 100x3', () => {
    expect(corpoDaSimulacao(ITERACOES_PADRAO, TODOS)).toEqual({
      iterations: 10,
      scenarios: ['negotiation', 'workflow', 'erp'],
      validate_contracts: true,
      mode: 'normal',
    });
  });

  it('nunca deixa passar um numero de iteracoes acima do teto', () => {
    expect(corpoDaSimulacao(5000, ['workflow']).iterations).toBe(ITERACOES_MAXIMO);
  });
});

describe('custoDaSimulacao', () => {
  it('conta as chamadas e separa as pagas (so negotiation chama modelo)', () => {
    expect(custoDaSimulacao(10, TODOS)).toEqual({ chamadas: 30, chamadasPagas: 10 });
    expect(custoDaSimulacao(10, ['workflow', 'erp'])).toEqual({ chamadas: 20, chamadasPagas: 0 });
    expect(custoDaSimulacao(4, ['negotiation'])).toEqual({ chamadas: 4, chamadasPagas: 4 });
    expect(custoDaSimulacao(10, [])).toEqual({ chamadas: 0, chamadasPagas: 0 });
  });

  it('reproduz o custo do comportamento antigo: clique sem corpo = 300 chamadas, 100 pagas', () => {
    expect(custoDaSimulacao(100, TODOS)).toEqual({ chamadas: 300, chamadasPagas: 100 });
  });
});

describe('textoDaConfirmacao', () => {
  it('diz em numeros quanto o clique gasta e avisa das chamadas pagas', () => {
    const texto = textoDaConfirmacao(10, TODOS);
    expect(texto).toContain('30 chamada(s)');
    expect(texto).toContain('10 são chamadas pagas de modelo de IA');
    expect(texto).toContain('Negociação (IA)');
  });

  it('sem cenario pago, nao promete custo de IA', () => {
    const texto = textoDaConfirmacao(10, ['workflow', 'erp']);
    expect(texto).toContain('Nenhuma chamada paga');
    expect(texto).not.toContain('são chamadas pagas');
  });

  it('sem cenario nenhum, pede que escolha um', () => {
    expect(textoDaConfirmacao(10, [])).toBe('Escolha ao menos um cenário para simular.');
  });
});

describe('rotuloDoBotao', () => {
  it('mostra o que sera disparado, nao um "10/10" fixo', () => {
    expect(rotuloDoBotao(10, TODOS)).toBe('Simulação 10×3');
    expect(rotuloDoBotao(50, ['erp'])).toBe('Simulação 50×1');
    expect(rotuloDoBotao(10, [])).toBe('Simulação');
  });
});
