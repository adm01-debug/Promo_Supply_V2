import { describe, expect, it, vi } from 'vitest';

// O componente importa o client do Supabase (exige env no import); aqui so a
// agregacao pura e exercitada.
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));

import { historicoDoFornecedor } from '../SupplierEcosystemSection';

describe('historicoDoFornecedor', () => {
  const anteriores = [
    { fornecedor_id: 'f1', valor_unitario: 10 },
    { fornecedor_id: 'f1', valor_unitario: 20 },
    { fornecedor_id: 'f2', valor_unitario: 99 },
  ];

  it('conta e tira media so das cotacoes do fornecedor pedido', () => {
    const h = historicoDoFornecedor(anteriores, 'f1', 15);
    expect(h.cotacoesAnteriores).toBe(2);
    expect(h.precoMedio).toBe(15);
    expect(h.variacao).toBe(0);
  });

  it('acusa preco acima da media historica', () => {
    const h = historicoDoFornecedor(anteriores, 'f1', 30);
    expect(h.variacao).toBe(100);
  });

  it('acusa preco abaixo da media historica', () => {
    const h = historicoDoFornecedor(anteriores, 'f1', 7.5);
    expect(h.variacao).toBe(-50);
  });

  it('fornecedor sem historico nao inventa media nem variacao', () => {
    const h = historicoDoFornecedor(anteriores, 'f9', 50);
    expect(h.cotacoesAnteriores).toBe(0);
    expect(h.precoMedio).toBeNull();
    expect(h.variacao).toBeNull();
  });

  it('sem fornecedor_id devolve vazio em vez de somar tudo', () => {
    const h = historicoDoFornecedor(anteriores, null, 50);
    expect(h.cotacoesAnteriores).toBe(0);
    expect(h.precoMedio).toBeNull();
  });

  it('preco nulo ou zero no historico nao entra na media, mas a cotacao e contada', () => {
    const h = historicoDoFornecedor(
      [
        { fornecedor_id: 'f1', valor_unitario: null },
        { fornecedor_id: 'f1', valor_unitario: 0 },
        { fornecedor_id: 'f1', valor_unitario: '40.00' },
      ],
      'f1',
      20,
    );
    expect(h.cotacoesAnteriores).toBe(3);
    expect(h.precoMedio).toBe(40);
    expect(h.variacao).toBe(-50);
  });

  it('sem preco atual nao calcula variacao', () => {
    const h = historicoDoFornecedor(anteriores, 'f1', null);
    expect(h.precoMedio).toBe(15);
    expect(h.variacao).toBeNull();
  });
});
