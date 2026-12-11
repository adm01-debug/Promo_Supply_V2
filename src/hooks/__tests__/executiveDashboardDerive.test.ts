import { describe, it, expect } from 'vitest';
import {
  aggregateEntities,
  buildComparisonTrend,
  buildCycleTrend,
  buildMonthlyTrend,
  calcularTailSpend,
  cycleDays,
  entregueNoPrazo,
  monthIndex,
  ordersPreviousMonthToDate,
  percentChange,
  savingOfSolicitacao,
  windowBases,
  type PedidoRow,
  type SolicitacaoRow,
} from '../executiveDashboardDerive';

// "Agora" fixo: 15/12/2026. Janela atual = jul..dez/2026; anterior = jan..jun/2026.
const NOW = new Date(2026, 11, 15, 12, 0, 0);

const pedido = (over: Partial<PedidoRow>): PedidoRow => ({
  id: 'p', status: 'emitido', valor_total: 0, fornecedor_id: 'F1', data_emissao: '2026-12-02',
  data_previsao: null, data_entrega: null, comprador_id: 'U1', numero: '1', created_at: '2026-12-02T00:00:00Z',
  solicitacao_id: null, ...over,
});

const solicitacao = (over: Partial<SolicitacaoRow>): SolicitacaoRow => ({
  id: 's', status: 'aprovada', valor_estimado: null, valor_aprovado: null, created_at: '2026-12-01T00:00:00Z',
  data_conclusao: null, categoria_id: null, solicitante_id: null, fornecedor_id: null, ...over,
});

describe('executiveDashboardDerive - janelas e datas', () => {
  it('monthIndex le o AAAA-MM do texto, sem deslocar por fuso', () => {
    expect(monthIndex('2026-12-01')).toBe(2026 * 12 + 11);
    expect(monthIndex('2026-01-31T23:59:59-03:00')).toBe(2026 * 12);
    expect(Number.isNaN(monthIndex(''))).toBe(true);
  });

  it('windowBases: janela atual de 6 meses e a anterior logo antes', () => {
    const { current, previous } = windowBases(NOW);
    expect(current).toBe(2026 * 12 + 6); // jul/2026
    expect(previous).toBe(2026 * 12); // jan/2026
  });

  it('percentChange devolve null sem base (anterior 0 ou null), nunca 0 inventado', () => {
    expect(percentChange(110, 100)).toBeCloseTo(10);
    expect(percentChange(50, 0)).toBeNull();
    expect(percentChange(50, null)).toBeNull();
  });
});

describe('executiveDashboardDerive - ciclo e pontualidade reais', () => {
  it('cycleDays e dias entre criacao e entrega; null sem entrega', () => {
    expect(cycleDays({ created_at: '2026-12-02T00:00:00Z', data_entrega: '2026-12-08' })).toBe(6);
    expect(cycleDays({ created_at: '2026-12-02T00:00:00Z', data_entrega: null })).toBeNull();
    expect(cycleDays({ created_at: '2026-12-02T00:00:00Z', data_entrega: 'lixo' })).toBeNull();
  });

  it('entregueNoPrazo compara entrega com previsao; sem uma das datas nao entra na conta', () => {
    expect(entregueNoPrazo({ data_previsao: '2026-12-10', data_entrega: '2026-12-10' })).toBe(true);
    expect(entregueNoPrazo({ data_previsao: '2026-12-10', data_entrega: '2026-12-11' })).toBe(false);
    expect(entregueNoPrazo({ data_previsao: null, data_entrega: '2026-12-11' })).toBeNull();
    expect(entregueNoPrazo({ data_previsao: '2026-12-10', data_entrega: null })).toBeNull();
  });

  it('buildCycleTrend e media de DIAS por mes de entrega, nao ticket medio; mes sem entrega fica de fora', () => {
    const rows = buildCycleTrend(
      [
        pedido({ valor_total: 99_999, created_at: '2026-12-02T00:00:00Z', data_entrega: '2026-12-08' }),
        pedido({ valor_total: 1, created_at: '2026-12-04T00:00:00Z', data_entrega: '2026-12-08' }),
        pedido({ created_at: '2026-10-01T00:00:00Z', data_entrega: '2026-10-11' }),
        pedido({ created_at: '2026-09-01T00:00:00Z', data_entrega: null }),
      ],
      NOW,
    );
    expect(rows).toEqual([
      { month: 'Out', days: 10 },
      { month: 'Dez', days: 5 },
    ]);
  });
});

