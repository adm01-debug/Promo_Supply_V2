import { describe, it, expect } from 'vitest';
import { resolveSupplierThreshold, toSupplierSlaConfig } from '@/lib/supplierSlaRules';

describe('useSupplierSlaConfig', () => {
  it('usa o threshold global quando o fornecedor nao tem regra', () => {
    expect(resolveSupplierThreshold('f-1', undefined, 85)).toBe(85);
  });

  it('usa o threshold proprio do fornecedor quando configurado', () => {
    expect(resolveSupplierThreshold('f-1', { enabled: true, customThreshold: 92 }, 85)).toBe(92);
  });

  it('devolve null (sem alerta) quando os alertas do fornecedor estao desligados', () => {
    expect(resolveSupplierThreshold('f-1', { enabled: false, customThreshold: 92 }, 85)).toBeNull();
  });

  it('persiste as regras com a chave igual ao fornecedores.id real', () => {
    const config = toSupplierSlaConfig([
      { supplierId: '917c5b78-8851-4432-81e4-3bdf4c231737', supplierName: 'Gráfica Express', enabled: true },
      { supplierId: 'e7d75e42-17c3-4c86-a72b-352f9cc7587c', supplierName: 'XBZ Brindes', enabled: false },
    ]);

    expect(config['917c5b78-8851-4432-81e4-3bdf4c231737']).toEqual({
      enabled: true,
      customThreshold: undefined,
    });
    expect(config['e7d75e42-17c3-4c86-a72b-352f9cc7587c'].enabled).toBe(false);
  });
});