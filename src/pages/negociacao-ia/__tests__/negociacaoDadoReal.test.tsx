import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const analises = [
  { id: '1', economia_estimada: 1000, analise_texto: 'ok', sugestoes: [], created_at: '2026-12-01T00:00:00Z' },
  { id: '2', economia_estimada: 2500, analise_texto: 'ok', sugestoes: [], created_at: '2026-12-02T00:00:00Z' },
];

vi.mock('@/integrations/supabase/client', () => {
  const from = (tabela: string) => {
    const q: any = {
      select: () => q,
      order: () => q,
      limit: () => q,
      eq: () => q,
      then: (res: any) => res({ data: tabela === 'negotiation_analyses' ? analises : [], error: null }),
    };
    return q;
  };
  return {
    supabase: {
      from,
      auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) },
      functions: { invoke: vi.fn() },
    },
  };
});

vi.mock('@/features/auth', () => ({ useAuth: () => ({ user: { id: 'u1' }, profile: null, session: null, loading: false }) }));
vi.mock('@/features/cotacoes', () => ({ useCotacoes: () => ({ cotacoes: [], selectCotacao: vi.fn() }) }));

import NegociacaoIA from '@/pages/negociacao-ia/NegociacaoIA';

const renderPage = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <NegociacaoIA />
      </QueryClientProvider>
    </MemoryRouter>,
  );
};

describe('NegociacaoIA - indicadores', () => {
  it('nao exibe economia nem cambio inventados', async () => {
    renderPage();
    await screen.findByText(/Economia estimada/i);

    expect(screen.queryByText(/245\.2k/)).toBeNull();
    expect(screen.queryByText(/R\$ 5,24/)).toBeNull();
    expect(screen.queryByText(/1\.5%/)).toBeNull();
    // a economia exibida e a soma das analises reais (3.500), nao um numero fixo
    expect((await screen.findAllByText(/3\.500/)).length).toBeGreaterThan(0);
  });

  it('nao tem botao "Saber mais" sem destino no card de otimizacao', async () => {
    renderPage();
    await screen.findByText(/Otimização Avançada/i);

    expect(screen.queryByRole('button', { name: /Saber mais/i })).toBeNull();
    expect(screen.queryByRole('link', { name: /Saber mais/i })).toBeNull();
  });
  it("nao inventa confianca nem tipo quando a IA nao devolve os campos", async () => {
    const { supabase } = await import('@/integrations/supabase/client');
    (supabase.functions.invoke as unknown as { mockResolvedValue: (v: unknown) => void }).mockResolvedValue({
      data: {
        resumo: 'ok',
        analise_detalhada: 'ok',
        oportunidade_score: 50,
        modelo_ia: 'deepseek-flash',
        sugestoes: [{ fornecedor: 'ACME', estrategia: 'Reduzir escopo', argumentos: ['a'] }],
      },
      error: null,
    });

    renderPage();
    await screen.findByText(/Otimiza\u00e7\u00e3o Avan\u00e7ada/i);

    // 85% e "Tático" eram literais: apareciam como se fossem leitura da IA.
    expect(screen.queryByText(/85% confian\u00e7a/i)).toBeNull();
    expect(screen.queryByText(/T\u00e1tico/)).toBeNull();
    expect((await screen.findAllByText(/Confian\u00e7a n\u00e3o informada/i)).length).toBeGreaterThan(0);
  });
});