describe('executiveDashboardDerive - agregacao por fornecedor/comprador', () => {
  const solicitacoes = [
    solicitacao({ id: 'S1', valor_estimado: 1000, valor_aprovado: 900 }),
    solicitacao({ id: 'S2', valor_estimado: 3000, valor_aprovado: 2700, created_at: '2026-11-09T00:00:00Z' }),
    solicitacao({ id: 'S3', valor_estimado: 500, valor_aprovado: 500 }),
  ];
  const pedidos = [
    pedido({ id: 'a', valor_total: 1000, solicitacao_id: 'S1', data_previsao: '2026-12-10', data_entrega: '2026-12-08' }),
    pedido({ id: 'b', valor_total: 3000, solicitacao_id: 'S2', data_emissao: '2026-11-10', created_at: '2026-11-10T00:00:00Z', data_previsao: '2026-11-15', data_entrega: '2026-11-20' }),
    pedido({ id: 'c', valor_total: 2000, data_emissao: '2026-03-05', created_at: '2026-03-05T00:00:00Z' }),
    pedido({ id: 'd', valor_total: 500, fornecedor_id: 'F2', comprador_id: 'U2', data_emissao: '2026-10-01', solicitacao_id: 'S3' }),
    pedido({ id: 'e', valor_total: 77, data_emissao: '2025-01-01', created_at: '2025-01-01T00:00:00Z' }),
  ];

  it('calcula gasto atual, anterior, economia, ciclo e pontualidade do proprio fornecedor', () => {
    const porFornecedor = aggregateEntities(pedidos, (p) => p.fornecedor_id, solicitacoes, NOW);
    const f1 = porFornecedor.get('F1')!;
    expect(f1.spend).toBe(4000);
    expect(f1.orders).toBe(2);
    expect(f1.previousSpend).toBe(2000); // so pedido de mar/2026; o de 2025 fica fora das duas janelas
    expect(f1.savings).toBe(400); // (1000-900) + (3000-2700)
    expect(f1.compliance).toBe(50); // 1 no prazo de 2 entregas medidas
    expect(f1.avgCycle).toBe(8); // (6 + 10) / 2
  });

  it('sem base devolve null em vez de numero fixo: sem periodo anterior, sem entrega, sem solicitacao ligada', () => {
    const porFornecedor = aggregateEntities(pedidos, (p) => p.fornecedor_id, solicitacoes, NOW);
    const f2 = porFornecedor.get('F2')!;
    expect(f2.previousSpend).toBeNull();
    expect(f2.previousOrders).toBeNull();
    expect(f2.compliance).toBeNull();
    expect(f2.avgCycle).toBeNull();
    expect(f2.savings).toBe(0); // tem base (estimado = aprovado): economia real e zero

    const porComprador = aggregateEntities(pedidos, (p) => p.comprador_id, solicitacoes, NOW);
    const u1 = porComprador.get('U1')!;
    expect(u1.previousOrders).toBe(1);
    expect(u1.previousSavings).toBeNull(); // o pedido anterior nao tem solicitacao com estimado/aprovado
  });

  it('entidade so com pedido na janela anterior nao aparece', () => {
    const porFornecedor = aggregateEntities(
      [pedido({ fornecedor_id: 'F9', data_emissao: '2026-02-01', created_at: '2026-02-01T00:00:00Z' })],
      (p) => p.fornecedor_id,
      [],
      NOW,
    );
    expect(porFornecedor.has('F9')).toBe(false);
  });

  it('conta a economia de uma solicitacao uma unica vez por entidade, mesmo com varios pedidos', () => {
    const porFornecedor = aggregateEntities(
      [
        pedido({ id: 'x', solicitacao_id: 'S1' }),
        pedido({ id: 'y', solicitacao_id: 'S1' }),
      ],
      (p) => p.fornecedor_id,
      solicitacoes,
      NOW,
    );
    expect(porFornecedor.get('F1')!.savings).toBe(100);
  });
});

