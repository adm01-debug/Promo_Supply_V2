import type { DeliveryEvent } from '@/components/compras/delivery-calendar/deliveryCalendarHelpers';

/**
 * Modalidade do envio, derivada do proprio pedido: sem transportadora e sem frete cobrado, a
 * entrega e retirada; frete zerado com transportadora e pedido com mais de um item vira
 * parcial/consolidado; o resto e entrega normal.
 */
export function resolveDeliveryType(pedido: {
  transportadora?: string | null;
  valor_frete?: number | null;
  multiItem?: boolean;
}): DeliveryEvent['type'] {
  const temTransportadora = Boolean(pedido.transportadora && pedido.transportadora.trim() !== '');
  const freteCobrado = (pedido.valor_frete ?? 0) > 0;
  if (!temTransportadora && !freteCobrado) return 'pickup';
  if (pedido.multiItem) return 'partial';
  return 'delivery';
}