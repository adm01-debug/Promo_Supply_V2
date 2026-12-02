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

describe('useWorkflowDLQ - estado compartilhado na pagina (QA J3-12)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('o painel ve na hora a entrada que outra instancia empurrou', () => {
    const quemGrava = renderHook(() => useWorkflowDLQ());
    const painel = renderHook(() => useWorkflowDLQ());

    expect(painel.result.current.dlqEntries).toHaveLength(0);

    act(() => {
      quemGrava.result.current.pushToDLQ('approve_step', { stepId: 's1' }, 'RLS recusou');
    });

    expect(painel.result.current.dlqEntries).toHaveLength(1);
    expect(painel.result.current.dlqEntries[0].type).toBe('approve_step');
    expect(painel.result.current.dlqEntries[0].lastError).toBe('RLS recusou');
  });

  it('remover por uma instancia tira da outra, sem recarregar', () => {
    const a = renderHook(() => useWorkflowDLQ());
    const b = renderHook(() => useWorkflowDLQ());

    act(() => {
      a.result.current.pushToDLQ('reject_step', { stepId: 's2' }, 'timeout');
    });
    const id = b.result.current.dlqEntries[0].id;

    act(() => {
      b.result.current.removeEntry(id);
    });

    expect(a.result.current.dlqEntries).toHaveLength(0);
  });

  it('limpar o DLQ numa instancia limpa em todas', () => {
    const a = renderHook(() => useWorkflowDLQ());
    const b = renderHook(() => useWorkflowDLQ());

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
