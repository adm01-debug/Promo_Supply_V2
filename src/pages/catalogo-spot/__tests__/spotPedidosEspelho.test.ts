import { describe, it, expect } from 'vitest';
import { comRastreio, ultimaSincronizacao, type SpotPedidoEspelhoRow } from '../spotPedidosEspelho';

const p = (o: Partial<SpotPedidoEspelhoRow>): SpotPedidoEspelhoRow => ({
  id: o.id ?? crypto.randomUUID(),
  spot_order_id: o.spot_order_id ?? '1',
  status: o.status ?? 'Submetida',
  data_pedido: null,
  valor_total: null,
  transportadora: null,
  codigo_rastreamento: o.codigo_rastreamento ?? null,
  estimated_ship_date: null,
  detalhes_url: null,
  last_synced_at: o.last_synced_at ?? '2026-12-01T10:00:00Z',
});

describe('espelho SPOT', () => {
  it('ultimaSincronizacao devolve o maior last_synced_at', () => {
    expect(ultimaSincronizacao([
      p({ last_synced_at: '2026-12-01T10:00:00Z' }),
      p({ last_synced_at: '2026-12-03T09:00:00Z' }),
      p({ last_synced_at: '2026-12-02T09:00:00Z' }),
    ])).toBe('2026-12-03T09:00:00Z');
  });
  it('ultimaSincronizacao de espelho vazio e null', () => {
    expect(ultimaSincronizacao([])).toBeNull();
  });
  it('comRastreio conta so pedidos com codigo', () => {
    expect(comRastreio([p({ codigo_rastreamento: 'BR123' }), p({}), p({ codigo_rastreamento: '' })])).toBe(1);
  });
});
