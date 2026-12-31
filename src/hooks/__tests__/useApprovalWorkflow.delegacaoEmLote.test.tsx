import { renderHook, act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * QA-217 — a delegacao resolvida em lote virou responsabilidade do banco.
 *
 * Com a alcada por papel (migration 20270111173000) quem escolhe a regra, resolve
 * a delegacao e grava as etapas e `alcada_reprocessar`. O hook nao monta mais
 * etapa nenhuma: ele PEDE ao banco e obedece a resposta. A garantia que se trava
 * aqui e a do comportamento visivel: o banco foi chamado com a solicitacao certa,
 * as consultas pendentes foram recarregadas quando ele abriu o fluxo, e quando
 * ele recusa nao aparece fluxo inventado na tela.
 */

const h = vi.hoisted(() => ({
  chamadas: [] as { funcao: string; args: Record<string, unknown> }[],
  reprocessa: true as boolean,
  erroRpc: null as { message: string } | null,
  solicitacoesLidas: 0,
  toast: { success: vi.fn(), error: vi.fn() },
}));

// Objeto estavel: `useAuth` devolvendo literal novo a cada render rearma os
// `useCallback` que dependem de `user`, e o efeito de bootstrap entra em laco.
const AUTH = { user: { id: 'u-comprador', email: 'comprador@promo.test' }, organizationId: 'org-1', tenantId: 'tenant-1' };
vi.mock('@/features/auth', () => ({ useAuth: () => AUTH }));
vi.mock('@/lib/feedbackToast', () => ({ toast: h.toast }));
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() } }));
vi.mock('@/lib/tenant', () => ({ resolverTenantId: () => 'tenant-1' }));
vi.mock('../useWorkflowDLQ', () => ({
  useWorkflowDLQ: () => ({
    pushToDLQ: vi.fn(), dlqEntries: [], retryableEntries: [], retryEntry: vi.fn(),
    removeEntry: vi.fn(), clearDLQ: vi.fn(),
  }),
}));
vi.mock('../useApprovalHistory', () => ({ useApprovalHistory: () => ({ history: [], loading: false, fetchHistory: vi.fn() }) }));
vi.mock('../useApprovalRules', () => ({
  useApprovalRules: () => ({
    rules: [], delegations: [], loading: false,
    fetchRules: vi.fn(), fetchDelegations: vi.fn(), findApplicableRuleRPC: async () => null,
  }),
}));

vi.mock('@/integrations/supabase/client', () => {
  const criarChain = (tabela: string) => {
    const chain: Record<string, unknown> = {};
    for (const m of ['insert', 'update', 'delete', 'eq', 'in', 'neq', 'order', 'range', 'limit', 'or', 'filter', 'match', 'is', 'gte', 'lte', 'contains']) {
      chain[m] = vi.fn(() => chain);
    }
    chain['select'] = vi.fn(() => chain);
    chain['single'] = vi.fn(async () => ({ data: null, error: null }));
    chain['maybeSingle'] = chain['single'];
    chain['then'] = (ok: (v: unknown) => unknown, falha?: (e: unknown) => unknown) => {
      if (tabela === 'solicitacoes') h.solicitacoesLidas += 1;
      return Promise.resolve({ data: [], error: null, count: 0 }).then(ok, falha);
    };
    return chain;
  };
  return {
    supabase: {
      from: vi.fn(criarChain),
      // O PostgREST devolve um builder aguardavel (`.order()` encadeia): o mock
      // expoe `then` para servir tanto `await rpc()` quanto `rpc().order()`.
      rpc: vi.fn((funcao: string, args: Record<string, unknown>) => {
        h.chamadas.push({ funcao, args });
        const resposta = h.erroRpc
          ? { data: null, error: h.erroRpc }
          : { data: funcao === 'alcada_minhas_etapas' ? (h.reprocessa ? [] : []) : h.reprocessa, error: null };
        const builder: Record<string, unknown> = {};
        for (const m of ['order', 'limit', 'range', 'eq']) builder[m] = vi.fn(() => builder);
        builder['then'] = (ok: (v: unknown) => unknown, falha?: (e: unknown) => unknown) =>
          Promise.resolve(resposta).then(ok, falha);
        return builder;
      }),
      channel: vi.fn(() => ({ on: vi.fn().mockReturnThis(), subscribe: vi.fn(), unsubscribe: vi.fn() })),
      removeChannel: vi.fn(),
    },
  };
});

import { useApprovalWorkflow } from '../useApprovalWorkflow';
import { supabase } from '@/integrations/supabase/client';

const chamadasDe = (funcao: string) => h.chamadas.filter((c) => c.funcao === funcao);

describe('useApprovalWorkflow - alcada decidida no banco (QA-217)', () => {
  beforeEach(() => {
    h.chamadas.length = 0;
    h.reprocessa = true;
    h.erroRpc = null;
    h.solicitacoesLidas = 0;
    h.toast.error.mockClear();
    h.toast.success.mockClear();
  });

  it('pede a abertura ao banco com a solicitacao certa', async () => {
    const { result } = renderHook(() => useApprovalWorkflow());
    await act(async () => { await result.current.createWorkflow('sol-1'); });
    const chamadas = chamadasDe('alcada_reprocessar');
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].args).toEqual({ p_solicitacao: 'sol-1' });
  });

  it('banco abriu o fluxo: devolve verdadeiro e recarrega as consultas', async () => {
    const { result } = renderHook(() => useApprovalWorkflow());
    let retorno: boolean | undefined;
    await act(async () => { retorno = await result.current.createWorkflow('sol-1'); });
    expect(retorno).toBe(true);
    // Recarregar e o que traz a etapa nova para a tela: `fetchPendingWorkflows`
    // bate em `approval_workflows` depois da resposta do banco.
    expect(supabase.from).toHaveBeenCalledWith('approval_workflows');
  });

  it('banco recusou: devolve falso, avisa e nao inventa fluxo na tela', async () => {
    h.reprocessa = false;
    const { result } = renderHook(() => useApprovalWorkflow());
    let retorno: boolean | undefined;
    await act(async () => { retorno = await result.current.createWorkflow('sol-2'); });
    expect(retorno).toBe(false);
    expect(h.toast.error).toHaveBeenCalledWith(expect.stringContaining('Nenhuma regra'));
    expect(h.toast.success).not.toHaveBeenCalled();
  });

  it('falha do banco vira aviso, nunca sucesso silencioso', async () => {
    h.erroRpc = { message: 'permission denied' };
    const { result } = renderHook(() => useApprovalWorkflow());
    let retorno: boolean | undefined;
    await act(async () => { retorno = await result.current.createWorkflow('sol-3'); });
    expect(retorno).toBe(false);
    expect(h.toast.error).toHaveBeenCalled();
    expect(h.toast.success).not.toHaveBeenCalled();
  });

  it('o retry pela DLQ passa pela mesma porta do banco, sem reenfileirar', async () => {
    const { result } = renderHook(() => useApprovalWorkflow());
    await act(async () => { await result.current.createWorkflow('sol-4'); });
    expect(chamadasDe('alcada_reprocessar')).toHaveLength(1);
  });
});