describe('executiveDashboardDerive - series mensais', () => {
  const solicitacoes = [
    solicitacao({ id: 'S1', valor_estimado: 1000, valor_aprovado: 900, created_at: '2026-12-01T00:00:00Z' }),
    solicitacao({ id: 'S4', valor_estimado: 2000, valor_aprovado: 1800, created_at: '2026-03-01T00:00:00Z' }),
  ];
  const pedidos = [
    pedido({ valor_total: 1000, data_emissao: '2026-12-02' }),
    pedido({ valor_total: 2000, data_emissao: '2026-03-05', created_at: '2026-03-05T00:00:00Z' }),
  ];

  it('savings mensal e estimado - aprovado (nao 8% do valor)', () => {
    const trend = buildMonthlyTrend(pedidos, solicitacoes, NOW);
    expect(trend.map((m) => m.month)).toEqual(['Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']);
    expect(trend[5]).toEqual({ month: 'Dez', spend: 1000, savings: 100, orders: 1 });
    expect(trend.slice(0, 5).every((m) => m.spend === 0 && m.savings === 0)).toBe(true);
  });

  it('comparacao poe a janela anterior (jan..jun) alinhada mes a mes com a atual (jul..dez)', () => {
    const trend = buildComparisonTrend(pedidos, solicitacoes, NOW);
    // mar/2026 e o 3o mes da janela anterior -> alinha com set/2026
    expect(trend[2]).toMatchObject({ month: 'Set', previousSpend: 2000, previousSavings: 200, currentSpend: 0 });
    expect(trend[5]).toMatchObject({ month: 'Dez', currentSpend: 1000, currentSavings: 100, previousSpend: 0 });
  });

  it('savingOfSolicitacao nunca e negativa e usa estimado quando nao ha aprovado', () => {
    expect(savingOfSolicitacao({ valor_estimado: 100, valor_aprovado: 120 })).toBe(0);
    expect(savingOfSolicitacao({ valor_estimado: 100, valor_aprovado: null })).toBe(0);
    expect(savingOfSolicitacao({ valor_estimado: 100, valor_aprovado: 70 })).toBe(30);
  });
});

describe('executiveDashboardDerive - pedidos do mes anterior', () => {
  it('conta ate o mesmo dia do mes; null se o mes anterior nao tem nenhum pedido', () => {
    const pedidos = [
      pedido({ data_emissao: '2026-11-10' }),
      pedido({ data_emissao: '2026-11-15' }),
      pedido({ data_emissao: '2026-11-20' }), // depois do dia 15: fora da comparacao
      pedido({ data_emissao: '2026-12-01' }),
    ];
    expect(ordersPreviousMonthToDate(pedidos, NOW)).toBe(2);
    expect(ordersPreviousMonthToDate([pedido({ data_emissao: '2026-12-01' })], NOW)).toBeNull();
  });
});

describe('executiveDashboardDerive - tail spend', () => {
  it('soma so pedidos abaixo do limite e descarta valor zero', () => {
    const pedidos = [
      pedido({ valor_total: 3000 }),
      pedido({ valor_total: 7000 }),
      pedido({ valor_total: 0 }),
      pedido({ valor_total: 4999.99 }),
    ];
    expect(calcularTailSpend(pedidos)).toEqual({ valor: 8000, percentual: 53.3 });
  });

  it('sem pedidos devolve zero em vez de dividir por zero', () => {
    expect(calcularTailSpend([])).toEqual({ valor: 0, percentual: 0 });
  });
});