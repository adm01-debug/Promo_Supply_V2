/**
 * QA-217 / alcada por papel (migration 20270111173000): a resolucao da delegacao
 * (quem aprova por quem) saiu do laco em JS e passou a acontecer dentro de
 * `alcada_reprocessar`, numa unica chamada ao banco -- a versao anterior deste
 * arquivo cobrava a rodada paralela do N+1 em `getEffectiveApprover`, que deixou
 * de existir no caminho da tela.
 *
 * O que se cobra aqui e o contrato que sobrou: o banco e consultado UMA vez com a
 * solicitacao certa, nenhuma etapa e montada na tela, a lista e recarregada quando
 * o banco abre o fluxo, e a recusa (sem regra / sem gestor / erro) vira aviso sem
 * fluxo inventado.
 *
 * A resolucao da delegacao em si (quem recebeu decide) e provada no banco, em
 * supabase/tests/sql/alcada_por_papel.test.sql.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const h = vi.hoisted(() => {
  const semEfeito = async () => {};
  const estado = {
    /** argumentos de cada chamada a alcada_reprocessar. */
    chamadas: [] as { p_solicitacao: string }[],
    /** o que o banco devolve: true = abriu o fluxo. */
    reprocessa: true as boolean,
    /** true = o banco responde com erro. */
    comErro: false,
    /** linhas inseridas em approval_steps pela tela (deve ficar sempre vazio). */
    etapasInseridas: [] as Record<string, unknown>[],
    /** quantas vezes a lista de fluxos pendentes foi recarregada. */
    recarregou: 0,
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
    saveRule: semEfeito, deleteRule: semEfeito, saveDelegation: semEfeito, deleteDelegation: semEfeito,
  };
  return { useApprovalRules: () => api };
});

vi.mock('@/integrations/supabase/client', () => {
  const criarChain = (tabela: string) => {
    const chain: Record<string, unknown> = {};
    chain['insert'] = vi.fn((linhas: unknown) => {
      if (tabela === 'approval_steps') {
        const lista = Array.isArray(linhas) ? linhas : [linhas];
        h.estado.etapasInseridas.push(...(lista as Record<string, unknown>[]));
      }
      return chain;
    });
    for (const m of ['update', 'delete', 'eq', 'in', 'neq', 'order', 'range', 'limit', 'or', 'filter', 'match', 'is', 'gte', 'lte', 'contains']) {
      chain[m] = vi.fn(() => chain);
    }
    chain['select'] = vi.fn(() => {
      if (tabela === 'approval_workflows') h.estado.recarregou += 1;
      return chain;
    });
    chain['single'] = vi.fn(async () => {
      if (tabela === 'solicitacoes') {
        return { data: { id: 'sol-1', cost_center: { manager_id: h.estado.managerId } }, error: null };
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
      rpc: vi.fn(async (funcao: string, args: Record<string, unknown>) => {
        if (funcao === 'alcada_reprocessar') {
          h.estado.chamadas.push({ p_solicitacao: String(args?.['p_solicitacao']) });
          if (h.estado.comErro) return { data: null, error: new Error('banco fora') };
          return { data: h.estado.reprocessa, error: null };
        }
        return { data: null, error: null };
      }),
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

async function criar(): Promise<boolean> {
  const { result } = renderHook(() => useApprovalWorkflow(), { wrapper: criarWrapper() });
  let devolveu = false;
  await act(async () => { devolveu = await result.current.createWorkflow('sol-1'); });
  return devolveu;
}

describe('useApprovalWorkflow.createWorkflow -- delegacao resolvida no banco', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.estado.chamadas = [];
    h.estado.reprocessa = true;
    h.estado.comErro = false;
    h.estado.etapasInseridas = [];
    h.estado.recarregou = 0;
    h.estado.managerId = null;
    h.estado.regra = null;
  });

  it('5 aprovadores + gestor: o banco e consultado uma vez so, nao uma vez por aprovador', async () => {
    h.estado.managerId = 'gestor';
    h.estado.regra = regraCom(['a1', 'a2', 'a3', 'a4', 'a5']);

    const ok = await criar();

    expect(ok).toBe(true);
    expect(h.estado.chamadas).toHaveLength(1);
    expect(h.estado.chamadas[0]).toEqual({ p_solicitacao: 'sol-1' });
  });

  it('a tela nao monta etapa nenhuma: quem grava as etapas e o banco', async () => {
    h.estado.managerId = 'gestor';
    h.estado.regra = regraCom(['a1', 'a2']);

    await criar();

    expect(h.estado.etapasInseridas).toHaveLength(0);
  });

  it('quando o banco abre o fluxo, a lista de pendentes e recarregada', async () => {
    h.estado.regra = regraCom(['a1']);

    const ok = await criar();

    expect(ok).toBe(true);
    expect(h.estado.recarregou).toBeGreaterThan(0);
  });

  it('sem regra para o valor: avisa e nao inventa fluxo na tela', async () => {
    h.estado.reprocessa = false;

    const ok = await criar();

    expect(ok).toBe(false);
    expect(h.toast.error).toHaveBeenCalled();
    expect(h.estado.etapasInseridas).toHaveLength(0);
  });

  it('sem gestor e sem regra: nao abre fluxo e avisa', async () => {
    h.estado.reprocessa = false;
    h.estado.managerId = null;
    h.estado.regra = null;

    const ok = await criar();

    expect(ok).toBe(false);
    expect(h.toast.error).toHaveBeenCalledTimes(1);
  });

  it('erro do banco vira aviso de erro, nao fluxo pela metade', async () => {
    h.estado.comErro = true;

    const ok = await criar();

    expect(ok).toBe(false);
    expect(h.toast.error).toHaveBeenCalled();
    expect(h.estado.etapasInseridas).toHaveLength(0);
  });
});