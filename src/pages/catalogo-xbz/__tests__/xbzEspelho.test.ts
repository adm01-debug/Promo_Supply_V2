import { describe, it, expect } from 'vitest';
import {
  ESPELHO_HORAS_LIMITE, espelhoDesatualizado, filtrarEspelho, horasDesdeSincronizacao,
  resumoEspelho, statusEspelhoLinha, valorEspelho, type XbzPedidoEspelho,
} from '../xbzEspelho';

/**
 * Linhas copiadas do que o espelho tem em producao (consulta a xbz_pedidos em
 * 06/12/2026): `valor_total` vem como string do PostgREST, `status_logistico`
 * vem com salto de linha e `pago` e boolean.
 */
const base: XbzPedidoEspelho = {
  pedido_numero: 'P0053712', ordem_de_compra: 'OK', data_emissao: '2026-12-04T09:52:11+00:00',
  id_status: 5, status_logistico: 'EM PROCESSO DE SEPARAÇÃO', lote_debito_status_cliente: 'PENDENTE',
  pago: false, valor_total: '57.2', nota_fiscal: null, entrega_tipo_nome: 'BALCÃO/RETIRADA',
  transportadora_nome: null, pronto_para_retirada: false, last_synced_at: '2026-12-04T15:57:56.101Z',
};
const pagoComNf: XbzPedidoEspelho = {
  ...base, pedido_numero: 'P9950570', ordem_de_compra: 'C6-966-1 - HOSPITAL SANTA HELENA',
  id_status: 9, status_logistico: 'RETIRADO/ENVIADO/FINALIZADO\nDATA: 03/12/26 13:26:14',
  lote_debito_status_cliente: 'PAGO (02/12/26 17:02:16)', pago: true, valor_total: '906.88',
  nota_fiscal: '?001', pronto_para_retirada: true, last_synced_at: '2026-12-04T16:30:00.000Z',
};

describe('valorEspelho', () => {
  it('converte numeric que o PostgREST serializa como string', () => {
    expect(valorEspelho('906.88')).toBe(906.88);
    expect(valorEspelho(57.2)).toBe(57.2);
  });
  it('nao inventa zero quando o valor nao existe', () => {
    expect(valorEspelho(null)).toBeNull();
    expect(valorEspelho('')).toBeNull();
    expect(valorEspelho('n/d')).toBeNull();
  });
});

describe('statusEspelhoLinha', () => {
  it('junta as linhas do status da XBZ em uma', () => {
    expect(statusEspelhoLinha(pagoComNf.status_logistico))
      .toBe('RETIRADO/ENVIADO/FINALIZADO · DATA: 03/12/26 13:26:14');
  });
  it('devolve vazio sem status, para a tela cair no rotulo por idStatus', () => {
    expect(statusEspelhoLinha(null)).toBe('');
  });
});

describe('filtrarEspelho', () => {
  const pedidos = [base, pagoComNf];
  it('filtra por pagamento', () => {
    expect(filtrarEspelho(pedidos, { busca: '', pagamento: 'pago' })).toEqual([pagoComNf]);
    expect(filtrarEspelho(pedidos, { busca: '', pagamento: 'pendente' })).toEqual([base]);
  });
  it('busca por numero, ordem de compra e nota fiscal', () => {
    expect(filtrarEspelho(pedidos, { busca: 'p00537', pagamento: 'todos' })).toEqual([base]);
    expect(filtrarEspelho(pedidos, { busca: 'santa helena', pagamento: 'todos' })).toEqual([pagoComNf]);
    expect(filtrarEspelho(pedidos, { busca: '?001', pagamento: 'todos' })).toEqual([pagoComNf]);
  });
  it('sem termo devolve tudo', () => {
    expect(filtrarEspelho(pedidos, { busca: '   ', pagamento: 'todos' })).toHaveLength(2);
  });
});

describe('resumoEspelho', () => {
  it('conta pagos, pendentes, retirada e nota fiscal e soma o valor real', () => {
    const r = resumoEspelho([base, pagoComNf]);
    expect(r).toMatchObject({
      total: 2, pagos: 1, pendentes: 1, prontosParaRetirada: 1, comNotaFiscal: 1,
    });
    expect(r.valorTotal).toBeCloseTo(964.08, 2);
    expect(r.ultimaSincronizacao).toBe('2026-12-04T16:30:00.000Z');
  });
  it('espelho vazio nao tem sincronizacao', () => {
    expect(resumoEspelho([])).toMatchObject({ total: 0, valorTotal: 0, ultimaSincronizacao: null });
  });
});

describe('frescor do espelho', () => {
  const agora = Date.parse('2026-12-04T17:30:00.000Z');
  it('mede as horas desde a ultima sincronizacao', () => {
    expect(horasDesdeSincronizacao('2026-12-04T16:30:00.000Z', agora)).toBeCloseTo(1, 5);
    expect(horasDesdeSincronizacao(null, agora)).toBeNull();
  });
  it(`avisa acima de ${ESPELHO_HORAS_LIMITE}h e fica calado dentro da janela`, () => {
    expect(espelhoDesatualizado('2026-12-04T16:30:00.000Z', agora)).toBe(false);
    expect(espelhoDesatualizado('2026-12-04T14:00:00.000Z', agora)).toBe(true);
  });
  it('sem espelho nao alega atraso', () => {
    expect(espelhoDesatualizado(null, agora)).toBe(false);
  });
});
