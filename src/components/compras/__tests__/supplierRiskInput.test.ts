import { describe, expect, it } from 'vitest';
import { avisosDeBase, montarHistoricoRisco, notaCadastrada, type PedidoParaRisco } from '../supplierRiskInput';

const pedido = (p: Partial<PedidoParaRisco>): PedidoParaRisco => ({
  data_emissao: '2026-11-01',
  valor_total: 100,
  data_previsao: '2026-11-10',
  data_entrega: null,
  status: 'pendente',
  ...p,
});

describe('notaCadastrada', () => {
  it('trata 0 (default do banco), null e lixo como sem nota', () => {
    expect(notaCadastrada(0)).toBeNull();
    expect(notaCadastrada('0.00')).toBeNull();
    expect(notaCadastrada(null)).toBeNull();
    expect(notaCadastrada(undefined)).toBeNull();
    expect(notaCadastrada('abc')).toBeNull();
  });
  it('mantem nota real', () => {
    expect(notaCadastrada(3.5)).toBe(3.5);
    expect(notaCadastrada('4.20')).toBe(4.2);
  });
});

describe('montarHistoricoRisco', () => {
  it('pedido em aberto ou sem datas nao conta como no prazo', () => {
    const h = montarHistoricoRisco([
      pedido({ status: 'pendente' }),
      pedido({ status: 'entregue', data_entrega: null }),
      pedido({ status: 'entregue', data_previsao: null, data_entrega: '2026-11-09' }),
    ]);
    expect(h.map((x) => x.onTime)).toEqual([null, null, null]);
  });
  it('entregue com as duas datas calcula pontualidade real', () => {
    const h = montarHistoricoRisco([
      pedido({ status: 'entregue', data_entrega: '2026-11-10' }),
      pedido({ status: 'entregue', data_entrega: '2026-11-12' }),
    ]);
    expect(h.map((x) => x.onTime)).toEqual([true, false]);
  });
  it('nao inclui nota por pedido nem indicador de mercado', () => {
    const [h] = montarHistoricoRisco([pedido({})]);
    expect(Object.keys(h).sort()).toEqual(['date', 'onTime', 'status', 'value']);
  });
});

describe('avisosDeBase', () => {
  it('sem pedidos e sem nota gera dois avisos', () => {
    expect(avisosDeBase([], 0)).toEqual([
      'Este fornecedor não tem pedidos registrados.',
      'Este fornecedor não tem nota de avaliação cadastrada.',
    ]);
  });
  it('pedidos sem nenhuma entrega avisa falta de pontualidade', () => {
    expect(avisosDeBase([pedido({})], 4)).toEqual([
      'Nenhum pedido deste fornecedor foi entregue: não há histórico de pontualidade.',
    ]);
  });
  it('com entrega e nota nao avisa nada', () => {
    expect(avisosDeBase([pedido({ status: 'entregue', data_entrega: '2026-11-09' })], 4)).toEqual([]);
  });
});
