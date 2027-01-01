import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// E181: pagamento e trilha nao se apagam. O hook nao expoe mais nenhuma
// funcao de exclusao e nao chama .delete() em payment_history/pagamentos.

const estado = vi.hoisted(() => ({
  deletes: [] as string[],
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'u@x.com' }, organizationId: 'org-1' }),
}));
vi.mock('@/hooks/useRealtimeSubscription', () => ({ useRealtimeSubscription: () => undefined }));
vi.mock('@/lib/feedbackToast', () => ({ toast: estado.toast }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('@/services/auditService', () => ({ auditHelpers: { logInsert: vi.fn(), logUpdate: vi.fn() } }));
vi.mock('@/lib/supabaseQuery', () => ({ escapeIlike: (v: string) => v }));

vi.mock('@/integrations/supabase/client', () => {
  const cadeia = (resultado: unknown) => {
    const p = Promise.resolve(resultado) as unknown as Record<string, unknown>;
    for (const m of ['select', 'eq', 'in', 'or', 'gte', 'lte', 'order', 'range', 'limit', 'ilike']) {
      p[m] = () => p;
    }
    return p;
  };
  return {
    supabase: {
      from: (tabela: string) => ({
        select: () => cadeia({ data: [], error: null, count: 0 }),
        update: () => cadeia({ data: [], error: null }),
        delete: () => {
          estado.deletes.push(tabela);
          return cadeia({ data: [], error: null });
        },
      }),
    },
  };
});

import { usePagamentos } from '@/hooks/usePagamentos';

const montar = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  return renderHook(() => usePagamentos(), { wrapper });
};

describe('usePagamentos (E181: sem exclusao)', () => {
  beforeEach(() => {
    estado.deletes.length = 0;
    vi.clearAllMocks();
  });

  it('nao expoe deletePagamento nem bulkDelete', () => {
    const { result } = montar();
    const api = result.current as unknown as Record<string, unknown>;
    expect(api.deletePagamento).toBeUndefined();
    expect(api.bulkDelete).toBeUndefined();
  });

  it('nao chama .delete() em nenhuma tabela ao montar', async () => {
    montar();
    await new Promise((r) => setTimeout(r, 20));
    expect(estado.deletes).toEqual([]);
  });
});
