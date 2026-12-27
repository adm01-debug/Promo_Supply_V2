import { describe, expect, it } from 'vitest';

import {
  avisoAbaixoDoMinimo, itemAlterado, itemComEdicao, normalizarItensCarrinho, pendenciasParaPedido,
} from '../xbzCarrinho';
import { validarQuantidade } from '../xbzHelpers';

const completo = {
  id: 9, quantidade: 50, entregaTipoId: 30, pagtoTipoSelecionadoId: 4, pedidoPessoaId: 17617, gerarPedido: 1,
};

describe('validarQuantidade', () => {
  it('exige inteiro positivo', () => {
    for (const ruim of [0, -1, 2.5, NaN]) expect(validarQuantidade(ruim, 1, 1), String(ruim)).toMatch(/inteiro/);
  });

  it('respeita o mínimo e, só quando maior que 1, o múltiplo', () => {
    expect(validarQuantidade(49, 50, 1)).toBe('A quantidade mínima é 50.');
    expect(validarQuantidade(50, 50, 1)).toBeNull();
    expect(validarQuantidade(55, 50, 10)).toBe('Use um múltiplo de 10.');
    expect(validarQuantidade(60, 50, 10)).toBeNull();
    expect(validarQuantidade(7, 1, 0)).toBeNull();
  });
});

describe('normalizarItensCarrinho', () => {
  it('aceita os quatro formatos do portal e o array já normalizado', () => {
    const lista = [{ id: 1 }];
    for (const resposta of [lista, { itens: lista }, { items: lista }, { dados: lista }]) {
      expect(normalizarItensCarrinho(resposta)).toEqual(lista);
    }
  });

  it('corpo vazio é carrinho vazio', () => {
    for (const vazio of [null, undefined, {}, []]) expect(normalizarItensCarrinho(vazio)).toEqual([]);
  });

  it('formato desconhecido NÃO vira carrinho vazio', () => {
    for (const estranho of ['erro', 200, { message: 'x' }]) expect(normalizarItensCarrinho(estranho)).toBeNull();
  });
});

describe('pendenciasParaPedido', () => {
  it('item completo não tem pendência', () => {
    expect(pendenciasParaPedido(completo)).toEqual([]);
  });

  it('campo ausente conta como faltando, nunca como preenchido', () => {
    expect(pendenciasParaPedido({})).toEqual(['identificador', 'quantidade', 'entrega', 'pagamento', 'empresa']);
  });

  it('sob encomenda exige a ciência', () => {
    const item = { ...completo, sobEncomendaAviso: 'Prazo de 30 dias' };
    expect(pendenciasParaPedido(item)).toEqual(['ciência de sob encomenda']);
    expect(pendenciasParaPedido({ ...item, sobEncomendaCiente: true })).toEqual([]);
  });
});

describe('avisoAbaixoDoMinimo', () => {
  it('avisa o acréscimo quando o campo vem, e só o mínimo quando não vem', () => {
    const item = { vendaMinima: 50 };
    expect(avisoAbaixoDoMinimo({ ...item, acrescimoPercentualVendaAbaixoDoMinimo: 15 }, 10))
      .toBe('Abaixo do mínimo de 50: a XBZ cobra acréscimo de 15%.');
    expect(avisoAbaixoDoMinimo(item, 10)).toBe('Abaixo do mínimo de 50.');
    expect(avisoAbaixoDoMinimo({
      ...item, acrescimoPercentualVendaAbaixoDoMinimo: 15, ignoraAcrescimoVendaAbaixoDoMinimo: true,
    }, 10)).toBe('Abaixo do mínimo de 50.');
    expect(avisoAbaixoDoMinimo(item, 50)).toBeNull();
    expect(avisoAbaixoDoMinimo({}, 1)).toBeNull();
  });
});

describe('edição do item', () => {
  it('só conta como alterado o que difere do que a XBZ devolveu', () => {
    expect(itemAlterado(completo, { quantidade: '50', entregaTipoId: 30, gerarPedido: 1 })).toBe(false);
    expect(itemAlterado(completo, { quantidade: '60' })).toBe(true);
    expect(itemAlterado({ id: 1 }, { clienteOC: '' })).toBe(false);
  });

  it('o item vai completo, preservando campos que a tela não conhece', () => {
    expect(itemComEdicao({ ...completo, campoNovoDaXbz: 'x' }, { quantidade: '60' }))
      .toEqual({ ...completo, campoNovoDaXbz: 'x', quantidade: 60 });
  });
});
