import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useCriticalAlertsBadge } from '../useCriticalAlertsBadge';

/**
 * O sininho da barra lateral contava so CRITICAL/EMERGENCY. Em 06/12/2026 a
 * producao tinha 487 alertas HIGH (2 abertos) e 4 CRITICAL, todos resolvidos
 * desde 12/11: o aviso ficava apagado com a integracao XBZ parada.
 */

const chamadas = { severidades: [] as string[][], filtrosOu: [] as string[], filtroRealtime: null as unknown };
let tenant: string | null = null;
let contagem = 0;
let handler: ((payload: { new: Record<string, unknown> }) => void) | null = null;

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => {
      const chain: Record<string, unknown> = {};
      for (const m of ['select', 'is', 'gt', 'eq']) chain[m] = () => chain;
      chain.or = (filtro: string) => {
        chamadas.filtrosOu.push(filtro);
        return chain;
      };
      chain.in = (_coluna: string, valores: string[]) => {
        chamadas.severidades.push(valores);
        return chain;
      };
      (chain as { then: unknown }).then = (resolve: (v: { count: number }) => unknown) =>
        Promise.resolve({ count: contagem }).then(resolve);
      return chain;
    },
    removeChannel: vi.fn(),
  },
}));

vi.mock('@/lib/realtime', () => ({
  abrirCanalPostgres: () => {
    const canal: Record<string, unknown> = {};
    canal.on = (_evento: string, filtro: { filter?: unknown }, cb: typeof handler) => {
      chamadas.filtroRealtime = filtro.filter;
      handler = cb;
      return canal;
    };
    canal.subscribe = () => canal;
    return canal;
  },
}));

vi.mock('@/features/auth/hooks/useAuthContext', () => ({
  useAuth: () => ({ tenantId: tenant }),
}));

describe('useCriticalAlertsBadge', () => {
  beforeEach(() => {
    chamadas.severidades = [];
    chamadas.filtrosOu = [];
    chamadas.filtroRealtime = null;
    tenant = null;
    contagem = 0;
    handler = null;
    localStorage.clear();
  });

  it('consulta as tres severidades que exigem acao, HIGH incluida', async () => {
    contagem = 2;
    const { result } = renderHook(() => useCriticalAlertsBadge());
    await waitFor(() => expect(result.current.count).toBe(2));
    expect(chamadas.severidades[0]).toEqual(['EMERGENCY', 'CRITICAL', 'HIGH']);
  });

  it('alerta HIGH que chega pelo Realtime incrementa o sininho', async () => {
    const { result } = renderHook(() => useCriticalAlertsBadge());
    await waitFor(() => expect(handler).not.toBeNull());
    act(() => { handler?.({ new: { severity: 'HIGH', tenant_id: null } }); });
    await waitFor(() => expect(result.current.count).toBe(1));
  });

  it('com empresa definida, o alerta global dos scanners tambem conta', async () => {
    tenant = 't1';
    renderHook(() => useCriticalAlertsBadge());
    await waitFor(() => expect(handler).not.toBeNull());
    expect(chamadas.filtrosOu[0]).toBe('tenant_id.eq.t1,tenant_id.is.null');
    // um filtro por empresa no servidor descartaria os globais antes de chegarem
    expect(chamadas.filtroRealtime).toBeUndefined();
  });

  it('alerta de outra empresa nao incrementa', async () => {
    tenant = 't1';
    const { result } = renderHook(() => useCriticalAlertsBadge());
    await waitFor(() => expect(handler).not.toBeNull());
    act(() => { handler?.({ new: { severity: 'HIGH', tenant_id: 'outra' } }); });
    act(() => { handler?.({ new: { severity: 'HIGH', tenant_id: null } }); });
    await waitFor(() => expect(result.current.count).toBe(1));
  });

  it('alerta INFO nao incrementa', async () => {
    const { result } = renderHook(() => useCriticalAlertsBadge());
    await waitFor(() => expect(handler).not.toBeNull());
    act(() => { handler?.({ new: { severity: 'INFO', tenant_id: null } }); });
    await waitFor(() => expect(result.current.count).toBe(0));
  });

  it('marcar como visto zera a contagem', async () => {
    contagem = 5;
    const { result } = renderHook(() => useCriticalAlertsBadge());
    await waitFor(() => expect(result.current.count).toBe(5));
    act(() => { result.current.markAsSeen(); });
    expect(result.current.count).toBe(0);
  });
});
