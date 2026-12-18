import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// `estoque_movimentacoes` so recebia INSERT (useEstoque.ts e useDevolucoes.ts:326):
// ~70 lancamentos em producao e nenhum `.select()` em src/ nem em
// supabase/functions/. Estes testes provam que o extrato le a tabela filtrando
// pela linha de estoque, do mais recente para o mais antigo, e que sem item
// selecionado nenhuma consulta sai.

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, organizationId: 'org1', tenantId: 'org1' }),
}));
vi.mock('@/lib/feedbackToast', () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

const chamadas: Array<Record<string, unknown>> = [];
const linhas = [
  { id: 'm2', estoque_id: 'e1', tipo: 'saida', quantidade: 2, motivo: 'Uso interno', referencia_tipo: null, referencia_id: null, usuario_id: 'u1', data_movimentacao: '2026-12-02T10:00:00Z' },
  { id: 'm1', estoque_id: 'e1', tipo: 'entrada', quantidade: 5, motivo: null, referencia_tipo: 'devolucao', referencia_id: 'd1', usuario_id: null, data_movimentacao: null },
];

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      const registro: Record<string, unknown> = { tabela };
      chamadas.push(registro);
      const builder = {
        select: (cols: string) => { registro.cols = cols; return builder; },
        eq: (col: string, val: unknown) => { registro.eq = [col, val]; return builder; },
        order: (col: string, opts: unknown) => { registro.order = [col, opts]; return builder; },
        limit: (n: number) => { registro.limit = n; return Promise.resolve({ data: linhas, error: null }); },
      };
      return builder;
    },
  },
}));

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
};

describe('useMovimentacoesEstoque', () => {
  beforeEach(() => { chamadas.length = 0; });

  it('le a tabela filtrando pelo estoque_id, do mais recente para o mais antigo', async () => {
    const { useMovimentacoesEstoque } = await import('../useEstoque');
    const { result } = renderHook(() => useMovimentacoesEstoque('e1'), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toHaveLength(2);
    const c = chamadas.find((x) => x.tabela === 'estoque_movimentacoes');
    expect(c).toBeDefined();
    expect(c?.eq).toEqual(['estoque_id', 'e1']);
    expect(c?.order).toEqual(['data_movimentacao', { ascending: false }]);
    expect(c?.limit).toBe(100);
    expect(String(c?.cols)).toContain('motivo');
    expect(String(c?.cols)).toContain('referencia_tipo');
  });

  it('sem item selecionado nao consulta o banco e devolve lista vazia', async () => {
    const { useMovimentacoesEstoque } = await import('../useEstoque');
    const { result } = renderHook(() => useMovimentacoesEstoque(null), { wrapper });

    await waitFor(() => expect(result.current.fetchStatus).toBe('idle'));
    expect(chamadas).toHaveLength(0);
    expect(result.current.data ?? []).toEqual([]);
  });

  it('aceita data_movimentacao e usuario_id nulos, como o banco permite', async () => {
    const { useMovimentacoesEstoque } = await import('../useEstoque');
    const { result } = renderHook(() => useMovimentacoesEstoque('e1'), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const antiga = result.current.data?.find((m) => m.id === 'm1');
    expect(antiga?.data_movimentacao).toBeNull();
    expect(antiga?.usuario_id).toBeNull();
  });
});
