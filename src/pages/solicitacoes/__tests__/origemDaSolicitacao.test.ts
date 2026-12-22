import { describe, it, expect } from 'vitest';
import {
  ORIGEM_MANUAL,
  referenciasDaOrigem,
  rotuloCurtoDaOrigem,
  rotuloDaOrigem,
  veioDeFora,
} from '../origemDaSolicitacao';

describe('origem da solicitacao', () => {
  it('traduz os dois valores que a receive-os-sync grava', () => {
    expect(rotuloDaOrigem('promo_design')).toBe('Promo Design · O.S. fechada');
    expect(rotuloDaOrigem('promo_champions')).toBe('Promo Champions · pedido aprovado');
    expect(rotuloCurtoDaOrigem('promo_design')).toBe('Promo Design');
    expect(rotuloCurtoDaOrigem('promo_champions')).toBe('Promo Champions');
  });

  it('origem nula e solicitacao digitada aqui', () => {
    expect(rotuloDaOrigem(null)).toBe(ORIGEM_MANUAL);
    expect(rotuloDaOrigem(undefined)).toBe('Manual');
    expect(rotuloCurtoDaOrigem('   ')).toBe('Manual');
  });

  it('origem nova que a tela ainda nao conhece aparece crua, nao some', () => {
    expect(rotuloDaOrigem('promo_zapp')).toBe('promo_zapp');
    expect(rotuloCurtoDaOrigem('promo_zapp')).toBe('promo_zapp');
  });

  it('diz se a demanda veio de fora', () => {
    expect(veioDeFora('promo_champions')).toBe(true);
    expect(veioDeFora(null)).toBe(false);
    expect(veioDeFora('')).toBe(false);
  });

  it('lista SKU primeiro e depois os ids de rastreio', () => {
    expect(
      referenciasDaOrigem({
        produto_sku: 'GIFT-123',
        champions_pedido_id: 'ped-9',
        champions_item_id: 'item-7',
        external_ref: 'item-7',
      }),
    ).toEqual([
      { chave: 'produto_sku', rotulo: 'SKU no Promo Gifts', valor: 'GIFT-123' },
      { chave: 'champions_pedido_id', rotulo: 'Pedido no Champions', valor: 'ped-9' },
      { chave: 'champions_item_id', rotulo: 'Item no Champions', valor: 'item-7' },
    ]);
  });

  it('external_ref so aparece quando difere do item do Champions', () => {
    const refs = referenciasDaOrigem({ champions_item_id: 'item-7', external_ref: 'os-55' });
    expect(refs.map((r) => r.chave)).toEqual(['champions_item_id', 'external_ref']);
    expect(refs[1].valor).toBe('os-55');
  });

  it('origem do Promo Design traz so a referencia da O.S.', () => {
    expect(referenciasDaOrigem({ external_ref: 'os-55', produto_sku: null })).toEqual([
      { chave: 'external_ref', rotulo: 'Referência na origem', valor: 'os-55' },
    ]);
  });

  it('nada preenchido nao gera lista', () => {
    expect(referenciasDaOrigem({})).toEqual([]);
    expect(referenciasDaOrigem({ produto_sku: '   ', external_ref: null })).toEqual([]);
    expect(referenciasDaOrigem(null)).toEqual([]);
  });

  it('espaco em volta do valor nao vai para a tela', () => {
    expect(referenciasDaOrigem({ produto_sku: '  GIFT-9  ' })[0].valor).toBe('GIFT-9');
  });
});
