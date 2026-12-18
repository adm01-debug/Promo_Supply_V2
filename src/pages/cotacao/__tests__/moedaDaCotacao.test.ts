import { describe, it, expect } from 'vitest';
import {
  MOEDA_PADRAO,
  avisoDeMoedaDasCotacoes,
  emMoedaEstrangeira,
  formatarNaMoeda,
  moedaDaCotacao,
} from '../moedaDaCotacao';

// Intl separa o simbolo do numero com espaco NAO separavel (U+00A0).
const E = '\u00a0';

describe('moeda da cotacao', () => {
  it('prefere currency (NOT NULL, com FK para currencies) sobre a coluna legada moeda', () => {
    expect(moedaDaCotacao({ currency: 'USD', moeda: 'BRL' })).toBe('USD');
    expect(moedaDaCotacao({ currency: 'BRL', moeda: 'USD' })).toBe('BRL');
  });

  it('cai para moeda quando currency vem vazia (linha antiga ou select parcial)', () => {
    expect(moedaDaCotacao({ currency: null, moeda: 'EUR' })).toBe('EUR');
    expect(moedaDaCotacao({ currency: '   ', moeda: 'eur' })).toBe('EUR');
  });

  it('sem nenhuma das duas vale o padrao do banco', () => {
    expect(moedaDaCotacao({})).toBe(MOEDA_PADRAO);
    expect(moedaDaCotacao(null)).toBe(MOEDA_PADRAO);
    expect(moedaDaCotacao(undefined)).toBe('BRL');
  });

  it('valor fora do formato ISO nao vira moeda', () => {
    expect(moedaDaCotacao({ currency: 'DOLAR' })).toBe(MOEDA_PADRAO);
    expect(moedaDaCotacao({ currency: 'US' })).toBe(MOEDA_PADRAO);
    expect(moedaDaCotacao({ currency: '123' })).toBe(MOEDA_PADRAO);
  });

  it('diz se a proposta e estrangeira', () => {
    expect(emMoedaEstrangeira({ currency: 'USD' })).toBe(true);
    expect(emMoedaEstrangeira({ currency: 'BRL' })).toBe(false);
    expect(emMoedaEstrangeira({})).toBe(false);
  });

  it('formata na moeda da proposta, nao sempre em real', () => {
    expect(formatarNaMoeda(1000, 'BRL')).toBe(`R$${E}1.000,00`);
    expect(formatarNaMoeda(1000, 'USD')).toBe(`US$${E}1.000,00`);
    expect(formatarNaMoeda(null, 'BRL')).toBe(`R$${E}0,00`);
  });

  it('codigo ISO desconhecido o Intl formata com o proprio codigo', () => {
    // Qualquer codigo de 3 letras e ISO 4217 valido para o Intl, mesmo sem moeda real.
    expect(formatarNaMoeda(1234.5, 'XXY')).toBe(`XXY${E}1.234,50`);
  });

  it('codigo invalido cai no formato manual em vez de estourar', () => {
    // `moedaDaCotacao` so devolve 3 letras, mas `formatarNaMoeda` e exportada:
    // codigo fora do padrao faz o Intl lancar RangeError.
    expect(() => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'XX' })).toThrow();
    expect(formatarNaMoeda(1234.5, 'XX')).toBe('XX 1.234,50');
  });

  it('so em real: nenhum aviso', () => {
    const a = avisoDeMoedaDasCotacoes([{ currency: 'BRL' }, { currency: 'BRL' }, {}]);
    expect(a).toEqual({ estrangeiras: [], misturada: false, texto: null });
  });

  it('moeda misturada avisa que o comparativo soma como se fosse tudo real', () => {
    const a = avisoDeMoedaDasCotacoes([{ currency: 'BRL' }, { currency: 'USD' }]);
    expect(a.estrangeiras).toEqual(['USD']);
    expect(a.misturada).toBe(true);
    expect(a.texto).toBe(
      'Há proposta em USD junto com proposta em BRL. O comparativo abaixo soma e ordena os valores como se todos fossem reais: converta antes de decidir.',
    );
  });

  it('todas na mesma moeda estrangeira avisa sem falar em mistura', () => {
    const a = avisoDeMoedaDasCotacoes([{ currency: 'EUR' }, { currency: 'EUR' }]);
    expect(a.misturada).toBe(false);
    expect(a.texto).toBe('Todas as propostas estão em EUR, não em BRL. Os valores abaixo estão nessa moeda; o comparativo não converte.');
  });

  it('mais de uma estrangeira sai em ordem alfabetica', () => {
    expect(avisoDeMoedaDasCotacoes([{ currency: 'USD' }, { currency: 'EUR' }, { currency: 'BRL' }]).estrangeiras).toEqual([
      'EUR',
      'USD',
    ]);
  });

  it('lista vazia nao avisa nada', () => {
    expect(avisoDeMoedaDasCotacoes([]).texto).toBeNull();
  });
});
