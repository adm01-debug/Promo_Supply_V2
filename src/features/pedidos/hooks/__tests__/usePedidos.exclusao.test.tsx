import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const h = vi.hoisted(() => {
  const chain: Record<string, unknown> = {};
  const estado = { arquivando: false };
  const resultado = { data: [] as { id: string }[] | null, error: null as { message: string } | null };
  return {
    chain,
    estado,
    resultado,
    toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
  };
});

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, organizationId: 'org-1' }),
}));
vi.mock('@/hooks/useRealtimeSubscription', () => ({ useRealtimeSubscription: vi.fn() }));
vi.mock('@/lib/feedbackToast', () => ({ toast: h.toast }));

vi.mock('@/integrations/supabase/client', () => {
  const chain = h.chain;
  const estado = h.estado;
  const resultado = h.resultado;
  chain['update'] = vi.fn(() => { estado.arquivando = true; return chain; });
  chain['delete'] = vi.fn();
  for (const metodo of ['eq', 'in', 'is', 'order', 'range', 'or', 'gte', 'lte', 'limit']) {
    chain[metodo] = vi.fn(() => chain);
  }
  chain['select'] = vi.fn(() => (estado.arquivando ? Promise.resolve(resultado) : chain));
  return {
    supabase: {
      from: vi.fn(() => { estado.arquivando = false; return chain; }),
      rpc: vi.fn(async () => ({ data: null, error: null })),
    },
  };
});

import { usePedidos } from '../usePedidos';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

// E181: arquivar substitui apagar. Pedido nao sai mais do banco por botao: o
// registro fica com arquivado_em e some da lista. O hook nem expoe exclusao.
describe('usePedidos - arquivar em vez de apagar (E181)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.resultado.error = null;
    h.resultado.data = [];
  });

  it('nao expoe mais exclusao de pedido', () => {
    const { result } = renderHook(() => usePedidos(), { wrapper });
    const exposto = result.current as unknown as Record<string, unknown>;
    expect(exposto.bulkDelete).toBeUndefined();
    expect(exposto.deletePedido).toBeUndefined();
  });

  it('bulkArquivar grava a data, so em quem ainda nao esta arquivado, e nunca apaga', async () => {
    h.resultado.data = [{ id: 'p1' }];
    const { result } = renderHook(() => usePedidos(), { wrapper });

    let ok = false;
    await act(async () => { ok = await result.current.bulkArquivar(['p1']); });

    expect(ok).toBe(true);
    expect(h.chain['update']).toHaveBeenCalledWith(expect.objectContaining({ arquivado_em: expect.any(String) }));
    expect(h.chain['is']).toHaveBeenCalledWith('arquivado_em', null);
    expect(h.chain['delete']).not.toHaveBeenCalled();
    expect(h.toast.success).toHaveBeenCalled();
  });

  it('bulkArquivar sem nenhuma linha arquivada falha e explica o motivo', async () => {
    h.resultado.data = [];
    const { result } = renderHook(() => usePedidos(), { wrapper });

    let ok = true;
    await act(async () => { ok = await result.current.bulkArquivar(['p1', 'p2']); });

    expect(ok).toBe(false);
    expect(h.chain['delete']).not.toHaveBeenCalled();
    expect(h.toast.success).not.toHaveBeenCalled();
    expect(h.toast.error).toHaveBeenCalled();
  });

  it('bulkArquivar parcial avisa quantos ficaram de fora e nao comemora', async () => {
    h.resultado.data = [{ id: 'p1' }];
    const { result } = renderHook(() => usePedidos(), { wrapper });

    let ok = true;
    await act(async () => { ok = await result.current.bulkArquivar(['p1', 'p2']); });

    expect(ok).toBe(false);
    expect(h.toast.success).not.toHaveBeenCalled();
    expect(h.toast.warning).toHaveBeenCalledWith(expect.stringContaining('1 de 2'));
  });
});
