import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RateLimitDashboard } from '../RateLimitDashboard';

const logs = vi.hoisted(() => ({ value: [] as unknown[], error: null as unknown, loading: false }));
const hookSpy = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/useSecurityLogs', () => ({
  useSecurityLogs: (opts: unknown) => {
    hookSpy(opts);
    return { rateLimitLogs: logs.value, rateLimitError: logs.error, isLoading: logs.loading };
  },
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { channel: vi.fn(() => { throw new Error('realtime nao deve ser usado'); }), removeChannel: vi.fn() },
}));
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  AreaChart: () => null, Area: () => null, XAxis: () => null, YAxis: () => null, CartesianGrid: () => null, Tooltip: () => null,
}));

const renderar = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RateLimitDashboard />
    </QueryClientProvider>,
  );

const log = (over: Record<string, unknown>) => ({
  id: 'a', ip_address: '10.0.0.1', endpoint: '/api/x', request_count: 5, window_start: '2026-12-07T10:00:00Z',
  blocked: false, user_id: null, user_agent: null, created_at: '2026-12-07T10:00:00Z', ...over,
});

describe('RateLimitDashboard (polling, sem realtime)', () => {
  beforeEach(() => { logs.value = []; logs.error = null; logs.loading = false; hookSpy.mockClear(); });

  it('pede polling ao hook e nao abre canal realtime', () => {
    renderar();
    expect(hookSpy).toHaveBeenCalledWith({ rateLimitPollMs: 15_000 });
    expect(screen.getByText('Nenhum dado de rate limit disponível')).toBeTruthy();
  });

  it('lista os bloqueios recentes vindos do polling', () => {
    logs.value = [log({ id: 'b', ip_address: '9.9.9.9', blocked: true }), log({ id: 'c' })];
    renderar();
    expect(screen.getByText('Bloqueios Recentes')).toBeTruthy();
    expect(screen.getAllByText('9.9.9.9').length).toBeGreaterThan(0);
  });

  it('nao mostra bloqueios recentes quando nada foi bloqueado', () => {
    logs.value = [log({})];
    renderar();
    expect(screen.queryByText('Bloqueios Recentes')).toBeNull();
  });

  it('mostra estado de erro', () => {
    logs.error = new Error('falha');
    renderar();
    expect(screen.getByRole('alert').textContent).toContain('Não foi possível carregar');
  });
});
