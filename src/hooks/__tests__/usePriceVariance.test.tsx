/**
 * L05 (anexo-L05-L06-02): o card de variacao de preco do dashboard executivo
 * mostrava SKUs e percentuais fixos. Agora sai das cotacoes reais.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));
const mockHook = vi.hoisted(() => ({ value: { data: [] as unknown[], isLoading: false } }));
vi.mock('@/hooks/usePriceVariance', async () => {
  const real = await vi.importActual<typeof import('@/hooks/usePriceVariance')>('@/hooks/usePriceVariance');
  return { ...real, usePriceVariance: () => mockHook.value };
});

import { calcularVariacao } from '@/hooks/usePriceVariance';
import { PriceVarianceAnalysis } from '@/components/compras/executive/PriceVarianceAnalysis';

describe('calcularVariacao', () => {
  it('ignora produto com uma unica cotacao e calcula min, max e variacao', () => {
    const linhas = [
      { valor_unitario: 10, solicitacao: { produto: { nome: 'Caneta' } } },
      { valor_unitario: 15, solicitacao: { produto: { nome: 'Caneta' } } },
      { valor_unitario: 99, solicitacao: { produto: { nome: 'So um' } } },
    ];

    const resultado = calcularVariacao(linhas);

    expect(resultado).toHaveLength(1);
    expect(resultado[0]).toMatchObject({ item: 'Caneta', minPrice: 10, maxPrice: 15, variance: 50, quotes: 2 });
    expect(resultado[0].avgPrice).toBeCloseTo(12.5);
  });

  it('descarta preco nulo, zero e cotacao sem produto', () => {
    const linhas = [
      { valor_unitario: null, solicitacao: { produto: { nome: 'X' } } },
      { valor_unitario: 0, solicitacao: { produto: { nome: 'X' } } },
      { valor_unitario: 5, solicitacao: null },
      { valor_unitario: '20', solicitacao: { produto: { nome: 'Y' } } },
      { valor_unitario: '30', solicitacao: { produto: { nome: 'Y' } } },
    ];

    const resultado = calcularVariacao(linhas as never);

    expect(resultado.map((r) => r.item)).toEqual(['Y']);
    expect(resultado[0].variance).toBe(50);
  });
});

describe('PriceVarianceAnalysis', () => {
  beforeEach(() => { mockHook.value = { data: [], isLoading: false }; });

  it('explica quando ainda nao ha concorrencia em vez de inventar SKU', () => {
    render(<PriceVarianceAnalysis />);
    expect(screen.getByTestId('price-variance-vazio')).toBeTruthy();
    expect(document.body.textContent).not.toContain('Cadeira Ergon');
  });
});
