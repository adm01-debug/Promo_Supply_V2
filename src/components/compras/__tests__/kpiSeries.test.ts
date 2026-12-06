import { describe, it, expect } from 'vitest';
import {
  DIAS_JANELA_PADRAO,
  diasSemMovimento,
  ordenarPorDia,
  periodoPadrao,
  resumoSerie,
  valorNumero,
  type KpiSerieDia,
} from '../kpiSeries';

// Copia de linhas reais de public.mv_dashboard_kpis (producao, 06/12/2026):
// numeric chega como string pelo PostgREST, bigint como string tambem.
const dia = (over: Partial<KpiSerieDia>): KpiSerieDia => ({
  dia: '2026-08-06',
  tenant_id: '11111111-1111-1111-1111-111111111111',
  total_pedidos: '2',
  valor_total: '21500.00',
  ticket_medio: '10750.00',
  fornecedores_unicos: '2',
  pedidos_entregues: '1',
  pedidos_cancelados: '0',
  ...over,
});

describe('valorNumero', () => {
  it('converte numeric em string sem perder centavos', () => {
    expect(valorNumero('21500.37')).toBe(21500.37);
  });

  it('trata nulo, vazio e texto invalido como zero', () => {
    expect(valorNumero(null)).toBe(0);
    expect(valorNumero(undefined)).toBe(0);
    expect(valorNumero('abc')).toBe(0);
    expect(valorNumero(Number.NaN)).toBe(0);
  });
});

describe('ordenarPorDia', () => {
  it('ordena por data crescente', () => {
    const serie = ordenarPorDia([
      dia({ dia: '2026-08-06' }),
      dia({ dia: '2026-02-08' }),
      dia({ dia: '2026-05-01' }),
    ]);
    expect(serie.map((l) => l.dia)).toEqual(['2026-02-08', '2026-05-01', '2026-08-06']);
  });

  it('descarta linha sem dia em vez de posiciona-la no inicio', () => {
    const serie = ordenarPorDia([dia({ dia: null }), dia({ dia: '2026-05-01' })]);
    expect(serie).toHaveLength(1);
    expect(serie[0].dia).toBe('2026-05-01');
  });
});

describe('resumoSerie', () => {
  it('soma pedidos, valor, entregues e cancelados da janela', () => {
    const r = resumoSerie([
      dia({ dia: '2026-05-01', total_pedidos: '3', valor_total: '30000.00', pedidos_entregues: '3', pedidos_cancelados: '0', fornecedores_unicos: '2' }),
      dia({ dia: '2026-05-02', total_pedidos: '1', valor_total: '10000.00', pedidos_entregues: '0', pedidos_cancelados: '1', fornecedores_unicos: '5' }),
    ]);
    expect(r.totalPedidos).toBe(4);
    expect(r.valorTotal).toBe(40000);
    expect(r.entregues).toBe(3);
    expect(r.cancelados).toBe(1);
    expect(r.fornecedoresNoPico).toBe(5);
    expect(r.dias).toBe(2);
  });

  it('calcula ticket medio pelo valor total do periodo, nao pela media dos ticket_medio diarios', () => {
    // 1 pedido de 1.000 + 3 pedidos de 30.000 = 31.000 / 4 = 7.750.
    // A media simples dos ticket_medio diarios daria (1.000 + 10.000) / 2 = 5.500.
    const r = resumoSerie([
      dia({ dia: '2026-05-01', total_pedidos: '1', valor_total: '1000.00', ticket_medio: '1000.00' }),
      dia({ dia: '2026-05-02', total_pedidos: '3', valor_total: '30000.00', ticket_medio: '10000.00' }),
    ]);
    expect(r.ticketMedio).toBe(7750);
  });

  it('nao divide por zero quando a janela nao teve pedido', () => {
    const r = resumoSerie([
      dia({ dia: '2026-05-01', total_pedidos: '0', valor_total: '0', pedidos_entregues: '0', pedidos_cancelados: '0' }),
    ]);
    expect(r.ticketMedio).toBeNull();
    expect(r.taxaEntrega).toBeNull();
    expect(r.taxaCancelamento).toBeNull();
    expect(r.diasComMovimento).toBe(0);
    expect(r.ultimoDiaComMovimento).toBeNull();
  });

  it('separa o ultimo dia da serie do ultimo dia com pedido', () => {
    const r = resumoSerie([
      dia({ dia: '2026-05-01', total_pedidos: '2' }),
      dia({ dia: '2026-05-10', total_pedidos: '0', valor_total: '0' }),
    ]);
    expect(r.primeiroDia).toBe('2026-05-01');
    expect(r.ultimoDia).toBe('2026-05-10');
    expect(r.ultimoDiaComMovimento).toBe('2026-05-01');
  });

  it('percentuais de entrega e cancelamento saem sobre o total de pedidos', () => {
    const r = resumoSerie([
      dia({ dia: '2026-05-01', total_pedidos: '4', pedidos_entregues: '3', pedidos_cancelados: '1' }),
    ]);
    expect(r.taxaEntrega).toBe(75);
    expect(r.taxaCancelamento).toBe(25);
  });

  it('serie vazia nao inventa periodo', () => {
    const r = resumoSerie([]);
    expect(r.dias).toBe(0);
    expect(r.primeiroDia).toBeNull();
    expect(r.ultimoDia).toBeNull();
    expect(r.valorTotal).toBe(0);
  });
});

describe('periodoPadrao', () => {
  it('cobre a janela de 90 dias inclusive hoje, igual ao default da RPC', () => {
    const { de, ate } = periodoPadrao(new Date('2026-12-06T12:00:00Z'));
    expect(ate).toBe('2026-12-06');
    expect(de).toBe('2026-09-08');
    const diasCobertos =
      (Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86400000 + 1;
    expect(diasCobertos).toBe(DIAS_JANELA_PADRAO);
  });
});

describe('diasSemMovimento', () => {
  it('conta os dias corridos desde o ultimo pedido', () => {
    const atraso = diasSemMovimento(
      [dia({ dia: '2026-08-06', total_pedidos: '2' })],
      new Date('2026-12-06T09:00:00Z'),
    );
    expect(atraso).toBe(122);
  });

  it('da zero quando houve pedido hoje', () => {
    const atraso = diasSemMovimento(
      [dia({ dia: '2026-12-06', total_pedidos: '1' })],
      new Date('2026-12-06T23:00:00Z'),
    );
    expect(atraso).toBe(0);
  });

  it('serie sem nenhum pedido nao e atraso, e serie vazia', () => {
    expect(diasSemMovimento([dia({ dia: '2026-12-01', total_pedidos: '0' })], new Date('2026-12-06T00:00:00Z'))).toBeNull();
    expect(diasSemMovimento([], new Date('2026-12-06T00:00:00Z'))).toBeNull();
  });
});
