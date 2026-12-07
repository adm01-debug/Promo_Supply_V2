import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useWorkflowDLQ } from '@/hooks/useWorkflowDLQ';

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, val: string) => { store[key] = val; },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { store = {}; },
  };
})();
Object.defineProperty(globalThis, 'localStorage', { value: localStorageMock });

vi.mock('@/lib/logger', () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

// Auditoria 05/12: a fila passou a viver em `workflow_dlq`. Estes testes cobrem
// o comportamento do hook (fila, retry, backoff); o banco fica fora do caminho.
vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, organizationId: 'org-1', tenantId: 't-1' }),
}));

vi.mock('@/integrations/supabase/client', () => {
  const encadeavel = () => {
    const p = Promise.resolve({ data: [], error: null });
    const base = { then: p.then.bind(p), catch: p.catch.bind(p), finally: p.finally.bind(p) };
    Object.assign(base, {
      select: () => base, insert: () => base, update: () => base,
      eq: () => base, in: () => base, order: () => base, maybeSingle: () => p,
    });
    return base;
  };
  return { supabase: { from: () => encadeavel() } };
});

// O hook le a fila do banco no mount; esperar o primeiro carregamento assentar
// mantem todo update de estado dentro do act.
const montar = async () => {
  let r!: ReturnType<typeof renderHook<ReturnType<typeof useWorkflowDLQ>, unknown>>;
  await act(async () => {
    r = renderHook(() => useWorkflowDLQ());
    // Deixa o carregamento do banco resolver dentro do act.
    await Promise.resolve();
  });
  return r;
};

describe('useWorkflowDLQ', () => {
  beforeEach(() => {
    localStorageMock.clear();
    vi.clearAllMocks();
  });

  it('starts with empty queue', async () => {
    const { result } = await montar();
    expect(result.current.dlqEntries).toHaveLength(0);
  });

  it('pushToDLQ adds entry and persists to localStorage', async () => {
    const { result } = await montar();

    act(() => {
      result.current.pushToDLQ('approve_step', { stepId: 'abc', userId: 'u1' }, 'network error');
    });

    expect(result.current.dlqEntries).toHaveLength(1);
    const entry = result.current.dlqEntries[0];
    expect(entry.type).toBe('approve_step');
    expect(entry.payload.stepId).toBe('abc');
    expect(entry.lastError).toBe('network error');
    expect(entry.retryCount).toBe(0);

    // Verify persistence
    const stored = JSON.parse(localStorageMock.getItem('workflow_dead_letter_queue')!);
    expect(stored).toHaveLength(1);
    expect(stored[0].type).toBe('approve_step');
  });

  it('hydrates from localStorage on mount', async () => {
    localStorageMock.setItem('workflow_dead_letter_queue', JSON.stringify([{
      id: 'wdlq_test', type: 'create_workflow', payload: {}, failedAt: Date.now(),
      retryCount: 0, lastError: 'timeout', nextRetryAt: Date.now() - 1000,
    }]));

    const { result } = await montar();
    expect(result.current.dlqEntries).toHaveLength(1);
    expect(result.current.dlqEntries[0].id).toBe('wdlq_test');
  });

  it('retryEntry removes entry on success', async () => {
    const { result } = await montar();

    act(() => {
      result.current.pushToDLQ('reject_step', { stepId: 'xyz' }, 'db error');
    });

    const entryId = result.current.dlqEntries[0].id;
    let success = false;
    await act(async () => {
      success = await result.current.retryEntry(entryId, async () => true);
    });

    expect(success).toBe(true);
    expect(result.current.dlqEntries).toHaveLength(0);
  });

  it('retryEntry increments retryCount on failure', async () => {
    const { result } = await montar();

    act(() => {
      result.current.pushToDLQ('approve_step', {}, 'err');
    });

    const entryId = result.current.dlqEntries[0].id;
    await act(async () => {
      await result.current.retryEntry(entryId, async () => false);
    });

    expect(result.current.dlqEntries[0].retryCount).toBe(1);
  });

  it('retryEntry blocks after MAX_RETRIES (3)', async () => {
    const { result } = await montar();
    act(() => { result.current.pushToDLQ('escalate', {}, 'err'); });
    const entryId = result.current.dlqEntries[0].id;

    // Exhaust retries
    for (let i = 0; i < 3; i++) {
      await act(async () => { await result.current.retryEntry(entryId, async () => false); });
    }

    // 4th attempt should return false immediately (exceeded)
    let blocked = false;
    await act(async () => {
      blocked = !(await result.current.retryEntry(entryId, async () => true));
    });
    expect(blocked).toBe(true);
    expect(result.current.dlqEntries[0].retryCount).toBe(3);
  });

  it('removeEntry deletes specific entry', async () => {
    const { result } = await montar();
    act(() => {
      result.current.pushToDLQ('approve_step', {}, 'e1');
      result.current.pushToDLQ('reject_step', {}, 'e2');
    });

    const first = result.current.dlqEntries[0].id;
    act(() => { result.current.removeEntry(first); });

    expect(result.current.dlqEntries).toHaveLength(1);
    expect(result.current.dlqEntries[0].type).toBe('reject_step');
  });

  it('clearDLQ empties queue and localStorage', async () => {
    const { result } = await montar();
    act(() => {
      result.current.pushToDLQ('approve_step', {}, 'err');
      result.current.pushToDLQ('reject_step', {}, 'err2');
    });

    act(() => { result.current.clearDLQ(); });

    expect(result.current.dlqEntries).toHaveLength(0);
    expect(JSON.parse(localStorageMock.getItem('workflow_dead_letter_queue')!)).toHaveLength(0);
  });

  it('retryableEntries filters by retryCount and nextRetryAt', async () => {
    const past = Date.now() - 1000;
    const future = Date.now() + 60_000;

    localStorageMock.setItem('workflow_dead_letter_queue', JSON.stringify([
      { id: 'a', type: 'approve_step', payload: {}, failedAt: past, retryCount: 0, lastError: 'e', nextRetryAt: past },
      { id: 'b', type: 'approve_step', payload: {}, failedAt: past, retryCount: 0, lastError: 'e', nextRetryAt: future },
      { id: 'c', type: 'approve_step', payload: {}, failedAt: past, retryCount: 3, lastError: 'e', nextRetryAt: past },
    ]));

    const { result } = await montar();
    // Only 'a' qualifies: retryCount < 3 AND nextRetryAt <= now
    expect(result.current.retryableEntries).toHaveLength(1);
    expect(result.current.retryableEntries[0].id).toBe('a');
  });
});
