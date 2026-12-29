/**
 * `solicitacoes.solicitante_id` guarda o id do usuario (`profiles.user_id`), nao
 * `profiles.id`: a fila de aprovacoes mostrava "Sistema" em todo pedido.
 */
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const h = vi.hoisted(() => ({
  auth: { user: { id: 'u1' }, organizationId: 'org-1' },
  semEfeito: async () => {},
}));

vi.mock('@/features/auth', () => ({ useAuth: () => h.auth }));
vi.mock('../useWorkflowDLQ', () => ({ useWorkflowDLQ: () => ({ dlqEntries: [], retryableEntries: [] }) }));
vi.mock('../useApprovalRules', () => ({
  useApprovalRules: () => ({ rules: [], delegations: [], fetchRules: h.semEfeito, fetchDelegations: h.semEfeito }),
}));
vi.mock('../useApprovalHistory', () => ({ useApprovalHistory: () => ({ allHistory: [], fetchAllHistory: h.semEfeito }) }));
vi.mock('../useAlcadaSemRegra', () => ({ useCallbackSemAlcada: () => ({ registrarSemAlcada: h.semEfeito }) }));

vi.mock('@/integrations/supabase/client', () => {
  const perfis = [{ id: 'perfil-9', user_id: 'usuario-9', full_name: 'Carla Dias' }];
  const criarChain = (tabela: string) => {
    let coluna = '';
    let valores: string[] = [];
    const chain: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'order', 'limit', 'or']) chain[m] = () => chain;
    chain.in = (c: string, v: string[]) => { coluna = c; valores = v; return chain; };
    chain.then = (ok: (v: unknown) => unknown) =>
      Promise.resolve({
        data: tabela === 'profiles'
          ? perfis.filter((p) => valores.includes(p[coluna as 'id' | 'user_id']))
          : tabela === 'approval_workflows'
            ? [{ id: 'w1', solicitacoes: { numero: 'SOL-1', solicitante_id: 'usuario-9' } }]
            : [],
        error: null,
      }).then(ok);
    return chain;
  };
  return { supabase: { from: criarChain, rpc: async () => ({ data: null, error: null }) } };
});

import { useApprovalWorkflow } from '../useApprovalWorkflow';

describe('fila de aprovacoes: nome de quem pediu', () => {
  it('casa o solicitante pelo id do usuario', async () => {
    const { result } = renderHook(() => useApprovalWorkflow());

    await act(async () => { await result.current.fetchAllWorkflows(); });

    expect(result.current.allWorkflows[0]?.solicitacoes?.solicitante?.full_name).toBe('Carla Dias');
  });
});
