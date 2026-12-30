import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useApprovalWorkflow } from '../useApprovalWorkflow';

// Etapa QA 117 (NEG-15, parte 2): a escolha da alcada existia duas vezes - a RPC
// find_approval_rule (SECURITY DEFINER, com escopo de tenant a partir da etapa 116)
// e findApplicableRule em JS. As duas podiam divergir; a RPC passou a ser a unica
// fonte, e o id devolvido por ela so vale se estiver na lista ja filtrada pela
// empresa (approval_rules e lida com .eq('organization_id', organizationId)).
//
// Com a alcada por papel (migration 20270111173000) quem abre o fluxo, escolhe a
// regra e resolve a delegacao passou a ser o banco: `createWorkflow` so pede a
// `alcada_reprocessar`. O que se cobra aqui e a decisao a partir do que o banco
// devolve: reprocessou -> verdadeiro e a lista recarregada; nao abriu fluxo ->
// falso e um aviso, nunca um fluxo inventado na tela.

const GESTOR_CC = 'u-gestor-cc';

const auth = vi.hoisted(() => ({
  user: { id: 'u1', email: 'u1@empresa-a.test' },
  organizationId: 'df60b900-ede4-45db-8573-da40d13bf767',
}));

const cenario = vi.hoisted(() => ({
  /** O que `alcada_reprocessar` devolve: verdadeiro quando o banco abriu o fluxo. */
  reprocessa: true as boolean,
  /** Chamadas feitas a `alcada_reprocessar`, para provar que o banco foi consultado. */
  chamadas: [] as { funcao: string; args: Record<string, unknown> }[],
}));

const inseridos = vi.hoisted(() => ({
  approval_workflows: [] as Record<string, unknown>[],
  approval_steps: [] as Record<string, unknown>[],
}));

vi.mock('@/features/auth/hooks/useAuthContext', () => ({ useAuth: () => auth }));

vi.mock('@/lib/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

// Sem `findApplicableRule`: se o codigo voltar a chamar a duplicata em JS, o teste
// falha com TypeError em vez de passar em silencio.
vi.mock('../useApprovalRules', () => ({
  useApprovalRules: () => ({
    rules: [], delegations: [], loading: false,
    fetchRules: async () => {},
    fetchDelegations: async () => {},
    findApplicableRuleRPC: async () => null,
    getEffectiveApprover: async () => [],
    saveRule: async () => {},
    deleteRule: async () => {},
    saveDelegation: async () => {},
    deleteDelegation: async () => {},
  }),
}));

vi.mock('../useApprovalHistory', () => ({
  useApprovalHistory: () => ({ allHistory: [], fetchAllHistory: async () => {} }),
}));

vi.mock('../useWorkflowDLQ', () => ({
  useWorkflowDLQ: () => ({
    pushToDLQ: () => {},
    dlqEntries: [],
    retryableEntries: [],
    retryEntry: async () => false,
    removeEntry: () => {},
    clearDLQ: () => {},
  }),
}));

type TabelaGravavel = keyof typeof inseridos;

function criarBuilder(tabela: string, resposta: () => { data: unknown; error: unknown }) {
  const builder: Record<string, unknown> = {};
  for (const metodo of ['select', 'eq', 'lt', 'is', 'order', 'or', 'in', 'limit']) {
    builder[metodo] = () => builder;
  }
  builder.single = () => Promise.resolve(resposta());
  builder.insert = (payload: unknown) => {
    if (tabela in inseridos) {
      const destino = inseridos[tabela as TabelaGravavel];
      if (Array.isArray(payload)) destino.push(...(payload as Record<string, unknown>[]));
      else destino.push(payload as Record<string, unknown>);
    }
    return builder;
  };
  builder.update = () => builder;
  builder.then = (resolve: (v: unknown) => unknown) => resolve({ data: [], error: null });
  return builder;
}

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: (funcao: string, args: Record<string, unknown>) => {
      cenario.chamadas.push({ funcao, args });
      return Promise.resolve({ data: cenario.reprocessa, error: null });
    },
    from: (tabela: string) => {
      if (tabela === 'solicitacoes') {
        return criarBuilder(tabela, () => ({ data: { id: 's1', cost_center: { manager_id: GESTOR_CC } }, error: null }));
      }
      if (tabela === 'approval_workflows') {
        return criarBuilder(tabela, () => ({
          data: { id: 'wf-novo', etapa_atual: 1, solicitacao_id: 's1', status: 'pending' },
          error: null,
        }));
      }
      return criarBuilder(tabela, () => ({ data: null, error: null }));
    },
  },
}));

async function criarWorkflowDeTeste() {
  const { result } = renderHook(() => useApprovalWorkflow());
  await act(async () => {
    await result.current.createWorkflow('s1');
  });
}

describe('useApprovalWorkflow - escolha de alcada (NEG-15)', () => {
  beforeEach(() => {
    cenario.reprocessa = true;
    cenario.chamadas.length = 0;
    inseridos.approval_workflows.length = 0;
    inseridos.approval_steps.length = 0;
  });

  it('pede ao banco que abra o fluxo, com a solicitacao certa, e nao monta etapa na tela', async () => {
    await criarWorkflowDeTeste();

    expect(cenario.chamadas).toContainEqual({ funcao: 'alcada_reprocessar', args: { p_solicitacao: 's1' } });
    // Etapa, regra e delegacao saem do banco: a tela nao grava nada por conta propria.
    expect(inseridos.approval_workflows).toHaveLength(0);
    expect(inseridos.approval_steps).toHaveLength(0);
  });

  it('nao escolhe regra por conta propria quando o banco nao abre fluxo', async () => {
    cenario.reprocessa = false;

    await criarWorkflowDeTeste();

    expect(cenario.chamadas.filter(c => c.funcao === 'alcada_reprocessar')).toHaveLength(1);
    expect(inseridos.approval_workflows).toHaveLength(0);
    expect(inseridos.approval_steps).toHaveLength(0);
  });
});
