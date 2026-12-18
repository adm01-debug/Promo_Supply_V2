import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const h = vi.hoisted(() => ({
  resposta: { data: [] as Record<string, unknown>[] | null, error: null as { message: string } | null },
  chamadas: [] as { tabela: string; filtros: [string, unknown][] }[],
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, organizationId: 'org-1' }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      const chamada = { tabela, filtros: [] as [string, unknown][] };
      h.chamadas.push(chamada);
      const c: Record<string, unknown> = {};
      c.select = () => c;
      c.eq = (col: string, v: unknown) => { chamada.filtros.push([col, v]); return c; };
      c.in = (col: string, v: unknown) => { chamada.filtros.push([col, v]); return c; };
      c.then = (ok: (v: unknown) => unknown, falha: (e: unknown) => unknown) =>
        Promise.resolve(h.resposta).then(ok, falha);
      return c;
    },
  },
}));

import { useCotacoesComPedido } from '../useCotacoesComPedido';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};

describe('useCotacoesComPedido', () => {
  beforeEach(() => {
    h.resposta = { data: [], error: null };
    h.chamadas = [];
  });

  it('agrupa os numeros dos pedidos por cotacao, filtrando por empresa e pelas cotacoes exibidas', async () => {
    h.resposta = {
      data: [
        { id: 'p1', numero: 'PED-1', cotacao_id: 'c1' },
        { id: 'p2', numero: null, cotacao_id: 'c1' },
        { id: 'p3', numero: 'PED-3', cotacao_id: null },
      ],
      error: null,
    };
    const ids = ['c2', 'c1'];
    const { result } = renderHook(() => useCotacoesComPedido(ids), { wrapper });

    expect(result.current.verificando).toBe(true);
    await waitFor(() => expect(result.current.verificando).toBe(false));

    expect(result.current.pedidosPorCotacao).toEqual({ c1: ['PED-1', 'p2'] });
    expect(result.current.erroVerificacao).toBeNull();
    expect(h.chamadas[0]).toEqual({
      tabela: 'pedidos',
      filtros: [['organization_id', 'org-1'], ['cotacao_id', ['c1', 'c2']]],
    });
  });

  it('nao consulta sem cotacoes', () => {
    const { result } = renderHook(() => useCotacoesComPedido([]), { wrapper });
    expect(result.current.verificando).toBe(false);
    expect(h.chamadas).toHaveLength(0);
  });

  it('expoe erro quando a consulta falha', async () => {
    h.resposta = { data: null, error: { message: 'boom' } };
    const { result } = renderHook(() => useCotacoesComPedido(['c1']), { wrapper });
    await waitFor(() => expect(result.current.erroVerificacao).toContain('recarregue'));
  });
});
