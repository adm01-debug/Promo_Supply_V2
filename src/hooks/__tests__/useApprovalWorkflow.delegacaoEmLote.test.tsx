/**
 * QA-217: `getEffectiveApprover` era chamada dentro do laco de aprovadores, uma
 * ida ao banco por aprovador, cada uma esperando a anterior (N+1 sequencial).
 * Com 5 aprovadores e 150 ms de ida e volta, criar o workflow custava ~900 ms de
 * espera so em delegacao. Estes testes cobram UMA rodada paralela, sem repetir
 * aprovador, e garantem que as etapas continuam identicas.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const h = vi.hoisted(() => {
  const semEfeito = async () => {};
  const estado = {
    /** ids pedidos a `getEffectiveApprover`, na ordem em que chegaram. */
    pedidos: [] as string[],
    /** quantas chamadas estavam em voo ao mesmo tempo (pico). */
    emVooMax: 0,
    emVoo: 0,
    /** delegacoes vigentes: aprovador -> efetivo. */
    delegacoes: {} as Record<string, { approver_id: string; delegation_id: string | null }>,
    /** linhas inseridas em approval_steps. */
    etapasInseridas: [] as Record<string, unknown>[],
    managerId: null as string | null,
    regra: null as { id: string; tempo_limite_horas: number; aprovadores: { user_id: string }[] } | null,
  };
  return {
    estado,
    toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
    auth: { user: { id: 'u1', email: 'u1@x.com' }, organizationId: 'org-1', tenantId: 'org-1' },
    dlq: {
      pushToDLQ: vi.fn(async () => 'dlq-1'),
      entries: [], isLoading: false, retryEntry: semEfeito,
      dismissEntry: vi.fn(), refresh: semEfeito,
    },
    history: { allHistory: [], fetchAllHistory: semEfeito },
  };
});

vi.mock('@/features/auth', () => ({ useAuth: () => h.auth }));
vi.mock('@/lib/feedbackToast', () => ({ toast: h.toast }));
vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));
vi.mock('../useWorkflowDLQ', () => ({ useWorkflowDLQ: () => h.dlq }));
vi.mock('../useApprovalHistory', () => ({ useApprovalHistory: () => h.history }));

vi.mock('../useApprovalRules', () => {
  const semEfeito = async () => {};
  const api = {
    get rules() { return h.estado.regra ? [h.estado.regra] : []; },
    delegations: [], loading: false,
    fetchRules: semEfeito, fetchDelegations: semEfeito,
    findApplicableRule: () => null,
    findApplicableRuleRPC: async () => h.estado.regra?.id ?? null,
    getEffectiveApprover: async (id: string) => {
      h.estado.pedidos.push(id);
      h.estado.emVoo += 1;
      h.estado.emVooMax = Math.max(h.estado.emVooMax, h.estado.emVoo);
      // Dois ticks: se as chamadas fossem sequenciais, emVooMax ficaria em 1.
      await Promise.resolve();
      await Promise.resolve();
      h.estado.emVoo -= 1;
      const d = h.estado.delegacoes[id];
      return d ? [d] : [];
    },
    saveRule: semEfeito, deleteRule: semEfeito, saveDelegation: semEfeito, deleteDelegation: semEfeito,
  };
  return { useApprovalRules: () => api };
});

vi.mock('@/integrations/supabase/client', () => {
  const criarChain = (tabela: string) => {
    let mutando = false;
    const chain: Record<string, unknown> = {};
    chain['insert'] = vi.fn((linhas: unknown) => {
      mutando = true;
      if (tabela === 'approval_steps') {
        const lista = Array.isArray(linhas) ? linhas : [linhas];
        h.estado.etapasInseridas.push(...(lista as Record<string, unknown>[]));
      }
      return chain;
    });
    chain['update'] = vi.fn(() => { mutando = true; return chain; });
    chain['delete'] = vi.fn(() => { mutando = true; return chain; });
    for (const m of ['eq', 'in', 'neq', 'order', 'range', 'limit', 'or', 'filter', 'match', 'is', 'gte', 'lte', 'contains']) {
      chain[m] = vi.fn(() => chain);
    }
    chain['select'] = vi.fn(() => chain);
    chain['single'] = vi.fn(async () => {
      if (tabela === 'solicitacoes') {
        return { data: { id: 'sol-1', cost_center: { manager_id: h.estado.managerId } }, error: null };
      }
      if (tabela === 'approval_workflows' && mutando) {
        return { data: { id: 'wf-1', status: 'pending', solicitacao_id: 'sol-1' }, error: null };
      }
      return { data: null, error: null };
    });
    chain['maybeSingle'] = chain['single'];
    chain['then'] = (ok: (v: unknown) => unknown, falha?: (e: unknown) => unknown) =>
      Promise.resolve({ data: [], error: null }).then(ok, falha);
    return chain;
  };
  return {
    supabase: {
      from: vi.fn((tabela: string) => criarChain(tabela)),
      rpc: vi.fn(async () => ({ data: null, error: null })),
      channel: vi.fn(() => ({ on: vi.fn().mockReturnThis(), subscribe: vi.fn() })),
    },
  };
});

