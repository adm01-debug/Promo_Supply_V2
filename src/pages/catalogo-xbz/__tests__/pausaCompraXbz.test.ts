import { describe, expect, it } from 'vitest';
import { COMPRA_XBZ_PAUSADA } from '../pausaCompraXbz';
import { mapearProdutoPim } from '../xbzCatalogoPim';

describe('compra da XBZ pausada', () => {
  it('nenhum item vai ao carrinho e o motivo é o da pausa', () => {
    const produto = mapearProdutoPim({ name: 'Caneta', supplier_external_id: '23059' });
    expect(COMPRA_XBZ_PAUSADA).toMatch(/cor errada/);
    expect(produto.podeComprar).toBe(false);
    expect(produto.semCompraPor).toBe(COMPRA_XBZ_PAUSADA);
  });
});
