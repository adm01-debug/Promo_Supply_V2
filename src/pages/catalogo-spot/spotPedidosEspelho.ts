/**
 * Regras puras da visão "Espelho SPOT" (leitura de public.spot_pedidos).
 * A tabela é gravada pelo cron spot-api-sync-orders-30min (spot-api getOrders).
 */
export type SpotPedidoEspelhoRow = {
  id: string;
  spot_order_id: string;
  status: string;
  data_pedido: string | null;
  valor_total: number | null;
  transportadora: string | null;
  codigo_rastreamento: string | null;
  estimated_ship_date: string | null;
  detalhes_url: string | null;
  last_synced_at: string;
};

/** Última sincronização do espelho (maior last_synced_at) ou null se vazio. */
export const ultimaSincronizacao = (rows: readonly SpotPedidoEspelhoRow[]): string | null => {
  let maior: string | null = null;
  for (const r of rows) {
    if (!maior || new Date(r.last_synced_at).getTime() > new Date(maior).getTime()) maior = r.last_synced_at;
  }
  return maior;
};

export const comRastreio = (rows: readonly SpotPedidoEspelhoRow[]): number =>
  rows.filter((r) => !!r.codigo_rastreamento).length;
