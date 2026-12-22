import { describe, expect, it } from 'vitest';

import {
  PERGUNTA_VAZIA, PESO_MAXIMO, TIPOS_DE_PERGUNTA, erroDaPergunta, linhaParaOBanco, opcoesDoTexto,
  pesoValido, proximaOrdem, resumoDoQuestionario, rotuloDoTipo, somaDosPesos, textoDasOpcoes,
  tipoTemOpcoes, type PerguntaEmEdicao,
} from '../questionario';

const base = (over: Partial<PerguntaEmEdicao> = {}): PerguntaEmEdicao => ({ ...PERGUNTA_VAZIA, pergunta: 'Qual o prazo?', ...over });

describe('tipos de pergunta', () => {
  it('cobre exatamente o enum question_type do banco', () => {
    expect(TIPOS_DE_PERGUNTA.map((t) => t.id)).toEqual(['text', 'number', 'single_choice', 'multi_choice', 'file', 'date']);
  });

  it('so escolha unica e multipla usam lista de opcoes', () => {
    expect(TIPOS_DE_PERGUNTA.filter((t) => t.temOpcoes).map((t) => t.id)).toEqual(['single_choice', 'multi_choice']);
    expect(tipoTemOpcoes('text')).toBe(false);
    expect(tipoTemOpcoes('inexistente')).toBe(false);
  });

  it('tipo desconhecido aparece cru, nao como vazio', () => {
    expect(rotuloDoTipo('text')).toBe('Texto livre');
    expect(rotuloDoTipo('tipo_novo')).toBe('tipo_novo');
  });
});

describe('pesoValido', () => {
  it('respeita numeric(5,2): 0..999.99 com 2 casas', () => {
    expect(pesoValido(10)).toBe(10);
    expect(pesoValido('2.555')).toBe(2.56);
    expect(pesoValido(5000)).toBe(PESO_MAXIMO);
    expect(pesoValido(-3)).toBe(0);
    expect(pesoValido('abc')).toBe(0);
    expect(pesoValido(null)).toBe(0);
  });
});

describe('opcoes', () => {
  it('uma por linha, sem vazia nem repetida', () => {
    expect(opcoesDoTexto('  a  \n\nb\na\n   \nc')).toEqual(['a', 'b', 'c']);
    expect(opcoesDoTexto('')).toEqual([]);
  });

  it('volta do banco para o formulario', () => {
    expect(textoDasOpcoes(['a', 'b'])).toBe('a\nb');
    expect(textoDasOpcoes(null)).toBe('');
    expect(textoDasOpcoes({ a: 1 })).toBe('');
    expect(textoDasOpcoes(['a', 3, 'b'])).toBe('a\nb');
  });
});

describe('erroDaPergunta', () => {
  it('aceita pergunta valida', () => {
    expect(erroDaPergunta(base())).toBeNull();
    expect(erroDaPergunta(base({ type: 'single_choice', opcoes: 'a\nb' }))).toBeNull();
  });

  it('recusa texto curto demais ou longo demais', () => {
    expect(erroDaPergunta(base({ pergunta: 'ab' }))).toMatch(/mínimo 3/);
    expect(erroDaPergunta(base({ pergunta: 'x'.repeat(501) }))).toMatch(/500/);
  });

  it('escolha sem 2 opcoes nao grava', () => {
    expect(erroDaPergunta(base({ type: 'single_choice', opcoes: 'a' }))).toMatch(/pelo menos 2 opções/);
    expect(erroDaPergunta(base({ type: 'multi_choice', opcoes: '' }))).toMatch(/pelo menos 2 opções/);
  });

  it('tipo sem opcoes nao aceita lista: evita jsonb que ninguem le', () => {
    expect(erroDaPergunta(base({ type: 'text', opcoes: 'a\nb' }))).toMatch(/não usa lista de opções/);
  });
});

describe('linhaParaOBanco', () => {
  it('monta a linha com tenant, ordem e opcoes do tipo certo', () => {
    const linha = linhaParaOBanco(
      base({ type: 'single_choice', opcoes: 'ate 10 dias\nacima de 10', peso: 7.5, ajuda: '  dica  ' }),
      'evt-1', 'tnt-1', 3,
    );
    expect(linha).toEqual({
      event_id: 'evt-1',
      tenant_id: 'tnt-1',
      ordem: 3,
      type: 'single_choice',
      pergunta: 'Qual o prazo?',
      ajuda: 'dica',
      obrigatoria: true,
      peso: 7.5,
      opcoes: ['ate 10 dias', 'acima de 10'],
    });
  });

  it('tipo sem opcoes grava null, nao lista vazia', () => {
    expect(linhaParaOBanco(base({ type: 'text' }), 'e', 't', 1).opcoes).toBeNull();
  });

  it('ajuda em branco vira null, nao string vazia', () => {
    expect(linhaParaOBanco(base({ ajuda: '   ' }), 'e', 't', 1).ajuda).toBeNull();
  });
});

describe('proximaOrdem', () => {
  it('comeca em 1 e segue a maior existente', () => {
    expect(proximaOrdem([])).toBe(1);
    expect(proximaOrdem([{ ordem: 1 }, { ordem: 4 }, { ordem: 2 }])).toBe(5);
    expect(proximaOrdem([{ ordem: null }])).toBe(1);
  });
});

describe('somaDosPesos e resumo', () => {
  it('soma com 2 casas', () => {
    expect(somaDosPesos([{ peso: 1.25 }, { peso: '2.50' }, { peso: null }])).toBe(3.75);
    expect(somaDosPesos([])).toBe(0);
  });

  it('resumo conta pergunta, obrigatoria e peso', () => {
    expect(resumoDoQuestionario([])).toBe('Nenhuma pergunta cadastrada');
    expect(resumoDoQuestionario([{ obrigatoria: true, peso: 5 }])).toBe('1 pergunta · 1 obrigatória · peso total 5');
    expect(resumoDoQuestionario([{ obrigatoria: true, peso: 0 }, { obrigatoria: false, peso: 0 }]))
      .toBe('2 perguntas · 1 obrigatória');
  });
});
