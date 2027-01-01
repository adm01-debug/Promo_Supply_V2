import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// E181: solicitacao nao e mais apagada por botao. Ela e o inicio do rastro de
// uma compra: apagada, o pedido emitido fica sem origem e a aprovacao sem
// registro. O hook nao expoe exclusao; arquivar tira da lista sem perder nada.

const estado = vi.hoisted(() => ({
  arquivados: [] as string[],
  apagados: [] as string[],
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'u@x.com' }, organizationId: 'org-1' })
}));
vi.mock('@/hooks/useApprovalWorkflow', () => ({ useApprovalWorkflow: () => ({ createWorkflow: vi.fn() }) }));
vi.mock('@/lib/feedbackToast', () => ({ toast: estado.toast }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('@/services/auditService', () => ({ auditHelpers: { logInsert: vi.fn(), logUpdate: vi.fn() } }));
vi.mock('@/hooks/useRealtimeSubscription', () => ({ useRealtimeSubscription: () => undefined }));

vi.mock('@/integrations/supabase/client', () => {
  const from = (tabela: string) => {
    let acao: 'select' | 'update' | 'delete' = 'select';
    const consulta: Record<string, unknown> = {};
    consulta.select = vi.fn(() => consulta);
    consulta.update = vi.fn(() => { acao = 'update'; return consulta; });
    consulta.delete = vi.fn(() => { acao = 'delete'; return consulta; });
    for (const m of ['eq', 'in', 'or', 'gte', 'lte', 'order', 'range', 'limit', 'ilike', 'is']) {
      consulta[m] = vi.fn(() => consulta);
    }
    consulta.then = (resolver: (v: unknown) => unknown) => {
      const ids = acao === 'select' ? [] : (tabela === 'solicitacoes' ? [{ id: 's1' }, { id: 's2' }] : []);
      if (acao === 'update') estado.arquivados.push(...ids.map((i) => i.id));
      if (acao === 'delete') estado.apagados.push(tabela);
      return Promise.resolve({ data: ids, error: null }).then(resolver);
    };
    return consulta;
  };
  return { supabase: { from: vi.fn(from), rpc: vi.fn(async () => ({ data: null, error: null })) } };
});

import { useSolicitacoes } from '../useSolicitacoes';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

describe('useSolicitacoes - arquivar em vez de apagar (E181)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    estado.arquivados = [];
    estado.apagados = [];
  });

  it('nao expoe mais exclusao de solicitacao', () => {
    const { result } = renderHook(() => useSolicitacoes(), { wrapper });
    const exposto = result.current as unknown as Record<string, unknown>;
    expect(exposto.deleteSolicitacao).toBeUndefined();
    expect(exposto.bulkDelete).toBeUndefined();
  });

  it('bulkArquivar grava arquivado_em e nunca apaga', async () => {
    const { result } = renderHook(() => useSolicitacoes(), { wrapper });
    let ok = false;
    await act(async () => { ok = await result.current.bulkArquivar(['s1', 's2']); });
    expect(ok).toBe(true);
    expect(estado.arquivados).toEqual(['s1', 's2']);
    expect(estado.apagados).toEqual([]);
    expect(estado.toast.success).toHaveBeenCalled();
  });
});
