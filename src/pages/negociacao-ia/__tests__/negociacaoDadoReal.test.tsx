import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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

vi.mock('@tanstack/react-query', async (importOriginal) => {
  const real = await importOriginal<typeof import('@tanstack/react-query')>();
  const solicitacao = { id: 's1', titulo: 'Solicitacao', quantidade: 10 };
  const analiseGerada = {
    resumo: 'ok',
    analise_detalhada: 'ok',
    oportunidade_score: 50,
    modelo_ia: 'deepseek-flash',
    // sem confianca_negociacao e sem tipo_negociacao: a IA nao devolveu
    sugestoes: [{ fornecedor: 'ACME', estrategia: 'Reduzir escopo', argumentos: ['a'] }],
  };
  return {
    ...real,
    useQuery: (opcoes: { queryKey: readonly unknown[]; enabled?: boolean }) => {
      const chave = String(opcoes.queryKey[0]);
      const consulta = real.useQuery({ ...opcoes, enabled: chave === 'cotacoes-for-negotiation' ? false : (opcoes.enabled ?? true) });
      if (chave === 'solicitacoes-for-negotiation') return { ...consulta, data: [solicitacao] };
      if (chave === 'cotacoes-for-negotiation') {
        return { ...consulta, data: [{ id: 'c1', solicitacao_id: 's1', valor_total: 900, prazo_entrega: 5, fornecedor: { razao_social: 'Alfa', nome_fantasia: 'Alfa', avaliacao: null } }] };
      }
      return consulta;
    },
    useMutation: (opcoes: Record<string, unknown>) => {
      const real_ = real.useMutation(opcoes as never) as Record<string, unknown>;
      if (typeof opcoes.mutationFn !== 'function') return real_;
      // analyzeMutation: dispara o onSuccess real com a analise pronta (sem rede).
      return {
        ...real_,
        isPending: false,
        mutate: () => {
          (opcoes.onSuccess as ((d: unknown) => void) | undefined)?.(analiseGerada);
        },
        mutateAsync: async () => {
          (opcoes.onSuccess as ((d: unknown) => void) | undefined)?.(analiseGerada);
          return analiseGerada;
        },
      };
    },
  };
});

// O Radix Select nao monta no jsdom (SelectContentImpl quebra). Este mock
// mantem o contrato usado pela tela: value, onValueChange, trigger e itens.
vi.mock('@/components/ui/select', () => ({
  Select: ({ value, onValueChange, children }: { value: string; onValueChange: (v: string) => void; children: React.ReactNode }) => (
    <select data-testid="select-solicitacao" value={value} onChange={(e) => onValueChange(e.target.value)}>
      <option value="">Selecione uma solicitacao...</option>
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectItem: ({ value, children }: { value: string; children: React.ReactNode }) => (
    <option value={value}>{typeof children === 'string' ? children : 'Solicitacao'}</option>
  ),
}));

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
    // O mock de useMutation entrega esta analise direto ao onSuccess da tela.
    renderPage();
    // Seleciona a solicitacao: sem ela os controles e o botao ficam desabilitados.
    await screen.findByText(/Otimiza.*Avan/i);
    fireEvent.change(screen.getByTestId('select-solicitacao'), { target: { value: 's1' } });

    const b = await screen.findByRole('button', { name: /Gerar Estrat/i });
    await waitFor(() => expect((b as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(b);

    // 85% e "T\u00e1tico" eram literais: apareciam como se fossem leitura da IA.
    expect(await screen.findByText(/sem confian/i)).toBeTruthy();
    expect(screen.queryByText(/85% confian/i)).toBeNull();
    expect(screen.queryByText(/T\u00e1tico/)).toBeNull();
    expect(screen.getAllByText(/Reduzir escopo/).length).toBeGreaterThan(0);
  });
});