import { useApprovalWorkflow } from '../useApprovalWorkflow';

function criarWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

const regraCom = (ids: string[]) => ({
  id: 'rule-1',
  tempo_limite_horas: 24,
  aprovadores: ids.map((user_id) => ({ user_id })),
});

async function criar() {
  const { result } = renderHook(() => useApprovalWorkflow(), { wrapper: criarWrapper() });
  await act(async () => { await result.current.createWorkflow('sol-1', 5000, 'cat-1'); });
}

describe('useApprovalWorkflow.createWorkflow — delegacao resolvida em lote (QA-217)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.estado.pedidos = [];
    h.estado.emVoo = 0;
    h.estado.emVooMax = 0;
    h.estado.delegacoes = {};
    h.estado.etapasInseridas = [];
    h.estado.managerId = null;
    h.estado.regra = null;
  });

  it('5 aprovadores + gestor: as 6 consultas saem na MESMA rodada, nao em fila', async () => {
    h.estado.managerId = 'gestor';
    h.estado.regra = regraCom(['a1', 'a2', 'a3', 'a4', 'a5']);
    await criar();

    expect(h.estado.pedidos).toHaveLength(6);
    // Era 1 (cada await esperava o anterior). Agora todas em voo juntas.
    expect(h.estado.emVooMax).toBe(6);
  });

  it('aprovador repetido na regra nao e consultado duas vezes', async () => {
    h.estado.managerId = 'gestor';
    h.estado.regra = regraCom(['a1', 'a1', 'a2']);
    await criar();

    expect([...h.estado.pedidos].sort()).toEqual(['a1', 'a2', 'gestor']);
  });

  it('gestor que tambem esta na regra e consultado uma vez so', async () => {
    h.estado.managerId = 'a1';
    h.estado.regra = regraCom(['a1', 'a2']);
    await criar();

    expect([...h.estado.pedidos].sort()).toEqual(['a1', 'a2']);
  });

  it('as etapas saem na ordem e com os mesmos campos de antes', async () => {
    h.estado.managerId = 'gestor';
    h.estado.regra = regraCom(['a1', 'a2']);
    h.estado.delegacoes = { a1: { approver_id: 'subst-a1', delegation_id: 'del-1' } };
    await criar();

    const etapas = h.estado.etapasInseridas;
    expect(etapas.map((e) => [e.etapa, e.aprovador_id])).toEqual([
      [1, 'gestor'],
      [2, 'a1'],
      [3, 'a2'],
    ]);
    // Delegacao aplicada so em quem tem delegacao.
    expect(etapas[1].aprovador_efetivo_id).toBe('subst-a1');
    expect(etapas[1].delegacao_id).toBe('del-1');
    expect(etapas[0].aprovador_efetivo_id).toBeNull();
    expect(etapas[0].delegacao_id).toBeNull();
    expect(etapas[2].aprovador_efetivo_id).toBeNull();
  });

  it('delegacao que aponta para o proprio aprovador nao grava efetivo', async () => {
    h.estado.managerId = 'gestor';
    h.estado.regra = regraCom(['a1']);
    h.estado.delegacoes = { a1: { approver_id: 'a1', delegation_id: null } };
    await criar();

    const etapaA1 = h.estado.etapasInseridas.find((e) => e.aprovador_id === 'a1');
    expect(etapaA1?.aprovador_efetivo_id).toBeNull();
  });

  it('so o gestor, sem regra: uma consulta e uma etapa', async () => {
    h.estado.managerId = 'gestor';
    await criar();

    expect(h.estado.pedidos).toEqual(['gestor']);
    expect(h.estado.etapasInseridas.map((e) => e.aprovador_id)).toEqual(['gestor']);
  });

  it('sem gestor e sem regra nao consulta delegacao nenhuma (vai para a DLQ)', async () => {
    await criar();

    expect(h.estado.pedidos).toEqual([]);
    expect(h.dlq.pushToDLQ).toHaveBeenCalled();
  });
});
