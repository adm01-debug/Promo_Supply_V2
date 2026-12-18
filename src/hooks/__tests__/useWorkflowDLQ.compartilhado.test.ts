import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useWorkflowDLQ } from '../useWorkflowDLQ';

// QA J3-12: cada consumidor do hook tinha o proprio useState, e so o que chamava
// a acao era atualizado. `useApprovalWorkflow` empurrava a aprovacao que falhou
// para o DLQ e o WorkflowDLQPanel -- que tem instancia propria -- so mostrava a
// pendencia depois de recarregar a pagina.

vi.mock('@/lib/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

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

// Desde a migration 20261206280000 o hook le a fila do banco no mount; montar
// dentro do act deixa esse update assentar sem aviso.
const montar = async () => {
  let r!: ReturnType<typeof renderHook<ReturnType<typeof useWorkflowDLQ>, unknown>>;
  await act(async () => {
    r = renderHook(() => useWorkflowDLQ());
    await Promise.resolve();
  });
  return r;
};

describe('useWorkflowDLQ - estado compartilhado na pagina (QA J3-12)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('o painel ve na hora a entrada que outra instancia empurrou', async () => {
    const quemGrava = await montar();
    const painel = await montar();

    expect(painel.result.current.dlqEntries).toHaveLength(0);

    act(() => {
      quemGrava.result.current.pushToDLQ('approve_step', { stepId: 's1' }, 'RLS recusou');
    });

    expect(painel.result.current.dlqEntries).toHaveLength(1);
    expect(painel.result.current.dlqEntries[0].type).toBe('approve_step');
    expect(painel.result.current.dlqEntries[0].lastError).toBe('RLS recusou');
  });

  it('remover por uma instancia tira da outra, sem recarregar', async () => {
    const a = await montar();
    const b = await montar();

    act(() => {
      a.result.current.pushToDLQ('reject_step', { stepId: 's2' }, 'timeout');
    });
    const id = b.result.current.dlqEntries[0].id;

    act(() => {
      b.result.current.removeEntry(id);
    });

    expect(a.result.current.dlqEntries).toHaveLength(0);
  });

  it('limpar o DLQ numa instancia limpa em todas', async () => {
    const a = await montar();
    const b = await montar();

    act(() => {
      a.result.current.pushToDLQ('escalate', { workflowId: 'w1' }, 'erro');
    });
    expect(b.result.current.dlqEntries).toHaveLength(1);

    act(() => {
      b.result.current.clearDLQ();
    });

    expect(a.result.current.dlqEntries).toHaveLength(0);
  });
});
