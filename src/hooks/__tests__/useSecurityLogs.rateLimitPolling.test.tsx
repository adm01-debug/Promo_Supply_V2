import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';

const chain: Record<string, unknown> = {};
['select', 'eq', 'order', 'limit'].forEach((m) => { chain[m] = vi.fn(() => chain); });
chain.then = (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
  Promise.resolve({ data: [], error: null }).then(resolve, reject);

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { signOut: vi.fn() }, from: vi.fn(() => chain) },
}));
vi.mock('@/features/auth', () => ({ useAuth: () => ({ user: { id: 'u1' }, isAdmin: true }) }));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn(), setTenantId: vi.fn() } }));

import { useSecurityLogs } from '../useSecurityLogs';

const montar = (opts?: { rateLimitPollMs?: number }) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = renderHook(() => useSecurityLogs(opts), { wrapper });
  return { client, hook };
};

describe('useSecurityLogs: polling de rate_limit_logs', () => {
  it('sem opcao, nao faz polling', async () => {
    const { client, hook } = montar();
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    const obs = client.getQueryCache().find({ queryKey: ['rate-limit-logs'] })!.observers[0].options;
    expect(obs.refetchInterval).toBeUndefined();
  });

  it('com rateLimitPollMs, atualiza no intervalo e pausa em aba oculta', async () => {
    const { client, hook } = montar({ rateLimitPollMs: 15_000 });
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    const obs = client.getQueryCache().find({ queryKey: ['rate-limit-logs'] })!.observers[0].options;
    expect(obs.refetchInterval).toBe(15_000);
    expect(obs.refetchIntervalInBackground).toBe(false);
  });
});
