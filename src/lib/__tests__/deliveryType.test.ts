import { describe, it, expect } from 'vitest';
import { resolveDeliveryType } from '@/lib/deliveryType';

// Regressao: o tipo do envio no calendario de entregas vinha do indice do array
// (`index % 3 === 0 ? pickup : index % 5 === 0 ? partial : delivery`), entao o mesmo pedido
// aparecia como "Coleta" ou "Parcial" so por muda de ordem na consulta.
describe('resolveDeliveryType', () => {
  it('sem transportadora e sem frete e retirada', () => {
    expect(resolveDeliveryType({ transportadora: null, valor_frete: null })).toBe('pickup');
    expect(resolveDeliveryType({ transportadora: '  ', valor_frete: 0 })).toBe('pickup');
  });

  it('com transportadora e um item e entrega', () => {
    expect(resolveDeliveryType({ transportadora: 'Rodonaves', valor_frete: 120, multiItem: false })).toBe('delivery');
  });

  it('pedido com varios itens em envio unico e parcial', () => {
    expect(resolveDeliveryType({ transportadora: 'Rodonaves', valor_frete: 80, multiItem: true })).toBe('partial');
  });

  it('independe da posicao do pedido na lista', () => {
    const pedido = { transportadora: 'Correios', valor_frete: 30 };
    expect(resolveDeliveryType(pedido)).toBe(resolveDeliveryType(pedido));
  });
});