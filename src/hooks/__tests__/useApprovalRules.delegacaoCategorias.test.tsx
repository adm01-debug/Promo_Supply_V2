/**
 * QA J3-25: `approval_delegations.categorias_permitidas` e jsonb. `saveDelegation`
 * gravava `JSON.stringify([...])`, ou seja a string "[\"cat\"]" em vez do array, e
 * os dois filtros de `get_effective_approver` (`= '[]'::jsonb` e
 * `@> to_jsonb(p_categoria_id)`) ficavam falsos — a delegacao nunca casava e a
 * aprovacao continuava travada no gestor ausente, sem mensagem de erro.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useApprovalRules } from '../useApprovalRules';

const h = vi.hoisted(() => ({
  inseridos: [] as Array<Record<string, unknown>>,
  atualizados: [] as Array<Record<string, unknown>>,
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'u1@x.com' }, organizationId: 'org-1', tenantId: 'tenant-1' }),
}));
vi.mock('@/lib/feedbackToast', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));
vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/integrations/supabase/client', () => {
  const criarChain = (tabela: string) => {
    const chain: Record<string, unknown> = {};
    chain.insert = (payload: Record<string, unknown>) => {
      if (tabela === 'approval_delegations') h.inseridos.push(payload);
      return Promise.resolve({ data: null, error: null });
    };
    chain.update = (payload: Record<string, unknown>) => {
      if (tabela === 'approval_delegations') h.atualizados.push(payload);
      return chain;
    };
    for (const metodo of ['select', 'eq', 'order', 'limit']) chain[metodo] = () => chain;
    chain.then = (ok: (v: unknown) => unknown, falha?: (e: unknown) => unknown) =>
      Promise.resolve({ data: [], error: null }).then(ok, falha);
    return chain;
  };
  return { supabase: { from: (tabela: string) => criarChain(tabela) } };
});

describe('saveDelegation grava categorias_permitidas como jsonb array', () => {
  beforeEach(() => {
    h.inseridos.length = 0;
    h.atualizados.length = 0;
  });

  it('manda array, nao string JSON, na criacao', async () => {
    const { result } = renderHook(() => useApprovalRules());
    await act(async () => {
      await result.current.saveDelegation({
        delegante_id: 'gestor-1',
        delegado_id: 'delegado-1',
        data_fim: '2026-12-31T00:00:00.000Z',
        categorias_permitidas: ['cat-1', 'cat-2'],
      });
    });

    expect(h.inseridos).toHaveLength(1);
    const gravado = h.inseridos[0].categorias_permitidas;
    expect(typeof gravado).not.toBe('string');
    expect(gravado).toEqual(['cat-1', 'cat-2']);
  });

  it('delegacao sem categoria vira [] e nao a string "[]"', async () => {
    const { result } = renderHook(() => useApprovalRules());
    await act(async () => {
      await result.current.saveDelegation({
        id: 'deleg-1',
        delegante_id: 'gestor-1',
        delegado_id: 'delegado-1',
        data_fim: '2026-12-31T00:00:00.000Z',
      });
    });

    expect(h.atualizados).toHaveLength(1);
    expect(h.atualizados[0].categorias_permitidas).toEqual([]);
  });
});
