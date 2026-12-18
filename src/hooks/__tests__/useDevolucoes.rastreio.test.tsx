import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { useDevolucoes } from '../useDevolucoes';

// Achado: devolucao ia ao fornecedor sem NF de devolucao nem rastreio -- nf_devolucao,
// codigo_rastreamento e transportadora nunca eram gravados. Estes testes provam o caminho
// de gravacao (`atualizarRastreio`): payload normalizado, RLS silenciosa, erro e cache.

const toastError = vi.fn();
const toastSuccess = vi.fn();

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, organizationId: 'org1', tenantId: 'org1' }),
}));
vi.mock('@/lib/feedbackToast', () => ({
  toast: {
    error: (...a: unknown[]) => toastError(...a),
    success: (...a: unknown[]) => toastSuccess(...a),
    warning: vi.fn(),
  },
}));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('@/hooks/useRealtimeSubscription', () => ({ useRealtimeSubscription: () => undefined }));

const updates: Array<{ payload: Record<string, unknown>; id: string }> = [];
let linhasGravadas: Array<{ id: string }> = [{ id: 'd1' }];
let erroUpdate: { message: string } | null = null;

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      if (tabela !== 'devolucoes') return { select: () => ({ in: () => Promise.resolve({ data: [], error: null }) }) };
      return {
        select: () => ({ eq: () => ({ order: () => Promise.resolve({ data: [], error: null }) }) }),
        update: (payload: Record<string, unknown>) => ({
          eq: (_col: string, id: string) => {
            updates.push({ payload, id });
            return { select: () => Promise.resolve({ data: linhasGravadas, error: erroUpdate }) };
          },
        }),
      };
    },
  },
}));

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

const entrada = { nf_devolucao: ' 9876 ', transportadora: 'Jadlog', codigo_rastreamento: 'ab 12345 br' };

describe('useDevolucoes · atualizarRastreio', () => {
  beforeEach(() => {
    toastError.mockClear();
    toastSuccess.mockClear();
    updates.length = 0;
    linhasGravadas = [{ id: 'd1' }];
    erroUpdate = null;
    queryClient.clear();
  });

  it('grava NF, transportadora e rastreio normalizados e invalida o cache de devolucoes', async () => {
    const invalidar = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useDevolucoes(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let ok = false;
    await act(async () => { ok = await result.current.atualizarRastreio('d1', entrada); });

    expect(ok).toBe(true);
    expect(updates).toEqual([{ id: 'd1', payload: { nf_devolucao: '9876', transportadora: 'Jadlog', codigo_rastreamento: 'AB12345BR' } }]);
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ['devolucoes'] });
    expect(toastSuccess).toHaveBeenCalled();
  });

  it('campo apagado na tela grava null', async () => {
    const { result } = renderHook(() => useDevolucoes(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => { await result.current.atualizarRastreio('d1', { nf_devolucao: '', transportadora: '', codigo_rastreamento: '' }); });
    expect(updates[0].payload).toEqual({ nf_devolucao: null, transportadora: null, codigo_rastreamento: null });
  });

  it('dado invalido nao chega ao banco', async () => {
    const { result } = renderHook(() => useDevolucoes(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    let ok = true;
    await act(async () => { ok = await result.current.atualizarRastreio('d1', { ...entrada, codigo_rastreamento: '#' }); });
    expect(ok).toBe(false);
    expect(updates).toHaveLength(0);
    expect(toastError).toHaveBeenCalled();
  });

  it('UPDATE barrado por RLS (0 linhas, sem erro) nao anuncia sucesso', async () => {
    linhasGravadas = [];
    const { result } = renderHook(() => useDevolucoes(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    let ok = true;
    await act(async () => { ok = await result.current.atualizarRastreio('d1', entrada); });
    expect(ok).toBe(false);
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith(expect.stringContaining('Nada foi gravado'));
  });

  it('erro do banco mostra a mensagem e devolve false', async () => {
    erroUpdate = { message: 'falha de rede' };
    const { result } = renderHook(() => useDevolucoes(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    let ok = true;
    await act(async () => { ok = await result.current.atualizarRastreio('d1', entrada); });
    expect(ok).toBe(false);
    expect(toastError).toHaveBeenCalledWith(expect.stringContaining('falha de rede'));
  });
});
