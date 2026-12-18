import { describe, it, expect } from 'vitest';
import { camposDaOcorrencia, referenciasDaOcorrencia } from '../detalhesDaOcorrencia';

describe('detalhes da ocorrencia do Estoki', () => {
  it('nao repete o que a linha ja mostra em coluna propria', () => {
    const campos = camposDaOcorrencia({
      ocorrencia_id: 'OC-9',
      motivo: 'reprovado na triagem',
      quantidade_divergente: 12,
      aberta_em: '2026-12-16T10:00:00Z',
      lote: 'L-77',
    });
    expect(campos.map((c) => c.chave)).toEqual(['lote']);
  });

  it('traduz as chaves conhecidas e deduz rotulo para as demais', () => {
    const campos = camposDaOcorrencia({ nota_fiscal: '123', quantidade_recebida: 1200, cor_do_item: 'azul' });
    expect(campos).toEqual([
      { chave: 'cor_do_item', rotulo: 'Cor do item', valor: 'azul' },
      { chave: 'nota_fiscal', rotulo: 'Nota fiscal', valor: '123' },
      { chave: 'quantidade_recebida', rotulo: 'Quantidade recebida', valor: '1.200' },
    ]);
  });

  it('ordena por chave: o jsonb nao preserva a ordem do payload', () => {
    const campos = camposDaOcorrencia({ zz: '1', aa: '2', mm: '3' });
    expect(campos.map((c) => c.chave)).toEqual(['aa', 'mm', 'zz']);
  });

  it('achata lista e objeto aninhado em texto legivel', () => {
    const campos = camposDaOcorrencia({
      fotos: ['a.jpg', 'b.jpg'],
      conferencia: { conferente: 'Ana', quantidade_aprovada: 10 },
    });
    expect(campos[0]).toEqual({ chave: 'conferencia', rotulo: 'Conferencia', valor: 'Conferido por: Ana · Quantidade aprovada: 10' });
    expect(campos[1]).toEqual({ chave: 'fotos', rotulo: 'Fotos', valor: 'a.jpg, b.jpg' });
  });

  it('booleano vira sim/nao', () => {
    expect(camposDaOcorrencia({ devolvido: true, reposto: false })).toEqual([
      { chave: 'devolvido', rotulo: 'Devolvido', valor: 'sim' },
      { chave: 'reposto', rotulo: 'Reposto', valor: 'não' },
    ]);
  });

  it('descarta vazio, nulo e lista vazia em vez de imprimir "null" na tela', () => {
    expect(camposDaOcorrencia({ lote: '', obs: null, fotos: [], extra: undefined, vazio: {} })).toEqual([]);
  });

  it('payload ausente ou de outro formato nao quebra a tela', () => {
    expect(camposDaOcorrencia(null)).toEqual([]);
    expect(camposDaOcorrencia(undefined)).toEqual([]);
    expect(camposDaOcorrencia({})).toEqual([]);
    expect(camposDaOcorrencia('texto')).toEqual([]);
    expect(camposDaOcorrencia([1, 2])).toEqual([]);
  });

  it('lista so as referencias que vieram preenchidas', () => {
    expect(
      referenciasDaOcorrencia({ champions_item_id: 'ITEM-1', champions_pedido_id: null, singu_fornecedor_id: '  ' }),
    ).toEqual([{ chave: 'champions_item_id', rotulo: 'Item no Champions', valor: 'ITEM-1' }]);
    expect(referenciasDaOcorrencia({})).toEqual([]);
  });
});
